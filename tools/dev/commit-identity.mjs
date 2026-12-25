#!/usr/bin/env node
/**
 * Commit-identity check (AFLDB-ISSUE-362). THE REPOSITORY IS PUBLIC, and the author and committer address of a commit
 * is published with it: no later file change removes it.
 *
 * Accepted: a GitHub no-reply address (`<name>@users.noreply.github.com`, with or without the account number),
 * GitHub's own merge committer, the commit co-author no-reply address, and the reserved test domains (RFC 2606/6761).
 * Anything else is refused: a mailbox, a `user@machine` address that git makes up when none is configured, or none.
 * The same holds for an address written in the author or committer name.
 *
 *   node tools/dev/commit-identity.mjs                 the identity git would use now, and origin/main..HEAD
 *   node tools/dev/commit-identity.mjs --effective     the identity only (the pre-commit hook)
 *   node tools/dev/commit-identity.mjs --range A..B    those commits only
 *
 * It reads only: it never writes git configuration and never changes a commit. It NEVER prints an address, only the
 * commit, the role and the kind of address. It cannot tell whether an accepted no-reply address is the right account.
 * `Co-Authored-By:` and other addresses in messages belong to `npm run evidence:check`.
 * Exit 0 clean, 1 refused identity, 2 could not check.
 */
import { spawnSync } from 'node:child_process';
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

/**
 * Every commit of `range`, merges included, whose author or committer address is refused.
 * @returns {{ checked: number, problems: string[] }}
 */
export function rangeIdentityProblems(root, range) {
  if (!/^[^\s-]\S*$/.test(range)) throw new Error('the range must be A..B');
  // A push sends the original objects, so a local `git replace` must not hide one.
  const r = git(root, ['--no-replace-objects', 'log', '--format=%H%x00%an%x00%ae%x00%cn%x00%ce', range, '--']);
  if (r.status !== 0) throw new Error('git could not read the range');
  const commits = r.stdout.split('\n').filter(Boolean).map((line) => line.split('\u0000'));
  const problems = [];
  for (const [sha, authorName, author, committerName, committer] of commits) {
    const found = [['author', authorName, author], ['committer', committerName, committer]]
      .map(([role, name, address]) => [role, personProblem(name, address)]).filter(([, problem]) => problem);
    if (found.length) problems.push(`${sha.slice(0, 12)} ${found.map(([role, problem]) => `${role}: ${problem}`).join('; ')}`);
  }
  return { checked: commits.length, problems };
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
function rangeFinding(root, range) {
  let result;
  try { result = rangeIdentityProblems(root, range); } catch (error) {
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

/**
 * @param {string} mode the preflight mode
 * @param {string} root
 * @returns {IdentityFinding[]}
 */
export function commitIdentityStep(mode, root) {
  return IDENTITY_GATE_MODES.includes(mode) ? commitIdentityFindings(root) : [];
}

export function runCommitIdentity(argv, { cwd = process.cwd(), log = console.log } = {}) {
  const top = git(cwd, ['rev-parse', '--show-toplevel']);
  const known = !argv.length || (argv.length === 1 && argv[0] === '--effective') || (argv.length === 2 && argv[0] === '--range');
  if (!known || top.status !== 0) {
    log(known ? 'Commit identity: REFUSED - not a git repository' : 'Usage: node tools/dev/commit-identity.mjs [--effective | --range A..B]');
    return 2;
  }
  const root = top.stdout.trim();
  const findings = argv[0] === '--effective' ? [effectiveFinding(root, 'FAIL')]
    : argv[0] === '--range' ? [rangeFinding(root, argv[1])] : commitIdentityFindings(root);
  for (const f of findings) {
    log(`${f.status} ${f.label}`);
    for (const d of f.details) log(`     ${d}`);
  }
  if (findings.some((f) => /could not check/.test(f.label))) return 2;
  return findings.some((f) => f.status === 'FAIL') ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]).toLowerCase() === resolve(fileURLToPath(import.meta.url)).toLowerCase()) {
  process.exitCode = runCommitIdentity(process.argv.slice(2));
}
