// Resolve every backticked file reference in the overnight ISSUE-351 pack at two revisions.
// usage: node refcheck.mjs <repo> <revA> <revB> <packDirRel>
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const [repo, revA, revB, packRel] = process.argv.slice(2);
const git = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 });
const listing = (rev) => new Set(git('ls-tree', '-r', '--name-only', rev).split('\n').filter(Boolean));
const filesA = listing(revA), filesB = listing(revB);
const ev = 'docs/v2/evidence/';
const R7 = ev + 'backlog-20261121/r6-20261125/review-fixes-r7-20261128/';
const R8 = ev + 'backlog-20261121/r6-20261125/review-fixes-r8-20261128/';
const R9 = ev + 'backlog-20261121/r6-20261125/review-fixes-r9-20261128/';
const SUCC = ev + 'release-18a018d6-successor-20261201/';
const alias = {
  'QUALIFY-OFFHOST.md': R9 + 'offhost/QUALIFY-OFFHOST.md',
  'OWNER-PROCEDURE.md': R8 + 'OWNER-PROCEDURE.md',
  'afldb-gate-accept.sh': R9 + 'accept/afldb-gate-accept.sh',
  'afldb-verify-call.sh': R7 + 'verify/afldb-verify-call.sh',
  'g0-core.sh': R7 + 'verify/bundle/g0-core.sh',
  'RUNBOOK.md': SUCC + 'RUNBOOK.md',
  'PINS.md': SUCC + 'PINS.md',
  'r1-p3-build.sh': SUCC + 'scripts/r1-p3-build.sh',
  'r1-ready.sh': SUCC + 'scripts/r1-ready.sh',
  'install-verify.sh': R7 + 'verify/install-verify.sh',
  'build-sums.sh': R7 + 'verify/build-sums.sh',
  'release.mjs': 'deploy/release.mjs',
  'review-fixes-r8-20261128/OWNER-PROCEDURE.md': R8 + 'OWNER-PROCEDURE.md',
  '…/review-fixes-r8-20261128/OWNER-PROCEDURE.md': R8 + 'OWNER-PROCEDURE.md',
  '118_fixtures_unconfirmed_participants.sql': 'src/db/migrations/118_fixtures_unconfirmed_participants.sql',
  'afldb-settle-afl-api.service': 'deploy/afldb-settle-afl-api.service',
  'afldb-settle-afltables.service': 'deploy/afldb-settle-afltables.service',
  'import-first-kick-goal.ts': 'tools/records/import-first-kick-goal.ts',
  'QUALIFICATION-RECORD-TEMPLATE.md': ev + 'open-issues-pass-20261205/QUALIFICATION-RECORD-TEMPLATE.md',
  '119_draftguru_gate_app_read.sql': 'src/db/migrations/119_draftguru_gate_app_read.sql',
  'scheduled-backup.sh': 'tools/maintenance/scheduled-backup.sh',
  'offhost-pull.sh': 'tools/maintenance/offhost-pull.sh',
  'afldb-offhost-pull-daily.sh': ev + 'backlog-20261121/kits/afldb-offhost-pull-daily.sh',
  'profile.production.env': 'tools/v2/gap029-ops/profile.production.env',
};
const packDir = packRel.replace(/\/$/, '') + '/';
const re = /`([^` ]*?[A-Za-z0-9_.-]+\.(?:md|sh|mjs|ts|sql|txt|timer|service|env|json|log))((?::\d+(?:-\d+)?(?:,\s?:?\d+(?:-\d+)?)*)?)`/g;
const rows = new Map();
for (const f of readdirSync(path.join(repo, packDir)).filter((n) => n.endsWith('.md'))) {
  const txt = readFileSync(path.join(repo, packDir, f), 'utf8');
  for (const m of txt.matchAll(re)) {
    const key = m[1] + m[2];
    if (!rows.has(key)) rows.set(key, { ref: m[1], lines: m[2], cited: new Set() });
    rows.get(key).cited.add(f);
  }
}
const resolve = (ref, files) => {
  const cands = [];
  if (ref.startsWith('../') || ref.startsWith('./')) cands.push(path.posix.normalize(packDir + ref));
  cands.push(ref.replace(/^\//, ''), ev + ref, packDir + ref, R7 + ref, R8 + ref, R9 + ref, SUCC + ref, SUCC + 'scripts/' + ref);
  const base = path.posix.basename(ref);
  if (alias[ref]) cands.unshift(alias[ref]);
  else if (alias[base] && !ref.includes('/')) cands.push(alias[base]);
  for (const c of cands) if (files.has(c)) return c;
  return null;
};
const maxLine = (spec) => {
  const nums = (spec.match(/\d+/g) || []).map(Number);
  return nums.length ? Math.max(...nums) : 0;
};
const lineCount = (rev, p) => git('show', `${rev}:${p}`).split('\n').length - 1;
const out = [];
for (const { ref, lines, cited } of rows.values()) {
  const res = [revA, revB].map((rev, i) => {
    const files = i === 0 ? filesA : filesB;
    const p = resolve(ref, files);
    if (!p) return { st: 'MISSING' };
    const need = maxLine(lines);
    const n = lineCount(rev, p);
    return { st: need && n < need ? `SHORT(${n}<${need})` : 'OK', p, n };
  });
  out.push([ref + lines, res[0].st, res[1].st, res[0].p || res[1].p || '-', [...cited].join(',')].join('\t'));
}
out.sort();
console.log(['reference', revA.slice(0, 8), revB.slice(0, 8), 'resolved path', 'cited in'].join('\t'));
console.log(out.join('\n'));
