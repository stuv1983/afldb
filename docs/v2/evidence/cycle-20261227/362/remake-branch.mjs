// AFLDB-ISSUE-362, cycle c1227: re-creates the commits of a branch that are not on origin/main with the no-reply identity git uses here.
//   node remake-branch.mjs <source ref> <new branch>        new commits only: the source is never moved and nothing is pushed
// Kept per commit: tree, message, author name, both dates and the shape of the history, merges included. An accepted address is kept too.
// It proves the result against the source and prints no address.
import { spawnSync } from 'node:child_process';
import { identityProblem, rangeIdentityProblems } from '../../../../../tools/dev/commit-identity.mjs';
const [, , source, target] = process.argv, base = 'refs/remotes/origin/main';
if (!/^claude\/c1227-remade-/.test(target ?? '')) throw new Error('the new branch must be claude/c1227-remade-*');
const git = (args, options = {}) => {
  const r = spawnSync('git', ['--no-replace-objects', ...args], { encoding: 'utf8', maxBuffer: 1 << 28, ...options });
  if (r.status !== 0) throw new Error(`git ${args[0]} failed`);
  return r.stdout;
};
const own = /<([^<>]+)>/.exec(git(['var', 'GIT_AUTHOR_IDENT']))[1];
if (identityProblem(own)) throw new Error('the identity git uses here is itself refused');
const list = (ref) => git(['rev-list', '--reverse', '--topo-order', `${base}..${ref}`]).split('\n').filter(Boolean);
const read = (sha) => { // name, address, date of each person; tree; parents; message, byte for byte
  const raw = git(['cat-file', 'commit', sha]), split = raw.indexOf('\n\n'), head = raw.slice(0, split).split('\n');
  const who = (role) => /^\S+ (.*?) ?<([^<>]*)> (.*)$/.exec(head.find((l) => l.startsWith(`${role} `))).slice(1);
  return { tree: head[0].slice(5), parents: head.filter((l) => l.startsWith('parent ')).map((l) => l.slice(7)), author: who('author'), committer: who('committer'), message: raw.slice(split + 2) };
};
const before = git(['rev-parse', `${source}^{commit}`]).trim(), made = new Map(), old = list(source);
for (const sha of old) {
  const c = read(sha), safe = (address) => (identityProblem(address) ? own : address);
  const env = { ...process.env, GIT_AUTHOR_NAME: c.author[0], GIT_AUTHOR_EMAIL: safe(c.author[1]), GIT_AUTHOR_DATE: `@${c.author[2]}`,
    GIT_COMMITTER_NAME: c.committer[0], GIT_COMMITTER_EMAIL: safe(c.committer[1]), GIT_COMMITTER_DATE: `@${c.committer[2]}` };
  made.set(sha, git(['commit-tree', c.tree, ...c.parents.flatMap((p) => ['-p', made.get(p) ?? p])], { input: c.message, env }).trim());
}
const tip = made.get(before);
let same = 0;
for (const [a, b] of made) {
  const x = read(a), y = read(b);
  if (x.tree === y.tree && x.message === y.message && x.author[0] === y.author[0] && x.author[2] === y.author[2] && x.committer[2] === y.committer[2]
    && y.parents.join() === x.parents.map((p) => made.get(p) ?? p).join()) same++;
}
git(['branch', '--no-track', target, tip]); // fails if it exists
const refused = (ref) => rangeIdentityProblems(process.cwd(), `${base}..${ref}`).problems.length;
const migrations = git(['diff', '--name-only', `${base}...${target}`, '--', 'src/db/migrations']).split('\n').filter(Boolean).map((f) => f.split('/').at(-1));
const checks = { 'commits identical apart from the address': `${same} of ${old.length}`, 'tip tree': git(['rev-parse', `${source}^{tree}`]).trim() === git(['rev-parse', `${target}^{tree}`]).trim() ? 'EQUAL' : 'DIFFER',
  'git diff': git(['diff', source, target]) === '' ? 'empty' : 'NOT EMPTY', 'refused identities': `${refused(source)} before, ${refused(target)} after`,
  'source unmoved': git(['rev-parse', `${source}^{commit}`]).trim() === before ? 'yes' : 'NO', migrations: migrations.join(', ') || 'none' };
console.log(`${source} ${before}\n  -> ${target} ${tip}\n${Object.entries(checks).map(([k, v]) => `     ${k}: ${v}`).join('\n')}`);
