// usage: node fieldfail.cjs <probe.json...>: failing fields by design/theme/path
const m = {};
for (const file of process.argv.slice(2)) { const d = require(require('path').resolve(file));
  for (const p of d.pages) for (const f of (p.fields || [])) { if (f.disabled) continue; const bad = [];
    const edge = Math.max(f.boundaryVsOutside ?? 0, f.fillVsOutside ?? 0); if (edge < 3) bad.push('edge ' + edge.toFixed(2) + ' ' + f.border + '/' + f.ownBg + ' on ' + f.outsideBg);
    if (f.placeholder && f.placeholder.ratio < 4.5) bad.push('ph ' + f.placeholder.ratio + ' ' + f.placeholder.effective);
    if (!bad.length) continue; const k = `${d.engine} ${p.design} ${p.theme} ${f.path.split('>').slice(-3).join('>')}[${f.type}] ${bad.join('; ')}`;
    m[k] = m[k] || new Set(); m[k].add(p.route + '@' + p.width); } }
for (const [k, v] of Object.entries(m)) console.log(k, '|', [...v].slice(0, 4).join(' '), v.size > 4 ? `(+${v.size - 4})` : '');
