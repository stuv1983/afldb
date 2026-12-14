// deploy | ISSUE-388 P5 SEO equality of each design against Classic
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P5 plan E7 item 5 (adapted 12 Dec 2026 from p4/tools/seo-compare.cjs): for each route instance of routes.cjs (default group p5all),
// anonymous (beta cookie only), fetch the page from every design build and from the Classic candidate, and compare the status, the redirect
// Location, <title>, the canonical link, the robots meta, every <h1> text and the ordered JSON-LD objects. Each design answer must carry
// exactly one <h1> (a redirect carries none; a route declaring seo.h1 'none', the qualifying-matches empty state, carries none on EVERY build).
// Declared expectations (routes.cjs `seo`, `location`) are checked on Classic AND on every design: `jsonLd: 'absent'` = no ItemList object,
// `robots: 'noindex'`, `location` = the 3xx answers exactly that path and query.
// P5 additions: (1) a /search instance must be in its EXPECTED STATE (search-states.cjs) on every build or the comparison FAILS (R11-388-03);
// (2) the fetch is SHARED with body-witness.cjs (lib-fetch.cjs, cacheDir + passId, R11-388-17); (3) `base` (optional, the same-day base
// build): the Classic candidate must equal base on status, Location and every SEO field, which is how /advanced-search (bare and
// parameterised, 308 to /players) and the past-the-end redirects are proven equal to base; (4) paced, ledgered, run-tagged requests
// (lib-telemetry.cjs). Prints one line per route and build; writes seo-compare.json. Exit 1 on any difference. Loopback only.
// The beta cookie is minted in memory from the candidate's .env and never printed.
// Usage: node seo-compare.cjs <config.json>
//   config: { candidate: { repo, base }, base?: { base }, designs: { "<design>": { base } }, runTag, out, group?, cls?, telemetryDir, passId?, planned?, cacheDir? }
const fs = require('node:fs');
const path = require('node:path');
const { pick, accepts, locationOk } = require('./routes.cjs');
const { makeTarget, readEnv, betaCookie } = require('./lib-telemetry.cjs');
const { sharedGet } = require('./lib-fetch.cjs');
const { stateFor } = require('./search-states.cjs');

const cfg = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const env = readEnv(path.join(cfg.candidate.repo, '.env'));
const cookie = `afldb_beta=${betaCookie(env, 3600)}; afldb_consent=declined`;
const mk = (base, build) => makeTarget({ cls: cfg.cls || 'loopback', base, build, tool: 'seo-compare', telemetryDir: cfg.telemetryDir, passId: cfg.passId, planned: cfg.planned, runTag: cfg.runTag });
const cache = { dir: cfg.cacheDir, passId: cfg.passId };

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
function declared(route, got) {
  const bad = [];
  if (route.seo && route.seo.jsonLd === 'absent' && got.jsonLdTypes.includes('ItemList')) bad.push('ItemList JSON-LD present, declared absent');
  if (route.seo && route.seo.robots === 'noindex' && !got.robots.some((r) => /noindex/i.test(r || ''))) bad.push('robots is not noindex');
  if (route.seo && route.seo.h1 === 'none' && got.h1.length !== 0) bad.push(`${got.h1.length} h1, declared none`);
  if (route.location && !locationOk(route, got.location)) bad.push(`Location ${got.location} is not ${route.location}`);
  return bad;
}
const FIELDS = ['titles', 'canonical', 'robots', 'h1', 'jsonLd'];
const compare = (got, ref) => {
  const equal = { status: got.status === ref.status, location: got.location === ref.location };
  for (const f of FIELDS) equal[f] = JSON.stringify(got[f]) === JSON.stringify(ref[f]);
  return equal;
};
const read = async (target, route) => {
  const res = await sharedGet(target, route, { cookie }, cache);
  const body = res.body.toString('utf8');
  return { raw: body, cached: res.cached, answer: { status: res.status, location: res.location, ...extract(body) } };
};

