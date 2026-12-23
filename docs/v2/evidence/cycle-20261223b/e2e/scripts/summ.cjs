// Summarise a Playwright JSON report: totals and every non-passing test (project, file:line, title, status, first error line).
const r = JSON.parse(require('fs').readFileSync(process.argv[2], 'utf8'));
const out = [];
function walk(s, file) {
  for (const sp of s.specs || []) for (const t of sp.tests || []) {
    const res = t.results[t.results.length - 1] || {};
    if (t.status !== 'expected') {
      const err = ((res.error && res.error.message) || '').split('\n').find((l) => l.trim()) || '';
      out.push(`${t.status}\t${t.projectName}\t${sp.file}:${sp.line}\t${sp.title}\t${(t.annotations||[]).map(a=>a.type+':'+a.description).join(';')}\t${err.replace(/\x1b\[[0-9;]*m/g,'').slice(0,160)}`);
    }
  }
  for (const c of s.suites || []) walk(c, file);
}
for (const s of r.suites) walk(s, s.file);
console.log('STATS ' + JSON.stringify(r.stats));
console.log(out.sort().join('\n'));
