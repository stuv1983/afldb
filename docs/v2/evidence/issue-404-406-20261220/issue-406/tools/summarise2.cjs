// usage: node summarise.cjs tab <file.json>... | shots <base.json> <cand.json> | anchors <base.json> <cand.json> | pointer <file.json>
'use strict';
const fs = require('node:fs'); const [mode, ...files] = process.argv.slice(2); const load = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
if (mode === 'tab') {
  for (const f of files) {
    const d = load(f); console.log(`== ${f} (${d.engine} ${d.version}) rows ${d.rows.length} errors ${d.errors.length}`);
    const byW = {}; for (const r of d.rows) { const k = r.w; byW[k] = byW[k] || { n: 0, steps: 0, fwdChrome: 0, revChrome: 0, fwdPin: 0, revPin: 0, fwdAny: 0, revAny: 0, off: 0, routes: new Set() };
      const b = byW[k]; b.n += 1; for (const [dir, key] of [['fwd', 'fwd'], ['rev', 'rev']]) { const v = r[dir]; if (!v) continue; b.steps += v.steps; b[key + 'Chrome'] += v.chrome || 0; b[key + 'Pin'] += v.pin || 0; b[key + 'Any'] += v.full + v.partial; b.off += v.offscreen; if ((v.chrome || 0) + (v.pin || 0) > 0) b.routes.add(r.route); } }
    for (const w of Object.keys(byW).sort((a, b) => a - b)) { const b = byW[w]; console.log(`  w${w}: pages ${b.n} steps ${b.steps} | chrome-obscured fwd ${b.fwdChrome} rev ${b.revChrome} | pinned-cell fwd ${b.fwdPin} rev ${b.revPin} | any-covered fwd ${b.fwdAny} rev ${b.revAny} | offscreen ${b.off} | routes: ${[...b.routes].join(',')}`); }
    const st = d.rows.filter((r) => r.status !== 200).map((r) => `${r.route}:${r.status}`); const uniq = [...new Set(st)]; if (uniq.length) console.log('  non-200:', uniq.join(' '));
    if (d.errors.length) console.log('  errors:', JSON.stringify(d.errors.slice(0, 3)));
  }
} else if (mode === 'shots') {
  const [a, b] = files.map(load); const key = (r) => `${r.route}|${r.w}|${r.scheme}`; const m = new Map(a.rows.map((r) => [key(r), r.sha])); let same = 0; const diff = [];
  for (const r of b.rows) { if (!m.has(key(r))) { diff.push(key(r) + ' (no base)'); continue; } if (m.get(key(r)) === r.sha) same += 1; else diff.push(key(r)); }
  console.log(`shots: base ${a.rows.length} cand ${b.rows.length} identical ${same} different ${diff.length}`); if (diff.length) console.log('  different:', diff.join(', '));
} else if (mode === 'anchors') {
  const [a, b] = files.map(load); const key = (r) => `${r.route}|${r.w}`; const m = new Map(a.rows.map((r) => [key(r), [...(r.anchors || []), ...(r.hashes || [])]]));
  for (const r of b.rows) { const base = m.get(key(r)) || []; for (const x of [...(r.anchors || []), ...(r.hashes || [])]) { const y = base.find((q) => q.h === x.h); console.log(`${r.route} w${r.w} ${x.h}: base top ${y ? y.targetTop : '?'} (y ${y ? y.y : '?'}) cand top ${x.targetTop} (y ${x.y})${y && y.targetTop === x.targetTop ? '' : '  <-- differs'}`); } }
} else if (mode === 'pcmp') {
  const [a, b] = files.map(load); const key = (r) => `${r.route}|${r.w}`; const m = new Map(a.rows.map((r) => [key(r), r])); let n = 0; let wheelEq = 0; let clickEq = 0; let touchDiff = 0; let sbEq = 0; const touchMax = []; const bad = [];
  for (const r of b.rows) { const x = m.get(key(r)); if (!x) continue; n += 1; if (x.wheelY === r.wheelY) wheelEq += 1; else bad.push(`wheel ${key(r)} ${x.wheelY}->${r.wheelY}`); if (x.clickDelta === r.clickDelta) clickEq += 1; else bad.push(`click ${key(r)} ${x.clickDelta}->${r.clickDelta}`); if (r.reduced && x.reduced && r.reduced.sb === x.reduced.sb && r.reduced.sb === 'auto') sbEq += 1; touchMax.push(Math.abs(x.touchY - r.touchY)); if (Math.abs(x.touchY - 300) > 80 || Math.abs(r.touchY - 300) > 80) bad.push(`touch ${key(r)} ${x.touchY}->${r.touchY}`); }
  console.log(`pointer: ${n} pages | wheel equal ${wheelEq} | click-scroll delta equal ${clickEq} | scroll-behavior auto both ${sbEq} | max touch difference ${Math.max(...touchMax)}px (fling noise, base-vs-base up to ~55)`); if (bad.length) console.log('  notes:', bad.join('; '));
} else if (mode === 'pincmp') {
  const [a, b] = files.map(load); const key = (r, g) => `${r.route}|${r.w}|${g.i}`; const m = new Map(); for (const r of a.rows) for (const g of r.regions) m.set(key(r, g), g);
  let regions = 0; let xEq = 0; let steps = 0; let baseFull = 0; let candFull = 0; let basePart = 0; let candPart = 0; let pinsRegions = 0; const diffs = [];
  for (const r of b.rows) for (const g of r.regions) { const x = m.get(key(r, g)); if (!x) continue; regions += 1; steps += g.steps; if (g.pins) pinsRegions += 1; if (x.xMoves === g.xMoves) xEq += 1; else diffs.push(`${key(r, g)} xMoves ${x.xMoves}->${g.xMoves}`); baseFull += x.full; candFull += g.full; basePart += x.partial; candPart += g.partial; }
  console.log(`pinned/regions: ${regions} regions (${pinsRegions} with a sticky column), ${steps} Tab steps | horizontal scroll moves identical base vs cand in ${xEq}/${regions} | covered fully base ${baseFull} cand ${candFull} | partly base ${basePart} cand ${candPart}${diffs.length ? ' | DIFFS ' + diffs.join('; ') : ''}`);
} else if (mode === 'nested') {
  for (const f of files) { const d = load(f); console.log(`== ${f} errors ${d.errors.length}`); for (const r of d.rows) console.log(`  ${r.route} w${r.w} expand ${r.hasExpand} more ${r.hasMore}: ${(r.nested || []).map((n) => `${n.label} steps ${n.steps} fullyCovered ${n.full} partlyCovered ${n.partial} pageMoved ${n.winMoved}`).join(' | ')}`); }
} else if (mode === 'pointer') {
  for (const f of files) { const d = load(f); console.log(`== ${f}`); for (const r of d.rows) console.log(`  ${r.route} w${r.w}: wheel ${r.wheelY} touch ${r.touchY} click ${r.clickDelta} scroll-behavior ${r.reduced && r.reduced.sb} padding ${r.reduced && r.reduced.sp}`); }
}
