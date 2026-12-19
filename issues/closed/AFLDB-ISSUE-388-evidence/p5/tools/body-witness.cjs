// deploy | ISSUE-388 P5 data-ds-page body witness check per design build
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P5 E7 item 2 / E5 (c) (adapted 12 Dec 2026 from p4/tools/body-witness.cjs): for every instance of routes.cjs (default group p5all,
// routes that carry a pageId or an absentPageId), fetch the page ANONYMOUSLY over loopback with the beta cookie from
//   - each design build:        a route with a pageId must answer its status with data-ds-page="<pageId>" (and data-site-design="<design>");
//                               a 404 route (absentPageId) must answer 404 with the design frame present and NO data-ds-page="<absentPageId>";
//   - the Classic candidate:    the answer must contain NO data-ds-page attribute at all (Classic stays the default).
// P5 additions: (1) every /search instance must also be in its EXPECTED STATE (search-states.cjs; Classic strict, designs on the text) or it
// FAILS (R11-388-03); (2) the fetch is SHARED with seo-compare.cjs (lib-fetch.cjs: one request per instance per build per pass, R11-388-17):
// give both tools the same cacheDir and passId; (3) every request goes through the paced, ledgered, run-tagged loopback target (lib-telemetry.cjs).
// `/grid-solver` is public on afldb_dev (plan 15.3): anonymous design bodies carry data-ds-page="grid-solver", Classic none.
// The DEV cluster run uses the same tool with an empty `designs`, `cls: "cluster"` and the DEV service as `candidate`: a logging /search instance
// is refused there (the cluster never writes a row), so the cluster group excludes them (`group: "all-nolog"`).
// Usage: node body-witness.cjs <config.json>
//   config: { candidate: { repo, base }, designs: { "<design>": { base } }, runTag, out, group?, cls?, telemetryDir, passId?, planned?, cacheDir? }
const fs = require('node:fs');
const path = require('node:path');
const { pick, accepts } = require('./routes.cjs');
const { makeTarget, readEnv, betaCookie } = require('./lib-telemetry.cjs');
const { sharedGet } = require('./lib-fetch.cjs');
const { stateFor } = require('./search-states.cjs');

const cfg = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const env = readEnv(path.join(cfg.candidate.repo, '.env'));
const cookie = `afldb_beta=${betaCookie(env, 3600)}; afldb_consent=declined`;
const mk = (base, build) => makeTarget({ cls: cfg.cls || 'loopback', base, build, tool: 'body-witness', telemetryDir: cfg.telemetryDir, passId: cfg.passId, planned: cfg.planned, runTag: cfg.runTag });
const cache = { dir: cfg.cacheDir, passId: cfg.passId };
const idsOf = (html) => [...html.matchAll(/data-ds-page="([^"]*)"/g)].map((m) => m[1]);
const designsOf = (html) => [...new Set([...html.matchAll(/data-site-design="([^"]*)"/g)].map((m) => m[1]))];

async function main() {
  fs.mkdirSync(cfg.out, { recursive: true, mode: 0o700 });
  const all = pick(cfg.group || 'p5all').filter((r) => r.pageId || r.absentPageId);
  // The DEV cluster never receives a logging /search URL: those instances are declared loopback-only (plan 15.6), not silently dropped.
  const loopbackOnly = cfg.cls === 'cluster' ? all.filter((r) => r.logging).map((r) => r.name) : [];
  const routes = all.filter((r) => !loopbackOnly.includes(r.name));
  const classicT = mk(cfg.candidate.base, 'cand');
  const designT = Object.fromEntries(Object.entries(cfg.designs || {}).map(([d, b]) => [d, mk(b.base, d)]));
  const results = [];
  let failures = 0; let cached = 0;
  const check = (route, build, kind, expectDesign, res) => {
    const body = res.body.toString('utf8');
    const ids = idsOf(body);
    const designs = designsOf(body);
    const statusOk = accepts(route).includes(res.status);
    let ok;
    if (kind === 'design' && route.pageId) ok = statusOk && ids.includes(route.pageId) && designs.includes(expectDesign);
    else if (kind === 'design') ok = statusOk && !ids.includes(route.absentPageId) && designs.includes(expectDesign); // E5 (c): 404, frame present, no body id
    else ok = statusOk && ids.length === 0;
    const state = stateFor(route, body, res.status, { strict: kind === 'classic' });
    if (!state.ok) ok = false;
    if (!ok) failures += 1;
    if (res.cached) cached += 1;
    results.push({ route: route.name, path: route.path, build, kind, expectedPageId: kind === 'design' ? route.pageId : null,
      absentPageId: kind === 'design' ? (route.absentPageId ?? null) : null, status: res.status, pageIds: ids, siteDesigns: designs, state, sharedFetch: Boolean(res.cached), ok });
    console.log(`${route.name.padEnd(42)} ${build.padEnd(13)} ${ok ? 'PASS' : 'FAIL'} status:${res.status} ds-page:[${ids.join(',')}] design:[${designs.join(',')}]`
      + (kind === 'design' ? (route.pageId ? ` want:${route.pageId}` : ` want:frame, not ${route.absentPageId}`) : ' want:none')
      + (state.checked ? ` state:${state.ok ? `ok(${state.kind})` : `WRONG ${state.problems.join('; ')}`}` : ''));
  };
  for (const route of routes) {
    check(route, 'classic', 'classic', null, await sharedGet(classicT, route, { cookie }, cache));
    for (const [design, t] of Object.entries(designT)) check(route, design, 'design', design, await sharedGet(t, route, { cookie }, cache));
  }
  const telemetry = { classic: classicT.report(), ...Object.fromEntries(Object.entries(designT).map(([d, t]) => [d, t.report()])) };
  fs.writeFileSync(path.join(cfg.out, 'body-witness.json'), JSON.stringify({ at: new Date().toISOString(), runTag: cfg.runTag, routes: routes.length,
    builds: ['classic', ...Object.keys(designT)], failures, declaredLoopbackOnly: loopbackOnly, sharedFetches: cached, telemetry, results }, null, 2));
  console.log(`body-witness: ${routes.length} routes x ${1 + Object.keys(designT).length} builds, ${failures} failing, ${cached} answered from the shared fetch cache`);
  process.exit(failures ? 1 : 0);
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
