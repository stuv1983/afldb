'use strict';
// E7 items 4-5 analysis (S6a, 12 Dec 2026): the DEV cluster seo-compare run (Classic, class cluster) against the kept Classic candidate's run
// (class loopback), both over group all-nolog, same routes. Compares status, Location, titles, canonical, robots, h1 and JSON-LD per route.
const fs = require('node:fs');
const [devF, candF] = process.argv.slice(2);
const dev = JSON.parse(fs.readFileSync(devF, 'utf8')); const cand = JSON.parse(fs.readFileSync(candF, 'utf8'));
const byName = (j) => Object.fromEntries(j.results.map((r) => [r.route, r]));
const d = byName(dev); const c = byName(cand);
const names = [...new Set([...Object.keys(d), ...Object.keys(c)])];
const FIELDS = ['status', 'location', 'titles', 'canonical', 'robots', 'h1', 'jsonLd'];
let equal = 0, different = 0, missing = 0, declaredFail = 0;
for (const n of names) {
  if (!d[n] || !c[n]) { missing += 1; console.log(`${n.padEnd(42)} MISSING on ${d[n] ? 'cand' : 'dev'}`); continue; }
  if (!d[n].ok || !c[n].ok) declaredFail += 1;
  const bad = FIELDS.filter((f) => JSON.stringify(d[n].classic[f]) !== JSON.stringify(c[n].classic[f]));
  if (bad.length) { different += 1; console.log(`${n.padEnd(42)} DIFFERENT ${bad.join(',')} dev:${d[n].classic.status} cand:${c[n].classic.status}`); } else equal += 1;
}
console.log(`dev-vs-cand: ${names.length} routes, ${equal} equal, ${different} different, ${missing} missing, ${declaredFail} with a declared/state failure on either side; dev failures ${dev.failures}, cand failures ${cand.failures}; dev declaredLoopbackOnly ${dev.declaredLoopbackOnly.length}, cand declaredLoopbackOnly ${cand.declaredLoopbackOnly.length}`);
process.exit(different || missing || declaredFail ? 1 : 0);
