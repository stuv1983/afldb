// Stream A (cycle 24 Dec 2026, c24): one before/after row per c-probe file for the README: text pairs below their ratio
// (the inactive sort glyph counted apart), placeholder and field-edge minimums, focus ring minimum, reflow and text-spacing
// pages, hover failures. Native checkboxes and radios are drawn by the browser and are not measured from CSS (excluded).
// usage: node c-table.cjs <probe.json>...
'use strict';
const path = require('node:path');
const fmt = (x) => (x == null ? '-' : x.toFixed(2));
console.log('| Run | Engine | Pages | Text pairs below (excl. sort glyph) | Sort glyph | Placeholder min | Field edge min | Focus ring min (3:1) | Rings < 3:1 | Reflow pages with h-scroll | Spacing clips | Hover below |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const file of process.argv.slice(2)) {
  const d = require(path.resolve(file)); const ps = d.pages;
  let below = 0; let glyph = 0; const belowKeys = new Set();
  for (const p of ps) for (const g of (p.text || [])) {
    if (g.disabled || g.ratio >= g.req) continue;
    if ((g.sample || []).some((x) => /sort-indicator/.test(x.path))) { glyph++; continue; }
    below++; belowKeys.add(`${p.design}/${p.theme}/${g.cat}`);
  }
  const fields = ps.flatMap((p) => (p.fields || []).filter((f) => !f.disabled));
  const ph = fields.filter((f) => f.placeholder && !f.placeholder.unreadable && f.placeholder.ratio > 1.01);
  const phMin = ph.length ? Math.min(...ph.map((f) => f.placeholder.ratio)) : null;
  const edge = fields.filter((f) => f.type !== 'checkbox' && f.type !== 'radio').map((f) => Math.max(f.boundaryVsOutside || 0, f.fillVsOutside || 0));
  const edgeMin = edge.length ? Math.min(...edge) : null;
  const rings = ps.flatMap((p) => (p.focus || []).filter((r) => r.outline && r.outline.vsAdjacent != null && r.outline.width > 0).map((r) => r.outline.vsAdjacent));
  const noRing = ps.reduce((n, p) => n + (p.focus || []).filter((r) => !r.error && !(r.outline && r.outline.width > 0) && !r.boxShadow).length, 0);
  const ringMin = rings.length ? Math.min(...rings) : null;
  const reflow = ps.filter((p) => p.reflow && p.reflow.hScroll).length;
  const spacing = ps.filter((p) => p.spacing && p.spacing.newCount > 0).length;
  const large = (h) => h.size >= 24 || (h.size >= 18.66 && h.wt >= 700);
  const hv = ps.flatMap((p) => (p.hover || []).filter((h) => !h.error && h.ratio != null));
  const hover = hv.filter((h) => h.ratio < (large(h) ? 3 : 4.5)).length;
  console.log(`| ${d.label} | ${d.engine} ${d.version} | ${ps.length} | ${below}${below ? ` (${[...belowKeys].join(', ')})` : ''} | ${glyph} | ${fmt(phMin)} | ${fmt(edgeMin)} | ${fmt(ringMin)} | ${rings.filter((x) => x < 3).length}${noRing ? ` (+${noRing} without an outline)` : ''} | ${reflow} | ${spacing} | ${hover} of ${hv.length} |`);
}
console.log('\nPlaceholder min excludes placeholders deliberately hidden at 1.00:1 (Club Archive header search, V-2).');
