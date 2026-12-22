// Replace {{QUOTE:<repo path>:<start>-<end>}} with the exact lines of that file at a Git revision,
// each prefixed with "> " (a Markdown blockquote), so quoted requirements are byte-exact.
// usage: node expand-quotes.mjs <repo> <rev> <file.md>
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const [repo, rev, file] = process.argv.slice(2);
const src = readFileSync(file, 'utf8');
let n = 0;
const out = src.replace(/\{\{QUOTE:([^:}]+):(\d+)-(\d+)\}\}/g, (_, p, a, b) => {
  const lines = execFileSync('git', ['-C', repo, 'show', `${rev}:${p}`], { encoding: 'utf8' }).split('\n');
  const s = Number(a), e = Number(b);
  if (e > lines.length || s < 1 || e < s) throw new Error(`bad range ${p}:${a}-${b}`);
  n += 1;
  return lines.slice(s - 1, e).map((l) => (l.length ? `> ${l}` : '>')).join('\n');
});
if (/\{\{QUOTE:/.test(out)) throw new Error('unexpanded marker left');
writeFileSync(file, out);
console.log(`expanded ${n} quote(s) from ${rev}`);
