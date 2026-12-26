// Failures only from c-probe.cjs output: enabled text under its requirement (the sort arrow is a symbol: 3:1), focus rings
// under 3:1, regions no Tab stop reaches, page overflow at each reflow width, text-spacing loss. usage: node c-fails.cjs <file...>
'use strict';
const uniq = (l) => [...new Set(l)];
for (const f of process.argv.slice(2)) {
  const d = JSON.parse(require('node:fs').readFileSync(f, 'utf8')); console.log(`# ${d.label} ${d.engine} ${d.version} pages ${d.pages.length} errors ${d.errors.length}`);
  const g = new Map(); const add = (k, w) => { if (!g.has(k)) g.set(k, []); g.get(k).push(w); };
  for (const p of d.pages) {
    const w = `${p.route}@${p.width}${(p.theme || '')[0]}`;
    for (const t of p.text || []) { const s = t.sample[0] || {}; const req = /sort-indicator/.test(s.path || '') ? 3 : t.req; if (!t.disabled && t.ratio < req) add(`text ${t.ratio} < ${req} ${s.path} "${s.text}"`, w); }
    for (const t of p.focus || []) { const o = t.outline; const v = o ? Math.max(o.vsAdjacent || 0, o.offset < 0 ? o.vsOwn || 0 : 0) : 0; if (!(t.boxShadow && t.boxShadow !== 'none') && v < 3) add(`focus ring ${v} ${t.path}`, w); }
    for (const t of p.fields || []) if (!t.disabled && t.boundaryVsOutside !== null && Math.max(t.boundaryVsOutside || 0, t.fillVsOutside || 0) < 3) add(`field edge ${t.boundaryVsOutside} ${t.path}`, w);
    for (const s of p.scrollers || []) if (s.sw > s.cw + 1 && !s.focusableInside && s.tabindex === null) add(`scroller without a Tab stop ${s.path}`, w);
    if (p.reflow && p.reflow.hScroll) add(`page scrolls sideways at ${p.reflow.vw}`, w);
    if (p.spacing && p.spacing.newCount) add(`text spacing clips ${JSON.stringify(p.spacing.newClips[0]).slice(0, 120)}`, w);
  }
  for (const [k, v] of g) console.log(`${v.length}x ${k} [${uniq(v).slice(0, 4).join(' ')}]`);
}
