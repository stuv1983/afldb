#!/usr/bin/env node
/** Prove that the evidence-check baseline at NEW is a strict subset of the one at OLD (removal only). Counts only.
 *  node baseline-subset.mjs OLD_REV NEW_REV|: (":" is the index) */
import { execFileSync } from 'node:child_process';
const F = 'tools/dev/evidence-check-baseline.json';
const load = (rev) => {
  const raw = JSON.parse(execFileSync('git', ['show', rev === ':' ? `:${F}` : `${rev}:${F}`], { maxBuffer: 1 << 28 }).toString());
  return new Map(raw.entries.map((e) => [[e.path, e.rule, e.fp].join('\0'), e.count]));
};
const [older, newer] = [load(process.argv[2]), load(process.argv[3])];
const sum = (m) => [...m.values()].reduce((a, b) => a + b, 0);
const added = [...newer].filter(([k, n]) => n > (older.get(k) ?? 0));
const removed = {};
for (const [k, n] of older) { const d = n - (newer.get(k) ?? 0); if (d > 0) { const r = k.split('\0')[1]; removed[r] = (removed[r] ?? 0) + d; } }
console.log(`old ${older.size} entries / ${sum(older)} findings; new ${newer.size} entries / ${sum(newer)} findings`);
console.log(`added or raised: ${added.length}; removed findings: ${JSON.stringify(removed)}`);
const ok = !added.length && sum(newer) < sum(older);
console.log(ok ? 'STRICT SUBSET: PASS' : 'STRICT SUBSET: FAIL');
process.exitCode = ok ? 0 : 1;
