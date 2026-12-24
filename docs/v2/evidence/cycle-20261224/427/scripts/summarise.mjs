// Stream G (c24, ISSUE-427): aggregate run-measure.sh output (one directory per MTAG) into a committed-safe summary
// (no digests, no row content): medians/spread per state x variant x pass, plan shapes, loop counts, completions,
// equivalence EQUAL/DIFFER with counts. Usage: node summarise.mjs <measure/<tag> dir> > summary.md (also writes .json)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
const files = readdirSync(dir);
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const stat = (xs) => xs.length ? { n: xs.length, median: med(xs), min: Math.min(...xs), max: Math.max(...xs) } : { n: 0 };
const out = { dir, states: {} };
for (const f of files.filter((x) => x.startsWith('eq-'))) {
  const r = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  for (const [state, rec] of Object.entries(r.states)) {
    const e = rec.equivalence;
    const view = (x) => x.failed ? { failed: x.failed } : { planned: x.planned, result: x.result, rows: x.rows, open: x.open, resolvedNow: x.resolved_now, info: x.info };
    (out.states[state] ??= {}).equivalence = e ? { equal: e.equal, O: view(e.O), M: view(e.M) } : null;
    out.states[state].base = r.base;
  }
}
for (const f of files.filter((x) => x.startsWith('run-'))) {
  const r = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  for (const [state, rec] of Object.entries(r.states)) {
    const s = (out.states[state] ??= {});
    for (const run of rec.runs) {
      const key = `${run.variant} pass${run.rep + 1}`;
      (s.runs ??= {})[key] ??= [];
      s.runs[key].push(run);
    }
  }
}
const lines = [`# Writer A/B summary: ${dir}`, ''];
for (const [state, s] of Object.entries(out.states)) {
  lines.push(`## state \`${state}\``, '');
  if (s.equivalence) {
    const e = s.equivalence;
    lines.push(`Equivalence (plain writer, own copy): **${e.equal ? 'EQUAL' : 'DIFFER'}**; O ${JSON.stringify(e.O.result ?? e.O)} rows ${e.O.rows} open ${e.O.open}; M ${JSON.stringify(e.M.result ?? e.M)} rows ${e.M.rows} open ${e.M.open}; planned O \`${e.O.planned}\`, M \`${e.M.planned}\`; setup ${JSON.stringify(e.M.info)}`, '');
  }
  lines.push('| variant / pass | runs | completed | execution ms median (min-max) | planning ms median | shared hit median | plan (desired) | lookup loops | accepted loops | load (1 min) median |', '|---|---|---|---|---|---|---|---|---|---|');
  const summary = {};
  for (const [key, runs] of Object.entries(s.runs ?? {}).sort()) {
    const done = runs.filter((x) => x.executed);
    const ex = stat(done.map((x) => x.executionMs));
    const pl = stat(runs.map((x) => x.planningMs).filter((x) => typeof x === 'number'));
    const hit = stat(done.map((x) => x.sharedHit));
    const shapes = [...new Set(runs.map((x) => x.plannedShape ?? x.desiredShape))].join(' / ');
    const loops = [...new Set(done.map((x) => (x.lookupLoops ?? []).join('+')))].join(' / ');
    const acc = [...new Set(done.map((x) => x.acceptedLoops ?? '-'))].join(' / ');
    const load = med(runs.map((x) => x.load?.[0]).filter((x) => typeof x === 'number'));
    const notes = [...new Set(runs.filter((x) => !x.executed && x.diagnostic).map((x) => x.diagnostic.replace(/after \d+ ms/, 'after cap')))];
    summary[key] = { runs: runs.length, completed: done.length, executionMs: ex, planningMs: pl, sharedHit: hit, shapes, lookupLoops: loops, acceptedLoops: acc, loadMedian: load, notCompleted: notes,
                     pagesBefore: [...new Set(runs.map((x) => JSON.stringify(x.pagesBefore)))] };
    lines.push(`| ${key} | ${runs.length} | ${done.length} | ${ex.n ? `${ex.median.toFixed(0)} (${ex.min.toFixed(0)}-${ex.max.toFixed(0)})` : '-'} | ${pl.n ? pl.median.toFixed(2) : '-'} | ${hit.n ? hit.median : '-'} | ${shapes} | ${loops || '-'} | ${acc} | ${load ?? '-'} |`);
  }
  s.summary = summary;
  const nc = Object.entries(summary).filter(([, v]) => v.notCompleted.length);
  if (nc.length) lines.push('', ...nc.map(([k, v]) => `- ${k}: ${v.runs - v.completed} not completed: ${v.notCompleted.join('; ')}`));
  lines.push('');
  delete s.runs;
}
writeFileSync(join(dir, 'summary.json'), JSON.stringify(out, null, 1));
console.log(lines.join('\n'));
