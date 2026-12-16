'use strict';
// S6a R4 summary of the privacy probe json (worker, brief 108): node s6a-r4-adhoc-privacy-summary.cjs <probe.json>
const j = JSON.parse(require('node:fs').readFileSync(process.argv[2], 'utf8'));
let bad = 0;
for (const r of j.records) {
  const pur = r.cells.map((c) => c.purpose);
  const wrapOk = pur.every((p) => !p.shouldWrap || p.lines > 1);
  const widerThanFloor = r.fits ? 'n/a (region fits)' : r.cells.some((c) => ['purpose', 'lasts', 'consent'].some((k) => c[k] && c[k].widerThanFloor));
  const stops = r.stops.map((s) => {
    const rows = s.rows; const pinW = rows.map((x) => x.w).join('/');
    const ident = rows.filter((x) => x.oneIdentifier).every((x) => x.oneIdentifierOnOneLine);
    const split = rows.filter((x) => x.splitWords.length).map((x) => `${x.text}[${x.splitWords.join(',')}]`).join(',') || '-';
    if (!ident || split !== '-') bad++;
    return `${s.stop}@${s.scrollLeft}: pinW ${pinW} identOneLine ${ident} splitWords ${split} sticky ${rows.every((x) => x.sticky)} leftEq ${rows.every((x) => x.leftEqualsRegion)} wholly ${rows.every((x) => x.wholly)} hit ${rows.filter((x) => x.onScreen).every((x) => x.hitInside)}(${rows.filter((x) => x.onScreen).length}/${rows.length}) visible ${rows.every((x) => x.nameVisible)} win ${Math.min(...rows.map((x) => x.window))} pinLines ${rows.map((x) => x.lines).join('/')}`;
  }).join(' | ');
  console.log(`${String(r.width).padStart(4)} ${r.scheme.padEnd(5)} status ${r.status} region ${r.scrollWidth}/${r.clientWidth} fits ${r.fits} table ${r.tableW} (min-width ${r.tableMinWidth}) page ${r.pageScrollWidth}/${r.innerWidth} | purpose w ${pur.map((p) => p.w).join('/')} h ${pur.map((p) => p.h).join('/')} lines ${pur.map((p) => p.lines).join('/')} shouldWrap ${pur.map((p) => p.shouldWrap ? 'Y' : 'n').join('')} wrapOk ${wrapOk} floor ${pur[0].floor} widerThanFloor ${widerThanFloor}`);
  console.log(`       ${stops}`);
}
console.log(`SUMMARY records ${j.records.length} notes ${j.notes.length} stops-with-word-split-or-identifier-break ${bad}`);
