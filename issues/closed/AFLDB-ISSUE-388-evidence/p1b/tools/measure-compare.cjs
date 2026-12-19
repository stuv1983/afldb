'use strict';
// Compare two measure-fonts.cjs outputs (before = Google-hosted design fonts, after = self-hosted) per design:
// rows by key; resolved-face changes; width changes; counterfactual old-file widths (after run); @font-face inventory.
// Usage: node measure-compare.cjs <before.json> <after.json> <out.json>
const fs = require('node:fs');
const [bf, af, out] = process.argv.slice(2);
const before = JSON.parse(fs.readFileSync(bf, 'utf8'));
const after = JSON.parse(fs.readFileSync(af, 'utf8'));
const pct = (a, b) => (b ? Math.round(((a - b) / b) * 10000) / 100 : null);
const report = { before: bf, after: af, abortedBefore: before.aborted.length, abortedAfter: after.aborted.length, designs: {} };
for (const [design, A] of Object.entries(after.designs)) {
  const B = before.designs[design] || { rows: [], fontRequests: [], fontFaces: [] };
  const bmap = new Map(B.rows.map((r) => [r.key, r]));
  const amap = new Map(A.rows.map((r) => [r.key, r]));
  const matched = [...amap.keys()].filter((k) => bmap.has(k));
  const faceChanges = []; const widthChanges = []; let equal = 0;
  for (const k of matched) {
    const b = bmap.get(k); const a = amap.get(k);
    if (b.text !== a.text) { faceChanges.push({ key: k, note: 'text differs', before: b.text, after: a.text }); continue; }
    if ((b.face || null) !== (a.face || null)) faceChanges.push({ key: k, text: a.text, before: b.face || null, after: a.face || null });
    if (Math.abs(a.width - b.width) > 0.01) widthChanges.push({ key: k, text: a.text, face: a.face, size: a.size, before: b.width, after: a.width, deltaPct: pct(a.width, b.width) });
    else if ((b.face || null) === (a.face || null)) equal++;
  }
  const counterfactual = A.rows.filter((r) => r.oldFile).map((r) => ({ key: r.key, text: r.text, face: r.face, size: r.size, oldFile: r.oldFile,
    after: r.width, old: r.oldWidth, deltaPct: pct(r.width, r.oldWidth), measuredBefore: bmap.has(r.key) ? bmap.get(r.key).width : null }));
  const faceSummary = (rows) => rows.reduce((o, r) => { const k = r.face || '(system / none)'; o[k] = (o[k] || 0) + 1; return o; }, {});
  const designFaces = (faces) => faces.filter((f) => !/Newsreader/.test(f.family)).map((f) => ({ family: f.family, weight: f.weight, style: f.style,
    src: f.src, range: f.unicodeRange ? `${f.unicodeRange.slice(0, 24)}…` : '', fallback: f.sizeAdjust ? `${f.ascent}/${f.descent}/${f.lineGap}/${f.sizeAdjust}` : '' }));
  report.designs[design] = {
    rows: { before: B.rows.length, after: A.rows.length, matched: matched.length, equalFaceAndWidth: equal, onlyAfter: [...amap.keys()].filter((k) => !bmap.has(k)).length },
    faceChanges, widthChanges, counterfactual,
    faceSummary: { before: faceSummary(B.rows), after: faceSummary(A.rows) },
    fontRequests: { before: B.fontRequests, after: A.fontRequests },
    fontFaces: { before: designFaces(B.fontFaces), after: designFaces(A.fontFaces) },
  };
  const r = report.designs[design].rows;
  console.log(`${design}: rows ${r.before}->${r.after} matched ${r.matched} equal ${r.equalFaceAndWidth} faceChanges ${faceChanges.length} widthChanges ${widthChanges.length} counterfactual ${counterfactual.length} onlyAfter ${r.onlyAfter}`);
  for (const w of widthChanges.slice(0, 12)) console.log(`  W ${w.key} "${w.text.slice(0, 30)}" ${w.face} ${w.before} -> ${w.after} (${w.deltaPct}%)`);
  for (const c of counterfactual.slice(0, 12)) console.log(`  C ${c.key} "${c.text.slice(0, 30)}" ${c.face} old ${c.old} -> now ${c.after} (${c.deltaPct}%)`);
  for (const f of faceChanges.slice(0, 8)) console.log(`  F ${f.key} "${(f.text || '').slice(0, 30)}" ${f.before} -> ${f.after}${f.note ? ' ' + f.note : ''}`);
}
fs.writeFileSync(out, JSON.stringify(report, null, 1));
