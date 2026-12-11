// deploy | ISSUE-388 P4 SEO equality of each design against Classic
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P4 plan E7 item 5 / 15.2 (R9-388-06, adapted 11 Dec 2026 from p3/tools/seo-compare.cjs): for each route instance of
// routes.cjs (default group all: every P4 instance, including the filtered `?club=` board, the single-match boards, the two
// `brownlow-medal` 308 redirects and the 404 states, plus the P3 and P2 routes), anonymous (beta cookie only), fetch the page from
// every design build and from the Classic candidate, and compare the status, the redirect Location, <title>, the canonical link,
// the robots meta, every <h1> text and the ordered JSON-LD objects. Each design answer must carry exactly one <h1> (a redirect
// carries none). Where a route declares an expectation (routes.cjs `seo`, `location`) it is also checked on Classic AND on every
// design: `jsonLd: 'absent'` = no ItemList object, `robots: 'noindex'` = the robots meta says noindex (R9-388-06: the filtered
// board and the single-match boards carry no ItemList, the filtered board is noindex); `location` = the 308 answers exactly that
// path. The JSON-LD @type list and the robots value of every answer are recorded so absent/present is visible in the evidence.
// Prints one line per route and design; writes seo-compare.json. Exit 1 on any difference. Loopback only. The beta cookie is
// minted in memory from the candidate's .env and never printed.
// Usage: node seo-compare.cjs <config.json>
//   config: { candidate: { repo, base }, designs: { "<design>": { base } }, runTag, out, group? }
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const { pick, accepts, locationOk } = require('./routes.cjs');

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
      res.on('end', () => resolve({ status: res.statusCode, location: res.headers.location ?? null, body: Buffer.concat(chunks).toString('utf8') }));
    }).on('error', reject);
  });
}

function decode(s) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}
// React text-node separators (<!-- -->) are removed first: replaced by a space they split "1897" and "." in the Classic home h1 (S4a, 10 Dec 2026).
const text = (html) => decode(html.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
function attrs(tag) {
  const out = {};
  for (const m of tag.matchAll(/([a-zA-Z:_-]+)\s*=\s*"([^"]*)"/g)) out[m[1].toLowerCase()] = decode(m[2]);
  return out;
}
// A canonical form with sorted object keys: JSON-LD objects are compared as parsed values, arrays keep their order.
function canon(v) {
  if (Array.isArray(v)) return v.map(canon);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])]));
  return v;
}
// The @type of every top-level JSON-LD object and of every @graph member (recorded; ItemList presence is read from it).
const typesOf = (jsonLd) => jsonLd.flatMap((o) => (o && typeof o === 'object'
  ? [].concat(o['@type'] || [], Array.isArray(o['@graph']) ? o['@graph'].flatMap((g) => [].concat((g && g['@type']) || [])) : []) : []));

function extract(html) {
  const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map((m) => text(m[1]));
  const links = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => attrs(m[0]));
  const metas = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => attrs(m[0]));
  const canonical = links.filter((l) => (l.rel || '').split(/\s+/).includes('canonical')).map((l) => l.href ?? null);
  const robots = metas.filter((m) => (m.name || '').toLowerCase() === 'robots').map((m) => m.content ?? null);
  const h1 = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => text(m[1]));
  const jsonLd = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => {
    try { return canon(JSON.parse(m[1])); } catch { return { unparsable: m[1].length }; }
  });
  return { titles, canonical, robots, h1, jsonLd, jsonLdTypes: typesOf(jsonLd) };
}
// Declared expectations (routes.cjs `seo`, `location`) checked on one answer; returns the list of problems.
function declared(route, got) {
  const bad = [];
  if (route.seo && route.seo.jsonLd === 'absent' && got.jsonLdTypes.includes('ItemList')) bad.push('ItemList JSON-LD present, declared absent');
  if (route.seo && route.seo.robots === 'noindex' && !got.robots.some((r) => /noindex/i.test(r || ''))) bad.push('robots is not noindex');
  if (route.location && !locationOk(route, got.location)) bad.push(`Location ${got.location} is not ${route.location}`);
  return bad;
}

const FIELDS = ['titles', 'canonical', 'robots', 'h1', 'jsonLd'];
async function main() {
  fs.mkdirSync(cfg.out, { recursive: true, mode: 0o700 });
  const routes = pick(cfg.group || 'all');
  const results = [];
  let failures = 0;
  for (const route of routes) {
    const cls = await get(cfg.candidate.base, route.path);
    const classic = { status: cls.status, location: cls.location, ...extract(cls.body) };
    if (!accepts(route).includes(cls.status)) throw new Error(`classic candidate ${route.path} status ${cls.status}, expected ${accepts(route).join('|')}`);
    const classicBad = declared(route, classic);
    if (classicBad.length) { if (Object.keys(cfg.designs).length === 0) failures += 1; console.log(`${route.name.padEnd(42)} classic       DECLARED-FAIL ${classicBad.join('; ')}`); }
    for (const [design, build] of Object.entries(cfg.designs)) {
      const res = await get(build.base, route.path);
      const got = { status: res.status, location: res.location, ...extract(res.body) };
      const equal = { status: got.status === classic.status, location: got.location === classic.location };
      for (const f of FIELDS) equal[f] = JSON.stringify(got[f]) === JSON.stringify(classic[f]);
      const h1Single = got.h1.length === 1 || (got.status >= 300 && got.status < 400 && got.h1.length === 0);
      const declaredBad = declared(route, got);
      const ok = Object.values(equal).every(Boolean) && h1Single && declaredBad.length === 0 && classicBad.length === 0;
      if (!ok) failures += 1;
      results.push({ route: route.name, path: route.path, design, equal, h1Single, declaredBad, classicDeclaredBad: classicBad, ok, [design]: got, classic });
      console.log(`${route.name.padEnd(42)} ${design.padEnd(13)} ${ok ? 'EQUAL' : 'DIFFERENT'} `
        + `${FIELDS.map((f) => `${f}:${equal[f]}`).join(' ')} status:${equal.status} location:${equal.location} h1x${got.h1.length} jsonLd ${got.jsonLd.length}/${classic.jsonLd.length} `
        + `[${got.jsonLdTypes.join(',') || 'none'}] robots:${got.robots.join('|') || 'none'}${declaredBad.length ? ` DECLARED-FAIL ${declaredBad.join('; ')}` : ''}`);
    }
  }
  fs.writeFileSync(path.join(cfg.out, 'seo-compare.json'), JSON.stringify({ at: new Date().toISOString(), runTag: cfg.runTag, failures, results }, null, 2));
  console.log(`seo-compare: ${results.length} comparisons, ${failures} different`);
  process.exit(failures ? 1 : 0);
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
