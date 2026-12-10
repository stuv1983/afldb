'use strict';
// ISSUE-388 P1b E3: staff screens while a design preview is active, and the anonymous staff-frame routes on the
// env-unready design builds, compared with the same-day Classic base captures.
// Usage: node compare-staff-styles.cjs <base classic dir> <preview dir> <live dir> <out.json>
//   base classic dir: computed-style.<w>.json from the Classic capture of the base build
//   preview dir:      computed-style.preview.<design>.<w>.json (/admin, /admin/settings, signed in, preview on)
//   live dir:         holds pw-live-<fr|sd|ca>/computed-style.live.<design>.<w>.json (/admin/login, /beta, anonymous)
// Compared labels are those both capture modes record: html, body, first h1, first table header, first table cell.
// Declared, excluded: html/body `height` in preview (the preview banner is a block above the staff header), and
// the consent state (live captures leave consent unanswered; Classic captures decline it) only through html/body
// height. `.site-design` must be absent on every staff capture. Any other difference is reported.
const fs = require('node:fs');
const path = require('node:path');

const [baseDir, previewDir, liveDir, out] = process.argv.slice(2);
const DESIGNS = { fr: 'footy-record', sd: 'stats-desk', ca: 'club-archive' };
const WIDTHS = [1440, 834, 390];
const LABELS = ['html', 'body', 'first h1', 'first table header', 'first table cell'];
const HEIGHT_EXEMPT = new Set(['html', 'body']);
const read = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).captures : null);

function compare(left, right, exemptHeight) {
  const diffs = [];
  for (const label of LABELS) {
    const a = left[label]; const b = right[label];
    if ((a ?? null) === null || (b ?? null) === null) {
      if ((a ?? null) !== (b ?? null)) diffs.push({ label, presence: { candidate: a ? 'present' : 'absent', base: b ? 'present' : 'absent' } });
      continue;
    }
    for (const prop of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (exemptHeight && HEIGHT_EXEMPT.has(label) && prop === 'height') continue;
      if (a[prop] !== b[prop]) diffs.push({ label, prop, candidate: a[prop], base: b[prop] });
    }
  }
  return diffs;
}

const result = { preview: {}, live: {}, totals: { compared: 0, equal: 0, wrapperPresent: 0, missing: 0 } };
function tally(bucket, key, cand, base, exemptHeight) {
  result.totals.compared += 1;
  if (!cand || !base) { result.totals.missing += 1; bucket[key] = { missing: !cand ? 'candidate' : 'base' }; return; }
  if (cand['.site-design']) result.totals.wrapperPresent += 1;
  const d = compare(cand, base, exemptHeight);
  if (d.length === 0 && !cand['.site-design']) result.totals.equal += 1;
  bucket[key] = { equal: d.length === 0, wrapper: Boolean(cand['.site-design']), differences: d };
}

for (const w of WIDTHS) {
  const base = read(path.join(baseDir, `computed-style.${w}.json`));
  for (const [short, design] of Object.entries(DESIGNS)) {
    const prev = read(path.join(previewDir, `computed-style.preview.${design}.${w}.json`));
    const live = read(path.join(liveDir, `pw-live-${short}`, `computed-style.live.${design}.${w}.json`));
    for (const key of Object.keys(base || {})) {
      const name = key.split('__')[0];
      if (['admin', 'admin-settings'].includes(name) && prev) tally(result.preview, `${design} ${key}`, prev[key], base[key], true);
      if (['admin-login', 'beta'].includes(name) && live) tally(result.live, `${design} ${key}`, live[key], base[key], true);
    }
  }
}
fs.writeFileSync(out, JSON.stringify(result, null, 2));
const bad = (b) => Object.entries(b).filter(([, v]) => !v.equal || v.wrapper || v.missing).map(([k]) => k);
console.log(`compared ${result.totals.compared}; equal ${result.totals.equal}; wrapper present ${result.totals.wrapperPresent}; missing ${result.totals.missing}`);
console.log(`preview staff differing: ${bad(result.preview).join(', ') || 'none'}`);
console.log(`live staff-frame differing: ${bad(result.live).join(', ') || 'none'}`);
