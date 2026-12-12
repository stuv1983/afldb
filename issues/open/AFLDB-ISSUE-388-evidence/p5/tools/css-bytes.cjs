// deploy | ISSUE-388 P5 stylesheet link count, bytes, scripts and chunks of Classic routes
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P5 (adapted 12 Dec 2026 from p4/tools/css-bytes.cjs; plan E1-early and E1-mid record link count, bytes, script and chunk
// counts per route; R11-388-24 pacing; amendment 15.7 "same build cap"): the stylesheets each route links, gzip bytes as transferred and decoded
// bytes, for the candidate and the same-day base. The baseline css-bytes.json method is kept for `/` (sheets, totals, added*); in addition every
// route instance of routes.cjs in the given group records its own stylesheet link count and href list, its script-element count and its distinct
// chunk files (16-hex hash stripped), and the candidate-minus-base difference per route.
// P5 changes: every request goes through a lib-telemetry loopback target (run-tag header, paced and ledgered when it would log, foreign origins
// refused). The default group is `all-nolog` (every instance that cannot write an nl_search_log row), so a default run adds no logging load; a
// group naming logging instances is allowed but each of those loads is paced and counted against AFLDB_P5_PLANNED_LOADS. Refuses a cand/base pair
// whose recorded AFLDB_BUILD_WORKERS differs (build.sh writes <workspace>/p5/build-record.json).
// Usage: node css-bytes.cjs <cand-repo> <cand-base-url> <base-repo> <base-base-url> <out.json> [<routes group>]
//        (AFLDB_P5_TELEMETRY_DIR names the pacer/ledger directory; AFLDB_P5_PASS_ID and AFLDB_P5_PLANNED_LOADS set the budget)
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const { pick, accepts } = require('./routes.cjs');
const { makeTarget, readEnv, betaCookie, assertSameBuildCap } = require('./lib-telemetry.cjs');

const hrefsOf = (html) => [...new Set([...html.matchAll(/<link[^>]+rel="stylesheet"[^>]*href="([^"]+)"|<link[^>]+href="([^"]+)"[^>]*rel="stylesheet"/g)]
  .map((m) => m[1] ?? m[2]))];
const scriptsOf = (html) => (html.match(/<script\b/g) || []).length;
const chunksOf = (html) => [...new Set([...html.matchAll(/\/_next\/static\/chunks\/([^"'\s)<>,?]+)/g)].map((m) => m[1].replace(/-[0-9a-f]{16}(?=\.js$)/, '')))].sort();
async function measure(repo, base, group, label) {
  const env = readEnv(path.join(repo, '.env'));
  const target = makeTarget({ cls: 'loopback', base, build: label, tool: 'css-bytes' });
  const cookie = `afldb_beta=${betaCookie(env)}; afldb_consent=declined`;
  const fetched = new Map();
  async function sheet(href) {
    if (!fetched.has(href)) {
      const r = await target.get(new URL(href, base).pathname + new URL(href, base).search, { cookie, accept: '*/*', headers: { 'accept-encoding': 'gzip' } });
      const enc = r.headers['content-encoding'] ?? null;
      const decoded = enc === 'gzip' ? zlib.gunzipSync(r.body) : r.body;
      fetched.set(href, { href: href.replace(/\/_next\/static\/.*\//, '/_next/static/[hashed]/'), status: r.status, encoding: enc,
        transferredBytes: r.body.length, decodedBytes: decoded.length, decodedSha256: crypto.createHash('sha256').update(decoded).digest('hex') });
    }
    return fetched.get(href);
  }
  const routes = {};
  let homeHtml = null;
  for (const route of [{ name: 'home', path: '/', expectAny: [200] }, ...pick(group).filter((r) => !r.noCapture && r.path !== '/')]) {
    const r = await target.get(route.path, { cookie, accept: 'text/html' });
    if (!accepts(route).includes(r.status)) throw new Error(`${base}${route.path} status ${r.status}`);
    const html = r.body.toString('utf8');
    if (route.path === '/') homeHtml = html;
    const hrefs = hrefsOf(html);
    const sheets = [];
    for (const h of hrefs) sheets.push(await sheet(h));
    const chunks = chunksOf(html);
    routes[route.path] = { name: route.name, status: r.status, stylesheetLinks: hrefs.length,
      totalTransferred: sheets.reduce((s, x) => s + x.transferredBytes, 0), totalDecoded: sheets.reduce((s, x) => s + x.decodedBytes, 0),
      hrefs: sheets.map((s) => s.href), scriptTags: scriptsOf(html), chunkCount: chunks.length, chunks };
  }
  const home = routes['/'];
  const homeSheets = hrefsOf(homeHtml).map((h) => fetched.get(h));
  return { base, sheets: homeSheets, totalTransferred: home.totalTransferred, totalDecoded: home.totalDecoded, routes, telemetry: target.report() };
}
(async () => {
  const [candRepo, candBase, baseRepo, baseBase, out, group = 'all-nolog'] = process.argv.slice(2);
  const buildCap = assertSameBuildCap(candRepo, baseRepo);
  const cand = await measure(candRepo, candBase, group, 'cand');
  const base = await measure(baseRepo, baseBase, group, 'base');
  const perRoute = Object.keys(cand.routes).map((p) => {
    const c = cand.routes[p]; const b = base.routes[p];
    return { path: p, cand: c.stylesheetLinks, base: b ? b.stylesheetLinks : null, added: b ? c.stylesheetLinks - b.stylesheetLinks : null,
      scriptsCand: c.scriptTags, scriptsBase: b ? b.scriptTags : null, chunksCand: c.chunkCount, chunksBase: b ? b.chunkCount : null,
      chunksOnlyCand: b ? c.chunks.filter((x) => !b.chunks.includes(x)) : null, chunksOnlyBase: b ? b.chunks.filter((x) => !c.chunks.includes(x)) : null };
  });
  const scriptOrChunkDiff = perRoute.filter((r) => r.scriptsBase !== null && (r.scriptsCand !== r.scriptsBase || r.chunksCand !== r.chunksBase));
  const res = { at: new Date().toISOString(), group, buildCap, cand, base, addedTransferred: cand.totalTransferred - base.totalTransferred,
    addedDecoded: cand.totalDecoded - base.totalDecoded, perRouteLinks: perRoute, routesWithAddedLinks: perRoute.filter((r) => r.added !== 0).length,
    routesWithScriptOrChunkDifference: scriptOrChunkDiff.map((r) => r.path) };
  fs.writeFileSync(out, JSON.stringify(res, null, 2));
  console.log(`css: cand ${cand.sheets.length} sheet(s) ${cand.totalTransferred}/${cand.totalDecoded}; base ${base.sheets.length} sheet(s) ${base.totalTransferred}/${base.totalDecoded}; added ${res.addedTransferred} transferred, ${res.addedDecoded} decoded`);
  console.log(`link counts: ${perRoute.length} routes measured, ${res.routesWithAddedLinks} with a different cand/base link count; distinct cand/base counts: ${[...new Set(perRoute.map((r) => `${r.cand}/${r.base}`))].join(', ')}`);
  console.log(`scripts and chunks: ${scriptOrChunkDiff.length} routes with a different script-element or chunk count cand vs base${scriptOrChunkDiff.length ? `: ${scriptOrChunkDiff.slice(0, 12).map((r) => `${r.path} scripts ${r.scriptsCand}/${r.scriptsBase} chunks ${r.chunksCand}/${r.chunksBase}`).join('; ')}` : ''}`);
  console.log(`telemetry: logging loads cand ${cand.telemetry.logging} base ${base.telemetry.logging}; refused ${cand.telemetry.refused.length + base.telemetry.refused.length}`);
})().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
