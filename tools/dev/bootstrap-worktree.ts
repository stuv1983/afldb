/** Create one fresh worktree from fetched, clean, exact main, or remove one safely (docs/development/WORKTREES.md). */
import { spawnSync } from 'node:child_process';
import {
  constants,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmdirSync,
  symlinkSync,
  unlinkSync,
} from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Holds `<cycle>/<workstream>` worktrees, beside the primary repository. */
const LAYOUT_DIRECTORY = 'afldb-worktrees';
/** Cycle-shared dependency install, never a workstream name (those cannot start with `_`). */
const CYCLE_DEPENDENCIES = '_deps';

type Options = {
  issue: string;
  branch: string;
  target?: string;
  cycle?: string;
  workstream?: string;
  linkDeps?: string;
  remove?: string;
  handoffs: string[];
  help: boolean;
};

type Handoff = { relativePath: string; sourcePath: string; tracked: boolean };

type Checkout = { root: string; primary: string; base: string };

function usage(): void {
  console.log(`Usage, from the root of the checkout that is on main (the coordinator):

  npm run worktree:bootstrap -- --cycle YYYYMMDD[a-z] --workstream NAME --branch NAME [options]
      creates <base>/afldb-worktrees/<cycle>/<workstream>
  npm run worktree:bootstrap -- --issue NNN --branch NAME [options]
      creates <base>/afldb-issue-NNN (older layout)
  npm run worktree:bootstrap -- --remove PATH
      removes a finished worktree without force

<base> is the directory that holds the primary repository (the owner of .git), whichever
checkout the command runs from.

  --branch NAME               required new branch name, used exactly as given
  --cycle YYYYMMDD[a-z]       cycle directory, with --workstream
  --workstream NAME           workstream directory, with --cycle
  --issue NNN                 issue number; required without --workstream
  --path PATH                 explicit path instead: a sibling of the primary repository, or
                              afldb-worktrees/<cycle>/<workstream>
  --link-deps DIR             link node_modules to DIR/node_modules, only if it matches main's lockfile
  --copy-handoff PATH         repeatable approved AFLDB-ISSUE-NNN.md path only (needs --issue)

Creation fetches origin/main, requires clean exact local main, and uses that exact SHA. It never
reuses a branch, directory or worktree. If a step fails, only what this run created is undone.

Removal refuses a worktree that is in use, has an unfinished Git operation, or holds uncommitted,
untracked or ignored files. It detaches the node_modules link before Git
deletes anything, and deletes the branch only when origin/main contains it.`);
}

function need(argv: readonly string[], index: number, flag: string): string {
  const value = argv[index + 1];
  if (!value || value.startsWith('--')) throw new Error(`${flag} needs a value.`);
  return value;
}

function parseArgs(argv: readonly string[]): Options {
  const options: Options = { issue: '', branch: '', handoffs: [], help: false };
  for (let i = 0; i < argv.length; i += 1) {
    switch (argv[i]) {
      case '--issue': options.issue = need(argv, i, argv[i]); i += 1; break;
      case '--branch': options.branch = need(argv, i, argv[i]); i += 1; break;
      case '--path': options.target = need(argv, i, argv[i]); i += 1; break;
      case '--cycle': options.cycle = need(argv, i, argv[i]); i += 1; break;
      case '--workstream': options.workstream = need(argv, i, argv[i]); i += 1; break;
      case '--link-deps': options.linkDeps = need(argv, i, argv[i]); i += 1; break;
      case '--remove': options.remove = need(argv, i, argv[i]); i += 1; break;
      case '--copy-handoff': options.handoffs.push(need(argv, i, argv[i])); i += 1; break;
      case '--help': case '-h': options.help = true; break;
      default: throw new Error(`Unknown argument: ${argv[i]}`);
    }
  }
  if (options.help) return options;
  if (options.remove) {
    if (argv.length !== 2) throw new Error('--remove takes no other option.');
    return options;
  }
  if (!options.cycle !== !options.workstream) throw new Error('--cycle and --workstream go together.');
  if (options.workstream && options.target) throw new Error('use either --path or --cycle/--workstream, not both.');
  if (options.issue || !options.workstream) {
    const match = /^(?:AFLDB-ISSUE-)?(\d{3})$/i.exec(options.issue);
    if (!match) throw new Error('--issue must be NNN or AFLDB-ISSUE-NNN.');
    options.issue = match[1];
  }
  if (options.handoffs.length && !options.issue) throw new Error('--copy-handoff needs --issue.');
  if (!options.branch) throw new Error('--branch is required; choose the Claude/Codex branch name explicitly.');
  return options;
}

