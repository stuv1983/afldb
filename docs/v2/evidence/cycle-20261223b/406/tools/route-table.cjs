// Stream A: before -> after per route x width (forward + reverse summed) from two a-probe result files of one engine.
// usage: node route-table.cjs <before.json> <after.json>   Cells: wholly covered / partly under chrome / table cell
// clipped, "before -> after"; steps "before/after". Prints a markdown table.
'use strict';
const [bf, af] = process.argv.slice(2);
const b = require(require('node:path').resolve(bf)); const a = require(require('node:path').resolve(af));
const key = (s) => `${s.route}\t${s.width}`;
const sum = (rows) => { const m = new Map(); for (const s of rows) { const k = key(s); const t = m.get(k) ?? { steps: 0, covered: 0, partChrome: 0, partClip: 0 }; for (const f of Object.keys(t)) t[f] += s[f] ?? 0; m.set(k, t); } return m; };
const B = sum(b.summary); const A = sum(a.summary);
const keys = [...new Set([...B.keys(), ...A.keys()])].sort((x, y) => { const [rx, wx] = x.split('\t'); const [ry, wy] = y.split('\t'); return Number(wx) - Number(wy) || rx.localeCompare(ry); });
const z = { steps: 0, covered: 0, partChrome: 0, partClip: 0 };
console.log(`${b.engine} ${b.version}: ${b.label} -> ${a.label} (design ${[...new Set(b.summary.map((s) => s.design))].join(',')} -> ${[...new Set(a.summary.map((s) => s.design))].join(',')})`);
console.log('| route | width | steps | wholly covered | partly under chrome | table cell clipped |');
console.log('|---|---|---|---|---|---|');
for (const k of keys) {
  const [route, width] = k.split('\t'); const x = B.get(k) ?? z; const y = A.get(k) ?? z;
  const c = (f) => (x[f] === y[f] ? `${x[f]}` : `${x[f]} -> ${y[f]}`);
  console.log(`| ${route} | ${width} | ${x.steps}/${y.steps} | ${c('covered')} | ${c('partChrome')} | ${c('partClip')} |`);
}
