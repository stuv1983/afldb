// deploy | ISSUE-388 P6 RA-01 page list and audit tally for the shade probe
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P6 RA-01 (19 Dec 2026). Reads the region-audit JSON of one design (before run) and writes (a) the page list for ra01-probe.cjs --mode shade and (b) a flag tally.
// usage: node ra01-pages.cjs <pages-out.json> <audit.json> [<audit2.json> ...]
// Pages: every (path, width, scheme) whose audit row has a region that cut text at scroll 0 (tcut > 0.5) while hidden by 60 px or less, or a weak right cue (cue.r0 < 25) or a TEXTCUT/PADONLY/CUE-R flag;
// (env FLAGGED_ONLY=1 stops here) plus up to 8 paths with a region that fits (fit > 0, widest width) and up to 8 with a region hidden by more than 40 px, each at 1024 and 390, both schemes.
const fs = require('node:fs');
const [outFile, ...ins] = process.argv.slice(2);
const pages = new Map(); const add = (p, w, s) => pages.set(`${p}|${w}|${s}`, { path: p, w, scheme: s }); const fit = new Map(); const wide = new Map();
const tally = {}; const named = [];
for (const f of ins) {
  const d = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const r of d.rows) {
    const flagged = r.regs.some((x) => (x.tcut > 0.5 && x.max <= 60) || (x.cue && x.cue.r0 !== null && x.cue.r0 < 25)) || r.f.some((x) => /^(TEXTCUT|PADONLY|CUE-R)/.test(x));
    if (flagged) add(r.path, r.w, r.scheme);
    for (const x of r.f) { const k = x.split(' ')[0]; tally[k] = (tally[k] || 0) + 1; if (/^(TEXTCUT|PADONLY)/.test(x)) named.push(`${x.split(' ')[0]} ${r.path} w${r.w} ${r.scheme} :: ${x.slice(0, 170)}`); }
    if (r.fit > 0 && r.w >= 1024 && !fit.has(r.path)) fit.set(r.path, r.w);
    if (r.regs.some((x) => x.max > 40) && !wide.has(r.path)) wide.set(r.path, r.w);
  }
}
if (!process.env.FLAGGED_ONLY) for (const [p] of [...fit].slice(0, 8)) for (const s of ['light', 'dark']) add(p, 1440, s);
if (!process.env.FLAGGED_ONLY) for (const [p] of [...wide].slice(0, 8)) for (const s of ['light', 'dark']) { add(p, 1024, s); add(p, 390, s); }
const list = [...pages.values()]; fs.writeFileSync(outFile, JSON.stringify(list));
console.log(`pages ${list.length} (flagged ${list.length - (Math.min(fit.size, 8) * 2 + Math.min(wide.size, 8) * 4)} approx), fit paths ${[...fit.keys()].slice(0, 8).join(' ')}, wide paths ${[...wide.keys()].slice(0, 8).join(' ')}`);
console.log(JSON.stringify(tally)); for (const n of named) console.log(n);
