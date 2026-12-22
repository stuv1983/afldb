// For each same-line FROM/JOIN read of data_overrides / player_link_resolutions in src/ at a revision, print the
// enclosing function header and the tagged-template executor that runs the query.
// Limitation: a table name passed through an identifier helper or split across lines is not matched (review RR L-6).
// usage: node readers.mjs <repo> <rev>
import { execFileSync } from 'node:child_process';

const [repo, rev] = process.argv.slice(2);
const git = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 });
let hits = '';
try {
  hits = git('grep', '-n', '-E', '(FROM|JOIN)\\s+(public\\.)?(data_overrides|player_link_resolutions)\\b', rev, '--', 'src', ':!src/db/migrations');
} catch (e) { hits = e.stdout || ''; }
const cache = new Map();
const lines = (f) => {
  if (!cache.has(f)) cache.set(f, git('show', `${rev}:${f}`).split('\n'));
  return cache.get(f);
};
for (const h of hits.split('\n').filter(Boolean)) {
  const m = h.match(/^[^:]+:([^:]+):(\d+):(.*)$/);
  if (!m) continue;
  const [, file, ln] = m;
  const L = lines(file);
  const i = Number(ln) - 1;
  const table = /player_link_resolutions/.test(L[i]) ? 'player_link_resolutions' : 'data_overrides';
  // executor: nearest preceding line with an identifier immediately before a backtick
  let exec = '?';
  for (let j = i; j >= Math.max(0, i - 40); j--) {
    const t = L[j].match(/([A-Za-z_$][\w$.]*)\s*(?:<[^>]*>)?\s*`/);
    if (t && !/^\s*\*|^\s*\/\//.test(L[j])) { exec = `${t[1]} @${j + 1}`; break; }
    const u = L[j].match(/\.unsafe\(/);
    if (u) { exec = `.unsafe @${j + 1}`; break; }
  }
  let fn = '?';
  for (let j = i; j >= 0; j--) {
    if (/^(export\s+)?(async\s+)?function\s|^export\s+const\s|^const\s+\w+\s*=\s*(async\s*)?\(|^\s{0,2}(export\s+)?(async\s+)?function\s/.test(L[j])) {
      fn = `${L[j].trim().slice(0, 110)} @${j + 1}`; break;
    }
  }
  console.log(`${file}:${ln}\t${table}\texec=${exec}\tfn=${fn}`);
}
