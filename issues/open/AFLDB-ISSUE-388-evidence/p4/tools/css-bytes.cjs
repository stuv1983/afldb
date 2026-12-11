// deploy | ISSUE-388 P4 stylesheet link count, bytes, scripts and chunks of Classic routes
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P4 (adapted 11 Dec 2026 from p3/tools/css-bytes.cjs; plan E1-early and E1-mid records link count, bytes, script and chunk
// counts per route): the stylesheets each route links, gzip bytes as transferred and decoded bytes, for the candidate and the
// same-day base. The baseline css-bytes.json method is kept for `/` (sheets, totals, added*); in addition every route instance of
// routes.cjs (default group all: the P4, P3 and P2 instances; redirect excluded) records its own stylesheet link count and href list,
// its script-element count and its distinct chunk files (16-hex hash stripped), and the candidate-minus-base difference per route.
// Loopback only.
// Usage: node css-bytes.cjs <cand-repo> <cand-base-url> <base-repo> <base-base-url> <out.json> [<routes group>]
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const { pick, accepts } = require('./routes.cjs');

function readEnv(file) {
  const env = {};
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#') || !t.includes('=')) continue;
    const i = t.indexOf('=');
    let v = t.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    env[t.slice(0, i).trim()] = v;
  }
  return env;
}
function betaCookie(env) {
  const claim = { v: 1, kind: 'beta', sub: 'probe', exp: Math.floor(Date.now() / 1000) + 3600, epoch: Number(env.AFLDB_BETA_EPOCH || 1) };
  const payload = Buffer.from(JSON.stringify(claim));
  return `${payload.toString('base64url')}.${crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(payload).digest('base64url')}`;
}
function get(url, headers) {
  const u = new URL(url);
  if (u.hostname !== '127.0.0.1' && u.hostname !== 'localhost') throw new Error(`refuse non-loopback ${u.hostname}`);
  return new Promise((resolve, reject) => {
    http.get(u, { headers, agent: false }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    }).on('error', reject);
  });
}
const hrefsOf = (html) => [...new Set([...html.matchAll(/<link[^>]+rel="stylesheet"[^>]*href="([^"]+)"|<link[^>]+href="([^"]+)"[^>]*rel="stylesheet"/g)]
  .map((m) => m[1] ?? m[2]))];
const scriptsOf = (html) => (html.match(/<script\b/g) || []).length;
const chunksOf = (html) => [...new Set([...html.matchAll(/\/_next\/static\/chunks\/([^"'\s)<>,?]+)/g)].map((m) => m[1].replace(/-[0-9a-f]{16}(?=\.js$)/, '')))].sort();
async function measure(repo, base, group) {
  const env = readEnv(path.join(repo, '.env'));
  const cookie = `afldb_beta=${betaCookie(env)}; afldb_consent=declined`;
  const fetched = new Map();
  async function sheet(href) {
    if (!fetched.has(href)) {
      const r = await get(new URL(href, base).toString(), { 'accept-encoding': 'gzip' });
      const enc = r.headers['content-encoding'] ?? null;
      const decoded = enc === 'gzip' ? zlib.gunzipSync(r.body) : r.body;
      fetched.set(href, { href: href.replace(/\/_next\/static\/.*\//, '/_next/static/[hashed]/'), status: r.status, encoding: enc,
        transferredBytes: r.body.length, decodedBytes: decoded.length, decodedSha256: crypto.createHash('sha256').update(decoded).digest('hex') });
    }
    return fetched.get(href);
  }
  const routes = {};
  for (const route of [{ name: 'home', path: '/', expectAny: [200] }, ...pick(group).filter((r) => !r.noCapture && r.path !== '/')]) {
    const r = await get(`${base}${route.path}`, { cookie, accept: 'text/html' });
    if (!accepts(route).includes(r.status)) throw new Error(`${base}${route.path} status ${r.status}`);
    const html = r.body.toString('utf8');
    const hrefs = hrefsOf(html);
    const sheets = [];
    for (const h of hrefs) sheets.push(await sheet(h));
    const chunks = chunksOf(html);
    routes[route.path] = { name: route.name, status: r.status, stylesheetLinks: hrefs.length,
      totalTransferred: sheets.reduce((s, x) => s + x.transferredBytes, 0), totalDecoded: sheets.reduce((s, x) => s + x.decodedBytes, 0),
      hrefs: sheets.map((s) => s.href), scriptTags: scriptsOf(html), chunkCount: chunks.length, chunks };
  }
  const home = routes['/'];
  const homeSheets = hrefsOf((await get(`${base}/`, { cookie, accept: 'text/html' })).body.toString('utf8')).map((h) => fetched.get(h));
  return { base, sheets: homeSheets, totalTransferred: home.totalTransferred, totalDecoded: home.totalDecoded, routes };
}
(async () => {
  const [candRepo, candBase, baseRepo, baseBase, out, group = 'all'] = process.argv.slice(2);
  const cand = await measure(candRepo, candBase, group);
  const base = await measure(baseRepo, baseBase, group);
  const perRoute = Object.keys(cand.routes).map((p) => {
    const c = cand.routes[p]; const b = base.routes[p];
    return { path: p, cand: c.stylesheetLinks, base: b ? b.stylesheetLinks : null, added: b ? c.stylesheetLinks - b.stylesheetLinks : null,
      scriptsCand: c.scriptTags, scriptsBase: b ? b.scriptTags : null, chunksCand: c.chunkCount, chunksBase: b ? b.chunkCount : null,
      chunksOnlyCand: b ? c.chunks.filter((x) => !b.chunks.includes(x)) : null, chunksOnlyBase: b ? b.chunks.filter((x) => !c.chunks.includes(x)) : null };
  });
  const scriptOrChunkDiff = perRoute.filter((r) => r.scriptsBase !== null && (r.scriptsCand !== r.scriptsBase || r.chunksCand !== r.chunksBase));
  const res = { at: new Date().toISOString(), group, cand, base, addedTransferred: cand.totalTransferred - base.totalTransferred,
    addedDecoded: cand.totalDecoded - base.totalDecoded, perRouteLinks: perRoute, routesWithAddedLinks: perRoute.filter((r) => r.added !== 0).length,
    routesWithScriptOrChunkDifference: scriptOrChunkDiff.map((r) => r.path) };
  fs.writeFileSync(out, JSON.stringify(res, null, 2));
  console.log(`css: cand ${cand.sheets.length} sheet(s) ${cand.totalTransferred}/${cand.totalDecoded}; base ${base.sheets.length} sheet(s) ${base.totalTransferred}/${base.totalDecoded}; added ${res.addedTransferred} transferred, ${res.addedDecoded} decoded`);
  console.log(`link counts: ${perRoute.length} routes measured, ${res.routesWithAddedLinks} with a different cand/base link count; distinct cand/base counts: ${[...new Set(perRoute.map((r) => `${r.cand}/${r.base}`))].join(', ')}`);
  console.log(`scripts and chunks: ${scriptOrChunkDiff.length} routes with a different script-element or chunk count cand vs base${scriptOrChunkDiff.length ? `: ${scriptOrChunkDiff.slice(0, 12).map((r) => `${r.path} scripts ${r.scriptsCand}/${r.scriptsBase} chunks ${r.chunksCand}/${r.chunksBase}`).join('; ')}` : ''}`);
})().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
