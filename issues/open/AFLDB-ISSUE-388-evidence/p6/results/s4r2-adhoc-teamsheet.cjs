'use strict';
// S4v R2 (brief 80, host scratch): E9 numbers for aflw-match team sheets per width, from p6-checks.stats-desk.<w>.json of the counted run.
// Usage: node s4r2-teamsheet.cjs <pw-live-p6-sd dir>
const fs = require('fs');
const dir = process.argv[2];
const rows = [];
for (const cw of [1440, 834, 390]) {
  const f = `${dir}/p6-checks.stats-desk.${cw}.json`;
  if (!fs.existsSync(f)) continue;
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const [key, regs] of Object.entries(j.e9)) {
    const [page, rest] = key.split('@');
    if (!/^aflw-match/.test(page)) continue;
    const m = rest.match(/^(\d+)-(light|dark)$/);
    for (const r of regs) {
      if (!/^team-sheet/.test(r.table)) continue;
      for (const s of r.states || []) {
        const id = s.identity || {};
        rows.push({ page, table: r.table, w: Number(m[1]), scheme: m[2], fits: r.fits, sw: r.scrollWidth, cw: r.clientWidth, stop: s.stop, found: id.found, wholly: id.wholly, hit: id.hitInside, sticky: id.sticky, text: id.text, left: id.left, regionLeft: id.regionLeft, regionRight: id.regionRight, pinRight: id.pinRight, contrast: s.edgeContrast ? s.edgeContrast.best : null });
      }
    }
  }
}
const out = { totalReads: rows.length, byWidth: {} };
for (const w of [360, 390, 760, 761, 834, 1440]) {
  const rs = rows.filter((r) => r.w === w);
  if (!rs.length) { out.byWidth[w] = { reads: 0 }; continue; }
  const tables = new Set(rs.map((r) => `${r.page}/${r.table}/${r.scheme}`));
  const overflowTables = new Set(rs.filter((r) => r.fits === false).map((r) => `${r.page}/${r.table}/${r.scheme}`));
  const ov = rs.filter((r) => r.fits === false);
  const nameOk = (r) => typeof r.text === 'string' && /[A-Za-z]/.test(r.text) && !/^\d+$/.test(r.text);
  const stops = {};
  for (const s of ['start', 'mid', 'max']) {
    const x = ov.filter((r) => r.stop === s);
    stops[s] = {
      reads: x.length, nameText: x.filter(nameOk).length, found: x.filter((r) => r.found).length, wholly: x.filter((r) => r.wholly).length,
      hitInside: x.filter((r) => r.hit).length, sticky: x.filter((r) => r.sticky).length,
      leftEqualsRegionLeft: x.filter((r) => r.left === r.regionLeft).length,
      minLeftOffset: x.length ? Math.min(...x.map((r) => r.left - r.regionLeft)) : null, maxLeftOffset: x.length ? Math.max(...x.map((r) => r.left - r.regionLeft)) : null,
      minWindow: x.length ? Math.min(...x.map((r) => r.regionRight - r.pinRight)) : null,
      minContrast: x.filter((r) => r.contrast != null).length ? Math.min(...x.filter((r) => r.contrast != null).map((r) => r.contrast)) : null,
      contrastReads: x.filter((r) => r.contrast != null).length,
    };
  }
  out.byWidth[w] = {
    reads: rs.length, tables: tables.size, overflowingTables: overflowTables.size, fitsTables: tables.size - overflowTables.size,
    failing: rs.filter((r) => r.fits === false && !(r.found && r.wholly && r.hit && r.sticky && nameOk(r))).length,
    nonOverflowIdentityOk: rs.filter((r) => r.fits !== false && r.found && r.wholly && r.hit).length, nonOverflowReads: rs.filter((r) => r.fits !== false).length,
    scrollWidthRange: [Math.min(...rs.map((r) => r.sw)), Math.max(...rs.map((r) => r.sw))], clientWidthRange: [Math.min(...rs.map((r) => r.cw)), Math.max(...rs.map((r) => r.cw))],
    stops,
    sampleNames: [...new Set(rs.map((r) => r.text))].slice(0, 6),
  };
}
console.log(JSON.stringify(out, null, 1));