async function main() {
  fs.mkdirSync(cfg.out, { recursive: true, mode: 0o700 });
  const all = pick(cfg.group || 'p5all');
  const loopbackOnly = cfg.cls === 'cluster' ? all.filter((r) => r.logging).map((r) => r.name) : [];
  const routes = all.filter((r) => !loopbackOnly.includes(r.name));
  const classicT = mk(cfg.candidate.base, 'cand');
  const baseT = cfg.base ? mk(cfg.base.base, 'base') : null;
  const designT = Object.fromEntries(Object.entries(cfg.designs || {}).map(([d, b]) => [d, mk(b.base, d)]));
  const results = [];
  let failures = 0;
  let cached = 0;
  for (const route of routes) {
    const cls = await read(classicT, route);
    const classic = cls.answer;
    if (cls.cached) cached += 1;
    if (!accepts(route).includes(classic.status)) throw new Error(`classic candidate ${route.path} status ${classic.status}, expected ${accepts(route).join('|')}`);
    const classicBad = declared(route, classic);
    const classicState = stateFor(route, cls.raw, classic.status, { strict: true });
    const classicOk = classicBad.length === 0 && classicState.ok;
    if (!classicOk) { failures += 1; console.log(`${route.name.padEnd(42)} classic       DECLARED-FAIL ${[...classicBad, ...classicState.problems].join('; ')}`); }
    if (baseT) {
      const b = await read(baseT, route);
      const equal = compare(classic, b.answer);
      const baseState = stateFor(route, b.raw, b.answer.status, { strict: true });
      const ok = Object.values(equal).every(Boolean) && baseState.ok;
      if (!ok) failures += 1;
      results.push({ route: route.name, path: route.path, design: 'classic-vs-base', equal, state: baseState, ok, base: b.answer, classic });
      console.log(`${route.name.padEnd(42)} ${'classic/base'.padEnd(13)} ${ok ? 'EQUAL' : 'DIFFERENT'} ${FIELDS.map((f) => `${f}:${equal[f]}`).join(' ')} status:${equal.status} location:${equal.location}${baseState.ok ? '' : ` STATE ${baseState.problems.join('; ')}`}`);
    }
    for (const [design, t] of Object.entries(designT)) {
      const d = await read(t, route);
      if (d.cached) cached += 1;
      const got = d.answer;
      const equal = compare(got, classic);
      const none = route.seo && route.seo.h1 === 'none';
      const h1Single = none ? got.h1.length === 0 : got.h1.length === 1 || (got.status >= 300 && got.status < 400 && got.h1.length === 0);
      const declaredBad = declared(route, got);
      const state = stateFor(route, d.raw, got.status, { strict: false });
      const ok = Object.values(equal).every(Boolean) && h1Single && declaredBad.length === 0 && classicOk && state.ok;
      if (!ok) failures += 1;
      results.push({ route: route.name, path: route.path, design, equal, h1Single, declaredBad, classicDeclaredBad: classicBad, state, classicState, ok, [design]: got, classic });
      console.log(`${route.name.padEnd(42)} ${design.padEnd(13)} ${ok ? 'EQUAL' : 'DIFFERENT'} `
        + `${FIELDS.map((f) => `${f}:${equal[f]}`).join(' ')} status:${equal.status} location:${equal.location} h1x${got.h1.length} jsonLd ${got.jsonLd.length}/${classic.jsonLd.length} `
        + `[${got.jsonLdTypes.join(',') || 'none'}] robots:${got.robots.join('|') || 'none'}${declaredBad.length ? ` DECLARED-FAIL ${declaredBad.join('; ')}` : ''}${state.ok ? '' : ` STATE ${state.problems.join('; ')}`}`);
    }
    if (Object.keys(designT).length === 0 && !baseT) results.push({ route: route.name, path: route.path, design: 'classic', ok: classicOk, classic, state: classicState, declaredBad: classicBad });
  }
  const telemetry = { classic: classicT.report(), ...(baseT ? { base: baseT.report() } : {}), ...Object.fromEntries(Object.entries(designT).map(([d, t]) => [d, t.report()])) };
  fs.writeFileSync(path.join(cfg.out, 'seo-compare.json'), JSON.stringify({ at: new Date().toISOString(), runTag: cfg.runTag, failures, declaredLoopbackOnly: loopbackOnly, sharedFetches: cached, telemetry, results }, null, 2));
  console.log(`seo-compare: ${results.length} comparisons, ${failures} different, ${cached} answers from the shared fetch cache`);
  process.exit(failures ? 1 : 0);
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
