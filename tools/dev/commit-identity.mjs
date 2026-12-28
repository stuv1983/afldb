#!/usr/bin/env node
/**
 * Commit-identity check (AFLDB-ISSUE-362). THE REPOSITORY IS PUBLIC, and the author and committer address of a commit
 * is published with it: no later file change removes it.
 *
 * Accepted: a GitHub no-reply address (`<name>@users.noreply.github.com`, with or without the account number),
 * GitHub's own merge committer, the commit co-author no-reply address, and the reserved test domains (RFC 2606/6761).
 * Anything else is refused: a mailbox, a `user@machine` address that git makes up when none is configured, or none.
 * The same holds for an address written in the author or committer name, in a `Key: Name <address>` line of a message
 * (`Co-Authored-By:`, `Signed-off-by:`), and for the tagger of an annotated tag.
 *
 *   node tools/dev/commit-identity.mjs                 the identity git would use now, and origin/main..HEAD
 *   node tools/dev/commit-identity.mjs --effective     the identity only (the pre-commit hook)
 *   node tools/dev/commit-identity.mjs --range A..B    those commits only
 *   node tools/dev/commit-identity.mjs --pre-push R    what a push to remote R would publish (the pre-push hook; reads
 *                                                      git's list of refs on stdin)
 *
 * It reads only: it never writes git configuration and never changes a commit. It NEVER prints an address, only the
 * commit, the role and the kind of address. It cannot tell whether an accepted no-reply address is the right account.
 * Other addresses in message text belong to `npm run evidence:check`. A merge made on github.com does not exist here
 * before it is published: only the account setting on GitHub protects it (docs/development/WORKFLOW.md).
 * Exit 0 clean, 1 refused identity, 2 could not check.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const IDENTITY_BASE = 'refs/remotes/origin/main';
const GITHUB_NOREPLY = /^(?:\d+\+)?[a-z0-9][a-z0-9-]*(?:\[bot\])?@users\.noreply\.github\.com$/;
const SERVICE_NOREPLY = /^noreply@(?:github|anthropic)\.com$/;
const RESERVED_DOMAIN = /@(?:[a-z0-9-]+\.)*(?:test|invalid|example|example\.(?:com|net|org))$/;
const MACHINE_DOMAIN = /@(?:[^.]*|.*\.(?:\(none\)|local|localdomain|localhost|lan|home|internal))$/;
const MAX_LISTED = 20;

/**
 * The problem with an author or committer address, or null when it is accepted. The text never holds the address.
 * @param {string} address
 * @returns {string | null}
 */
export function identityProblem(address) {
  const a = address.trim().toLowerCase();
  if (!a) return 'no address';
  if (GITHUB_NOREPLY.test(a) || SERVICE_NOREPLY.test(a) || RESERVED_DOMAIN.test(a)) return null;
  if (MACHINE_DOMAIN.test(a)) return 'an address made from a user and machine name';
  return 'a mailbox address, not a no-reply address';
}

/**
 * The problem with one author or committer, name and address together, or null. The text never holds either.
 * @param {string} name
 * @param {string} address
 * @returns {string | null}
 */
