'use strict';
// ISSUE-388 P6 final (19 Dec 2026): row-by-row difference of the real final build (no injection) from the injected pass of the same code (RA-01, 19 Dec).
// Layout fields must be equal; shade values (0-255) may differ by at most TOL (2 renders of the same page differ by a few levels of sub-pixel antialiasing);
// anything over TOL, and every layout, flag or edge-column difference, is listed.
// usage: node final-ra01-diff.cjs <audit|shade> <injected.json> <final.json> [--list]
const fs = require('fs'); const [kind, ia, fa, ...rest] = process.argv.slice(2); const list = rest.includes('--list'); const TOL = 3;
const I = JSON.parse(fs.readFileSync(ia, 'utf8')).rows; const F = JSON.parse(fs.readFileSync(fa, 'utf8')).rows;
if (kind === 'audit') {
  const key = (r) => `${r.path}|${r.w}|${r.scheme}`; const fm = new Map(F.map((r) => [key(r), r]));
  const norm = (r) => JSON.stringify({ s: r.status, f: [...(r.f || [])].sort(), fit: r.fit, cutN: r.cutN, regs: (r.regs || []).map((g) => ({ i: g.i, kind: g.kind, win: g.win, max: g.max, pins: g.pins, tcut: g.tcut, right: g.right, at: g.at, shared: g.shared, clear: g.clear, lastReach: g.lastReach })) });
  let same = 0, diff = 0, miss = 0, jitter = 0, over = 0, maxd = 0; const ex = [];
  for (const a of I) { const b = fm.get(key(a)); if (!b) { miss += 1; continue; } if (norm(a) === norm(b)) same += 1; else { diff += 1; if (ex.length < 12) ex.push([key(a), norm(a), norm(b)]); }
    let rowJit = false; for (const [i, g] of (a.regs || []).entries()) { const h = (b.regs || [])[i]; if (!h) continue; for (const f of ['r0', 'rMax', 'l0', 'lMax']) { const d = Math.abs(((g.cue || {})[f] || 0) - ((h.cue || {})[f] || 0)); if (d > 0) rowJit = true; if (d > maxd) maxd = d; if (d > TOL) over += 1; } } if (rowJit) jitter += 1; }
  const flags = (rows) => { const c = {}; for (const r of rows) for (const f of r.f || []) { const n = typeof f === 'string' ? f.split(' ')[0] : (f.k || f.kind || f.t || JSON.stringify(f).slice(0, 20)); c[n] = (c[n] || 0) + 1; } return c; };
  console.log(`AUDIT rows injected ${I.length} final ${F.length} | rows equal in status, flags, fit, cut count and region layout ${same}, differing ${diff}, missing in final ${miss} | rows whose cue levels differ by 1+ ${jitter}, region cue values differing by more than ${TOL}: ${over} (largest ${maxd} of 255)`);
  console.log('flags injected', JSON.stringify(flags(I)), 'final', JSON.stringify(flags(F)));
  if (list || diff) for (const [k, a, b] of ex) console.log('  DIFF', k, '\n    inj  ', a.slice(0, 600), '\n    final', b.slice(0, 600));
} else {
  const key = (r) => `${r.path}|${r.w}|${r.scheme}|${r.i}`; const fm = new Map(F.map((r) => [key(r), r]));
  const exact = ['over', 'tcut', 'pad', 'pins', 'win', 'rows', 'kind', 'ownImg']; const lev = ['r0', 'l0', 'rMax', 'lMax', 'rMid', 'lMid'];
  let same = 0, layoutDiff = 0, miss = 0, jitter = 0, over = 0, maxd = 0, edgeDiff = 0; const ex = [];
  for (const a of I) { const b = fm.get(key(a)); if (!b) { miss += 1; continue; } const d = exact.filter((f) => a[f] !== b[f]); let lvl = false;
    for (const f of lev) { const x = Math.abs((a[f] || 0) - (b[f] || 0)); if (x > 0) lvl = true; if (x > maxd) maxd = x; if (x > TOL) { d.push(`${f} ${a[f]}->${b[f]}`); over += 1; } }
    const eb = JSON.stringify([a.e0, a.eMax]) !== JSON.stringify([b.e0, b.eMax]); if (eb) { d.push('edgeCols'); edgeDiff += 1; }
    if (exact.some((f) => a[f] !== b[f])) layoutDiff += 1; if (lvl) jitter += 1; if (!d.length) same += 1; else if (ex.length < 14) ex.push(`${key(a)} ${a.kind} :: ${d.join(', ')}`); }
  console.log(`SHADE rows injected ${I.length} final ${F.length} | missing in final ${miss} | layout/text-cut differing rows ${layoutDiff} | edge-column differing rows ${edgeDiff} | rows with any shade level differing ${jitter} (largest ${maxd} of 255), shade values differing by more than ${TOL}: ${over} | rows fully within tolerance ${same}`);
  for (const e of ex) console.log('  DIFF', e);
}
