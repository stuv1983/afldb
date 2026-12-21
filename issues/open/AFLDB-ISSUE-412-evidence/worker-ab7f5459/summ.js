const fs = require('fs');
const j = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
console.log('totals tests', j.numTotalTests, 'passed', j.numPassedTests, 'failed', j.numFailedTests, 'pending', j.numPendingTests, 'todo', j.numTodoTests, 'files', j.testResults.length);
const root = process.argv[3] || '';
let ff = 0;
for (const f of j.testResults) {
  const name = f.name.replace(root, '');
  const failed = f.assertionResults.filter((a) => a.status === 'failed');
  if (f.status === 'failed') {
    ff++;
    const first = failed[0] ? failed[0].failureMessages[0] : f.message;
    console.log(`${name}\tfailedTests=${failed.length}/${f.assertionResults.length}\t${(first || '').split('\n')[0].slice(0, 160)}`);
  }
}
console.log('failed files', ff);
