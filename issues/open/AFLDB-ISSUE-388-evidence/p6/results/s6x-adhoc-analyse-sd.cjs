'use strict';
// local analysis of s6x-sd1440 JSON. Usage: node s6x-analyse-sd.cjs <json> [--md <out.md>]
const fs = require('node:fs');
const j = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const md = [];
const out = { routes: j.routes.length, images: j.images, skipped: j.skipped, regionsTotal: 0, overflowing: [], fitting: 0, errors: [], reach: { kbEnd: 0, kbArrow: 0, wheel: 0, shift: 0, kbEndNo: [], kbArrowNo: [], wheelNo: [], shiftNo: [] }, lastCol: { ok: 0, bad: [] }, identity: { checks: 0, bad: [] }, focusable: { ok: 0, bad: [] }, tray: {}, themeBad: [], statusBad: [] };
for (const it of j.routes) {
  if (it.error) { out.errors.push({ name: it.name, scheme: it.scheme, error: it.error }); continue; }
  if (!it.statusOk) out.statusBad.push({ name: it.name, scheme: it.scheme, status: it.status, expect: it.expect }); if (!it.themeOk) out.themeBad.push({ name: it.name, scheme: it.scheme, theme: it.theme });
  for (const r of it.regions) { out.regionsTotal += 1; if (!r.over) out.fitting += 1; }
  const tk = `${it.group}`; out.tray[tk] = out.tray[tk] || { pages: 0, trayPresent: 0, overlapMax: 0, hitTrayMax: 0, trayStatic: 0 };
  for (const p of it.passes || []) {
    if (p.error) { out.errors.push({ name: it.name, scheme: it.scheme, region: p.i, error: p.error }); continue; }
    const key = `${it.name}#${p.i}/${it.scheme}`;
    out.overflowing.push({ route: it.name, scheme: it.scheme, region: p.i, label: p.label, sw: p.sw, cw: p.cw, range: p.range });
    if (p.keyboard.endReached) out.reach.kbEnd += 1; else out.reach.kbEndNo.push(`${key} sl=${p.keyboard.endSl}/${p.range}`);
    if (p.keyboard.arrowReached) out.reach.kbArrow += 1; else out.reach.kbArrowNo.push(`${key} sl=${p.keyboard.arrowSl}/${p.range} presses=${p.keyboard.arrowPresses}`);
    if (p.pointer.wheel && p.pointer.wheel.reached) out.reach.wheel += 1; else out.reach.wheelNo.push(`${key} ${JSON.stringify(p.pointer.wheel || p.pointer)}`);
    if (p.pointer.shiftWheel && p.pointer.shiftWheel.reached) out.reach.shift += 1; else out.reach.shiftNo.push(`${key} ${JSON.stringify(p.pointer.shiftWheel || p.pointer)}`);
    const fo = p.focusable; if (fo.tabindex === '0' && fo.role === 'region' && fo.nameOk && p.keyboard.focused && p.keyboard.focused.active) out.focusable.ok += 1; else out.focusable.bad.push({ key, ...fo, focused: p.keyboard.focused });
    const mx = p.positions.max; const f = mx.first;
    if (f.lastHead && f.lastHead.whole && f.lastCell && f.lastCell.whole) out.lastCol.ok += 1; else out.lastCol.bad.push({ key, lastHead: f.lastHead, lastCell: f.lastCell, sl: f.sl, range: p.range });
    for (const pos of ['start', 'mid', 'max']) for (const row of ['first', 'mid']) { const s = row === 'first' ? p.positions[pos].first : p.positions[pos].mid; if (!s || s.noRow) continue; for (const c of [['id', s.id], ['idHead', s.idHead]]) { if (!c[1]) continue; out.identity.checks += 1; const v = c[1]; if (!(v.whole && !v.textClipped && v.hit === true)) out.identity.bad.push({ key, pos, row, cell: c[0], whole: v.whole, textClipped: v.textClipped, hit: v.hit, hitBy: v.hitBy, inViewport: v.inViewport, sticky: v.sticky, leftInRegion: v.leftInRegion, text: v.text }); } }
  }
  if (it.tray) { const t = out.tray[tk]; t.pages += 1; if (it.tray.present) { t.trayPresent += 1; if (it.tray.position === 'static') t.trayStatic += 1; } for (const p of it.passes || []) if (p.trayVsRegion && p.trayVsRegion.tray) { t.overlapMax = Math.max(t.overlapMax, p.trayVsRegion.overlapArea); t.hitTrayMax = Math.max(t.hitTrayMax, p.trayVsRegion.hitGrid.tray); } }
}
out.overflowCount = out.overflowing.length;
// per route-scheme table (all regions with both numbers)
md.push('| route | scheme | status | regions (i: scrollWidth/clientWidth) | overflowing | tray |', '|---|---|---|---|---|---|');
for (const it of j.routes) md.push(`| ${it.name} | ${it.scheme} | ${it.status} | ${(it.regions || []).map((r) => `${r.i}: ${r.sw}/${r.cw}`).join('; ') || 'none'} | ${(it.regions || []).filter((r) => r.over).map((r) => r.i).join(',') || '-'} | ${it.tray ? (it.tray.present ? 'present' : 'absent') : '-'} |`);
out.mdRoutes = md.join('\n');
const trayOpen = j.routes.filter((it) => it.trayOpen).map((it) => ({ name: it.name, scheme: it.scheme, count: it.trayOpen.tray && it.trayOpen.tray.count, leavesTrayForward: it.trayOpen.tab && it.trayOpen.tab.leavesTrayForward, shiftTabFromFirstInTray: it.trayOpen.shiftTabFromFirst && it.trayOpen.shiftTabFromFirst.inTray, escapeAfterInTray: it.trayOpen.escape && it.trayOpen.escape.after.inTray, escapeRectUnchanged: it.trayOpen.escape && it.trayOpen.escape.trayRectUnchanged, titleClickChanged: it.trayOpen.titleClick && it.trayOpen.titleClick.changed, overlapMax: Math.max(0, ...it.trayOpen.regions.map((r) => r.vs.overlapArea || 0)), hitTrayMax: Math.max(0, ...it.trayOpen.regions.map((r) => (r.vs.hitGrid ? r.vs.hitGrid.tray : 0))), frame: it.trayOpen.frame }));
out.trayOpenSummary = { n: trayOpen.length, leavesAll: trayOpen.every((t) => t.leavesTrayForward), shiftTabOutAll: trayOpen.every((t) => t.shiftTabFromFirstInTray === false), escapeKeepsFocusAll: trayOpen.every((t) => t.escapeAfterInTray === true), escapeUnchangedAll: trayOpen.every((t) => t.escapeRectUnchanged === true), titleClickChangedAny: trayOpen.some((t) => t.titleClickChanged), overlapMax: Math.max(0, ...trayOpen.map((t) => t.overlapMax)), hitTrayMax: Math.max(0, ...trayOpen.map((t) => t.hitTrayMax)), rows: trayOpen };
const o = process.argv.indexOf('--md');
if (o > 0) fs.writeFileSync(process.argv[o + 1], out.mdRoutes + '\n');
const slim = { ...out }; delete slim.mdRoutes; console.log(JSON.stringify(slim, null, 1));
