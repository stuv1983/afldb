// deploy | ISSUE-388 P6 RA-01 before/after comparison of two shade-probe JSON files
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P6 RA-01 (19 Dec 2026). Pure reader. usage: node ra01-compare.cjs <before.json> <after.json> [--list]
// Pairs rows by (path, w, scheme, i); reports regions whose shade got worse, still show a weak right shade or text cut, fit tables with paint, and the layout equality (over, tcut).
const fs = require('node:fs'); const [bf, af, ...rest] = process.argv.slice(2); const list = rest.includes('--list');
const B = JSON.parse(fs.readFileSync(bf, 'utf8')).rows; const A = JSON.parse(fs.readFileSync(af, 'utf8')).rows;
const key = (r) => `${r.path}|${r.w}|${r.scheme}|${r.i}`; const am = new Map(A.map((r) => [key(r), r]));
const pairs = []; let missing = 0; for (const b of B) { const a = am.get(key(b)); if (!a) { missing += 1; continue; } pairs.push([b, a]); }
const lay = pairs.filter(([b, a]) => b.over !== a.over || b.tcut !== a.tcut || b.kind !== a.kind); const ov = pairs.filter(([b]) => b.over >= 2); const fit = pairs.filter(([b]) => b.over < 2);
const tag = (b) => `${b.path} w${b.w} ${b.scheme} ${b.kind}${b.label ? ` "${b.label}"` : ''} hid ${b.over} pad ${b.pad} tcut ${b.tcut} pins ${b.pins} cls ${b.cls}`;
const cut = ov.filter(([b]) => b.tcut > 0.5); const padonly = ov.filter(([b]) => b.tcut <= 0.5 && b.over <= b.pad + 2);
const worse = pairs.filter(([b, a]) => a.r0 < b.r0 - 3 || a.l0 > b.l0 + 3 || a.rMax > b.rMax + 3 || a.lMax < b.lMax - 3 && b.over >= 2 && b.pins === 0);
console.log(`pairs ${pairs.length} (missing in after ${missing}); layout differs (over/tcut/kind) ${lay.length}; overflow ${ov.length}, fit ${fit.length}`);
const wb = ov.filter(([b]) => b.r0 < 40); const wa = ov.filter(([, a]) => a.r0 < 40);
console.log(`overflow rows with right shade < 40 at scroll 0: before ${wb.length}, after ${wa.length}; of these text cut (tcut>0.5): before ${wb.filter(([b]) => b.tcut > 0.5).length}, after ${wa.filter(([b]) => b.tcut > 0.5).length}; padding only: before ${wb.filter(([b]) => b.tcut <= 0.5 && b.over <= b.pad + 2).length}, after ${wa.filter(([b]) => b.tcut <= 0.5 && b.over <= b.pad + 2).length}`);
console.log(`text-cutting overflow rows ${cut.length}: lowest r0 before ${Math.min(...cut.map(([b]) => b.r0))}, after ${Math.min(...cut.map(([, a]) => a.r0))}; padding-only rows ${padonly.length}`);
console.log(`fit rows with any edge paint: before ${fit.filter(([b]) => b.r0 + b.l0 + b.rMax + b.lMax > 0).length}, after ${fit.filter(([, a]) => a.r0 + a.l0 + a.rMax + a.lMax > 0).length}`);
console.log(`overflow rows: l0>0 before ${ov.filter(([b]) => b.l0 > 0).length} after ${ov.filter(([, a]) => a.l0 > 0).length}; rMax>0 before ${ov.filter(([b]) => b.rMax > 0).length} after ${ov.filter(([, a]) => a.rMax > 0).length}; pinned regions lMax>0 after ${ov.filter(([, a]) => a.pins > 0 && a.lMax > 0).length}; unpinned lMax<40 before ${ov.filter(([b]) => b.pins === 0 && b.lMax < 40).length} after ${ov.filter(([, a]) => a.pins === 0 && a.lMax < 40).length}`);
const hid = ov.filter(([b]) => b.over > 40 && b.r0 < 40); console.log(`hidden > 40 px but right shade < 40 (before): ${hid.length}, after: ${hid.filter(([, a]) => a.r0 < 40).length}`);
console.log(`worse after (r0 down >3, l0 up >3, rMax up >3, lMax down >3 unpinned): ${worse.length}`); for (const [b, a] of worse) console.log(`  WORSE ${tag(b)} r0 ${b.r0}->${a.r0} l0 ${b.l0}->${a.l0} rMax ${b.rMax}->${a.rMax} lMax ${b.lMax}->${a.lMax}`);
const still = ov.filter(([, a]) => a.r0 < 40); console.log(`still weak after (${still.length}):`); for (const [b, a] of still) console.log(`  ${b.tcut > 0.5 ? 'TEXTCUT' : b.over <= b.pad + 2 ? 'PADONLY' : 'weak'} ${tag(b)} r0 ${b.r0}->${a.r0} l0 ${b.l0}->${a.l0} rMax ${b.rMax}->${a.rMax} lMax ${b.lMax}->${a.lMax} ownImg ${b.ownImg}`);
if (list) { console.log('before weak (<40):'); for (const [b, a] of wb) console.log(`  ${b.tcut > 0.5 ? 'TEXTCUT' : b.over <= b.pad + 2 ? 'PADONLY' : 'weak'} ${tag(b)} r0 ${b.r0}->${a.r0} l0 ${b.l0}->${a.l0} rMax ${b.rMax}->${a.rMax} lMax ${b.lMax}->${a.lMax}`); console.log('fit rows (first 12):'); for (const [b, a] of fit.slice(0, 12)) console.log(`  ${tag(b)} paint before ${b.r0},${b.l0},${b.rMax},${b.lMax} after ${a.r0},${a.l0},${a.rMax},${a.lMax}`); }
const small = ov.filter(([b]) => b.over <= 40 && b.over >= 2); console.log(`overflow rows hidden 2-40 px: ${small.length}; shade before min ${Math.min(...small.map(([b]) => b.r0))}, after min ${Math.min(...small.map(([, a]) => a.r0))}`);
