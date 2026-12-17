// Coverage of S7 sweep sheets by viewer VIEWED: lists. Usage: node s7-view-coverage.cjs <resultsDir> <reviewDir>
const fs = require('fs');
const path = require('path');
const [resultsDir, reviewDir] = process.argv.slice(2);
const sheets = new Set();
for (const d of fs.readdirSync(reviewDir)) {
  const p = path.join(reviewDir, d);
  if (!fs.statSync(p).isDirectory()) continue;
  for (const f of fs.readdirSync(p)) if (/-s\d{3}\.png$/.test(f)) sheets.add(f.replace(/\.png$/, ''));
}
const viewedBy = new Map();
const files = fs.readdirSync(resultsDir).filter((f) => /^s7-view-S\d+b?\.md$/.test(f)).sort();
for (const f of files) {
  const txt = fs.readFileSync(path.join(resultsDir, f), 'utf8');
  const all = txt.split(/\r?\n/);
  const lines = [];
  for (let i = 0; i < all.length; i++) {
    if (!/^VIEWED:/.test(all[i])) continue;
    lines.push(all[i].replace(/^VIEWED:/, ''));
    for (let j = i + 1; j < all.length && all[j].trim() && !/^(UNVIEWED|Unviewed|#|-|\|)/.test(all[j]); j++) lines.push(all[j]);
  }
  let prefix = '';
  for (const l of lines) {
    for (const tok of l.split(/[,\s]+/)) {
      let t = tok.trim().replace(/[`*().]+$/g, '').replace(/\.png$/, '').replace(/^[`*(]+/, '');
      let m = t.match(/^((?:[a-z]{2}-\d{3,4})|recapture)-s\d{3}$/);
      if (m) prefix = m[1];
      else if (/^s\d{3}$/.test(t) && prefix) t = prefix + '-' + t;
      else continue;
      if (!viewedBy.has(t)) viewedBy.set(t, []);
      viewedBy.get(t).push(f.replace(/^s7-view-|\.md$/g, ''));
    }
  }
}
const missing = [...sheets].filter((s) => !viewedBy.has(s)).sort();
const unknown = [...viewedBy.keys()].filter((s) => !sheets.has(s)).sort();
const perFolder = {};
for (const s of sheets) {
  const folder = s.replace(/-s\d{3}$/, '');
  perFolder[folder] = perFolder[folder] || { total: 0, viewed: 0 };
  perFolder[folder].total++;
  if (viewedBy.has(s)) perFolder[folder].viewed++;
}
console.log(`viewer files: ${files.length} (${files.map((f) => f.replace(/^s7-view-|\.md$/g, '')).join(' ')})`);
for (const k of Object.keys(perFolder).sort()) console.log(`${k}: ${perFolder[k].viewed}/${perFolder[k].total}`);
console.log(`sheets: ${sheets.size}; viewed: ${sheets.size - missing.length}; missing: ${missing.length}${missing.length ? ' ' + missing.join(' ') : ''}`);
console.log(`listed but not a sheet: ${unknown.length}${unknown.length ? ' ' + unknown.join(' ') : ''}`);
console.log(`viewed more than once: ${[...viewedBy.values()].filter((v) => v.length > 1).length}`);