/** Without the variables a Git hook exports: they would redirect every command to another repository. */
function gitEnvironment(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_INDEX_FILE', 'GIT_PREFIX', 'GIT_NAMESPACE']) {
    delete env[name];
  }
  return env;
}

function runGit(root: string, args: readonly string[]) {
  const result = spawnSync('git', args, {
    cwd: root, encoding: 'utf8', windowsHide: true, env: gitEnvironment(), maxBuffer: 64 * 1024 * 1024,
  });
  return {
    status: result.status ?? 1,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? result.error?.message ?? '',
  };
}

function gitText(root: string, args: readonly string[]): string {
  const result = runGit(root, args);
  if (result.status !== 0) {
    throw new Error(result.stderr.trim() || `git ${args.join(' ')} failed`);
  }
  return result.stdout.trim();
}

function samePath(left: string, right: string): boolean {
  return resolve(left).toLowerCase() === resolve(right).toLowerCase();
}

function inside(root: string, path: string): boolean {
  const rel = relative(root, path);
  return rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
}

function worktreePaths(root: string): string[] {
  return gitText(root, ['worktree', 'list', '--porcelain'])
    .split(/\r?\n/)
    .filter((line) => line.startsWith('worktree '))
    .map((line) => line.slice('worktree '.length));
}

