'use strict';
// ISSUE-388 P6 final (19 Dec 2026): tallies the final F-002 runs (final-f002-probe.cjs output) beside the earlier before / injected-v2 numbers.
// usage: node final-f002-analyse.cjs <final-meas-dir> <f002-out-dir>
const fs = require('fs'); const [O, OLD] = process.argv.slice(2);
const sum = (r, f) => r.reduce((n, x) => n + f(x), 0); const rd = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const line = (tag, d, j) => { const r = j.rows; const pages = new Set(r.map((x) => `${x.path}@${x.w}`)).size; const fr = r.filter((x) => x.fails || x.tab.fails || x.stab.fails);
  return `${tag.padEnd(14)} ${d} | regions ${r.length} pages ${pages} | .focus tests ${sum(r, (x) => x.tested)} fails ${sum(r, (x) => x.fails)} (scroll0 ${sum(r, (x) => x.fails0)} / max ${sum(r, (x) => x.failsMax)}) [fixed-bar ${sum(r, (x) => x.fixed || 0)}] | Tab in-region ${sum(r, (x) => x.tab.inRegion)} fails ${sum(r, (x) => x.tab.fails)} [fixed ${sum(r, (x) => x.tab.fixed || 0)}] | Shift+Tab in-region ${sum(r, (x) => x.stab.inRegion)} fails ${sum(r, (x) => x.stab.fails)} [fixed ${sum(r, (x) => x.stab.fixed || 0)}] | failing regions ${fr.length} | console ${j.console.length} | errors ${j.errors.length} | logging ${j.report && j.report.logging} refused ${(j.report && j.report.refused || []).length}`; };
console.log('== FOCUS (run sample: 390 / 834 / 1024; same page list and limits as the 19 Dec F-002 run) ==');
for (const d of ['fr', 'ca', 'sd']) {
  try { console.log(line('before(old)', d, rd(`${OLD}/F-${d}-before.json`))); } catch (e) { console.log('before missing', d); }
  try { console.log(line('inj-v2(old)', d, rd(`${OLD}/F-${d}-injectedv2.json`))); } catch (e) { console.log('v2 missing', d); }
  try { console.log(line('FINAL', d, rd(`${O}/F-${d}.json`))); } catch (e) { console.log('FINAL missing', d); }
}
console.log('\n== FOCUS at 360 (the 390 route sample at 360) ==');
for (const d of ['fr', 'ca', 'sd']) { try { console.log(line('FINAL-360', d, rd(`${O}/F360-${d}.json`))); } catch (e) { console.log('missing', d); } }
console.log('\n== FOCUS large sample (118 pages, 40 regions, 80 focusables, 30 presses) ==');
for (const d of ['fr', 'ca', 'sd']) { try { console.log(line('FINAL-large', d, rd(`${O}/FL-${d}.json`))); } catch (e) { console.log('missing', d); } }
console.log('\n== REMAINING FAILURES (any final focus file) ==');
for (const d of ['fr', 'ca', 'sd']) for (const n of ['F', 'F360', 'FL']) { let j; try { j = rd(`${O}/${n}-${d}.json`); } catch (e) { continue; }
  for (const x of j.rows.filter((q) => q.fails || q.tab.fails || q.stab.fails)) console.log(n, d, x.path.slice(0, 70), `w${x.w}`, x.kind, 'pins', x.pins, 'focus', x.fails, 'tab', x.tab.fails, 'stab', x.stab.fails, JSON.stringify((x.bad[0] || x.tab.bad[0] || x.stab.bad[0] || {}))); }
console.log('\n== REGRESS (controls already clear: scroll must not move) ==');
for (const d of ['fr', 'ca', 'sd']) { let j; try { j = rd(`${O}/R-${d}.json`); } catch (e) { console.log('missing', d); continue; } const r = j.rows; const s = (f) => sum(r, (x) => x[f] || 0);
  console.log(`REGRESS-SCROLL ${d} regions ${r.length} clear-and-visible focus tests ${s('clearTested')} scroll moved ${s('moved')} | within 4px of an edge or pin ${s('gapTested')} moved ${s('gapMoved')} | console ${j.console.length} errors ${j.errors.length}`);
  for (const x of r.filter((q) => q.moved)) console.log('  MOVED', x.path, x.w, x.kind, JSON.stringify(x.examples)); }
console.log('\n== CLICK ==');
for (const d of ['fr', 'ca', 'sd']) { let j; try { j = rd(`${O}/C-${d}.json`); } catch (e) { console.log('missing', d); continue; } const r = j.rows;
  console.log(`CLICK ${d} attempted ${r.length} skipped ${r.filter((x) => x.skipped).length} clicked ${r.filter((x) => !x.skipped).length} navigated ${r.filter((x) => x.navigated).length} final==href ${r.filter((x) => x.hrefMatches).length} scroll moved before mouseup ${r.filter((x) => x.movedBeforeUp).length} errors ${r.filter((x) => x.error).length} console ${j.console.length} | non-matching finals ${r.filter((x) => x.navigated && !x.hrefMatches).map((x) => `${x.href}->${x.finalUrl}`).join(' ; ')}`); }
console.log('\n== FRAMES ==');
for (const d of ['fr', 'ca', 'sd']) for (const n of ['FB', 'FA']) { let j; try { j = rd(`${O}/${n}-${d}.json`); } catch (e) { continue; }
  for (const r of j.rows) console.log(n === 'FB' ? 'BEFORE(fix suppressed)' : 'FINAL', d, r.scheme, r.path, 'press', r.pressed, 'text', JSON.stringify(r.text), 'reach', JSON.stringify(r.reach), 'scrollLeft', r.scrollLeft, 'scrollY', r.scrollY, r.barTop ? `control ${r.controlTop}-${r.controlBottom} bar top ${r.barTop} vh ${r.innerHeight}` : '', r.shot); }
