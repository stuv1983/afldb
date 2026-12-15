// host scratch (brief 24): E9 identity/pin summary from p6-checks.<design>.<w>.json. Usage: node s4b2-e9sum.cjs <out dir> <design long name> <short fr|sd|ca>
const fs = require('fs'); const [O, long, short] = process.argv.slice(2);
const widths = [1440, 834, 390]; const rows = [];
for (const w of widths) {
  const f = `${O}/pw-live-p6-${short}/p6-checks.${long}.${w}.json`; if (!fs.existsSync(f)) continue;
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const [key, regs] of Object.entries(j.e9)) {
    const [name, rest] = key.split('@'); const m = rest.match(/^(\d+)-(light|dark)$/);
    for (const r of regs) for (const s of (r.states || [])) {
      const id = s.identity || {};
      rows.push({ page: name, table: r.table, w: Number(m[1]), scheme: m[2], fits: r.fits, sw: r.scrollWidth, cw: r.clientWidth, pos: r.position, stop: s.stop, found: id.found, wholly: id.wholly, hit: id.hitInside, sticky: id.sticky, pinRight: id.pinRight, regionLeft: id.regionLeft, regionRight: id.regionRight, text: id.text, contrast: s.edgeContrast && s.edgeContrast.best, fail: r.fits === false && !(id.found && (id.wholly || (id.sticky && id.hitInside))) });
    }
  }
}
const out = { total: rows.length, byWidth: {}, overflowRegionsNotPinned: [], windowMin: {} };
for (const w of [1440, 834, 761, 760, 390, 360]) {
  const rs = rows.filter((r) => r.w === w); if (!rs.length) continue;
  const ov = rs.filter((r) => r.fits === false);
  const tables = new Set(rs.map((r) => `${r.page}/${r.table}`)); const ovt = new Set(ov.map((r) => `${r.page}/${r.table}`));
  const pinned = ov.filter((r) => r.sticky && r.hit); const fail = ov.filter((r) => r.fail);
  const win = ov.filter((r) => r.sticky && r.pinRight != null && r.regionRight != null).map((r) => ({ win: r.regionRight - (r.pinRight + 0), page: r.page, table: r.table, text: r.text, scheme: r.scheme, stop: r.stop })).sort((a, b) => a.win - b.win);
  out.byWidth[w] = { reads: rs.length, regions: tables.size, overflowingRegions: ovt.size, overflowReadsPinnedStickyAndHit: pinned.length, overflowReadsFailing: fail.length, minWindow: win[0] || null, minEdgeContrast: Math.min(...ov.filter((r) => r.contrast != null).map((r) => r.contrast).concat([Infinity])) };
  out.overflowRegionsNotPinned.push(...fail.map((r) => `${r.page} ${r.table} ${r.w} ${r.scheme} ${r.stop} sw ${r.sw} cw ${r.cw} text ${r.text}`));
}
const priv = rows.filter((r) => /privacy/.test(r.page)).map((r) => ({ w: r.w, scheme: r.scheme, stop: r.stop, table: r.table, fits: r.fits, sw: r.sw, cw: r.cw, sticky: r.sticky, wholly: r.wholly, hit: r.hit, pinRight: r.pinRight, regionLeft: r.regionLeft, regionRight: r.regionRight, text: r.text, contrast: r.contrast }));
out.privacy = priv.filter((r) => r.stop === 'max' || r.stop === 'start');
console.log(JSON.stringify(out, null, 1));