function approvedHandoffs(root: string, issue: string, paths: readonly string[]): Handoff[] {
  const allowed = new RegExp(`^(?:issues/open/)?AFLDB-ISSUE-${issue}(?:-[A-Za-z0-9._-]+)?\\.md$`, 'i');
  const result: Handoff[] = [];
  for (const raw of paths) {
    const relativePath = raw.replace(/\\/g, '/').replace(/^\.\//, '');
    if (!allowed.test(relativePath)) {
      throw new Error(`handoff '${raw}' is not an approved AFLDB-ISSUE-${issue} Markdown path`);
    }
    const sourcePath = resolve(root, ...relativePath.split('/'));
    if (!inside(root, sourcePath) || !existsSync(sourcePath) || !lstatSync(sourcePath).isFile()) {
      throw new Error(`handoff '${raw}' must be a regular file inside main`);
    }
    const tracked = runGit(root, ['ls-files', '--error-unmatch', '--', relativePath]).status === 0;
    result.push({ relativePath, sourcePath, tracked });
  }
  return result;
}

/** lstat, so a dangling link or junction counts as present. */
function present(path: string): boolean {
  return lstatSync(path, { throwIfNoEntry: false }) !== undefined;
}

function canonical(path: string): string {
  return existsSync(path) ? realpathSync(path) : resolve(path);
}

/** The checkout on main this command runs from, and the primary repository that owns its .git. */
function mainCheckout(cwd: string): Checkout {
  const root = realpathSync(gitText(cwd, ['rev-parse', '--show-toplevel']));
  if (!samePath(root, realpathSync(cwd))) throw new Error(`run from the main checkout root: ${root}`);
  if (gitText(root, ['branch', '--show-current']) !== 'main') {
    throw new Error('bootstrap must run from main; implementation worktrees may not create peers');
  }
  const commonDir = realpathSync(resolve(root, gitText(root, ['rev-parse', '--git-common-dir'])));
  const primary = dirname(commonDir);
  const registered = worktreePaths(root)[0];
  if (basename(commonDir) !== '.git' || !registered || !samePath(canonical(registered), primary)) {
    throw new Error(`cannot identify the primary repository from the common Git directory: ${commonDir}`);
  }
  return { root, primary, base: dirname(primary) };
}

function validCycle(value: string): boolean {
  const match = /^(\d{4})(\d{2})(\d{2})[a-z]?$/.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** Workstream or sibling directory name. No trailing dot or space, 8.3 alias or device name, which Windows would remap. */
function validName(value: string): boolean {
  return /^[a-z0-9](?:[a-z0-9._-]{0,62}[a-z0-9])?$/i.test(value)
    && !/^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(value);
}

/** Accept only `<base>/<name>` and `<base>/afldb-worktrees/<cycle>/<workstream>`, reached without links. */
function approvedLocation(checkout: Checkout, target: string): string {
  const parts = relative(checkout.base, target).split(sep);
  const sibling = parts.length === 1 && parts[0] !== '' && parts[0] !== '..' && !isAbsolute(parts[0])
    && parts[0].toLowerCase() !== LAYOUT_DIRECTORY;
  const layout = parts.length === 3 && parts[0].toLowerCase() === LAYOUT_DIRECTORY;
  if (!sibling && !layout) {
    throw new Error('worktree path must be a sibling of the primary repository or '
      + `${join(checkout.base, LAYOUT_DIRECTORY)}${sep}<cycle>${sep}<workstream>: ${target}`);
  }
  const name = parts[parts.length - 1];
  if (!validName(name)) {
    throw new Error(`directory name must use letters, digits, '.', '_' or '-' and start and end with a letter or digit: '${name}'`);
  }
  if (layout) {
    if (!validCycle(parts[1])) throw new Error(`cycle must be a real date, YYYYMMDD with an optional letter: '${parts[1]}'`);
    for (const parent of [join(checkout.base, parts[0]), join(checkout.base, parts[0], parts[1])]) {
      const stat = lstatSync(parent, { throwIfNoEntry: false });
      if (stat && !stat.isDirectory()) throw new Error(`not a plain directory (a file, link or junction): ${parent}`);
    }
  }
  return target;
}

function creationTarget(checkout: Checkout, options: Options): string {
  const target = options.workstream
    ? join(checkout.base, LAYOUT_DIRECTORY, options.cycle!, options.workstream)
    : resolve(checkout.base, options.target ?? `afldb-issue-${options.issue}`);
  if (options.workstream && !validName(options.workstream)) {
    throw new Error(`invalid workstream name '${options.workstream}'`);
  }
  approvedLocation(checkout, target);
  if (present(target)) throw new Error(`target directory already exists; refusing reuse: ${target}`);
  for (const path of worktreePaths(checkout.root)) {
    if (samePath(canonical(path), target)) {
      throw new Error(`target path is already registered as a worktree; review it manually: ${target}`);
    }
    if (inside(canonical(path), target)) throw new Error(`target is inside another worktree: ${path}`);
  }
  return target;
}

type LockPackage = {
  version?: string; integrity?: string; optional?: boolean; peer?: boolean; link?: boolean; os?: string[]; cpu?: string[];
};
type Lockfile = { packages?: Record<string, LockPackage> };

/**
 * Differences between a lockfile and an installed tree, as recorded in node_modules/.package-lock.json.
 * npm omits optional packages for other platforms, so an absent one is a difference only when it names this platform.
 * Optional peers stay exempt: npm may leave them out on their own platform.
 */
export function dependencyDifferences(
  wanted: Lockfile, installed: Lockfile, platform: { os: string; cpu: string } = { os: process.platform, cpu: process.arch },
): string[] {
  const want = wanted.packages ?? {};
  const have = installed.packages ?? {};
  const differences: string[] = [];
  for (const [path, entry] of Object.entries(want)) {
    if (!path.includes('node_modules/')) continue;
    const found = have[path];
    if (!found) {
      const native = !entry.peer && entry.os?.includes(platform.os) && entry.cpu?.includes(platform.cpu);
      if (!entry.optional || native) differences.push(`missing: ${path}@${entry.version}`);
    } else if (found.version !== entry.version || found.integrity !== entry.integrity) {
      differences.push(`different: ${path} is ${found.version}, the lockfile has ${entry.version}`);
    }
  }
  for (const path of Object.keys(have)) {
    if (path.includes('node_modules/') && !want[path]) differences.push(`not in the lockfile: ${path}`);
  }
  return differences;
}

type DependencyCheck = { source: string; differences: string[] };

/** Compare DIR/node_modules (or DIR itself when it is a node_modules) with the lockfile at `sha`. */
function checkDependencies(root: string, sha: string, directory: string): DependencyCheck {
  const given = basename(directory) === 'node_modules' ? directory : join(directory, 'node_modules');
  if (!existsSync(given)) return { source: given, differences: ['there is no node_modules directory'] };
  const source = realpathSync(given); // Link to the real directory, never to another link.
  const record = join(source, '.package-lock.json');
  if (!existsSync(record)) return { source, differences: ['there is no .package-lock.json, so no completed npm install'] };
  const wanted = JSON.parse(gitText(root, ['show', `${sha}:package-lock.json`])) as Lockfile;
  const installed = JSON.parse(readFileSync(record, 'utf8')) as Lockfile;
  const differences = dependencyDifferences(wanted, installed);
  for (const [path, entry] of Object.entries(installed.packages ?? {})) {
    if (path.startsWith('node_modules/') && !entry.link && !existsSync(join(dirname(source), path, 'package.json'))) {
      differences.push(`recorded but absent on disk: ${path}`);
    }
  }
  return { source, differences };
}

function describeDifferences(check: DependencyCheck, target: string): string {
  const shown = check.differences.slice(0, 5).map((line) => `  ${line}`);
  if (check.differences.length > shown.length) shown.push(`  and ${check.differences.length - shown.length} more`);
  const cycleDirectory = join(dirname(target), CYCLE_DEPENDENCIES);
  return `${check.source} does not match main's package-lock.json:\n${shown.join('\n')}\n`
    + `Do not link to it. Copy main's package.json and package-lock.json to an install directory (${cycleDirectory}\n`
    + "in the cycle layout), run 'npm ci' there and pass it with --link-deps, or run 'npm ci' in the new worktree.\n"
    + 'Never run npm in a worktree whose node_modules is a link.';
}

/** Remove a link or junction itself. rmdir/unlink act on the link and never on its target. */
function detachLink(path: string): void {
  if (!lstatSync(path).isSymbolicLink()) throw new Error(`not a link, refusing to remove it: ${path}`);
  if (process.platform === 'win32') rmdirSync(path);
  else unlinkSync(path);
}

/** Paths Git would lose or refuse on removal: uncommitted, untracked and ignored, without the node_modules link. */
function unsavedPaths(target: string): string[] {
  const linked = lstatSync(join(target, 'node_modules'), { throwIfNoEntry: false })?.isSymbolicLink() ?? false;
  const status = runGit(target, ['-c', 'core.quotepath=false', 'status', '--porcelain=v1', '--untracked-files=normal', '--ignored']);
  if (status.status !== 0) throw new Error(status.stderr.trim() || 'git status failed');
  // `git status` never reports edits to assume-unchanged (lower-case tag) or skip-worktree (S) files.
  const hidden = gitText(target, ['-c', 'core.quotepath=false', 'ls-files', '-v']).split(/\r?\n/)
    .filter((line) => /^(?:[a-z]|S) /.test(line)).map((line) => `${line} (hidden from git status)`);
  return [...status.stdout.split(/\r?\n/).filter(Boolean)
    .filter((line) => !(linked && /^(?:!!|\?\?) node_modules\/?$/.test(line))), ...hidden];
}

/** A stopped rebase, merge, cherry-pick, revert or bisect. Its state lives in the Git directory, which removal deletes. */
function unfinishedOperations(target: string): string[] {
  const gitDir = resolve(target, gitText(target, ['rev-parse', '--git-dir']));
  return ['rebase-merge', 'rebase-apply', 'MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'sequencer', 'BISECT_LOG']
    .filter((name) => existsSync(join(gitDir, name)));
}

/**
 * Windows refuses to rename a directory that a process holds open. Git would fail on it only after it had deleted the
 * files and the registration, so test first, while everything is still intact.
 */
function assertNotInUse(target: string): void {
  if (process.platform !== 'win32') return;
  const probe = `${target}.in-use-check-${process.pid}`;
  if (present(probe)) throw new Error(`cannot test whether the worktree is in use, this path exists: ${probe}`);
  try {
    renameSync(target, probe);
  } catch (error) {
    throw new Error(`the worktree is in use: close any terminal, editor or process in ${target} and retry `
      + `(${(error as NodeJS.ErrnoException).code}). Nothing was changed.`);
  }
  try {
    renameSync(probe, target);
  } catch (error) {
    throw new Error(`the worktree was moved and could not be moved back. Rename ${probe} to ${target} by hand `
      + `(${(error as NodeJS.ErrnoException).code}).`);
  }
}

function isRegistered(root: string, target: string): boolean {
  return worktreePaths(root).some((path) => samePath(canonical(path), target));
}

/**
 * Unforced removal of one worktree. The link goes first: with it in place, Git 2.56 for Windows unregisters the
 * worktree, exits 0 and leaves the directory and the junction behind.
 */
function removeWorktree(root: string, target: string): void {
  const unsaved = unsavedPaths(target);
  if (unsaved.length) {
    throw new Error(`the worktree holds files that removal would lose:\n${unsaved.map((line) => `  ${line}`).join('\n')}`);
  }
  const unfinished = unfinishedOperations(target);
  if (unfinished.length) {
    throw new Error(`a Git operation is unfinished in the worktree (${unfinished.join(', ')}); finish or abort it first`);
  }
  assertNotInUse(target);
  const link = join(target, 'node_modules');
  let source: string | undefined;
  if (lstatSync(link, { throwIfNoEntry: false })?.isSymbolicLink()) {
    source = existsSync(link) ? realpathSync(link) : undefined;
    detachLink(link);
  }
  const removed = runGit(root, ['worktree', 'remove', target]);
  if (removed.status !== 0 && isRegistered(root, target)) {
    if (source && existsSync(target) && !present(link)) symlinkSync(source, link, 'junction');
    throw new Error(removed.stderr.trim() || 'git worktree remove failed');
  }
  // Unregistered: never link again. A link in an orphaned directory would lead a later manual delete to the shared install.
  if (existsSync(target)) {
    throw new Error(`${removed.stderr.trim()}\nThe worktree is unregistered, but its directory was left behind without a dependency link: `
      + `${target}\nIt held only committed files. Close whatever uses it, check it, then delete it by hand.`);
  }
}

function removeIfEmpty(path: string): boolean {
  if (!existsSync(path) || readdirSync(path).length) return false;
  rmdirSync(path);
  return true;
}

type Undo = { label: string; run: () => void };

/** Undo this run's steps, newest first. Each step is independent, so one failure hides no other. */
function rollBack(steps: readonly Undo[]): string {
  const lines: string[] = [];
  let complete = true;
  for (const step of [...steps].reverse()) {
    try {
      step.run();
      lines.push(`  undone: ${step.label}`);
    } catch (error) {
      complete = false;
      lines.push(`  NOT undone: ${step.label}: ${error instanceof Error ? error.message : error}`);
    }
  }
  lines.push(complete
    ? 'Recovery: complete. This run left nothing behind.'
    : "Recovery: INCOMPLETE. Inspect the items above with 'git worktree list' and 'git branch -vv'; do not force.");
  return lines.join('\n');
}

function assertBranchIsFree(root: string, branch: string): void {
  const existing = runGit(root, ['show-ref', '--verify', '--hash', `refs/heads/${branch}`]);
  if (existing.status === 0) {
    throw new Error(`branch already exists at ${existing.stdout.trim()}; refusing stale/silent reuse`);
  }
  // Windows stores loose refs as files, so names that differ only in case collide.
  const similar = gitText(root, ['for-each-ref', '--format=%(refname:strip=2)', 'refs/heads'])
    .split(/\r?\n/).find((name) => name.toLowerCase() === branch.toLowerCase());
  if (similar) throw new Error(`branch '${similar}' differs from '${branch}' only in case`);
  if (gitText(root, ['ls-remote', '--heads', 'origin', `refs/heads/${branch}`])) {
    throw new Error(`branch '${branch}' already exists on origin; refusing stale/silent reuse`);
  }
}

function create(checkout: Checkout, options: Options): void {
  const { root } = checkout;
  if (runGit(root, ['check-ref-format', '--branch', options.branch]).status !== 0) {
    throw new Error(`invalid branch name '${options.branch}'`);
  }
  const handoffs = approvedHandoffs(root, options.issue, options.handoffs);
  const allowedUntracked = new Set(handoffs.filter((item) => !item.tracked).map((item) => `?? ${item.relativePath}`));
  const statusLines = gitText(root, ['-c', 'core.quotepath=false', 'status', '--porcelain=v1', '--untracked-files=all'])
    .split(/\r?\n/).filter(Boolean);
  const blockers = statusLines.filter((line) => !allowedUntracked.has(line));
  if (blockers.length) {
    throw new Error(`main is not clean; blocking path(s):\n${blockers.map((line) => `  ${line}`).join('\n')}`);
  }
  const target = creationTarget(checkout, options);

  console.log('Fetching origin/main before choosing the base SHA...');
  const fetched = runGit(root, ['fetch', '--prune', 'origin', 'main']);
  if (fetched.status !== 0) throw new Error(fetched.stderr.trim() || 'git fetch origin main failed');
  const mainSha = gitText(root, ['rev-parse', 'refs/heads/main^{commit}']);
  const originSha = gitText(root, ['rev-parse', 'refs/remotes/origin/main^{commit}']);
  if (mainSha !== originSha) {
    throw new Error(`local main is not exact fetched origin/main (main=${mainSha}, origin/main=${originSha})`);
  }
  assertBranchIsFree(root, options.branch);

  let dependencies: DependencyCheck | undefined;
  if (options.linkDeps) {
    dependencies = checkDependencies(root, mainSha, resolve(root, options.linkDeps));
    if (dependencies.differences.length) throw new Error(describeDifferences(dependencies, target));
  }

  // Every step below creates something new and fails if it exists, so what is undone is this run's own.
  const undo: Undo[] = [];
  try {
    const missingParents: string[] = [];
    for (let path = dirname(target); !existsSync(path); path = dirname(path)) missingParents.unshift(path);
    for (const path of [...missingParents, target]) {
      mkdirSync(path);
      // A parallel run may be using a parent by now: remove it only when empty.
      undo.push({
        label: `directory ${path}`,
        run: () => {
          if (path === target && existsSync(path) && readdirSync(path).length) throw new Error('it is not empty');
          removeIfEmpty(path);
        },
      });
    }
    gitText(root, ['branch', '--no-track', options.branch, mainSha]);
    undo.push({
      label: `branch ${options.branch}`,
      run: () => { gitText(root, ['branch', '-d', options.branch]); },
    });
    undo.push({
      label: `worktree ${target}`,
      run: () => {
        if (isRegistered(root, target)) removeWorktree(root, target);
      },
    });
    gitText(root, ['worktree', 'add', target, options.branch]);

    for (const handoff of handoffs) {
      if (handoff.tracked) {
        console.log(`Handoff already present at base SHA: ${handoff.relativePath}`);
        continue;
      }
      const destination = join(target, ...handoff.relativePath.split('/'));
      mkdirSync(dirname(destination), { recursive: true });
      copyFileSync(handoff.sourcePath, destination, constants.COPYFILE_EXCL);
      undo.push({ label: `copied handoff ${handoff.relativePath}`, run: () => unlinkSync(destination) });
      console.log(`Copied approved handoff only: ${handoff.relativePath}`);
    }

    if (dependencies) {
      const link = join(target, 'node_modules');
      symlinkSync(dependencies.source, link, 'junction');
      undo.push({ label: `dependency link ${link}`, run: () => detachLink(link) });
    }

    const status = gitText(target, ['status', '--short', '--branch']);
    console.log('\nWorktree bootstrap: CREATED');
    console.log(`Primary:   ${checkout.primary}`);
    console.log(`Branch:    ${options.branch}`);
    console.log(`Base SHA:  ${mainSha}`);
    console.log(`Worktree:  ${target}`);
    console.log(`node_modules: ${dependencies ? `linked to ${dependencies.source}` : 'not linked (see --link-deps)'}`);
    console.log(`Status:\n${status}`);
  } catch (error) {
    throw new Error(`${error instanceof Error ? error.message : error}\n${rollBack(undo)}`);
  }
}

function remove(checkout: Checkout, path: string): void {
  const { root, primary, base } = checkout;
  const target = approvedLocation(checkout, resolve(base, path));
  if (!worktreePaths(root).some((entry) => samePath(entry, target))) {
    throw new Error(`not a registered worktree: ${target}`);
  }
  if (!existsSync(target)) throw new Error(`registered, but the directory is missing; see 'git worktree prune --dry-run -v': ${target}`);
  if (samePath(target, root) || samePath(target, primary)) throw new Error(`refusing to remove the main or primary checkout: ${target}`);

  const branch = gitText(target, ['branch', '--show-current']);
  const head = gitText(target, ['rev-parse', 'HEAD^{commit}']);
  const merged = runGit(root, ['merge-base', '--is-ancestor', head, 'refs/remotes/origin/main']).status === 0;
  if (!branch && !merged) throw new Error(`detached HEAD ${head} is not in origin/main; give it a branch first`);

  try {
    removeWorktree(root, target);
  } catch (error) {
    throw new Error(`${error instanceof Error ? error.message : error}\nBranch kept: ${branch || '(detached)'} ${head}`);
  }
  console.log(`Worktree removed: ${target}`);
  if (branch && merged) {
    const deleted = runGit(root, ['branch', '-d', branch]);
    console.log(deleted.status === 0
      ? `Branch deleted (in origin/main): ${branch} ${head}`
      : `Branch kept: ${branch} ${head}: ${deleted.stderr.trim()}`);
  } else if (branch) {
    console.log(`Branch kept (not in origin/main): ${branch} ${head}`);
  }
  if (!samePath(dirname(target), base) && removeIfEmpty(dirname(target))) {
    console.log(`Empty cycle directory removed: ${dirname(target)}`);
  }
}

export function runBootstrap(argv: readonly string[], cwd = process.cwd()): number {
  try {
    const options = parseArgs(argv);
    if (options.help) { usage(); return 0; }
    const checkout = mainCheckout(cwd);
    if (options.remove) remove(checkout, options.remove);
    else create(checkout, options);
    return 0;
  } catch (error) {
    console.error(`Worktree bootstrap: BLOCKED\n${error instanceof Error ? error.message : error}`);
    return 1;
  }
}

if (process.argv[1] && samePath(process.argv[1], fileURLToPath(import.meta.url))) {
  process.exitCode = runBootstrap(process.argv.slice(2));
}
