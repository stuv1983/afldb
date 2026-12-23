// Stream A, amendment A4: base -> fix comparison of a-probe.cjs results (the same probe version on both sides).
// usage: node a5-cmp.cjs <title> <before.json>[,<before2.json>] <after.json>[,<after2.json>] [--remain]
// Prints totals per width x direction (before -> after), the route x width cells that rise (wholly covered, partly under
// chrome, table cell clipped), the pinned-cell (left-only sticky) steps under chrome, and with --remain every after step
// still wholly covered or partly under chrome.
'use strict';
const fs = require('node:fs'); const zlib = require('node:zlib');
const load = (list) => list.split(',').map((f) => JSON.parse((f.endsWith('.gz') ? zlib.gunzipSync(fs.readFileSync(f)) : fs.readFileSync(f)).toString('utf8')));
const [title, bl, al] = process.argv.slice(2); const remain = process.argv.includes('--remain');
const B = load(bl); const A = load(al);
const probes = [...new Set([...B, ...A].map((r) => r.probe ?? 'pre-a4'))];
const engine = [...new Set([...B, ...A].map((r) => `${r.engine} ${r.version}`))].join(' / ');
const consent = [...new Set([...B, ...A].map((r) => r.consent))].join('/');
const summ = (rs) => rs.flatMap((r) => r.summary); const rows = (rs) => rs.flatMap((r) => r.rows);
const F = ['steps', 'covered', 'partChrome', 'partClip', 'centreOff'];
const tot = (s, pick) => { const t = Object.fromEntries(F.map((f) => [f, 0])); for (const x of s.filter(pick)) for (const f of F) t[f] += x[f] ?? 0; return t; };
console.log(`\n### ${title} (${engine}; consent ${consent}; probe ${probes.join(',')}; errors ${[...B, ...A].reduce((n, r) => n + r.errors.length, 0)})`);
console.log('| width dir | steps | wholly covered | partly under chrome | table cell clipped | centre off-screen |');
console.log('|---|---|---|---|---|---|');
const wd = [...new Set(summ(A).map((s) => `${s.width} ${s.dir}`))].sort((x, y) => parseInt(x, 10) - parseInt(y, 10) || x.localeCompare(y));
const all = { b: tot(summ(B), () => true), a: tot(summ(A), () => true) };
for (const k of [...wd, 'total']) {
  const pick = k === 'total' ? () => true : (s) => `${s.width} ${s.dir}` === k;
  const b = tot(summ(B), pick); const a = tot(summ(A), pick);
  console.log(`| ${k} | ${b.steps}/${a.steps} | ${b.covered} -> ${a.covered} | ${b.partChrome} -> ${a.partChrome} | ${b.partClip} -> ${a.partClip} | ${b.centreOff} -> ${a.centreOff} |`);
}
const cell = (s) => `${s.route} ${s.width}`;
const byCell = (rs) => { const m = new Map(); for (const s of summ(rs)) { const t = m.get(cell(s)) ?? { covered: 0, partChrome: 0, partClip: 0 }; t.covered += s.covered; t.partChrome += s.partChrome; t.partClip += s.partClip; m.set(cell(s), t); } return m; };
const bc = byCell(B); const ac = byCell(A); const rises = [];
for (const [k, a] of ac) { const b = bc.get(k) ?? { covered: 0, partChrome: 0, partClip: 0 }; for (const f of ['covered', 'partChrome', 'partClip']) if (a[f] > b[f]) rises.push(`${k} ${f} ${b[f]} -> ${a[f]}`); }
console.log(`- Route x width cells that rise: ${rises.length ? rises.join('; ') : 'none'}`);
const side = (rs) => rows(rs).filter((r) => r.inSideCell && !r.inChrome && (r.partChrome || r.covered)).length;
console.log(`- Pinned-cell (left-only sticky) steps wholly or partly under chrome: ${side(B)} -> ${side(A)}`);
if (remain) {
  const left = rows(A).filter((r) => !r.inChrome && (r.covered || r.partChrome));
  const by = (r) => Object.keys({ ...r.by, ...r.ringBy }).filter((n) => /\((fixed|sticky)\)/.test(n)).join('+') || '-';
  for (const r of left) console.log(`  - ${r.covered ? 'COVERED' : 'part'} ${r.route} ${r.width} ${r.dir} k${r.step} ${r.tag} "${r.text.slice(0, 32)}" top ${r.top} bottom ${r.bottom} (${Math.round(r.bottom - r.top)} px) vis ${r.vis} ring ${r.ringChrome} under ${by(r)}`);
}
