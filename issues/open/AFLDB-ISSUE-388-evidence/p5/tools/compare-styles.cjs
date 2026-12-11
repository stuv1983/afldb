// deploy | ISSUE-388 P5 computed style comparison of Classic captures
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P5 (copied 12 Dec 2026 from p4/tools/compare-styles.cjs, itself from P2 and P1a; plan E1 "computed style"). Inputs are the
// capture spec's per-width files (computed-style.<w>.json, computed-style-banner.<w>.json) of the Classic candidate and the
// same-day base build, and the P1.0 baseline computed-style.json. The cand-vs-P1.0 and base-vs-P1.0 comparisons use the baseline's
// keys (the P1.0 captures); the E1 GATE (candVsBase) compares the UNION of every capture key either build has, so the P5, P4, P3 and
// P2 instances are all compared cand-vs-base by their own per-route files (and by html-compare.cjs, normalised HTML).
// Usage: node compare-styles.cjs <baseline computed-style.json> <cand dir> <base dir> <out.json>
// Compares, per capture key (<name>__<w>x<h>__<theme>), all selectors x properties:
//   cand vs P1.0 baseline, base vs P1.0 baseline, cand vs same-day base (union of keys), and banner-on vs banner-off (cand).
const fs = require('node:fs');
const path = require('node:path');

const [baselineFile, candDir, baseDir, out] = process.argv.slice(2);
const baseline = JSON.parse(fs.readFileSync(baselineFile, 'utf8')).captures;
function load(dir, banner) {
  const all = {};
  for (const w of [1440, 834, 390]) {
    const f = path.join(dir, `computed-style${banner ? '-banner' : ''}.${w}.json`);
    if (!fs.existsSync(f)) continue;
    Object.assign(all, JSON.parse(fs.readFileSync(f, 'utf8')).captures);
  }
  return all;
}
function diff(a, b) {
  const out = [];
  if (!a || !b) return [{ missing: !a ? 'left' : 'right' }];
  for (const sel of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[sel]; const y = b[sel];
    if (x === null || y === null || x === undefined || y === undefined) {
      if ((x ?? null) !== (y ?? null)) out.push({ sel, left: x === null ? 'absent' : 'present', right: y === null ? 'absent' : 'present' });
      continue;
    }
    for (const p of new Set([...Object.keys(x), ...Object.keys(y)])) if (x[p] !== y[p]) out.push({ sel, prop: p, left: x[p], right: y[p] });
  }
  return out;
}
function compare(left, right, keys) {
  const res = { compared: 0, equal: 0, differing: {} };
  for (const k of keys) {
    res.compared += 1;
    const d = diff(left[k], right[k]);
    if (d.length === 0) res.equal += 1; else res.differing[k] = d;
  }
  return res;
}
const cand = load(candDir, false);
const base = load(baseDir, false);
const candBanner = load(candDir, true);
const keys = Object.keys(baseline).sort();
const result = {
  keys: keys.length,
  counts: { baseline: keys.length, cand: Object.keys(cand).length, base: Object.keys(base).length, candBanner: Object.keys(candBanner).length },
  candVsP10: compare(cand, baseline, keys),
  baseVsP10: compare(base, baseline, keys),
  // The E1 gate: every capture key either build has (the P1b baseline key set holds only 78 of the P2/P3/P4/P5 route keys; S4a run 2 fix).
  candVsBase: compare(cand, base, [...new Set([...Object.keys(cand), ...Object.keys(base)])].sort()),
  // Informational: the banner is a block above the header; what it changes in the measured elements.
  bannerVsNoBanner: compare(candBanner, cand, Object.keys(candBanner).map((k) => k.replace(/__banner$/, '')).filter((k) => k in cand)
    .map((k) => k)),
};
// bannerVsNoBanner keys: banner files may key captures with a __banner suffix; normalise.
if (Object.keys(candBanner).some((k) => k.endsWith('__banner'))) {
  const nb = {}; for (const [k, v] of Object.entries(candBanner)) nb[k.replace(/__banner$/, '')] = v;
  result.bannerVsNoBanner = compare(nb, cand, Object.keys(nb).filter((k) => k in cand));
}
fs.writeFileSync(out, JSON.stringify(result, null, 2));
for (const name of ['candVsP10', 'baseVsP10', 'candVsBase', 'bannerVsNoBanner']) {
  const r = result[name];
  console.log(`${name}: ${r.equal}/${r.compared} equal${Object.keys(r.differing).length ? `; differing: ${Object.keys(r.differing).slice(0, 8).join(', ')}${Object.keys(r.differing).length > 8 ? ' ...' : ''}` : ''}`);
}
console.log(`counts: ${JSON.stringify(result.counts)}`);
