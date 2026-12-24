// Stream A (c24): summarise c-probe.cjs JSON files into the measured tables (markdown on stdout).
// usage: node c-summ.cjs <out.md> <probe.json> [...]
'use strict';
const fs = require('node:fs'); const zlib = require('node:zlib');
const [outMd, ...files] = process.argv.slice(2);
const load = (f) => JSON.parse(f.endsWith('.gz') ? zlib.gunzipSync(fs.readFileSync(f)).toString() : fs.readFileSync(f, 'utf8'));
const L = [];
const pf = (ok) => (ok ? 'pass' : '**FAIL**');
for (const f of files) {
  const d = load(f);
  L.push(`## ${d.label} (${d.engine} ${d.version}, probe ${d.probe}, consent ${d.consent})`, '');
  L.push(`Routes: ${(d.routes || []).join(', ')}. Errors: ${d.errors.length}${d.errors.length ? ` (${d.errors.map((e) => `${e.route} ${e.width} ${e.theme}: ${e.error.slice(0, 80)}`).join('; ')})` : ''}.`, '');
  const by = new Map();
  for (const p of d.pages) { const k = `${p.design}|${p.theme}`; if (!by.has(k)) by.set(k, []); by.get(k).push(p); }
  for (const [k, ps] of by) {
    const [design, theme] = k.split('|');
    L.push(`### ${design}, ${theme} (${ps.length} pages; widths ${[...new Set(ps.map((p) => p.width))].join('/')})`, '');
    // text by category: worst pair per category (not disabled, not over an image)
    const groups = ps.flatMap((p) => (p.text || []).map((g) => ({ ...g, route: p.route, width: p.width })));
    const cats = [...new Set(groups.map((g) => g.cat))].sort();
    L.push('| Category | Text pairs | Worst fg on bg (tokens) | Ratio | Required | Result | Example |', '|---|---|---|---|---|---|---|');
    for (const c of cats) {
      const gs = groups.filter((g) => g.cat === c && !g.disabled && !g.img);
      if (!gs.length) continue;
      const pairs = new Set(gs.map((g) => `${g.fg}/${g.bg}/${g.large}`));
      const w = gs.reduce((a, b) => (b.ratio / b.req < a.ratio / a.req ? b : a));
      L.push(`| ${c} | ${pairs.size} | ${w.fg} on ${w.bg}${w.tokens.length ? ` (${w.tokens.slice(0, 2).join(', ')})` : ''}${w.alpha < 1 ? ` alpha ${w.alpha}` : ''} | ${w.ratio.toFixed(2)} | ${w.req} | ${pf(w.ratio >= w.req)} | ${w.route} @${w.width}: \`${w.sample[0].path}\` "${w.sample[0].text.replace(/\|/g, '/')}" |`);
    }
    const fails = groups.filter((g) => !g.disabled && !g.img && g.ratio < g.req);
    const failPairs = new Map(); for (const g of fails) { const kk = `${g.cat}|${g.fg}|${g.bg}|${g.large}`; const m = failPairs.get(kk); if (!m || g.ratio < m.ratio) failPairs.set(kk, { ...g, routes: new Set([...(m ? m.routes : []), `${g.route}@${g.width}`]) }); else m.routes.add(`${g.route}@${g.width}`); }
    if (failPairs.size) {
      L.push('', 'Failing text pairs:', '');
      for (const g of [...failPairs.values()].sort((a, b) => a.ratio - b.ratio)) L.push(`- ${g.cat}: ${g.fg} (${g.fgRaw}${g.alpha < 1 ? `, alpha ${g.alpha}` : ''}) on ${g.bg}, ${g.ratio.toFixed(2)} < ${g.req}, sizes ${g.sizes.join('/')}; ${[...g.routes].slice(0, 6).join(', ')}; \`${g.sample.map((s) => `${s.path} "${s.text}"`).join('`; `')}\``);
    }
    const dis = groups.filter((g) => g.disabled && g.ratio < g.req);
    if (dis.length) L.push('', `Disabled controls below 4.5:1 (exempt, WCAG 1.4.3 "inactive user interface component"): ${[...new Set(dis.map((g) => `${g.fg} on ${g.bg} ${g.ratio.toFixed(2)} \`${g.sample[0].path}\``))].slice(0, 6).join('; ')}`);
    const img = groups.filter((g) => g.img);
    if (img.length) {
      L.push('', `Text with a background image or gradient in its paint stack (${[...new Set(img.map((g) => g.img))].slice(0, 6).join(', ')}): ratio over the solid colours under it, worst ${Math.min(...img.map((g) => g.ratio)).toFixed(2)}.`);
      const imgBad = new Map(); for (const g of img.filter((x) => x.ratio < x.req && !x.disabled)) { const kk = `${g.cat}|${g.fg}|${g.bg}`; if (!imgBad.has(kk)) imgBad.set(kk, { ...g, routes: new Set() }); imgBad.get(kk).routes.add(`${g.route}@${g.width}`); }
      for (const g of imgBad.values()) L.push(`- below required over the solid colours (check the image by eye): ${g.cat}: ${g.fg} on ${g.bg} ${g.ratio.toFixed(2)} < ${g.req} (image on \`${g.img}\`); ${[...g.routes].slice(0, 4).join(', ')}; \`${g.sample[0].path}\` "${g.sample[0].text}"`);
    }
    // fields
    const fields = ps.flatMap((p) => (p.fields || []).map((x) => ({ ...x, route: p.route, width: p.width })));
    if (fields.length) {
      const ph = fields.filter((x) => x.placeholder && !x.placeholder.unreadable && !x.disabled);
      const phu = fields.filter((x) => x.placeholder && x.placeholder.unreadable);
      const bnd = fields.filter((x) => !x.disabled && x.type !== 'checkbox' && x.type !== 'radio');
      const minPh = ph.length ? ph.reduce((a, b) => (b.placeholder.ratio < a.placeholder.ratio ? b : a)) : null;
      // a field is identified by its border OR by a fill that differs from its surroundings (1.4.11: at least one at 3:1)
      const minB = bnd.length ? bnd.reduce((a, b) => (Math.max(b.boundaryVsOutside || 0, b.fillVsOutside) < Math.max(a.boundaryVsOutside || 0, a.fillVsOutside) ? b : a)) : null;
      L.push('', '| Fields | Worst | Ratio | Required | Result |', '|---|---|---|---|---|');
      if (minPh) L.push(`| Placeholder text (${ph.length} fields) | ${minPh.placeholder.effective} on ${minPh.ownBg} \`${minPh.path}\` ${minPh.route}@${minPh.width} | ${minPh.placeholder.ratio.toFixed(2)} | 4.5 | ${pf(minPh.placeholder.ratio >= 4.5)} |`);
      if (phu.length) L.push(`| Placeholder colour unreadable by script in this engine | ${phu.length} fields | - | - | not measured |`);
      if (minB) L.push(`| Field boundary or fill vs surroundings (${bnd.length}) | border ${minB.border} / fill ${minB.ownBg} on ${minB.outsideBg} \`${minB.path}\` ${minB.route}@${minB.width} | ${Math.max(minB.boundaryVsOutside || 0, minB.fillVsOutside).toFixed(2)} | 3 | ${pf(Math.max(minB.boundaryVsOutside || 0, minB.fillVsOutside) >= 3)} |`);
    }
    // focus
    const foc = ps.flatMap((p) => (p.focus || []).map((x) => ({ ...x, route: p.route, width: p.width })));
    if (foc.length) {
      const withO = foc.filter((x) => x.outline); const noO = foc.filter((x) => !x.outline);
      const worst = withO.length ? withO.reduce((a, b) => (b.outline.vsAdjacent < a.outline.vsAdjacent ? b : a)) : null;
      const below = withO.filter((x) => x.outline.vsAdjacent < 3);
      const fvFalse = foc.filter((x) => x.focusVisible === false);
      L.push('', '| Focus indicator | Value | Required | Result |', '|---|---|---|---|');
      L.push(`| Controls sampled (one per signature) | ${foc.length} | - | - |`);
      if (worst) L.push(`| Outline vs adjacent background, worst | ${worst.outline.color} ${worst.outline.width}px ${worst.outline.style} on ${worst.outsideBg} \`${worst.path}\` ${worst.route}@${worst.width}: ${worst.outline.vsAdjacent.toFixed(2)} | 3 (SC 1.4.11) | ${pf(worst.outline.vsAdjacent >= 3)} |`);
      L.push(`| Outlines below 3:1 | ${below.length}${below.length ? `: ${[...new Set(below.map((x) => `${x.outline.color} on ${x.outsideBg} ${x.outline.vsAdjacent} \`${x.path}\``))].slice(0, 5).join('; ')}` : ''} | 0 | ${pf(!below.length)} |`);
      L.push(`| No outline (indicator by other means) | ${noO.length}${noO.length ? `: ${noO.slice(0, 6).map((x) => `\`${x.path}\` changed [${(x.changed || []).join(',')}]${x.borderChange ? ` border ${x.borderChange}` : ''}${x.bgChange ? ` bg ${x.bgChange}` : ''}${x.boxShadow ? ' shadow' : ''}`).join('; ')}` : ''} | visible (SC 2.4.7) | ${noO.every((x) => (x.changed || []).length) ? 'see list' : '**FAIL**'} |`);
      L.push(`| Outline width min / max | ${withO.length ? `${Math.min(...withO.map((x) => x.outline.width))} / ${Math.max(...withO.map((x) => x.outline.width))} px` : '-'} | 2.4.13 (AAA, note only): 2 px perimeter | note |`);
      if (fvFalse.length) L.push(`| :focus-visible not matched after Tab | ${fvFalse.length} | - | info |`);
    }
    // scroll regions
    const sc = ps.flatMap((p) => (p.scrollers || []).map((x) => ({ ...x, route: p.route, width: p.width })));
    if (sc.length) {
      const bad = sc.filter((x) => x.tabindex === null && !x.focusableInside);
      const partial = sc.filter((x) => x.tabindex === null && x.focusableInside);
      L.push('', `Horizontal scroll regions: ${sc.length} (by route@width); focusable itself ${sc.filter((x) => x.tabindex !== null).length}; reachable only through focusable content ${partial.length}; neither ${bad.length}${bad.length ? `: ${[...new Set(bad.map((x) => `\`${x.path}\` ${x.route}@${x.width}`))].slice(0, 6).join(', ')}` : ''}.`);
      if (partial.length) L.push(`  Through content only (keyboard scroll depends on Tab reaching the far columns): ${[...new Set(partial.map((x) => `\`${x.path}\` ${x.route}@${x.width} (${x.focusableInside} focusable)`))].slice(0, 8).join(', ')}`);
    }
    const rf = ps.filter((p) => p.reflow && p.reflow.hScroll);
    L.push('', `Reflow: pages with page-level horizontal scroll: ${rf.length} of ${ps.filter((p) => p.reflow).length}${rf.length ? `: ${rf.map((p) => `${p.route}@${p.width} (${p.reflow.scrollWidth} > ${p.reflow.vw}; ${p.reflow.offenders.slice(0, 3).map((o) => `\`${o.path}\``).join(', ')})`).join('; ')}` : ''}.`);
    const sp = ps.filter((p) => p.spacing && p.spacing.newCount);
    L.push('', `Text spacing (1.4.12 override): pages with new clipping: ${sp.length} of ${ps.filter((p) => p.spacing).length}${sp.length ? `: ${sp.map((p) => `${p.route}@${p.width} ${p.spacing.newCount} [${p.spacing.newClips.slice(0, 3).map((c) => `\`${c.path}\`${c.ellipsis ? ' (ellipsis)' : ''} "${c.text}"`).join('; ')}]`).join('; ')}` : ''}.`);
    // hover
    const hv = ps.flatMap((p) => (p.hover || []).filter((x) => !x.error).map((x) => ({ ...x, route: p.route, width: p.width })));
    if (hv.length) {
      const req = (x) => (x.size >= 24 || (x.size >= 18.66 && x.wt >= 700) ? 3 : 4.5);
      const hb = hv.filter((x) => !x.img && x.ratio < req(x));
      const w = hv.filter((x) => !x.img).reduce((a, b) => (b.ratio / req(b) < a.ratio / req(a) ? b : a), hv[0]);
      L.push('', `Link hover (${hv.length} distinct links): worst ${w.fg} on ${w.bg} ${w.ratio.toFixed(2)} (needs ${req(w)}) \`${w.path}\` ${w.route}@${w.width} → ${pf(w.ratio >= req(w))}; below required: ${hb.length}${hb.length ? ` (${hb.slice(0, 4).map((x) => `\`${x.path}\` ${x.ratio}`).join(', ')})` : ''}.`);
    }
    const vr = [...new Set(ps.flatMap((p) => p.visitedRules || []))];
    L.push('', `:visited rules in the stylesheets: ${vr.length}${vr.length ? ` (${vr.slice(0, 4).join(' / ')})` : ' (visited links keep the link colour; nothing to measure)'}.`, '');
  }
}
fs.writeFileSync(outMd, `${L.join('\n')}\n`);
console.log(`wrote ${outMd} (${L.length} lines)`);
