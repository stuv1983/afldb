const fs = require('fs');
const j = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const root = process.argv[3] || '';
console.log('totals tests', j.numTotalTests, 'passed', j.numPassedTests, 'failed', j.numFailedTests, 'pending', j.numPendingTests, 'files', j.testResults.length);
let ff = 0, fileLevel = 0;
const rows = [];
for (const f of j.testResults) {
  const name = f.name.replace(root, '');
  const failed = f.assertionResults.filter((a) => a.status === 'failed');
  if (f.status === 'failed') {
    ff++;
    if (failed.length === 0) fileLevel++;
    const first = failed[0] ? failed[0].failureMessages[0] : f.message;
    rows.push(`${name}\t${failed.length}/${f.assertionResults.length}\t${(first || '').replace(/\s+/g, ' ').slice(0, 170)}`);
  }
}
console.log(rows.join('\n'));
console.log('failed files', ff, 'of which file-level (0 tests)', fileLevel);
