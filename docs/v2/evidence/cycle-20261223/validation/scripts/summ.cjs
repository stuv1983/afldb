// Stream V: summarise a vitest JSON report. usage: node summ.cjs <report.json> [--skips] [--grep <regex>]...
// Prints totals, failures (file + full title + first message line), optionally skip titles per file, and the status of
// every test whose file or full title matches a --grep regex.
'use strict';
const fs = require('fs'); const path = require('path');
const argv = process.argv.slice(2); const file = argv[0];
const greps = []; for (let i = 1; i < argv.length; i += 1) if (argv[i] === '--grep') greps.push(new RegExp(argv[i + 1], 'i'));
const r = JSON.parse(fs.readFileSync(file, 'utf8'));
const rel = (n) => n.replace(/^.*?\/src\//, '');
const files = r.testResults || [];
let p = 0, f = 0, s = 0, t = 0;
const fails = []; const skips = {}; const hits = [];
for (const fr of files) {
  for (const a of fr.assertionResults || []) {
    t += 1;
    if (a.status === 'passed') p += 1; else if (a.status === 'failed') f += 1; else s += 1;
    const name = [...(a.ancestorTitles || []), a.title].join(' > ');
    if (a.status === 'failed') fails.push(`${rel(fr.name)} :: ${name} :: ${String((a.failureMessages || [''])[0]).split('\n')[0].slice(0, 220)}`);
    if (a.status !== 'passed' && a.status !== 'failed') (skips[rel(fr.name)] = skips[rel(fr.name)] || []).push(`${a.status}: ${name}`);
    if (greps.some((g) => g.test(rel(fr.name)) || g.test(name))) hits.push(`${a.status.padEnd(7)} ${rel(fr.name)} :: ${name}`);
  }
  if (fr.status === 'failed' && !(fr.assertionResults || []).some((a) => a.status === 'failed')) fails.push(`${rel(fr.name)} :: (file-level) ${String(fr.message || fr.status).split('\n')[0].slice(0, 220)}`);
}
console.log(`${path.basename(file)}: files ${files.length}; tests ${t}: passed ${p}, failed ${f}, skipped/todo ${s}; vitest numTotalTests ${r.numTotalTests} numPassed ${r.numPassedTests} numFailed ${r.numFailedTests} numPending ${r.numPendingTests} numTodo ${r.numTodoTests} success ${r.success}`);
for (const x of fails) console.log(`FAIL ${x}`);
if (argv.includes('--skips')) for (const [k, v] of Object.entries(skips)) { console.log(`SKIPS ${k}: ${v.length}`); for (const x of v) console.log(`   ${x.slice(0, 240)}`); }
for (const h of hits) console.log(`HIT ${h.slice(0, 260)}`);
