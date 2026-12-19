// deploy | ISSUE-388 P4 data-ds-page body witness check per design build
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P4 E7 item 2 / E5 (c) (plan 8.2 R7-388-05, plan 15.1 P4-I-1 (c); adapted 11 Dec 2026 from p3/tools/body-witness.cjs): for every
// instance of routes.cjs (default group p4all, routes that carry a pageId or an absentPageId), fetch the page ANONYMOUSLY over
// loopback with the beta cookie (as html-compare.cjs / seo-compare.cjs do) from
//   - each design build:        a route with a pageId must answer its status with data-ds-page="<pageId>" (and data-site-design="<design>");
//                               a 404 route (absentPageId: the unknown category, the unknown award, the empty award season, the no-medal
//                               Brownlow year, the unknown honour team) must answer 404 with the design frame present
//                               (data-site-design="<design>") and NO data-ds-page="<absentPageId>";
//   - the Classic candidate:    the answer must contain NO data-ds-page attribute at all (Classic stays the default).
// The DEV cluster run uses the same tool with an empty `designs` and the DEV service as `candidate` (anonymous = Classic).
// JSON output (body-witness.json) plus one line per route and build. Exit 1 on any failure. Loopback only; the beta cookie is
// minted in memory from candidate.repo's .env and never printed.
// Usage: node body-witness.cjs <config.json>
//   config: { candidate: { repo, base }, designs: { "<design>": { base } }, runTag, out, group?: "p4all" | "p4" | "all" | ... }
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const { pick, accepts } = require('./routes.cjs');

const cfg = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));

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
const env = readEnv(path.join(cfg.candidate.repo, '.env'));
function betaCookie() {
  const claim = { v: 1, kind: 'beta', sub: 'probe', exp: Math.floor(Date.now() / 1000) + 3600, epoch: Number(env.AFLDB_BETA_EPOCH || 1) };
  const payload = Buffer.from(JSON.stringify(claim));
  return `${payload.toString('base64url')}.${crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(payload).digest('base64url')}`;
}
function get(base, p) {
  const u = new URL(base + p);
  if (u.hostname !== '127.0.0.1' && u.hostname !== 'localhost') throw new Error(`refuse non-loopback ${u.hostname}`);
  return new Promise((resolve, reject) => {
    http.get(u, {
      agent: false,
      headers: { accept: 'text/html', 'x-afldb-run-tag': cfg.runTag, cookie: `afldb_beta=${betaCookie()}; afldb_consent=declined` },
    }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    }).on('error', reject);
  });
}
const idsOf = (html) => [...html.matchAll(/data-ds-page="([^"]*)"/g)].map((m) => m[1]);
const designsOf = (html) => [...new Set([...html.matchAll(/data-site-design="([^"]*)"/g)].map((m) => m[1]))];

async function main() {
  fs.mkdirSync(cfg.out, { recursive: true, mode: 0o700 });
  const routes = pick(cfg.group || 'p4all').filter((r) => r.pageId || r.absentPageId);
  const results = [];
  let failures = 0;
  const check = (route, build, kind, expectDesign, res) => {
    const ids = idsOf(res.body);
    const designs = designsOf(res.body);
    let ok;
    const statusOk = accepts(route).includes(res.status);
    if (kind === 'design' && route.pageId) ok = statusOk && ids.includes(route.pageId) && designs.includes(expectDesign);
    else if (kind === 'design') ok = statusOk && !ids.includes(route.absentPageId) && designs.includes(expectDesign); // E5 (c): 404, frame present, no body id
    else ok = statusOk && ids.length === 0;
    if (!ok) failures += 1;
    results.push({ route: route.name, path: route.path, build, kind, expectedPageId: kind === 'design' ? route.pageId : null,
      absentPageId: kind === 'design' ? (route.absentPageId ?? null) : null, status: res.status, pageIds: ids, siteDesigns: designs, ok });
    console.log(`${route.name.padEnd(42)} ${build.padEnd(13)} ${ok ? 'PASS' : 'FAIL'} status:${res.status} ds-page:[${ids.join(',')}] design:[${designs.join(',')}]`
      + (kind === 'design' ? (route.pageId ? ` want:${route.pageId}` : ` want:frame, not ${route.absentPageId}`) : ' want:none'));
  };
  for (const route of routes) {
    check(route, 'classic', 'classic', null, await get(cfg.candidate.base, route.path));
    for (const [design, build] of Object.entries(cfg.designs || {})) check(route, design, 'design', design, await get(build.base, route.path));
  }
  fs.writeFileSync(path.join(cfg.out, 'body-witness.json'), JSON.stringify({ at: new Date().toISOString(), runTag: cfg.runTag,
    routes: routes.length, builds: ['classic', ...Object.keys(cfg.designs || {})], failures, results }, null, 2));
  console.log(`body-witness: ${routes.length} routes x ${1 + Object.keys(cfg.designs || {}).length} builds, ${failures} failing`);
  process.exit(failures ? 1 : 0);
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
