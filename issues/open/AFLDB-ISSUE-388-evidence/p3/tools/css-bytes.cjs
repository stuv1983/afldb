// deploy | ISSUE-388 P3 stylesheet link count and bytes of Classic routes
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P3 (adapted 11 Dec 2026 from p2/tools/css-bytes.cjs; plan 8.3 "E1-early records link count and bytes"): the
// stylesheets each route links, gzip bytes as transferred and decoded bytes, for the candidate and the same-day base. The
// baseline css-bytes.json method is kept for `/` (sheets, totals, added*); in addition every route instance of routes.cjs
// (the P3 instances plus the P2 routes, redirect excluded) records its own stylesheet link count and href list, and the
// candidate-minus-base link count per route. Loopback only.
// Usage: node css-bytes.cjs <cand-repo> <cand-base-url> <base-repo> <base-base-url> <out.json>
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
async function measure(repo, base) {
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
  for (const route of [{ name: 'home', path: '/', expectAny: [200] }, ...pick('all').filter((r) => !r.noCapture && r.path !== '/')]) {
    const r = await get(`${base}${route.path}`, { cookie, accept: 'text/html' });
    if (!accepts(route).includes(r.status)) throw new Error(`${base}${route.path} status ${r.status}`);
    const hrefs = hrefsOf(r.body.toString('utf8'));
    const sheets = [];
    for (const h of hrefs) sheets.push(await sheet(h));
    routes[route.path] = { name: route.name, status: r.status, stylesheetLinks: hrefs.length,
      totalTransferred: sheets.reduce((s, x) => s + x.transferredBytes, 0), totalDecoded: sheets.reduce((s, x) => s + x.decodedBytes, 0),
      hrefs: sheets.map((s) => s.href) };
  }
  const home = routes['/'];
  const homeSheets = hrefsOf((await get(`${base}/`, { cookie, accept: 'text/html' })).body.toString('utf8')).map((h) => fetched.get(h));
  return { base, sheets: homeSheets, totalTransferred: home.totalTransferred, totalDecoded: home.totalDecoded, routes };
}
(async () => {
  const [candRepo, candBase, baseRepo, baseBase, out] = process.argv.slice(2);
  const cand = await measure(candRepo, candBase);
  const base = await measure(baseRepo, baseBase);
  const perRoute = Object.keys(cand.routes).map((p) => ({ path: p, cand: cand.routes[p].stylesheetLinks, base: base.routes[p] ? base.routes[p].stylesheetLinks : null,
    added: base.routes[p] ? cand.routes[p].stylesheetLinks - base.routes[p].stylesheetLinks : null }));
  const res = { at: new Date().toISOString(), cand, base, addedTransferred: cand.totalTransferred - base.totalTransferred,
    addedDecoded: cand.totalDecoded - base.totalDecoded, perRouteLinks: perRoute, routesWithAddedLinks: perRoute.filter((r) => r.added !== 0).length };
  fs.writeFileSync(out, JSON.stringify(res, null, 2));
  console.log(`css: cand ${cand.sheets.length} sheet(s) ${cand.totalTransferred}/${cand.totalDecoded}; base ${base.sheets.length} sheet(s) ${base.totalTransferred}/${base.totalDecoded}; added ${res.addedTransferred} transferred, ${res.addedDecoded} decoded`);
  console.log(`link counts: ${perRoute.length} routes measured, ${res.routesWithAddedLinks} with a different cand/base link count; distinct cand/base counts: ${[...new Set(perRoute.map((r) => `${r.cand}/${r.base}`))].join(', ')}`);
})().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
