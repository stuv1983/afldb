// deploy | vitest JSON failing file set diff candidate versus base
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// Shared-fixes run, S5a: reads two vitest `--reporter=json` files (candidate and base, same DB-free setup: workspace .env moved aside, AFLDB_TEST_DATABASE_URL unset) and prints
//   totals of each, the failing FILE sets, the files failing only in the candidate (a finding), only in the base, and in both, with a one-line cause per failing file
//   (first line of the file-level message, else the first failed assertion's first message line) and, for files failing in both, whether the failed test NAMES are the same.
// Usage: node s5a-vitest-diff.cjs <cand.json> <base.json> <out.json> <out.txt>
const fs = require('node:fs');

const [candFile, baseFile, outJson, outTxt] = process.argv.slice(2);
if (!candFile || !baseFile || !outJson || !outTxt) { console.error('usage: node s5a-vitest-diff.cjs <cand.json> <base.json> <out.json> <out.txt>'); process.exit(4); }
const strip = (s) => String(s || '').replace(/\u001b\[[0-9;]*m/g, '');
const rel = (n) => n.replace(/^.*\/repo\//, '');
function load(f) {
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  const files = new Map();
  for (const t of j.testResults) {
    const failedTests = t.assertionResults.filter((a) => a.status === 'failed').map((a) => a.fullName || a.title);
    const firstAssertion = t.assertionResults.find((a) => a.status === 'failed');
    const cause = strip(t.message || '').split('\n').find((l) => l.trim()) || strip((firstAssertion && firstAssertion.failureMessages && firstAssertion.failureMessages[0]) || '').split('\n').find((l) => l.trim()) || '';
    files.set(rel(t.name), { status: t.status, failedTests, cause: cause.trim().slice(0, 140) });
  }
  return { totals: { files: j.testResults.length, filesFailed: [...files.values()].filter((x) => x.status === 'failed').length, tests: j.numTotalTests, failed: j.numFailedTests, passed: j.numPassedTests, skipped: j.numPendingTests + (j.numTodoTests || 0), suites: j.numTotalTestSuites }, files };
}
const cand = load(candFile); const base = load(baseFile);
const failing = (x) => new Set([...x.files].filter(([, v]) => v.status === 'failed').map(([k]) => k));
const fc = failing(cand); const fb = failing(base);
const onlyCand = [...fc].filter((f) => !fb.has(f)).sort(); const onlyBase = [...fb].filter((f) => !fc.has(f)).sort(); const both = [...fc].filter((f) => fb.has(f)).sort();
const missingInCand = [...base.files.keys()].filter((f) => !cand.files.has(f)); const missingInBase = [...cand.files.keys()].filter((f) => !base.files.has(f));
const sameTests = (f) => JSON.stringify(cand.files.get(f).failedTests.sort()) === JSON.stringify(base.files.get(f).failedTests.sort());
const out = {
  cand: cand.totals, base: base.totals,
  failingFilesOnlyInCandidate: onlyCand.map((f) => ({ file: f, cause: cand.files.get(f).cause, failedTests: cand.files.get(f).failedTests.slice(0, 10) })),
  failingFilesOnlyInBase: onlyBase.map((f) => ({ file: f, cause: base.files.get(f).cause })),
  failingInBoth: both.map((f) => ({ file: f, cause: cand.files.get(f).cause, sameFailedTests: sameTests(f), candFailedCount: cand.files.get(f).failedTests.length, baseFailedCount: base.files.get(f).failedTests.length })),
  filesPresentOnlyInBase: missingInCand, filesPresentOnlyInCandidate: missingInBase,
};
fs.writeFileSync(outJson, JSON.stringify(out, null, 2));
const L = [];
L.push(`cand: ${JSON.stringify(out.cand)}`, `base: ${JSON.stringify(out.base)}`, '');
L.push(`failing files: cand ${fc.size}, base ${fb.size}; only in candidate ${onlyCand.length}; only in base ${onlyBase.length}; in both ${both.length}`);
L.push(`test files only in base: ${missingInCand.length}; only in candidate: ${missingInBase.length}${missingInBase.length ? ` (${missingInBase.join(', ')})` : ''}`, '');
L.push('== failing ONLY in the candidate (finding)'); for (const f of out.failingFilesOnlyInCandidate) L.push(`  ${f.file}: ${f.cause} [failed: ${f.failedTests.slice(0, 3).join(' | ')}]`);
L.push('== failing ONLY in the base'); for (const f of out.failingFilesOnlyInBase) L.push(`  ${f.file}: ${f.cause}`);
L.push('== failing in BOTH (cause; same failed test names?)'); for (const f of out.failingInBoth) L.push(`  ${f.file}: ${f.cause} | ${f.sameFailedTests ? 'same failed tests' : 'DIFFERENT failed tests'} (${f.candFailedCount}/${f.baseFailedCount})`);
fs.writeFileSync(outTxt, `${L.join('\n')}\n`);
console.log(L.slice(0, 5).join('\n'));
