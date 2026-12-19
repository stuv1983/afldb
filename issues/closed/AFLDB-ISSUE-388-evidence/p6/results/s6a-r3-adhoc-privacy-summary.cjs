'use strict';
// S6a R3 summary of the privacy probe json (worker, brief 96): node s6a-r3-adhoc-privacy-summary.cjs <probe.json>
const j = JSON.parse(require('node:fs').readFileSync(process.argv[2], 'utf8'));
for (const r of j.records) {
  const pur = r.cells.map((c) => c.purpose);
  const wrapOk = pur.every((p) => !p.shouldWrap || p.lines > 1);
  const lasts = r.cells.map((c) => c.lasts), cons = r.cells.map((c) => c.consent);
  const widerThanFloor = r.fits ? 'n/a (region fits)' : r.cells.some((c) => ['purpose', 'lasts', 'consent'].some((k) => c[k] && c[k].widerThanFloor));
  const stops = r.stops.map((s) => `${s.stop}@${s.scrollLeft}: sticky ${s.rows.every((x) => x.sticky)} leftEq ${s.rows.every((x) => x.leftEqualsRegion)} wholly ${s.rows.every((x) => x.wholly)} hit(onscreen rows) ${s.rows.filter((x) => x.onScreen).every((x) => x.hitInside)}(${s.rows.filter((x) => x.onScreen).length}/${s.rows.length}) visible ${s.rows.every((x) => x.nameVisible)} win ${Math.min(...s.rows.map((x) => x.window))} pinLines ${s.rows.map((x) => x.lines).join('/')} broken ${s.rows.filter((x) => x.brokenMidWord).map((x) => x.text).join(',') || '-'}`).join(' | ');
  console.log(`${String(r.width).padStart(4)} ${r.scheme.padEnd(5)} design ${r.design} status ${r.status} region ${r.scrollWidth}/${r.clientWidth} fits ${r.fits} table ${r.tableW} (min-width ${r.tableMinWidth}) page ${r.pageScrollWidth}/${r.innerWidth} | purpose w ${pur.map((p) => p.w).join('/')} h ${pur.map((p) => p.h).join('/')} lines ${pur.map((p) => p.lines).join('/')} shouldWrap ${pur.map((p) => p.shouldWrap ? 'Y' : 'n').join('')} wrapOk ${wrapOk} floor ${pur[0].floor} widerThanFloor ${widerThanFloor}`);
  console.log(`       ${stops}`);
}
