// Stream G (c24, ISSUE-427): compare the host-only importer fingerprints (imports.sh) without printing any digest.
// O vs M per rep and step, per table EQUAL/DIFFER with row counts; idempotency (unbridged vs repeat) per variant.
// Usage: node compare-imports.mjs <imports/<tag> dir> <reps> [--runs <imports-*.txt>]
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const [dir, repsArg] = process.argv.slice(2);
const reps = Number(repsArg ?? 3);
const load = (v, r, s) => { const p = join(dir, `fp-${v}${r}-${s}.json`); return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null; };
const steps = ['unbridged', 'repeat', 'bridged'];
const lines = [`# Importer A/B fingerprints: ${dir}`, '', 'Per table: EQUAL when the order-independent content digest (timestamps as NULL-ness) and the row count match. Digests stay on the host.', ''];
for (let r = 1; r <= reps; r++) {
  for (const s of steps) {
    const o = load('O', r, s), m = load('M', r, s);
    if (!o || !m) { lines.push(`- rep ${r} ${s}: missing (${o ? '' : 'O '}${m ? '' : 'M'})`); continue; }
    const cells = Object.keys(o).map((t) => {
      if (!o[t] || !m[t]) return `${t} n/a`;
      return `${t} ${o[t].digest === m[t].digest && o[t].rows === m[t].rows ? 'EQUAL' : 'DIFFER'} (${o[t].rows}${o[t].rows === m[t].rows ? '' : '/' + m[t].rows})`;
    });
    lines.push(`- rep ${r} ${s}, O vs M: ${cells.join('; ')}`);
  }
}
lines.push('', '## Idempotency: the repeated unbridged import changes nothing (unbridged vs repeat, same variant)', '');
for (let r = 1; r <= reps; r++) {
  for (const v of ['O', 'M']) {
    const a = load(v, r, 'unbridged'), b = load(v, r, 'repeat');
    if (!a || !b) { lines.push(`- ${v} rep ${r}: missing`); continue; }
    const diff = Object.keys(a).filter((t) => a[t] && b[t] && (a[t].digest !== b[t].digest || a[t].rows !== b[t].rows));
    lines.push(`- ${v} rep ${r}: ${diff.length ? 'changed: ' + diff.map((t) => `${t} (${a[t].rows} -> ${b[t].rows})`).join(', ') : 'no table changed'}`);
  }
}
lines.push('', '## Across reps: the same variant and step gives the same content (determinism)', '');
for (const v of ['O', 'M']) for (const s of steps) {
  const fps = [...Array(reps)].map((_, i) => load(v, i + 1, s)).filter(Boolean);
  if (fps.length < 2) continue;
  const diff = Object.keys(fps[0]).filter((t) => fps.some((f) => f[t]?.digest !== fps[0][t]?.digest));
  lines.push(`- ${v} ${s}: ${diff.length ? 'differs across reps in ' + diff.join(', ') : `identical across ${fps.length} reps`}`);
}
console.log(lines.join('\n'));