export function personProblem(name, address) {
  const inName = (name.match(/[^\s<>()"',;]+@[^\s<>()"',;]+/g) ?? []).some((a) => identityProblem(a));
  return [identityProblem(address), inName ? 'the name holds an address' : null].filter(Boolean).join(', ') || null;
}

const git = (root, args) => spawnSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 28 });

/** @returns {string[]} the problems of the identity git would use for a new commit in `root` */
export function effectiveIdentityProblems(root) {
  const problems = [];
  for (const [role, name] of [['author', 'GIT_AUTHOR_IDENT'], ['committer', 'GIT_COMMITTER_IDENT']]) {
    const r = git(root, ['var', name]);
    // git's own message can quote the address it made up, so it is not passed on.
    const [, person = '', address = ''] = (r.status === 0 && /^([^<>]*)<([^<>]*)>/.exec(r.stdout)) || [];
    const problem = personProblem(person, address);
    if (problem) problems.push(`${role}: ${problem}`);
  }
  return problems;
}

const PERSON = /^(author|committer|tagger) ([^<>]*)<([^<>]*)>/;
const TRAILER = /^[ \t]*([A-Za-z][A-Za-z0-9-]*):[ \t]*([^<>]*)<([^<>]*@[^<>]*)>/;

/**
 * The problems of one raw commit or tag object: author, committer, tagger, the tag a merge commit embeds (`mergetag`),
 * and the people named in message trailers.
 * @param {string} raw
 * @returns {string[]}
 */
export function objectProblems(raw) {
  const split = raw.indexOf('\n\n');
  const header = split < 0 ? raw : raw.slice(0, split);
  const problems = [];
  const add = (role, name, address) => { const p = personProblem(name, address); if (p) problems.push(`${role}: ${p}`); };
  const roles = new Set();
  for (const line of header.split('\n')) {
    // An embedded tag's own lines are continuation lines, so they start with one space.
    const embedded = line.startsWith(' ');
    const m = PERSON.exec(embedded ? line.slice(1) : line);
    if (!m) continue;
    if (!embedded) roles.add(m[1]);
    add(embedded ? `embedded tag, ${m[1]}` : m[1], m[2], m[3]);
  }
  for (const role of /^tree /.test(raw) ? ['author', 'committer'] : []) if (!roles.has(role)) problems.push(`${role}: no address`);
  for (const line of split < 0 ? [] : raw.slice(split + 2).split(/\r?\n/)) {
    const m = TRAILER.exec(line);
    if (m) add(`message, ${m[1]}`, m[2], m[3]);
  }
  return [...new Set(problems)];
}

/** Reads objects as a push would send them: a local `git replace` must not hide one. */
function readObjects(root, ids) {
  const objects = [];
  for (let i = 0; i < ids.length; i += 1000) {
    const batch = ids.slice(i, i + 1000);
    const r = spawnSync('git', ['--no-replace-objects', 'cat-file', '--batch'],
      { cwd: root, input: `${batch.join('\n')}\n`, windowsHide: true, maxBuffer: 1 << 28 });
    if (r.status !== 0) throw new Error('git could not read the commits');
    let at = 0;
    for (const id of batch) {
      const nl = r.stdout.indexOf(10, at);
      const [sha, type, size] = r.stdout.toString('latin1', at, nl).split(' ');
      if (nl < 0 || !/^\d+$/.test(size ?? '')) throw new Error(`git could not read ${id.slice(0, 12)}`);
      objects.push({ sha, type, raw: r.stdout.toString('utf8', nl + 1, nl + 1 + Number(size)) });
      at = nl + 2 + Number(size);
    }
  }
  return objects;
}

/** @returns {{ checked: number, problems: string[] }} */
function objectIdentityProblems(objects) {
  const problems = objects.map((o) => [o.sha, objectProblems(o.raw)]).filter(([, found]) => found.length)
    .map(([sha, found]) => `${sha.slice(0, 12)} ${found.join('; ')}`);
  return { checked: objects.length, problems };
}

function revList(root, args) {
  const r = git(root, ['--no-replace-objects', 'rev-list', ...args]);
  if (r.status !== 0) throw new Error('git could not read the range');
  return r.stdout.split('\n').filter(Boolean);
}

/**
 * Every commit of `range`, merges included, whose author, committer or trailer address is refused.
 * @returns {{ checked: number, problems: string[] }}
 */
export function rangeIdentityProblems(root, range) {
  if (!/^[^\s-]\S*$/.test(range)) throw new Error('the range must be A..B');
  return objectIdentityProblems(readObjects(root, revList(root, [range, '--'])));
}

/**
 * What a push would publish: every commit that no ref recorded for this remote reaches, on any branch or tag, and every
 * annotated tag. `stdin` holds git's pre-push lines: <local ref> <local id> <remote ref> <remote id>.
 * A push to an address instead of a named remote is compared with the refs recorded for `origin`.
 * @returns {{ checked: number, problems: string[] }}
 */
export function pushIdentityProblems(root, remote, stdin) {
  const objects = new Map(), tips = [], known = [];
  for (const line of stdin.split('\n').filter(Boolean)) {
    const [, local, , theirs] = line.split(' ');
    if (![local, theirs].every((id) => /^[0-9a-f]{40,64}$/.test(id ?? ''))) throw new Error('unexpected input from git push');
    if (/^0+$/.test(local)) continue; // a deletion publishes nothing
    if (!/^0+$/.test(theirs) && git(root, ['cat-file', '-e', theirs]).status === 0) known.push(theirs);
    let [object] = readObjects(root, [local]);
    while (object.type === 'tag') {
      objects.set(object.sha, object);
      [object] = readObjects(root, [/^object ([0-9a-f]+)$/m.exec(object.raw)?.[1] ?? '']);
    }
    if (object.type === 'commit') tips.push(object.sha);
  }
  if (tips.length) {
    // What origin has is published already, so a first push to another remote (a backup copy) is not refused for it.
    const named = git(root, ['remote']).stdout.split('\n').includes(remote) ? [remote] : [];
    for (const o of readObjects(root, revList(root, [...tips, '--not', ...known, ...new Set(['origin', ...named].map((r) => `--remotes=${r}`))]))) objects.set(o.sha, o);
  }
  return objectIdentityProblems([...objects.values()]);
}

/** @typedef {{ status: 'PASS' | 'WARN' | 'FAIL', label: string, details: string[] }} IdentityFinding */

/** @returns {IdentityFinding} */
function effectiveFinding(root, severity) {
  const problems = effectiveIdentityProblems(root);
  return problems.length
    ? { status: severity, label: 'commit identity (ISSUE-362): a new commit here would publish a refused address', details: [
      ...problems,
      'Set your GitHub no-reply address for this repository only: git config --local user.email <address from GitHub, Settings, Emails>.',
      'If GIT_AUTHOR_EMAIL or GIT_COMMITTER_EMAIL is set, it wins over the configuration.',
    ] }
    : { status: 'PASS', label: 'commit identity (ISSUE-362): new commits here use an accepted address', details: [] };
}

/** @returns {IdentityFinding} */
function rangeFinding(root, range, check = () => rangeIdentityProblems(root, range)) {
  let result;
  try { result = check(); } catch (error) {
    return { status: 'FAIL', label: `commit identity (ISSUE-362): could not check ${range}`, details: [String(error?.message ?? error)] };
  }
  const { checked, problems } = result;
  return problems.length
    ? { status: 'FAIL', label: `commit identity (ISSUE-362): ${problems.length} of ${checked} commit(s) in ${range} publish a refused address`, details: [
      ...problems.slice(0, MAX_LISTED),
      ...(problems.length > MAX_LISTED ? [`... and ${problems.length - MAX_LISTED} more`] : []),
      'Not pushed yet: fix the identity, then re-create your own commits (docs/development/WORKFLOW.md, "Commit identity").',
      'Already pushed: the address is public. Stop and ask the owner; do not force-push.',
    ] }
    : { status: 'PASS', label: `commit identity (ISSUE-362): ${checked} commit(s) in ${range} use accepted addresses`, details: [] };
}

/**
 * The gate. Only commits that are not on the recorded origin/main are judged, so published history never fails.
 * `effective` is the severity of a refused current identity: FAIL where commits follow, WARN where none do.
 *
 * @param {string} root
 * @param {{ base?: string, effective?: 'FAIL' | 'WARN' }} [options]
 * @returns {IdentityFinding[]}
 */
export function commitIdentityFindings(root, { base = IDENTITY_BASE, effective = 'FAIL' } = {}) {
  return [effectiveFinding(root, effective), rangeFinding(root, `${base}..HEAD`)];
}

export const IDENTITY_GATE_MODES = Object.freeze(['implementation', 'merge']);

export const IDENTITY_HOOKS = Object.freeze(['pre-commit', 'pre-merge-commit', 'pre-push']);

/** Whether git, in this worktree, would run the repository's hooks. Reads only: installing them is the owner's choice. */
function hooksFinding(root) {
  const missing = IDENTITY_HOOKS.filter((hook) => {
    const r = git(root, ['rev-parse', '--git-path', `hooks/${hook}`]);
    const file = resolve(root, r.stdout.trim());
    return r.status !== 0 || !existsSync(file) || !readFileSync(file, 'utf8').includes('commit-identity.mjs');
  });
  return missing.length
    ? { status: 'WARN', label: `commit identity (ISSUE-362): git does not run this check here (${missing.join(', ')})`, details: [
      'A push is not checked on this machine. To install the hooks for every worktree of this clone: npm run hooks:install.',
    ] }
    : { status: 'PASS', label: 'commit identity (ISSUE-362): git runs this check on commit, merge and push', details: [] };
}

/**
 * @param {string} mode the preflight mode
 * @param {string} root
 * @returns {IdentityFinding[]}
 */
export function commitIdentityStep(mode, root) {
  return IDENTITY_GATE_MODES.includes(mode) ? [...commitIdentityFindings(root), hooksFinding(root)] : [];
}

export function runCommitIdentity(argv, { cwd = process.cwd(), log = console.log, stdin = () => readFileSync(0, 'utf8') } = {}) {
  const top = git(cwd, ['rev-parse', '--show-toplevel']);
  const known = !argv.length || (argv.length === 1 && argv[0] === '--effective') || (argv.length === 2 && ['--range', '--pre-push'].includes(argv[0]));
  if (!known || top.status !== 0) {
    log(known ? 'Commit identity: REFUSED - not a git repository' : 'Usage: node tools/dev/commit-identity.mjs [--effective | --range A..B | --pre-push REMOTE]');
    return 2;
  }
  const root = top.stdout.trim();
  const findings = argv[0] === '--effective' ? [effectiveFinding(root, 'FAIL')]
    : argv[0] === '--range' ? [rangeFinding(root, argv[1])]
      : argv[0] === '--pre-push' ? [rangeFinding(root, 'this push', () => pushIdentityProblems(root, argv[1], stdin()))] : commitIdentityFindings(root);
  for (const f of findings) {
    log(`${f.status} ${f.label}`);
    for (const d of f.details) log(`     ${d}`);
  }
  if (findings.some((f) => /could not check/.test(f.label))) return 2;
  return findings.some((f) => f.status === 'FAIL') ? 1 : 0;
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync.native(process.argv[1]) === realpathSync.native(fileURLToPath(import.meta.url))) {
  process.exitCode = runCommitIdentity(process.argv.slice(2));
}
