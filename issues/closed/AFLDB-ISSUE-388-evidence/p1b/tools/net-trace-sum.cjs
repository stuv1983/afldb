'use strict';
// Summarise net-trace.cjs output: non-loopback hosts by kind, every Google Fonts request (family list per CSS request,
// file per gstatic request). Usage: node net-trace-sum.cjs <trace.jsonl> ...
const fs = require('node:fs');
const LOOP = /^(127\.|localhost|::1|unix:|\[::1\]|$)/;
const summary = {};
for (const file of process.argv.slice(2)) {
  const recs = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
  const hosts = {};
  const css = new Set(); const gstatic = new Set();
  for (const r of recs) {
    const h = String(r.host || '').replace(/:\d+$/, '');
    if (LOOP.test(h)) continue;
    const k = `${r.kind} ${h}`; hosts[k] = (hosts[k] || 0) + 1;
    if (h === 'fonts.googleapis.com' && r.path) {
      const fams = new URL(`https://x${r.path}`).searchParams.getAll('family');
      css.add(fams.join(' & '));
    }
    if (h === 'fonts.gstatic.com' && r.path) gstatic.add(r.path.split('/').slice(0, 3).join('/'));
  }
  summary[file] = { records: recs.length, processes: new Set(recs.map((r) => r.pid)).size, nonLoopback: hosts, googleFontsCss: [...css].sort(), gstaticFamilies: [...gstatic].sort() };
}
console.log(JSON.stringify(summary, null, 1));
