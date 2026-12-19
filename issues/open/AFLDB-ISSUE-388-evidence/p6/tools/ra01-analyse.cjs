// deploy | ISSUE-388 P6 RA-01 tallies of the region-audit and probe JSON files
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P6 RA-01 (19 Dec 2026). Pure reader of the JSON files the audits and probes wrote; no network, no browser.
// usage: node ra01-analyse.cjs audit <audit.json> [--list]      flag counts, regions that cut text or are weak at the start, left-edge/right-edge cue checks
//        node ra01-analyse.cjs shade <probe.json> [--list]       per-region shade/text-cut/edge-column table
//        node ra01-analyse.cjs focus <probe.json> [--list]       focus reach tallies and failures
const fs = require('node:fs');
const [kind, file, ...rest] = process.argv.slice(2); const list = rest.includes('--list');
const d = JSON.parse(fs.readFileSync(file, 'utf8'));
const by = (a, k) => a.reduce((m, x) => { const v = k(x); m[v] = (m[v] || 0) + 1; return m; }, {});
if (kind === 'audit') {
  const c = {}; let regions = 0; const weak = []; let tcutN = 0; let tcutCued = 0; const fitLoads = d.rows.reduce((n, r) => n + r.fit, 0);
  for (const r of d.rows) { for (const f of r.f) { const k = f.split(' ')[0]; c[k] = (c[k] || 0) + 1; } for (const x of r.regs) { regions += 1; if (x.tcut > 0.5) { tcutN += 1; if (x.cue && x.cue.r0 !== null && x.cue.r0 >= 25) tcutCued += 1; } if (x.cue && x.cue.r0 !== null && x.cue.r0 < 25) weak.push({ path: r.path, w: r.w, scheme: r.scheme, kind: x.kind, label: x.label, hidden: x.max, pad: x.pad, tcut: x.tcut, r0: x.cue.r0, l0: x.cue.l0, rMax: x.cue.rMax, lMax: x.cue.lMax, pins: x.pins, cls: x.behind }); } }
  console.log(`loads ${d.rows.length} overflowing regions ${regions} fit regions ${fitLoads} inject ${d.inject}; flags ${JSON.stringify(c)}; regions cutting text at start ${tcutN} (cued r0>=25: ${tcutCued}); weak-at-start regions ${weak.length}`);
  const g = by(weak, (x) => (x.tcut > 0.5 ? 'TEXTCUT' : x.hidden <= x.pad + 2 ? 'PADONLY' : 'CUE-R')); console.log('weak classes', JSON.stringify(g));
  if (list) for (const x of weak) console.log(`${x.tcut > 0.5 ? 'TEXTCUT' : x.hidden <= x.pad + 2 ? 'PADONLY' : 'CUE-R'} ${x.path} w${x.w} ${x.scheme} ${x.kind}${x.label ? ` "${x.label}"` : ''} hidden ${x.hidden} tcut ${x.tcut} r0 ${x.r0}% pins ${x.pins || 0}`);
  const oth = {}; for (const r of d.rows) for (const f of r.f) { const k = f.split(' ')[0]; if (!/^(TEXTCUT|PADONLY|CUE-R)$/.test(k)) { const kk = `${k} ${r.path}`; oth[kk] = (oth[kk] || 0) + 1; } } if (list) for (const [k, v] of Object.entries(oth).slice(0, 0)) console.log(k, v);
} else if (kind === 'shade') {
  const rows = d.rows.filter((r) => r.over !== undefined); const fit = rows.filter((r) => r.over < 2); const ov = rows.filter((r) => r.over >= 2);
  const weakCut = ov.filter((r) => r.tcut > 0.5 && r.r0 < 40); const padonly = ov.filter((r) => r.tcut <= 0.5 && r.over <= r.pad + 2 && r.r0 < 40);
  console.log(`rows ${rows.length} fit ${fit.length} overflow ${ov.length} (hidden>40: ${ov.filter((r) => r.over > 40).length}); text cut with right shade<40: ${weakCut.length}; padding-only with right shade<40: ${padonly.length}; fit with any edge paint: ${fit.filter((r) => r.r0 + r.l0 + r.rMax + r.lMax > 0).length}; overflow l0>0: ${ov.filter((r) => r.l0 > 0).length}; overflow rMax>0: ${ov.filter((r) => r.rMax > 0).length}; overflow with r0 null: ${ov.filter((r) => r.r0 === null).length}`);
  const sum = (k, o) => rows.reduce((n, r) => n + (r[o][k] || 0), 0); console.log(`edge columns, rows clipped (out) / covered (cov): first@0 ${sum('first', 'e0')}/${sum('firstCov', 'e0')}  pinned@max ${sum('pin', 'eMax')}/${sum('pinCov', 'eMax')}  last@max ${sum('last', 'eMax')}/${sum('lastCov', 'eMax')}  over ${rows.reduce((n, r) => n + r.e0.chk + r.eMax.chk, 0)} checks; regions with any: ${rows.filter((r) => r.e0.first || r.e0.firstCov || r.eMax.pin || r.eMax.pinCov || r.eMax.last || r.eMax.lastCov).length}`);
  if (list) for (const r of rows.filter((r) => r.over >= 1 || r.tcut > 0)) console.log(`${r.path} w${r.w} ${r.scheme} ${r.kind}${r.label ? ` "${r.label}"` : ''} win ${r.win} hidden ${r.over} pad ${r.pad} tcut ${r.tcut} r0 ${r.r0} l0 ${r.l0} rMax ${r.rMax} lMax ${r.lMax} pins ${r.pins} f0 ${r.e0.first}/${r.e0.firstCov} pinMax ${r.eMax.pin}/${r.eMax.pinCov} lastMax ${r.eMax.last}/${r.eMax.lastCov} cls ${r.cls} own ${r.own} img ${r.ownImg} striped ${r.striped}`);
} else if (kind === 'focus') {
  const rows = d.rows; const bad = rows.filter((r) => r.fails || r.tab.fails || r.stab.fails);
  console.log(`regions ${rows.length}; focusables ${rows.reduce((n, r) => n + r.focusables, 0)}; .focus() tests ${rows.reduce((n, r) => n + r.tested, 0)} fails ${rows.reduce((n, r) => n + r.fails, 0)} (from scroll 0: ${rows.reduce((n, r) => n + r.fails0, 0)}, from max: ${rows.reduce((n, r) => n + r.failsMax, 0)}); Tab presses in region ${rows.reduce((n, r) => n + r.tab.inRegion, 0)} fails ${rows.reduce((n, r) => n + r.tab.fails, 0)}; Shift+Tab in region ${rows.reduce((n, r) => n + r.stab.inRegion, 0)} fails ${rows.reduce((n, r) => n + r.stab.fails, 0)}; regions with any failure ${bad.length}; with pins ${bad.filter((r) => r.pins > 0).length}; without pins ${bad.filter((r) => !r.pins).length}`);
  const why = {}; for (const r of bad) for (const b of [...r.bad, ...r.tab.bad, ...r.stab.bad]) { const k = b.why.replace(/[\d.]+px/g, 'Npx'); why[k] = (why[k] || 0) + 1; } console.log('reasons (sampled)', JSON.stringify(why));
  const pages = by(bad, (r) => r.path); if (list) for (const [p, n] of Object.entries(pages)) { const r = bad.find((x) => x.path === p); console.log(`${p} regions ${n} e.g. ${r.kind} w${r.w} pins ${r.pins} fails0 ${r.fails0} failsMax ${r.failsMax} tab ${r.tab.fails} stab ${r.stab.fails} ${JSON.stringify((r.bad[0] || r.stab.bad[0] || r.tab.bad[0] || {}).why || '')}`); }
}
