const fs = require('fs');
function load(p, root) {
  const j = JSON.parse(fs.readFileSync(p, 'utf8'));
  const m = new Map();
  for (const f of j.testResults) {
    const n = f.name.replace(root, '');
    if (f.status === 'failed' && f.assertionResults.every((a) => a.status !== 'failed')) m.set(`${n} :: <file-level>`, 'failed');
    for (const a of f.assertionResults) m.set(`${n} :: ${a.fullName}`, a.status);
  }
  return { j, m };
}
const [a, b] = [load(process.argv[2], process.argv[4]), load(process.argv[3], process.argv[5])];
console.log('P6 head totals', a.j.numPassedTests, 'passed', a.j.numFailedTests, 'failed', a.j.numPendingTests, 'skipped');
console.log('base totals   ', b.j.numPassedTests, 'passed', b.j.numFailedTests, 'failed', b.j.numPendingTests, 'skipped');
let diff = 0;
const bf = new Set([...b.m.keys()].map((k) => k.split(" :: ")[0])); for (const k of [...a.m.keys()]) if (!bf.has(k.split(" :: ")[0])) a.m.delete(k);
const keys = new Set([...a.m.keys(), ...b.m.keys()]);
for (const k of keys) {
  const x = a.m.get(k), y = b.m.get(k);
  if (x !== y) { diff++; if (diff <= 40) console.log('DIFF', k.slice(0, 200), '| head=', x, '| base=', y); }
}
console.log('status differences', diff, 'of', keys.size);
