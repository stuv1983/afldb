/** DB-free regression coverage for the post-ISSUE-139 fail-fast workflow. */
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { computeChecksumRepresentations } from '../tools/db/migration-checksum';
import {
  baselineTotals,
  compareToBaseline,
  evaluateLintGate,
  parseBaseline,
  runLintGate,
  serialiseBaseline,
  summariseErrors,
  type LintGateOutcome,
} from '../tools/dev/lint-gate';
import {
  collectMigrationSources,
  compareAppliedMigrations,
  compareMigrationSets,
  findMigrationConflicts,
  migrationContentId,
  parseMigrationName,
  type MigrationEntry,
  type MigrationSource,
} from '../tools/db/migration-safety';
import {
  branchPolicyProblems,
  checkoutFinding,
  classifyWorktreeStatus,
  databaseTargetProblems,
  defaultsFor,
  LINT_GATE_MODES,
  lintGateStep,
  linuxHostPathProblems,
  msysEnvironmentProblem,
  parsePreflightArgs,
  probeDatabase,
  PROMOTION_OPERATIONAL_ARTIFACT_PATTERNS,
  worktreeFinding,
  type PreflightFinding,
} from '../tools/dev/preflight-core';
import {
  classifySeedTier,
  classifyTierP,
  EXPECTED_NODE_MAJOR,
  nodeVersionFinding,
  platformFinding,
  pythonFinding,
  REQUIRED_SOURCE_SNAPSHOTS,
  WITHHELD_SOURCE_INPUTS,
  withheldInputFindings,
  brownlowRehearsalSourceFinding,
  retiredPythonEnvFinding,
  SEED_COUNTS_SQL,
  seedTierFinding,
  snapshotFindings,
  testDsnProblems,
  TIER_P_EXPECTED,
  TIER_P_LABEL_ACTOR_EMAIL,
  TIER_P_ROOKIE_ACTOR_EMAIL,
  TIER_P_SIGNAL_SQL,
  tierPFinding,
  type TierPSignal,
} from '../tools/dev/test-preflight-core';
import { LAUNCHER_QUALIFIED_NODE_MAJORS } from '../tools/v2/rehearsal-package.mjs';
import { QUALIFIED_NODE_MAJORS } from '../tools/v2/rehearsal-resolution-guard.mjs';
import { ACTOR_EMAIL, EVIDENCE_PATH, EXPECTED_ROOKIES } from '../tools/v2/rebuild-tier-p';
import { dependencyDifferences, runBootstrap } from '../tools/dev/bootstrap-worktree';
import { runMergeReadiness } from '../tools/dev/merge-readiness';
import * as identity from '../tools/dev/commit-identity.mjs';
import * as evidence from '../tools/dev/evidence-check.mjs';
import * as rollbackFp from '../tools/v2/rollback-fingerprint';
import * as visualFp from '../tools/v2/visual-db-fingerprint.mjs';

/*
 * A pass-through spawnSync. A test may set `gitOverride` to answer one git invocation itself
 * (AFLDB-ISSUE-312's genuine-failure cases); every other call, and every call while it is
 * unset, reaches the real binary.
 */
type SpawnSyncResult = { status: number | null; stdout: string | null; stderr: string | null; error?: Error };
const childProcess = vi.hoisted(() => ({
  gitOverride: undefined as undefined | ((args: readonly string[]) => SpawnSyncResult | undefined),
  // AFLDB-ISSUE-364 B-07: answers the lint gate's `node eslint.js` spawn (command === process.execPath).
  nodeOverride: undefined as undefined | ((args: readonly string[]) => SpawnSyncResult | undefined),
}));
vi.mock('node:child_process', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:child_process')>();
  const spawnSync = (command: string, args: readonly string[], options: object) => {
    const answered = command === 'git'
      ? childProcess.gitOverride?.(args)
      : command === process.execPath ? childProcess.nodeOverride?.(args) : undefined;
    return answered ?? actual.spawnSync(command, args, options);
  };
  return { ...actual, spawnSync };
});

function migration(name: string, contentId = name): MigrationEntry {
  return { name, contentId, checksum: computeChecksumRepresentations(`-- ${contentId}\n`) };
}

function source(label: string, ...migrations: MigrationEntry[]): MigrationSource {
  return { label, migrations };
}

const scratch: string[] = [];
const bootstrapCli = 'bootstrap';
const readinessCli = 'readiness';

function git(cwd: string, ...args: string[]): string {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true });
  if (result.status !== 0) throw new Error(result.stderr || `git ${args.join(' ')} failed`);
  return result.stdout.trim();
}

function tool(cwd: string, script: string, ...args: string[]) {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const log = vi.spyOn(console, 'log').mockImplementation((...values) => stdout.push(values.join(' ')));
  const error = vi.spyOn(console, 'error').mockImplementation((...values) => stderr.push(values.join(' ')));
  try {
    const status = script === bootstrapCli
      ? runBootstrap(args, cwd)
      : runMergeReadiness(args, cwd);
    return { status, stdout: stdout.join('\n'), stderr: stderr.join('\n') };
  } finally {
    log.mockRestore();
    error.mockRestore();
  }
}

/*
 * AFLDB-ISSUE-364: a fixture checkout carries its own fake ESLint and ratchet baseline, so merge:ready
 * (and evaluateLintGate) run the REAL gate code against a tree whose lint result the test controls.
 * `output` is the JSON ESLint would print (`__ROOT__` is replaced by the checkout root) or raw text;
 * `baseline` is an object, raw text, or 'missing'; `eslint: false` leaves ESLint uninstalled.
 */
type LintFixture = {
  output?: unknown[] | string;
  baseline?: Record<string, Record<string, number>> | string | 'missing';
  eslint?: boolean;
};
const FAKE_ESLINT = `'use strict';
const fs = require('node:fs');
const path = require('node:path');
const raw = fs.readFileSync(path.join(__dirname, '..', 'output.json'), 'utf8');
process.stdout.write(raw.split('__ROOT__').join(process.cwd().replace(/\\\\/g, '/')));
process.exit(1);
`;

function writeLintFixture(root: string, lint: LintFixture = {}): void {
  if (lint.eslint !== false) {
    mkdirSync(join(root, 'node_modules', 'eslint', 'bin'), { recursive: true });
    writeFileSync(join(root, 'node_modules', 'eslint', 'bin', 'eslint.js'), FAKE_ESLINT);
    const output = lint.output ?? [];
    writeFileSync(join(root, 'node_modules', 'eslint', 'output.json'),
      typeof output === 'string' ? output : JSON.stringify(output));
  }
  if (lint.baseline !== 'missing') {
    mkdirSync(join(root, 'tools', 'dev'), { recursive: true });
    const baseline = lint.baseline ?? {};
    writeFileSync(join(root, 'tools', 'dev', 'lint-baseline.json'),
      typeof baseline === 'string' ? baseline : JSON.stringify(baseline));
  }
}

const lintResult = (file: string, ...rules: string[]) => ({
  filePath: `__ROOT__/${file}`,
  messages: rules.map((ruleId) => ({ ruleId, severity: 2 })),
});

function makeRepository(lint: LintFixture = {}) {
  const root = mkdtempSync(join(tmpdir(), 'afldb-workflow-'));
  scratch.push(root);
  const origin = join(root, 'origin.git');
  const main = join(root, 'main');
  mkdirSync(main);
  git(root, 'init', '--bare', origin);
  git(main, 'init', '-b', 'main');
  git(main, 'config', 'user.name', 'AFLDB Test');
  git(main, 'config', 'user.email', 'afldb-test@example.invalid');
  mkdirSync(join(main, 'src', 'db', 'migrations'), { recursive: true });
  writeFileSync(join(main, 'README.md'), 'fixture\n');
  writeFileSync(join(main, 'src', 'db', 'migrations', '001_base.sql'), 'SELECT 1;\n');
  writeLintFixture(main, lint);
  git(main, 'add', '.');
  git(main, 'commit', '-m', 'fixture base');
  git(main, 'remote', 'add', 'origin', origin);
  git(main, 'push', '-u', 'origin', 'main');
  return { root, main, origin, target: join(root, 'afldb-issue-145') };
}

function addFeature(main: string, target: string): void {
  git(main, 'worktree', 'add', '-b', 'codex/issue-145', target, 'main');
  git(target, 'config', 'user.name', 'AFLDB Test');
  git(target, 'config', 'user.email', 'afldb-test@example.invalid');
}

function writeReadinessRunbook(
  target: string,
  overrides: Partial<{ status: string; hardBlockers: string[]; expectedFiles: string[]; validation: string[] }> = {},
): void {
  const record = {
    status: 'ready',
    hardBlockers: [],
    expectedFiles: ['src/change.txt', 'issues/open/AFLDB-ISSUE-145.md'],
    validation: ['npm test -- focused: PASS'],
    ...overrides,
  };
  mkdirSync(join(target, 'issues', 'open'), { recursive: true });
  writeFileSync(
    join(target, 'issues', 'open', 'AFLDB-ISSUE-145.md'),
    `# Test runbook\n\n<!-- afldb-merge-readiness\n${JSON.stringify(record)}\n-->\n`,
  );
}

function commitReadyFeature(target: string, overrides = {}): void {
  mkdirSync(join(target, 'src'), { recursive: true });
  writeFileSync(join(target, 'src', 'change.txt'), 'scoped change\n');
  writeReadinessRunbook(target, overrides);
  git(target, 'add', '.');
  git(target, 'commit', '-m', 'issue change');
}

afterEach(() => {
  childProcess.gitOverride = undefined;
  childProcess.nodeOverride = undefined;
  for (const root of scratch.splice(0)) {
    rmSync(root, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
  }
});

describe('migration collision preflight', () => {
  it('keeps the current checkout migration numbers and names unique', () => {
    const entries = readdirSync(join(process.cwd(), 'src', 'db', 'migrations'))
      .filter((name) => name.endsWith('.sql'))
      .map((name) => migration(name));
    expect(findMigrationConflicts([source('current checkout', ...entries)])).toEqual([]);
  });

  it('parses the tracked migration naming contract', () => {
    expect(parseMigrationName('091_access_code_delete.sql')).toEqual({
      number: '091', description: 'access_code_delete',
    });
    expect(parseMigrationName('access_code_delete.sql')).toBeUndefined();
  });

  it('refuses a numeric-prefix collision across a branch and worktree', () => {
    const findings = findMigrationConflicts([
      source('ref:refs/heads/main', migration('079_nl_search_log_head_to_head_grain.sql', 'main')),
      source('worktree:D:/dev/afldb-issue-117', migration('079_access_code_delete.sql', 'branch')),
    ]);
    expect(findings).toEqual([expect.objectContaining({
      severity: 'error', code: 'duplicate-number',
      message: expect.stringMatching(/079.*access_code_delete.*nl_search_log_head_to_head_grain/),
    })]);
  });

  it('refuses one migration name with different contents, but collapses identical copies', () => {
    expect(findMigrationConflicts([
      source('main', migration('091_access_code_delete.sql', 'same')),
      source('current', migration('091_access_code_delete.sql', 'same')),
    ])).toEqual([]);
    expect(findMigrationConflicts([
      source('main', migration('091_access_code_delete.sql', 'before')),
      source('current', migration('091_access_code_delete.sql', 'edited')),
    ])).toEqual([expect.objectContaining({ code: 'duplicate-name', severity: 'error' })]);
  });

  it('treats checkout-only CRLF/LF differences as identical migration content', () => {
    expect(migrationContentId('BEGIN;\nSELECT 1;\nCOMMIT;\n'))
      .toBe(migrationContentId('BEGIN;\r\nSELECT 1;\r\nCOMMIT;\r\n'));
  });

  it('reports stale and branch-local migration sets deterministically', () => {
    const base = source('origin/main', migration('090_a.sql'), migration('091_b.sql'));
    const current = source('current', migration('090_a.sql'), migration('092_c.sql'));
    expect(compareMigrationSets(current, base, false).map((finding) => [finding.code, finding.severity]))
      .toEqual([
        ['missing-base-migration', 'error'],
        ['branch-local-migration', 'warning'],
      ]);
    expect(compareMigrationSets(current, base, true)[1].severity).toBe('error');
  });

  it('refuses pending, unknown and checksum-mismatched applied migrations', () => {
    const local = [
      migration('090_a.sql', 'a'), migration('091_b.sql', 'b'), migration('092_c.sql', 'c'),
    ];
    const findings = compareAppliedMigrations(local, [
      { name: '090_a.sql', checksum: local[0].checksum!.canonicalLf },
      { name: '091_b.sql', checksum: computeChecksumRepresentations('-- changed\n').canonicalLf },
      { name: '089_orphan.sql', checksum: '0'.repeat(64) },
    ]);
    expect(findings.map((finding) => finding.code).sort()).toEqual([
      'checksum-mismatch', 'pending-migration', 'unknown-applied-migration',
    ]);
  });
});

describe('AFLDB-ISSUE-312 migration source inventory on a detached HEAD', () => {
  const refLabels = (root: string) => collectMigrationSources(root).sources
    .map((entry) => entry.label).filter((label) => label.startsWith('ref:')).sort();

  it('scans a detached HEAD with the base, main, origin/main and unmerged refs', () => {
    const fixture = makeRepository();
    addFeature(fixture.main, fixture.target);
    // Attached: the checked-out branch is scanned even though it is merged into the base.
    expect(refLabels(fixture.target)).toEqual([
      'ref:refs/heads/codex/issue-145', 'ref:refs/heads/main', 'ref:refs/remotes/origin/main',
    ]);

    git(fixture.target, 'checkout', '--detach');
    const collected = collectMigrationSources(fixture.target);
    expect(collected.baseRef).toBe('refs/remotes/origin/main');
    // Detached: no symbolic ref is added, and the merged branch is no longer reserved.
    expect(refLabels(fixture.target)).toEqual(['ref:refs/heads/main', 'ref:refs/remotes/origin/main']);
    expect(collected.current.migrations.map((entry) => entry.name)).toEqual(['001_base.sql']);
    expect(collected.base.migrations.map((entry) => entry.name)).toEqual(['001_base.sql']);
  });

  it('still scans an unmerged branch from a detached HEAD', () => {
    const fixture = makeRepository();
    git(fixture.main, 'switch', '-c', 'codex/unmerged');
    writeFileSync(join(fixture.main, 'src', 'db', 'migrations', '002_unmerged.sql'), 'SELECT 2;\n');
    git(fixture.main, 'add', '.');
    git(fixture.main, 'commit', '-m', 'unmerged migration');
    git(fixture.main, 'checkout', '--detach', 'main');

    const collected = collectMigrationSources(fixture.main);
    const unmerged = collected.sources.find((entry) => entry.label === 'ref:refs/heads/codex/unmerged');
    expect(unmerged?.migrations.map((entry) => entry.name)).toEqual(['001_base.sql', '002_unmerged.sql']);
    expect(collected.current.migrations.map((entry) => entry.name)).toEqual(['001_base.sql']);
  });

  it('still throws on a genuine git symbolic-ref failure', () => {
    const fixture = makeRepository();
    const failures: SpawnSyncResult[] = [
      { status: 128, stdout: '', stderr: 'fatal: not a git repository (or any of the parent directories): .git\n' },
      // Exit 1 with a message is not the silent detached-HEAD result.
      { status: 1, stdout: '', stderr: 'fatal: ref HEAD is not a symbolic ref\n' },
      // Nor is exit 1 with output on stdout and an empty stderr.
      { status: 1, stdout: 'refs/heads/unexpected\n', stderr: '' },
      // git did not run at all.
      { status: null, stdout: null, stderr: null, error: new Error('spawnSync git ENOENT') },
    ];
    for (const failure of failures) {
      childProcess.gitOverride = (args) => (args[0] === 'symbolic-ref' ? failure : undefined);
      expect(() => collectMigrationSources(fixture.main)).toThrow(/^git symbolic-ref failed: /);
    }
    childProcess.gitOverride = (args) => (
      args[0] === 'symbolic-ref' ? { status: 128, stdout: '', stderr: 'fatal: broken\n' } : undefined
    );
    expect(() => collectMigrationSources(fixture.main)).toThrow('git symbolic-ref failed: fatal: broken');
    childProcess.gitOverride = (args) => (
      args[0] === 'symbolic-ref' ? { status: 1, stdout: 'refs/heads/unexpected\n', stderr: '' } : undefined
    );
    expect(() => collectMigrationSources(fixture.main))
      .toThrow('git symbolic-ref failed: unexpected output on exit 1: refs/heads/unexpected');
  });
});

describe('operator preflight safety', () => {
  it('keeps main merge-only without blocking merge or read-only sessions', () => {
    expect(branchPolicyProblems('implementation', 'main')).toEqual([
      'Implementation work must use a feature worktree; main is merge-only.',
    ]);
    expect(branchPolicyProblems('implementation', 'codex/issue-145')).toEqual([]);
    expect(branchPolicyProblems('merge', 'main')).toEqual([]);
    expect(branchPolicyProblems('merge', 'codex/issue-145')).toHaveLength(1);
    expect(branchPolicyProblems('read-only', 'main')).toEqual([]);
    expect(defaultsFor(parsePreflightArgs(['--mode', 'merge']))).not.toHaveProperty('dsnEnv');
    expect(defaultsFor(parsePreflightArgs(['--mode', 'read-only']))).not.toHaveProperty('dsnEnv');
  });

  it('accepts only environment-variable names for database configuration', () => {
    expect(parsePreflightArgs(['--mode', 'rebuild', '--dsn-env', 'AFLDB_TEST_DATABASE_URL']))
      .toMatchObject({ mode: 'rebuild', dsnEnv: 'AFLDB_TEST_DATABASE_URL' });
    expect(() => parsePreflightArgs(['--dsn-env', 'postgresql://user:secret@host/db']))
      .toThrow(/never a DSN/);
  });

  it('refuses test-vs-dev target mistakes', () => {
    expect(databaseTargetProblems('rebuild', 'afldb_test', 'afldb_dev')).toContain(
      "connected to 'afldb_dev', expected 'afldb_test'",
    );
    expect(databaseTargetProblems('rebuild', undefined, 'afldb_dev')).toContain(
      "mode 'rebuild' requires a *_test source database, got 'afldb_dev'",
    );
    expect(databaseTargetProblems('deploy', undefined, 'afldb_test')).toContain(
      "deploy preflight must not target a *_test database, got 'afldb_test'",
    );
  });

  it('detects the exact Git Bash path conversion seen in ISSUE-139', () => {
    expect(linuxHostPathProblems('/home/arm/example.dump')).toEqual([]);
    expect(linuxHostPathProblems('C:/Program Files/Git/home/arm/example.dump'))
      .toContain('looks like a Windows/MSYS-rewritten path');
    expect(msysEnvironmentProblem('promotion', { MSYSTEM: 'MINGW64' }))
      .toMatch(/MSYS_NO_PATHCONV=1/);
    expect(msysEnvironmentProblem('promotion', {
      MSYSTEM: 'MINGW64', MSYS_NO_PATHCONV: '1',
    })).toBeUndefined();
  });
});

describe('AFLDB-ISSUE-412 test-environment preflight (--mode test)', () => {
  it('accepts --expect-base tier-p (round 2) and still refuses an unknown base', () => {
    expect(defaultsFor(parsePreflightArgs(['--mode', 'test', '--expect-base', 'tier-p'])).expectBase).toBe('tier-p');
    expect(() => parsePreflightArgs(['--mode', 'test', '--expect-base', 'tierp'])).toThrow(/Unknown --expect-base/);
  });

  it('parses --mode test, defaults the base to any, and never inherits deploy defaults', () => {
    const options = defaultsFor(parsePreflightArgs(['--mode', 'test']));
    expect(options).toMatchObject({ mode: 'test', expectBase: 'any' });
    expect(options).not.toHaveProperty('dsnEnv');
    expect(options).not.toHaveProperty('expectDatabase');
    expect(defaultsFor(parsePreflightArgs(['--mode', 'test', '--expect-base', 'seeded'])).expectBase).toBe('seeded');
  });

  it('refuses --expect-base outside test mode, unknown tiers and DSN-shaped options in test mode', () => {
    expect(() => parsePreflightArgs(['--mode', 'rebuild', '--expect-base', 'seeded'])).toThrow(/only valid with --mode test/);
    expect(() => parsePreflightArgs(['--mode', 'test', '--expect-base', 'full'])).toThrow(/Unknown --expect-base/);
    expect(() => parsePreflightArgs(['--mode', 'test', '--dsn-env', 'AFLDB_TEST_DATABASE_URL'])).toThrow(/refused/);
    expect(() => parsePreflightArgs(['--mode', 'test', '--expect-database', 'afldb_test'])).toThrow(/refused/);
  });

  it('requires a *_test database in test mode', () => {
    expect(databaseTargetProblems('test', undefined, 'afldb_dev')).toContain(
      "mode 'test' requires a *_test source database, got 'afldb_dev'",
    );
    expect(databaseTargetProblems('test', 'afldb_v2_x_test', 'afldb_v2_x_test')).toEqual([]);
  });

  it('refuses unsafe test DSNs before connecting, without printing the value', () => {
    expect(testDsnProblems('postgres://u:pw@h:5432/afldb_v2_x_test')).toEqual([]);
    expect(testDsnProblems('postgres://u:pw@h/afldb_dev')).toEqual(expect.arrayContaining([
      "database 'afldb_dev' does not end in _test",
    ]));
    expect(testDsnProblems('mysql://u:pw@h/x_test')).toContain('unexpected scheme mysql:');
    const unparseable = testDsnProblems('not a url pw=secret');
    expect(unparseable).toHaveLength(1);
    expect(unparseable[0]).not.toContain('secret');
  });

  it('refuses a Node major other than the hosts\' by default (AFLDB-ISSUE-414) and warns on a non-Linux platform', () => {
    expect(nodeVersionFinding('v22.23.2').status).toBe('PASS');
    expect(nodeVersionFinding('v22.24.0', true).status).toBe('PASS');
    for (const v of ['v26.13.1', 'v24.24.0', 'v20.19.0', 'v23.0.0', 'v220.0.0', '', 'garbage']) {
      const refused = nodeVersionFinding(v);
      expect(refused.status, v).toBe('FAIL');
      expect(refused.label, v).toContain('refused before the run');
      expect(refused.details.join(' '), v).toContain('--allow-unsupported-node');
      // The explicit opt-in is a labelled, non-authoritative warning, never a pass.
      const allowed = nodeVersionFinding(v, true);
      expect(allowed.status, v).toBe('WARN');
      expect(allowed.label, v).toContain('NOT authoritative');
    }
    expect(EXPECTED_NODE_MAJOR).toBe(22);
    expect(platformFinding('linux').status).toBe('PASS');
    expect(platformFinding('win32').status).toBe('WARN');
  });

  it('declares one supported Node runtime everywhere it is stated (AFLDB-ISSUE-414)', () => {
    const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');
    const pkg = JSON.parse(read('package.json')) as { engines?: { node?: string } };
    const lockRoot = (JSON.parse(read('package-lock.json')) as { packages: Record<string, { engines?: unknown }> }).packages[''];
    // engines is advisory (npm warns, no engine-strict): it documents the runtime without refusing an operator's
    // tooling on another major. npm mirrors it into the lockfile root, so the two must agree or the next npm install
    // would rewrite package-lock.json (and every lockfile_sha256 bound from it).
    expect(pkg.engines).toEqual({ node: `${EXPECTED_NODE_MAJOR}.x` });
    expect(lockRoot.engines).toEqual(pkg.engines);
    expect([...QUALIFIED_NODE_MAJORS]).toEqual([EXPECTED_NODE_MAJOR]);
    expect([...LAUNCHER_QUALIFIED_NODE_MAJORS]).toEqual([EXPECTED_NODE_MAJOR]);
    const unit = /ExecStart=\S*\/node\/v(\d+)\.(\d+)\.(\d+)\/bin\/node /.exec(read('deploy/afldb.service'));
    expect(unit, 'deploy/afldb.service pins an nvm Node').not.toBeNull();
    const hostVersion = `v${unit![1]}.${unit![2]}.${unit![3]}`;
    expect(Number(unit![1])).toBe(EXPECTED_NODE_MAJOR);
    for (const wrapper of ['deploy/afldb-settle-afltables.sh', 'deploy/afldb-settle-afl-api.sh', 'deploy/afldb-settle-afl-api-brownlow.sh']) {
      expect(read(wrapper), wrapper).toContain(`/.nvm/versions/node/${hostVersion}/bin/node`);
    }
    expect(read('docs/testing.md')).toContain(`**${EXPECTED_NODE_MAJOR}** (hosts: ${hostVersion} under nvm`);
  });

  it('accepts --allow-unsupported-node in test mode only (AFLDB-ISSUE-414)', () => {
    expect(parsePreflightArgs(['--mode', 'test']).allowUnsupportedNode).toBeUndefined();
    expect(defaultsFor(parsePreflightArgs(['--mode', 'test', '--allow-unsupported-node'])).allowUnsupportedNode).toBe(true);
    for (const mode of ['implementation', 'merge', 'read-only', 'rebuild', 'deploy']) {
      expect(() => parsePreflightArgs(['--mode', mode, '--allow-unsupported-node']), mode)
        .toThrow(/only valid with --mode test/);
    }
  });

  it('accepts --db-free in test mode only, and never together with an expected base (AFLDB-ISSUE-445)', () => {
    expect(parsePreflightArgs(['--mode', 'test', '--db-free']).dbFree).toBe(true);
    for (const args of [['--mode', 'deploy', '--db-free'], ['--mode', 'test', '--db-free', '--expect-base', 'seeded']]) {
      expect(() => parsePreflightArgs(args), args.join(' ')).toThrow(/--db-free is only valid/);
    }
  });

  it('the real test preflight is BLOCKED on an unsupported major before anything else is probed (AFLDB-ISSUE-414)', () => {
    // Runs on every major and asserts what THIS runtime must report: on Node 22 the Node line passes; on any other
    // major it is the first line and a blocker, and the opt-in turns it into a labelled warning. The rest of the
    // report depends on the checkout (snapshots, Python), so only the Node line and its effect are asserted.
    const run = (extra: string[]) => spawnSync(process.execPath, ['--import', 'tsx', 'tools/dev/preflight.ts', '--mode', 'test', ...extra], {
      cwd: process.cwd(), encoding: 'utf8', timeout: 120_000, shell: false,
      env: { ...process.env, AFLDB_TEST_DATABASE_URL: '' },
    });
    const nodeLine = (out: string) => out.split(/\r?\n/).find((l) => /\bNode v?\d/.test(l)) ?? '';
    const strict = run([]);
    const lines = strict.stdout.split(/\r?\n/).filter((l) => /^(PASS|WARN|FAIL)\b/.test(l));
    expect(lines[0], strict.stdout).toMatch(/\bNode v?\d/);
    if (Number(process.versions.node.split('.')[0]) === EXPECTED_NODE_MAJOR) {
      expect(nodeLine(strict.stdout)).toMatch(/^PASS\b/);
    } else {
      expect(nodeLine(strict.stdout)).toMatch(/^FAIL\b.*refused before the run/);
      expect(strict.stdout).toContain('Test preflight result: BLOCKED');
      expect(strict.status).toBe(1);
      expect(nodeLine(run(['--allow-unsupported-node']).stdout)).toMatch(/^WARN\b.*NOT authoritative/);
    }
  }, 180_000);

  it('fails a Python that does not run or cannot import psycopg, with a platform-specific remedy', () => {
    expect(pythonFinding('/x/.venv/bin/python', { spawned: true, version: '3.12.3', psycopg: true }, 'linux').status).toBe('PASS');
    const linux = pythonFinding('python3', { spawned: true, version: '3.12.3', psycopg: false }, 'linux');
    expect(linux.status).toBe('FAIL');
    expect(linux.details.join(' ')).toContain('--require-hashes');
    const windows = pythonFinding('python', { spawned: false, psycopg: false }, 'win32');
    expect(windows.status).toBe('FAIL');
    expect(windows.details.join(' ')).toContain('AFLDB_PYTHON');
  });

  it('fails the retired AFLDB_TEST_PYTHON when it is the only setting, and warns when AFLDB_PYTHON also is', () => {
    expect(retiredPythonEnvFinding({})).toBeUndefined();
    expect(retiredPythonEnvFinding({ AFLDB_TEST_PYTHON: '/p' })?.status).toBe('FAIL');
    expect(retiredPythonEnvFinding({ AFLDB_TEST_PYTHON: '/p', AFLDB_PYTHON: '/q' })?.status).toBe('WARN');
  });

  it('reports every missing source snapshot by path, and passes present ones', () => {
    const all = snapshotFindings(() => false);
    expect(all).toHaveLength(REQUIRED_SOURCE_SNAPSHOTS.length);
    expect(all.every((f) => f.status === 'FAIL')).toBe(true);
    expect(all.map((f) => f.label)).toContain('source snapshot data/sources/draftguru/full-history-20260826 is missing');
    expect(snapshotFindings(() => true).every((f) => f.status === 'PASS')).toBe(true);
  });

  it('keeps owner-withheld inputs out of the required inventory: absent passes, present warns (ISSUE-412 round 2)', () => {
    const withheld = WITHHELD_SOURCE_INPUTS.map((w) => w.path);
    expect(withheld).toContain('data/sources/afl_api/fixtures/afl-api-2025-2026-10-20-014218');
    expect(REQUIRED_SOURCE_SNAPSHOTS.some((r) => withheld.includes(r.path))).toBe(false);
    expect(withheldInputFindings(() => false).every((f) => f.status === 'PASS')).toBe(true);
    const present = withheldInputFindings(() => true);
    expect(present.every((f) => f.status === 'WARN')).toBe(true);
    expect(present[0].details.join(' ')).toMatch(/not authorised/);
    expect(withheld).toContain('data/sources/afl_api/brownlow/afl-api-brownlow-2025-2026-10-20-014218');
    // AFLDB-ISSUE-413: no test reads a withheld input any more.
    expect(WITHHELD_SOURCE_INPUTS.every((w) => w.readBy.length === 0)).toBe(true);
  });

  it('checks the re-pinned ISSUE-413 rehearsal source root only when it is set, and blocks a broken one', () => {
    expect(brownlowRehearsalSourceFinding(undefined, () => { throw new Error('must not be called'); }).status).toBe('PASS');
    expect(brownlowRehearsalSourceFinding('/r', () => null).status).toBe('PASS');
    const bad = brownlowRehearsalSourceFinding('/r', () => 'refused: fixtures afl-api-2025-x is not under /r');
    expect(bad.status).toBe('FAIL');
    expect(bad.details[0]).toMatch(/not under/);
    // The real verifier refuses an empty root, naming the first missing snapshot, without throwing.
    const root = mkdtempSync(join(tmpdir(), 'afldb-413-'));
    try { expect(rehearsalSourceProblem(root)).toMatch(/^refused: fixtures snapshot afl-api-2025-2026-12-21-214621 is not under/); }
    finally { rmSync(root, { recursive: true, force: true }); }
  });

  it('classifies schema-only, seeded and partial bases and judges them against the expected tier', () => {
    const empty = { clubs: 0, organizations: 0, afltables_source: 0, seasons: 0, players: 0, matches: 0, draft_picks: 0, award_winners: 0 };
    const seeded = { clubs: 24, organizations: 21, afltables_source: 1, seasons: 130, players: 13000, matches: 16000, draft_picks: 6810, award_winners: 4000 };
    const leaked = { ...empty, clubs: 2, seasons: 1, matches: 1 };
    expect(classifySeedTier(empty)).toBe('schema-only');
    expect(classifySeedTier(seeded)).toBe('seeded');
    expect(classifySeedTier(leaked)).toBe('partial');
    // AFLDB-ISSUE-412 review F-101: a schema-only base holding only leaked fixture clubs is partial, never schema-only.
    expect(classifySeedTier({ ...empty, clubs: 2, organizations: 2 })).toBe('partial');
    expect(classifySeedTier({ ...empty, afltables_source: 1 })).toBe('partial');
    expect(seedTierFinding('seeded', seeded, 'seeded').status).toBe('PASS');
    expect(seedTierFinding('schema-only', empty, 'seeded').status).toBe('FAIL');
    expect(seedTierFinding('schema-only', empty, 'any').status).toBe('WARN');
    expect(seedTierFinding('schema-only', empty, 'schema-only').status).toBe('PASS');
    expect(seedTierFinding('partial', leaked, 'any').status).toBe('FAIL');
    expect(SEED_COUNTS_SQL).toMatch(/::int AS award_winners/);
    expect(SEED_COUNTS_SQL).not.toMatch(/\b(INSERT|UPDATE|DELETE|DROP|TRUNCATE)\b/i);
  });

  describe('tier P overlay detection (--expect-base tier-p, ISSUE-412 round 2 S6)', () => {
    const empty = { clubs: 0, organizations: 0, afltables_source: 0, seasons: 0, players: 0, matches: 0, draft_picks: 0, award_winners: 0 };
    const seeded = { clubs: 24, organizations: 21, afltables_source: 1, seasons: 130, players: 13000, matches: 16000, draft_picks: 6810, award_winners: 4000 };
    const present: TierPSignal = { label_overrides: 64, rookie_overrides: 8, labelled_matches: 64 };
    const absent: TierPSignal = { label_overrides: 0, rookie_overrides: 0, labelled_matches: 0 };

    it('pins the signal to the overlay tool: constants, actor emails and the evidence entry count', () => {
      const evidence = JSON.parse(readFileSync(join(process.cwd(), EVIDENCE_PATH), 'utf8')) as { entries: unknown[] };
      expect(TIER_P_EXPECTED.labels).toBe(evidence.entries.length);
      expect(TIER_P_EXPECTED.rookies).toBe(EXPECTED_ROOKIES);
      expect(TIER_P_ROOKIE_ACTOR_EMAIL).toBe(ACTOR_EMAIL);
      const applier = readFileSync(join(process.cwd(), 'tools/v2/apply-gap029-match-events.ts'), 'utf8');
      expect(applier).toContain(`'${TIER_P_LABEL_ACTOR_EMAIL}'`);
    });

    it('classifies present, absent and partial overlays by the exact signature, never a loose threshold', () => {
      expect(classifyTierP(present)).toBe('present');
      expect(classifyTierP(absent)).toBe('absent');
      // a tier S base with some labelled matches from elsewhere but no overlay overrides is still absent
      expect(classifyTierP({ ...absent, labelled_matches: 3 })).toBe('absent');
      // interrupted or hand-edited overlays are partial: one family only, one short, one over, or labels without effect
      expect(classifyTierP({ ...present, rookie_overrides: 0 })).toBe('partial');
      expect(classifyTierP({ ...present, label_overrides: 0 })).toBe('partial');
      expect(classifyTierP({ ...present, label_overrides: 63 })).toBe('partial');
      expect(classifyTierP({ ...present, label_overrides: 65 })).toBe('partial');
      expect(classifyTierP({ ...present, rookie_overrides: 7 })).toBe('partial');
      expect(classifyTierP({ ...present, rookie_overrides: 9 })).toBe('partial');
      expect(classifyTierP({ ...present, labelled_matches: 63 })).toBe('partial');
      expect(classifyTierP({ ...present, labelled_matches: 65 })).toBe('partial');
    });

    it('is READY only on a seeded base that carries the overlay when tier-p is expected', () => {
      expect(seedTierFinding('seeded', seeded, 'tier-p').status).toBe('PASS');
      expect(tierPFinding('seeded', present, 'tier-p')).toMatchObject({ status: 'PASS' });
    });

    it('is BLOCKED naming the overlay step and the docs section when the base lacks it, is partial, or is not seeded', () => {
      const lacks = tierPFinding('seeded', absent, 'tier-p');
      expect(lacks?.status).toBe('FAIL');
      expect(lacks?.details.join(' ')).toMatch(/rebuild-tier-p\.ts/);
      expect(lacks?.details.join(' ')).toContain('"Tier P overlay"');
      expect(lacks?.details.join(' ')).toMatch(/G-a and G-b/);
      const half = tierPFinding('seeded', { ...present, label_overrides: 10 }, 'tier-p');
      expect(half?.status).toBe('FAIL');
      expect(half?.details.join(' ')).toMatch(/Drop the copy and rebuild/);
      const schemaOnly = seedTierFinding('schema-only', empty, 'tier-p');
      expect(schemaOnly.status).toBe('FAIL');
      expect(schemaOnly.details.join(' ')).toContain('"Tier P overlay"');
      const partialBase = seedTierFinding('partial', { ...empty, clubs: 2 }, 'tier-p');
      expect(partialBase.status).toBe('FAIL');
      // no overlay read on a base that is not seeded
      expect(tierPFinding('schema-only', null, 'tier-p')).toBeUndefined();
      expect(tierPFinding('partial', null, 'tier-p')).toBeUndefined();
    });

    it('states under --expect-base seeded or any that G-a and G-b need the overlay, as INFO or WARN and never FAIL', () => {
      for (const expected of ['seeded', 'any'] as const) {
        const lacks = tierPFinding('seeded', absent, expected);
        expect(lacks?.status).toBe('INFO');
        expect(lacks?.label).toMatch(/gridley-corpus G-a and G-b/);
        expect(tierPFinding('seeded', present, expected)?.status).toBe('INFO');
        expect(tierPFinding('seeded', { ...present, label_overrides: 1 }, expected)?.status).toBe('WARN');
      }
      expect(seedTierFinding('seeded', seeded, 'seeded').status).toBe('PASS');
    });

    it('says nothing about the overlay when a schema-only base is expected', () => {
      expect(tierPFinding('seeded', present, 'schema-only')).toBeUndefined();
      expect(tierPFinding('schema-only', null, 'schema-only')).toBeUndefined();
      expect(seedTierFinding('schema-only', empty, 'schema-only').status).toBe('PASS');
    });

    it('reads the signal with one read-only, cast SELECT that names the overlay actors by exact email', () => {
      expect(TIER_P_SIGNAL_SQL).toMatch(/^\s*SELECT/);
      expect(TIER_P_SIGNAL_SQL).not.toMatch(/\b(INSERT|UPDATE|DELETE|DROP|TRUNCATE|ALTER|CREATE|GRANT)\b/i);
      expect(TIER_P_SIGNAL_SQL).toContain(`u.email = '${TIER_P_LABEL_ACTOR_EMAIL}'`);
      expect(TIER_P_SIGNAL_SQL).toContain(`u.email = '${TIER_P_ROOKIE_ACTOR_EMAIL}'`);
      for (const column of ['label_overrides', 'rookie_overrides', 'labelled_matches']) {
        expect(TIER_P_SIGNAL_SQL).toContain(`::int AS ${column}`);
      }
    });
  });

  it('exposes the documented package scripts', () => {
    const scripts = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')).scripts as Record<string, string>;
    expect(scripts['test:preflight']).toBe('tsx tools/dev/preflight.ts --mode test');
    expect(scripts['test:unit']).toContain('--exclude "tests/integration/**"');
    for (const file of ['tests/integration/', 'tests/fitzroy-core-import.test.ts', 'tests/special-records-replay-parity.test.ts']) {
      expect(scripts['test:integration']).toContain(file);
    }
  });
});

describe('AFLDB-ISSUE-243 promotion source vs target preflight', () => {
  const promotion = (...args: string[]) => defaultsFor(parsePreflightArgs(['--mode', 'promotion', ...args]));
  const LOCAL = [migration('001_base.sql')];
  const APPLIED = LOCAL.map((entry) => ({ name: entry.name, checksum: entry.checksum!.raw }));

  function fakeProbe(database: string, role: string, ledger: () => Promise<{ name: string; checksum: string }[]>) {
    return { identity: vi.fn(async () => ({ database, role })), appliedMigrations: vi.fn(ledger) };
  }
  const deniedLedger = () => Promise.reject(new Error('permission denied for schema afldb_meta'));

  async function probeTarget(role: string, database = 'afldb_dev', env = 'dev') {
    const options = promotion('--environment', env, '--promotion-side', 'target',
      '--dsn-env', 'AFLDB_IMPORT_DATABASE_URL', '--expect-role', role);
    const probe = fakeProbe(database, role, deniedLedger);
    const findings: PreflightFinding[] = [];
    await probeDatabase(probe, {
      mode: options.mode, promotionSide: options.promotionSide, dsnEnv: options.dsnEnv!,
      expectedDatabase: options.expectDatabase, expectedRole: options.expectRole, localMigrations: LOCAL,
    }, (finding) => findings.push(finding));
    return { probe, findings };
  }

  it('resolves source to afldb_test and target to the exact environment database', () => {
    expect(promotion('--promotion-side', 'source')).toMatchObject({
      promotionSide: 'source', dsnEnv: 'AFLDB_TEST_DATABASE_URL', expectDatabase: 'afldb_test',
    });
    expect(promotion('--promotion-side', 'target', '--dsn-env', 'AFLDB_OWNER_DATABASE_URL'))
      .toMatchObject({ promotionSide: 'target', expectDatabase: 'afldb_dev' });
    expect(promotion('--environment', 'prod', '--promotion-side', 'target', '--dsn-env', 'AFLDB_PROD_DATABASE_URL'))
      .toMatchObject({ promotionSide: 'target', expectDatabase: 'afldb_prod' });
  });

  it('refuses invalid side combinations before any database contact', () => {
    expect(() => promotion('--promotion-side', 'target', '--environment', 'dev',
      '--dsn-env', 'AFLDB_OWNER_DATABASE_URL', '--expect-database', 'afldb_prod')).toThrow(/exactly 'afldb_dev'/);
    expect(() => promotion('--promotion-side', 'target', '--environment', 'prod',
      '--dsn-env', 'AFLDB_PROD_DATABASE_URL', '--expect-database', 'afldb_dev')).toThrow(/exactly 'afldb_prod'/);
    expect(() => promotion('--promotion-side', 'target', '--expect-database', 'afldb_test',
      '--dsn-env', 'AFLDB_TEST_DATABASE_URL')).toThrow(/exactly 'afldb_dev'/);
    expect(() => promotion('--promotion-side', 'source', '--expect-database', 'afldb_dev'))
      .toThrow(/must be a \*_test database/);
    expect(() => promotion('--promotion-side', 'target')).toThrow(/needs --dsn-env/);
    expect(() => promotion('--expect-database', 'afldb_test')).toThrow(/needs --promotion-side/);
    expect(() => promotion('--promotion-side', 'both')).toThrow(/Unknown promotion side/);
    for (const mode of ['implementation', 'merge', 'read-only', 'rebuild', 'deploy']) {
      expect(() => parsePreflightArgs(['--mode', mode, '--promotion-side', 'source']))
        .toThrow(/only valid with --mode promotion/);
    }
  });

  it('judges the connected database by side', () => {
    expect(databaseTargetProblems('promotion', 'afldb_test', 'afldb_test', undefined, undefined, 'source')).toEqual([]);
    expect(databaseTargetProblems('promotion', 'afldb_test', 'afldb_dev', undefined, undefined, 'source')).toEqual([
      "connected to 'afldb_dev', expected 'afldb_test'",
      "mode 'promotion' requires a *_test source database, got 'afldb_dev'",
    ]);
    expect(databaseTargetProblems('promotion', 'afldb_dev', 'afldb_dev', 'afldb_import', 'afldb_import', 'target'))
      .toEqual([]);
    expect(databaseTargetProblems('promotion', 'afldb_dev', 'afldb_prod', undefined, undefined, 'target'))
      .toEqual(["connected to 'afldb_prod', expected 'afldb_dev'"]);
    expect(databaseTargetProblems('promotion', 'afldb_prod', 'afldb_prod', undefined, undefined, 'target')).toEqual([]);
    expect(databaseTargetProblems('promotion', 'afldb_prod', 'afldb_dev', undefined, undefined, 'target'))
      .toEqual(["connected to 'afldb_dev', expected 'afldb_prod'"]);
    expect(databaseTargetProblems('promotion', 'afldb_dev', 'afldb_dev', 'afldb_backup', 'afldb_import', 'target'))
      .toEqual(["connected as role 'afldb_import', expected 'afldb_backup'"]);
    expect(databaseTargetProblems('promotion', undefined, 'afldb_dev', undefined, undefined, 'target'))
      .toContain('promotion target check needs an exact expected database');
    // Rebuild and deploy are unchanged; a side-less promotion keeps the strict source rule.
    expect(databaseTargetProblems('promotion', undefined, 'afldb_dev')).toContain(
      "mode 'promotion' requires a *_test source database, got 'afldb_dev'",
    );
    expect(databaseTargetProblems('rebuild', undefined, 'afldb_dev', undefined, undefined, 'target')).toContain(
      "mode 'rebuild' requires a *_test source database, got 'afldb_dev'",
    );
  });

  it('proves target import/backup identity without reading the migration ledger', async () => {
    for (const role of ['afldb_import', 'afldb_backup']) {
      const { probe, findings } = await probeTarget(role);
      expect(probe.appliedMigrations).not.toHaveBeenCalled();
      expect(findings[0]).toMatchObject({ status: 'PASS', label: 'database reachable via AFLDB_IMPORT_DATABASE_URL' });
      expect(findings.map((finding) => finding.status)).not.toContain('FAIL');
      expect(findings[1]).toMatchObject({ status: 'INFO', label: 'migration parity not read on a promotion target' });
    }
    const prod = await probeTarget('afldb_import', 'afldb_prod', 'prod');
    expect(prod.findings[0].status).toBe('PASS');
    const wrong = await probeTarget('afldb_import', 'afldb_prod', 'dev');
    expect(wrong.findings[0]).toMatchObject({ status: 'FAIL' });
    expect(wrong.findings[0].details).toContain("connected to 'afldb_prod', expected 'afldb_dev'");
  });

  it('still requires migration parity on the source', async () => {
    const options = promotion('--promotion-side', 'source', '--expect-role', 'afldb_owner');
    const context = {
      mode: options.mode, promotionSide: options.promotionSide, dsnEnv: options.dsnEnv!,
      expectedDatabase: options.expectDatabase, expectedRole: options.expectRole, localMigrations: LOCAL,
    };
    const findings: PreflightFinding[] = [];
    const matching = fakeProbe('afldb_test', 'afldb_owner', async () => APPLIED);
    await probeDatabase(matching, context, (finding) => findings.push(finding));
    expect(matching.appliedMigrations).toHaveBeenCalledTimes(1);
    expect(findings.map((finding) => [finding.status, finding.label])).toEqual([
      ['PASS', 'database reachable via AFLDB_TEST_DATABASE_URL'],
      ['PASS', 'migration parity (1/1)'],
    ]);

    const pending: PreflightFinding[] = [];
    await probeDatabase(fakeProbe('afldb_test', 'afldb_owner', async () => []), context, (f) => pending.push(f));
    expect(pending.slice(1).map((finding) => finding.status)).toContain('FAIL');

    await expect(probeDatabase(fakeProbe('afldb_test', 'afldb_owner', deniedLedger), context, () => {}))
      .rejects.toThrow(/permission denied/);

    const wrongRole: PreflightFinding[] = [];
    await probeDatabase(fakeProbe('afldb_test', 'afldb_import', async () => APPLIED), context, (f) => wrongRole.push(f));
    expect(wrongRole[0]).toMatchObject({ status: 'FAIL' });
    expect(wrongRole[0].details).toContain("connected as role 'afldb_import', expected 'afldb_owner'");
  });
});

describe('AFLDB-ISSUE-243 promotion working-tree classification', () => {
  const SETTLE = 'docs/rebuild-manifests/afltables_fitzroy_core/settle-2026-2026-09-15-2201.json';
  const z = (...entries: string[]) => entries.map((entry) => `${entry}\0`).join('');

  it('shares the exact settle-manifest pattern with the DEV deploy classifier', () => {
    const deploy = readFileSync(join(process.cwd(), 'deploy', 'sync-dev-remote.sh'), 'utf8');
    expect(PROMOTION_OPERATIONAL_ARTIFACT_PATTERNS).toHaveLength(1);
    for (const pattern of PROMOTION_OPERATIONAL_ARTIFACT_PATTERNS) {
      expect(deploy).toContain(`[[ "$path" =~ ${pattern} ]] && return 0`);
    }
  });

  it('downgrades only untracked settle manifests to WARN in promotion mode', () => {
    const both = z(`?? ${SETTLE}`,
      '?? docs/rebuild-manifests/afltables_fitzroy_core/settle-2026-2026-09-15-2203.json');
    expect(worktreeFinding('promotion', both)).toMatchObject({
      status: 'WARN', label: 'working tree holds only known operational artefacts',
    });
    expect(worktreeFinding('promotion', '')).toMatchObject({ status: 'PASS' });
  });

  it('keeps every other dirty path a promotion blocker', () => {
    const cases = [
      z(` M ${SETTLE}`),                                        // tracked modification of an allowlisted path
      z(`A  ${SETTLE}`),                                        // staged
      z('M  src/lib/settings.ts'),                              // staged source change
      z(' M tools/dev/preflight.ts'),                           // unstaged script change
      z('?? src/db/migrations/999_new.sql'),                    // unknown untracked migration
      z('?? notes.txt'),                                        // unknown untracked file
      z('?? docs/rebuild-manifests/afltables_fitzroy_core/extra.json'), // JSON outside the pattern
      z('?? docs/rebuild-manifests/afl_api/settle-2026.json'),  // another manifest root
      z('?? afldb-ui-questions-2026.csv'),                      // deploy-only allowlist entry
      z('?? .env.bak-20260925'),                                // deploy-only allowlist entry
      z(`?? ${SETTLE}`, '?? scratch.json'),                     // known plus unknown
      z('R  new.ts', 'old.ts'),                                 // rename
    ];
    for (const porcelain of cases) {
      expect(worktreeFinding('promotion', porcelain).status, porcelain).toBe('FAIL');
    }
    expect(classifyWorktreeStatus(z('R  new.ts', 'old.ts', `?? ${SETTLE}`))).toEqual({
      tracked: ['old.ts -> new.ts'], known: [SETTLE], unknown: [],
    });
  });

  it('does not relax rebuild, deploy, implementation or merge', () => {
    for (const mode of ['rebuild', 'deploy', 'implementation', 'merge'] as const) {
      expect(worktreeFinding(mode, z(`?? ${SETTLE}`)).status).toBe('FAIL');
    }
    expect(worktreeFinding('read-only', z(' M README.md')).status).toBe('WARN');
  });

  it('classifies real git -z output from a checkout', () => {
    const fixture = makeRepository();
    const manifests = join(fixture.main, 'docs', 'rebuild-manifests', 'afltables_fitzroy_core');
    mkdirSync(manifests, { recursive: true });
    writeFileSync(join(manifests, 'settle-2026-2026-09-15-2201.json'), '{}\n');
    writeFileSync(join(manifests, 'settle-2026-2026-09-15-2203.json'), '{}\n');
    const status = () => spawnSync('git', ['status', '--porcelain=v1', '-z', '--untracked-files=all'], {
      cwd: fixture.main, encoding: 'utf8', windowsHide: true,
    }).stdout;
    expect(worktreeFinding('promotion', status()).status).toBe('WARN');

    writeFileSync(join(fixture.main, 'README.md'), 'changed\n');
    const tracked = worktreeFinding('promotion', status());
    expect(tracked.status).toBe('FAIL');
    expect(tracked.details).toContain('blocker (tracked/staged): README.md');
  });
});

describe('safe issue worktree bootstrap', () => {
  it('creates a fresh branch/worktree at the exact fetched main SHA', () => {
    const fixture = makeRepository();
    const base = git(fixture.main, 'rev-parse', 'main');
    const run = tool(fixture.main, bootstrapCli, '--issue', '145', '--branch', 'codex/issue-145');
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain('Worktree bootstrap: CREATED');
    expect(run.stdout).toContain(`Base SHA:  ${base}`);
    expect(git(fixture.target, 'rev-parse', 'HEAD')).toBe(base);
    expect(git(fixture.target, 'branch', '--show-current')).toBe('codex/issue-145');
  });

  it('refuses an existing target directory without deleting its contents', () => {
    const fixture = makeRepository();
    mkdirSync(fixture.target);
    const sentinel = join(fixture.target, 'keep.txt');
    writeFileSync(sentinel, 'keep\n');
    const run = tool(fixture.main, bootstrapCli, '--issue', '145', '--branch', 'codex/issue-145');
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('target directory already exists; refusing reuse');
    expect(readFileSync(sentinel, 'utf8')).toBe('keep\n');
  });

  it('refuses an existing branch instead of silently reusing stale state', () => {
    const fixture = makeRepository();
    git(fixture.main, 'branch', 'codex/issue-145', 'main');
    const run = tool(fixture.main, bootstrapCli, '--issue', '145', '--branch', 'codex/issue-145');
    expect(run.status).toBe(1);
    expect(run.stderr).toMatch(/branch already exists at [0-9a-f]{40}; refusing stale\/silent reuse/);
    expect(existsSync(fixture.target)).toBe(false);
  });

  it('copies only an explicitly approved same-issue handoff', () => {
    const fixture = makeRepository();
    writeFileSync(join(fixture.main, 'AFLDB-ISSUE-145.md'), '# Approved handoff\n');
    const run = tool(
      fixture.main, bootstrapCli, '--issue', '145', '--branch', 'codex/issue-145',
      '--copy-handoff', 'AFLDB-ISSUE-145.md',
    );
    expect(run.status, run.stderr).toBe(0);
    expect(readFileSync(join(fixture.target, 'AFLDB-ISSUE-145.md'), 'utf8')).toBe('# Approved handoff\n');
    expect(run.stdout).toContain('Copied approved handoff only: AFLDB-ISSUE-145.md');
  });

  it('does not copy or ignore arbitrary untracked files', () => {
    const fixture = makeRepository();
    writeFileSync(join(fixture.main, 'AFLDB-ISSUE-145.md'), '# Approved handoff\n');
    writeFileSync(join(fixture.main, 'notes.txt'), 'not approved\n');
    const run = tool(
      fixture.main, bootstrapCli, '--issue', '145', '--branch', 'codex/issue-145',
      '--copy-handoff', 'AFLDB-ISSUE-145.md',
    );
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('main is not clean');
    expect(run.stderr).toContain('notes.txt');
    expect(existsSync(fixture.target)).toBe(false);
  });
});

describe('worktree bootstrap: cycle layout, dependencies, recovery and removal', () => {
  const branch = 'claude/c24b-demo';
  const layout = ['--cycle', '20261224b', '--workstream', 'demo', '--branch', branch];
  const lock = (packages: Record<string, object>) => ({ lockfileVersion: 3, packages: { '': {}, ...packages } });
  const wanted = lock({
    'node_modules/a': { version: '1.0.0', integrity: 'sha512-a' },
    'node_modules/win-only': { version: '1.0.0', integrity: 'sha512-w', optional: true },
  });

  /** The owner's layout: the primary repository is on another branch, and a linked worktree holds main. */
  function makeCoordinator() {
    const { root: scratchRoot, main: primary } = makeRepository({ eslint: false });
    writeFileSync(join(primary, 'package-lock.json'), JSON.stringify(wanted));
    writeFileSync(join(primary, '.gitignore'), 'node_modules\n*.log\n');
    git(primary, 'add', '.');
    git(primary, 'commit', '-m', 'lockfile');
    git(primary, 'push', 'origin', 'main');
    git(primary, 'switch', '-c', 'claude/old-work');
    const base = realpathSync(scratchRoot);
    const coordinator = join(base, 'coordinator');
    git(primary, 'worktree', 'add', coordinator, 'main');
    return {
      base, primary: join(base, 'main'), coordinator,
      cycleDir: join(base, 'afldb-worktrees', '20261224b'),
      target: join(base, 'afldb-worktrees', '20261224b', 'demo'),
    };
  }

  function install(directory: string, installed: object = lock({ 'node_modules/a': { version: '1.0.0', integrity: 'sha512-a' } })) {
    const modules = join(directory, 'node_modules');
    mkdirSync(join(modules, 'a'), { recursive: true });
    writeFileSync(join(modules, 'a', 'package.json'), '{"version":"1.0.0"}');
    writeFileSync(join(modules, '.package-lock.json'), JSON.stringify(installed));
    return modules;
  }

  const branches = (cwd: string) => git(cwd, 'for-each-ref', '--format=%(refname:strip=2)', 'refs/heads').split(/\r?\n/);
  const registered = (cwd: string) => git(cwd, 'worktree', 'list', '--porcelain')
    .split(/\r?\n/).filter((line) => line.startsWith('worktree ')).map((line) => basename(line));

  /** Nothing of the failed run may remain: no directory, registration or branch. */
  function expectNothingLeft(fixture: ReturnType<typeof makeCoordinator>) {
    expect(existsSync(join(fixture.base, 'afldb-worktrees'))).toBe(false);
    expect(registered(fixture.coordinator)).toEqual(['main', 'coordinator']);
    expect(branches(fixture.coordinator)).toEqual(['claude/old-work', 'main']);
  }

  it('creates <base>/afldb-worktrees/<cycle>/<workstream> from a linked coordinator on main', () => {
    const fixture = makeCoordinator();
    const run = tool(fixture.coordinator, bootstrapCli, ...layout);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain(`Primary:   ${fixture.primary}`);
    expect(git(fixture.target, 'rev-parse', 'HEAD')).toBe(git(fixture.coordinator, 'rev-parse', 'origin/main'));
    expect(git(fixture.target, 'branch', '--show-current')).toBe(branch);
    expect(git(fixture.primary, 'branch', '--show-current')).toBe('claude/old-work');
  });

  it('keeps the older sibling layout, beside the primary repository, and refuses to run off main', () => {
    const fixture = makeCoordinator();
    const args = ['--issue', '145', '--branch', 'codex/issue-145'];
    const refused = tool(fixture.primary, bootstrapCli, ...args);
    expect(refused.status).toBe(1);
    expect(refused.stderr).toContain('bootstrap must run from main');
    const run = tool(fixture.coordinator, bootstrapCli, ...args);
    expect(run.status, run.stderr).toBe(0);
    expect(git(join(fixture.base, 'afldb-issue-145'), 'branch', '--show-current')).toBe('codex/issue-145');
  });

  it('ignores Git redirection variables exported by a hook', () => {
    const fixture = makeCoordinator();
    const other = makeRepository();
    vi.stubEnv('GIT_DIR', join(other.main, '.git'));
    try {
      const run = tool(fixture.coordinator, bootstrapCli, ...layout);
      expect(run.status, run.stderr).toBe(0);
    } finally {
      vi.unstubAllEnvs();
    }
    expect(existsSync(fixture.target)).toBe(true);
    expect(branches(other.main)).toEqual(['main']);
  });

  it.each([
    ['another depth', 'afldb-worktrees/20261224b'],
    ['a deeper path', 'afldb-worktrees/20261224b/demo/x'],
    ['another container', 'elsewhere/20261224b/demo'],
    ['the layout directory itself', 'afldb-worktrees'],
    ['a parent', '../demo'],
    ['inside the primary repository', 'main/x/demo'],
    ['an impossible date', 'afldb-worktrees/20261324/demo'],
    ['an uppercase suffix', 'afldb-worktrees/20261224B/demo'],
    ['the shared dependency directory', 'afldb-worktrees/20261224b/_deps'],
    ['a reserved Windows name', 'afldb-worktrees/20261224b/nul'],
    ['a sibling with a trailing dot', 'foo.'],
    ['a sibling with a trailing space', 'foo '],
    ['a sibling with a reserved name', 'con.x'],
    ['a sibling that aliases the coordinator', 'coordinator.'],
    ['a sibling in 8.3 form', 'AFLDB-~1'],
  ])('refuses %s as a location', (_label, path) => {
    const fixture = makeCoordinator();
    const run = tool(fixture.coordinator, bootstrapCli, '--issue', '145', '--branch', branch, '--path', path);
    expect(run.status).toBe(1);
    expect(run.stderr).toMatch(/must be a sibling|must be a real date|directory name must use/);
    expectNothingLeft(fixture);
  });

  it('refuses a cycle directory that is a link, and leaves its target alone', () => {
    const fixture = makeCoordinator();
    const elsewhere = join(fixture.base, 'elsewhere');
    mkdirSync(elsewhere);
    mkdirSync(dirname(fixture.cycleDir));
    symlinkSync(elsewhere, fixture.cycleDir, 'junction');
    const run = tool(fixture.coordinator, bootstrapCli, ...layout);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('not a plain directory');
    expect(readdirSync(elsewhere)).toEqual([]);
  });

  it('refuses a non-empty target and a dangling link at the target', () => {
    const fixture = makeCoordinator();
    mkdirSync(fixture.target, { recursive: true });
    writeFileSync(join(fixture.target, 'keep.txt'), 'keep\n');
    expect(tool(fixture.coordinator, bootstrapCli, ...layout).stderr).toContain('target directory already exists');
    expect(readFileSync(join(fixture.target, 'keep.txt'), 'utf8')).toBe('keep\n');

    const gone = join(fixture.base, 'gone');
    mkdirSync(gone);
    symlinkSync(gone, join(fixture.cycleDir, 'other'), 'junction');
    rmSync(gone, { recursive: true });
    const run = tool(fixture.coordinator, bootstrapCli,
      '--cycle', '20261224b', '--workstream', 'other', '--branch', branch);
    expect(run.stderr).toContain('target directory already exists');
    expect(branches(fixture.coordinator)).not.toContain(branch);
  });

  it('refuses a branch that exists on origin or differs only in case', () => {
    const fixture = makeCoordinator();
    git(fixture.primary, 'push', 'origin', `claude/old-work:refs/heads/${branch}`);
    expect(tool(fixture.coordinator, bootstrapCli, ...layout).stderr).toContain('already exists on origin');
    git(fixture.primary, 'push', 'origin', '--delete', branch);
    const run = tool(fixture.coordinator, bootstrapCli, ...layout.slice(0, -1), 'Claude/Old-Work');
    expect(run.status).toBe(1);
    expect(run.stderr).toMatch(/only in case|branch already exists/);
    expectNothingLeft(fixture);
  });

  it('links matching dependencies and removes the worktree without touching the shared install', () => {
    const fixture = makeCoordinator();
    const modules = install(join(fixture.cycleDir, '_deps'));
    const run = tool(fixture.coordinator, bootstrapCli, ...layout, '--link-deps', join(fixture.cycleDir, '_deps'));
    expect(run.status, run.stderr).toBe(0);
    const link = join(fixture.target, 'node_modules');
    expect(lstatSync(link).isSymbolicLink()).toBe(true);
    expect(realpathSync(link)).toBe(realpathSync(modules));

    const removed = tool(fixture.coordinator, bootstrapCli, '--remove', fixture.target);
    expect(removed.status, removed.stderr).toBe(0);
    expect(existsSync(fixture.target)).toBe(false);
    expect(existsSync(join(modules, 'a', 'package.json'))).toBe(true);
    expect(registered(fixture.coordinator)).toEqual(['main', 'coordinator']);
    expect(branches(fixture.coordinator)).toEqual(['claude/old-work', 'main']);
  });

  it('refuses to link an install that does not match the lockfile, before creating anything', () => {
    const fixture = makeCoordinator();
    install(fixture.primary, lock({}));
    const run = tool(fixture.coordinator, bootstrapCli, ...layout, '--link-deps', fixture.primary);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("does not match main's package-lock.json");
    expect(run.stderr).toContain('missing: node_modules/a@1.0.0');
    expect(run.stderr).toContain("run 'npm ci'");
    expectNothingLeft(fixture);
  });

  it('refuses an install whose record names a package that is absent on disk', () => {
    const fixture = makeCoordinator();
    rmSync(join(install(fixture.primary), 'a'), { recursive: true });
    const run = tool(fixture.coordinator, bootstrapCli, ...layout, '--link-deps', fixture.primary);
    expect(run.stderr).toContain('recorded but absent on disk: node_modules/a');
    expectNothingLeft(fixture);
  });

  it('compares versions and integrity, and allows only absent optional packages', () => {
    const entry = { version: '1.0.0', integrity: 'sha512-a' };
    expect(dependencyDifferences(wanted, lock({ 'node_modules/a': entry }))).toEqual([]);
    expect(dependencyDifferences(wanted, lock({ 'node_modules/a': { ...entry, version: '2.0.0' } }))).toHaveLength(1);
    expect(dependencyDifferences(wanted, lock({ 'node_modules/a': { ...entry, integrity: 'sha512-x' } }))).toHaveLength(1);
    expect(dependencyDifferences(wanted, lock({ 'node_modules/a': entry, 'node_modules/b': entry })))
      .toEqual(['not in the lockfile: node_modules/b']);
  });

  it("requires this platform's native optional packages, except optional peers", () => {
    const native = { version: '1.0.0', integrity: 'sha512-n', optional: true, os: ['win32'], cpu: ['x64'] };
    const lockfile = lock({ 'node_modules/native': native, 'node_modules/peer-native': { ...native, peer: true } });
    expect(dependencyDifferences(lockfile, lock({}), { os: 'win32', cpu: 'x64' }))
      .toEqual(['missing: node_modules/native@1.0.0']);
    expect(dependencyDifferences(lockfile, lock({}), { os: 'win32', cpu: 'arm64' })).toEqual([]);
    expect(dependencyDifferences(lockfile, lock({}), { os: 'linux', cpu: 'x64' })).toEqual([]);
  });

  it('refuses to link an install without the native packages of this platform', () => {
    const fixture = makeCoordinator();
    writeFileSync(join(fixture.coordinator, 'package-lock.json'), JSON.stringify(lock({
      'node_modules/a': { version: '1.0.0', integrity: 'sha512-a' },
      'node_modules/native': {
        version: '1.0.0', integrity: 'sha512-n', optional: true, os: [process.platform], cpu: [process.arch],
      },
    })));
    git(fixture.coordinator, 'commit', '-am', 'native package');
    git(fixture.coordinator, 'push', 'origin', 'main');
    install(fixture.primary);
    const run = tool(fixture.coordinator, bootstrapCli, ...layout, '--link-deps', fixture.primary);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('missing: node_modules/native@1.0.0');
    expectNothingLeft(fixture);
  });

  it('undoes its branch and directories when git worktree add fails', () => {
    const fixture = makeCoordinator();
    childProcess.gitOverride = (args) => (args[0] === 'worktree' && args[1] === 'add'
      ? { status: 128, stdout: '', stderr: 'fatal: simulated' } : undefined);
    try {
      const run = tool(fixture.coordinator, bootstrapCli, ...layout);
      expect(run.status).toBe(1);
      expect(run.stderr).toContain('fatal: simulated');
      expect(run.stderr).toContain('Recovery: complete');
    } finally {
      childProcess.gitOverride = undefined;
    }
    expectNothingLeft(fixture);
  });

  it('undoes a registered worktree and its link after a late failure, without entering the link', () => {
    const fixture = makeCoordinator();
    const modules = install(fixture.primary);
    childProcess.gitOverride = (args) => (args.join(' ') === 'status --short --branch'
      ? { status: 1, stdout: '', stderr: 'simulated late failure' } : undefined);
    try {
      const run = tool(fixture.coordinator, bootstrapCli, ...layout, '--link-deps', fixture.primary);
      expect(run.status).toBe(1);
      expect(run.stderr).toContain('Recovery: complete');
    } finally {
      childProcess.gitOverride = undefined;
    }
    expectNothingLeft(fixture);
    expect(existsSync(join(modules, 'a', 'package.json'))).toBe(true);
  });

  it('never deletes a branch that another process created first', () => {
    const fixture = makeCoordinator();
    childProcess.gitOverride = (args) => {
      if (args[0] === 'branch' && args[1] === '--no-track') {
        childProcess.gitOverride = undefined;
        git(fixture.coordinator, 'branch', branch, 'main');
      }
      return undefined;
    };
    try {
      expect(tool(fixture.coordinator, bootstrapCli, ...layout).status).toBe(1);
    } finally {
      childProcess.gitOverride = undefined;
    }
    expect(branches(fixture.coordinator)).toContain(branch);
    expect(existsSync(join(fixture.base, 'afldb-worktrees'))).toBe(false);
  });

  it('reports what it could not undo instead of forcing it', () => {
    const fixture = makeCoordinator();
    childProcess.gitOverride = (args) => {
      if (args.join(' ') !== 'status --short --branch') return undefined;
      writeFileSync(join(fixture.target, 'foreign.txt'), 'not ours\n');
      return { status: 1, stdout: '', stderr: 'simulated late failure' };
    };
    try {
      const run = tool(fixture.coordinator, bootstrapCli, ...layout);
      expect(run.stderr).toContain('NOT undone: worktree');
      expect(run.stderr).toContain('?? foreign.txt');
      expect(run.stderr).toContain('Recovery: INCOMPLETE');
    } finally {
      childProcess.gitOverride = undefined;
    }
    expect(readFileSync(join(fixture.target, 'foreign.txt'), 'utf8')).toBe('not ours\n');
  });

  it('refuses to remove a worktree with untracked or ignored files, and keeps its link', () => {
    const fixture = makeCoordinator();
    install(fixture.primary);
    expect(tool(fixture.coordinator, bootstrapCli, ...layout, '--link-deps', fixture.primary).status).toBe(0);
    writeFileSync(join(fixture.target, 'evidence.log'), 'ignored\n');
    mkdirSync(join(fixture.target, '.codex'));
    writeFileSync(join(fixture.target, '.codex', 'config.toml'), 'protected\n');
    const run = tool(fixture.coordinator, bootstrapCli, '--remove', fixture.target);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('!! evidence.log');
    expect(run.stderr).toContain('?? .codex/');
    expect(existsSync(join(fixture.target, 'evidence.log'))).toBe(true);
    expect(lstatSync(join(fixture.target, 'node_modules')).isSymbolicLink()).toBe(true);
  });

  it.runIf(process.platform === 'win32')('refuses to remove a worktree that a process holds open, and changes nothing [requires Windows: directory locks]', async () => {
    const fixture = makeCoordinator();
    const modules = install(fixture.primary);
    expect(tool(fixture.coordinator, bootstrapCli, ...layout, '--link-deps', fixture.primary).status).toBe(0);
    for (const cwd of [fixture.target, join(fixture.target, 'src')]) {
      const holder = spawn(process.execPath, ['-e', "console.log('ready'); setInterval(() => {}, 1000)"], { cwd, stdio: ['ignore', 'pipe', 'ignore'] });
      const closed = new Promise((done) => { holder.once('close', done); });
      try {
        await new Promise((done, fail) => { holder.stdout.once('data', done); holder.once('error', fail); });
        const run = tool(fixture.coordinator, bootstrapCli, '--remove', fixture.target);
        expect(run.status).toBe(1);
        expect(run.stderr).toContain('the worktree is in use');
        expect(run.stderr).toContain(`Branch kept: ${branch}`);
      } finally {
        holder.kill();
        await closed;
      }
      expect(registered(fixture.coordinator)).toContain('demo');
      expect(readdirSync(fixture.cycleDir)).toEqual(['demo']);
      expect(git(fixture.target, 'status', '--porcelain')).toBe('');
      expect(realpathSync(join(fixture.target, 'node_modules'))).toBe(realpathSync(modules));
    }
    const freed = tool(fixture.coordinator, bootstrapCli, '--remove', fixture.target);
    expect(freed.status, freed.stderr).toBe(0);
    expect(existsSync(join(modules, 'a', 'package.json'))).toBe(true);
  });

  it('never links again in a directory that Git unregistered but left behind', () => {
    const fixture = makeCoordinator();
    install(fixture.primary);
    expect(tool(fixture.coordinator, bootstrapCli, ...layout, '--link-deps', fixture.primary).status).toBe(0);
    childProcess.gitOverride = (args) => {
      if (args[0] !== 'worktree' || args[1] !== 'remove') return undefined;
      // Git's real half-way state: the registration is gone, the directory is not.
      childProcess.gitOverride = undefined;
      git(fixture.coordinator, 'worktree', 'remove', fixture.target);
      mkdirSync(fixture.target);
      return { status: 255, stdout: '', stderr: 'error: failed to delete: Permission denied' };
    };
    const run = tool(fixture.coordinator, bootstrapCli, '--remove', fixture.target);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('Permission denied');
    expect(run.stderr).toContain('unregistered, but its directory was left behind');
    expect(run.stderr).toContain(`Branch kept: ${branch}`);
    expect(readdirSync(fixture.target)).toEqual([]);
    expect(branches(fixture.coordinator)).toContain(branch);
  });

  it('restores the link when Git refuses the removal and the worktree stays registered', () => {
    const fixture = makeCoordinator();
    const modules = install(fixture.primary);
    expect(tool(fixture.coordinator, bootstrapCli, ...layout, '--link-deps', fixture.primary).status).toBe(0);
    git(fixture.coordinator, 'worktree', 'lock', fixture.target);
    expect(tool(fixture.coordinator, bootstrapCli, '--remove', fixture.target).status).toBe(1);
    expect(realpathSync(join(fixture.target, 'node_modules'))).toBe(realpathSync(modules));
  });

  it.each(['--skip-worktree', '--assume-unchanged'])('refuses to remove a worktree with an edit hidden by %s', (flag) => {
    const fixture = makeCoordinator();
    expect(tool(fixture.coordinator, bootstrapCli, ...layout).status).toBe(0);
    git(fixture.target, 'update-index', flag, 'README.md');
    writeFileSync(join(fixture.target, 'README.md'), 'hidden edit\n');
    expect(git(fixture.target, 'status', '--porcelain')).toBe('');
    const run = tool(fixture.coordinator, bootstrapCli, '--remove', fixture.target);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('README.md (hidden from git status)');
    expect(readFileSync(join(fixture.target, 'README.md'), 'utf8')).toBe('hidden edit\n');
  });

  it('refuses to remove a worktree with a stopped rebase', () => {
    const fixture = makeCoordinator();
    expect(tool(fixture.coordinator, bootstrapCli, ...layout).status).toBe(0);
    writeFileSync(join(fixture.target, 'work.txt'), 'work\n');
    git(fixture.target, 'add', '.');
    git(fixture.target, 'commit', '-m', 'work');
    // `break` stops the rebase cleanly at a detached HEAD that is in origin/main.
    git(fixture.target, '-c', 'sequence.editor=echo break >', 'rebase', '-i', '--force-rebase', 'main');
    expect(git(fixture.target, 'branch', '--show-current')).toBe('');
    const run = tool(fixture.coordinator, bootstrapCli, '--remove', fixture.target);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('a Git operation is unfinished in the worktree (rebase-merge');
    expect(existsSync(fixture.target)).toBe(true);
  });

  it('lets preflight merge mode run from a linked coordinator, and keeps implementation in linked worktrees', () => {
    const fixture = makeCoordinator();
    expect(checkoutFinding('merge', fixture.coordinator))
      .toEqual({ status: 'INFO', label: 'linked worktree checkout', details: [] });
    expect(checkoutFinding('merge', fixture.primary)).toMatchObject({ status: 'INFO', label: 'primary checkout' });
    expect(checkoutFinding('implementation', fixture.primary).status).toBe('FAIL');
    expect(checkoutFinding('implementation', fixture.coordinator).status).toBe('PASS');
    // Merge mode still requires main, whichever checkout holds it.
    expect(branchPolicyProblems('merge', git(fixture.coordinator, 'branch', '--show-current'))).toEqual([]);
    expect(branchPolicyProblems('merge', git(fixture.primary, 'branch', '--show-current'))).toHaveLength(1);
  });

  it('keeps an unmerged branch on removal, and never removes the main or primary checkout', () => {
    const fixture = makeCoordinator();
    expect(tool(fixture.coordinator, bootstrapCli, ...layout).status).toBe(0);
    writeFileSync(join(fixture.target, 'work.txt'), 'work\n');
    git(fixture.target, 'add', '.');
    git(fixture.target, 'commit', '-m', 'unmerged');
    const run = tool(fixture.coordinator, bootstrapCli, '--remove', fixture.target);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain('Branch kept (not in origin/main)');
    expect(branches(fixture.coordinator)).toContain(branch);
    for (const path of [fixture.coordinator, fixture.primary]) {
      expect(tool(fixture.coordinator, bootstrapCli, '--remove', path).stderr).toContain('refusing to remove');
      expect(existsSync(path)).toBe(true);
    }
  });
});

describe('merge readiness report', () => {
  it('reports a clean, current, scoped issue branch READY with ahead/behind evidence', () => {
    const fixture = makeRepository();
    addFeature(fixture.main, fixture.target);
    commitReadyFeature(fixture.target);
    const run = tool(fixture.target, readinessCli, '--issue', '145');
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain('ahead of main: 1; behind main: 0');
    expect(run.stdout).toContain('migration collision/checksum parity');
    expect(run.stdout).toContain('npm test -- focused: PASS');
    // AFLDB-ISSUE-362 (RP M-7): the sensitive-evidence gate is part of the report that decides READY.
    expect(run.stdout).toContain('sensitive-evidence check (ISSUE-362): refs/heads/main..HEAD');
    expect(run.stdout).toContain('Merge readiness: READY');
  });

  it('blocks staged/unstaged changes and lists their path', () => {
    const fixture = makeRepository();
    addFeature(fixture.main, fixture.target);
    commitReadyFeature(fixture.target);
    writeFileSync(join(fixture.target, 'src', 'change.txt'), 'modified\n');
    git(fixture.target, 'add', 'src/change.txt');
    writeFileSync(join(fixture.target, 'src', 'change.txt'), 'modified again\n');
    const run = tool(fixture.target, readinessCli, '--issue', '145');
    expect(run.status).toBe(1);
    expect(run.stdout).toContain('staged: 1; unstaged: 1; untracked: 0');
    expect(run.stdout).toContain('src/change.txt');
    expect(run.stdout).toContain('Merge readiness: BLOCKED');
  });

  it('does not count an unstaged-only first path as staged', () => {
    const fixture = makeRepository();
    addFeature(fixture.main, fixture.target);
    commitReadyFeature(fixture.target);
    writeFileSync(join(fixture.target, 'src', 'change.txt'), 'modified\n');
    const run = tool(fixture.target, readinessCli, '--issue', '145');
    expect(run.status).toBe(1);
    expect(run.stdout).toContain('staged: 0; unstaged: 1; untracked: 0');
    expect(run.stdout).toContain('path:  M src/change.txt');
    expect(run.stdout).toContain('Merge readiness: BLOCKED');
  });

  it('blocks and lists untracked files', () => {
    const fixture = makeRepository();
    addFeature(fixture.main, fixture.target);
    commitReadyFeature(fixture.target);
    writeFileSync(join(fixture.target, 'surprise.txt'), 'untracked\n');
    const run = tool(fixture.target, readinessCli, '--issue', '145');
    expect(run.status).toBe(1);
    expect(run.stdout).toContain('untracked: 1');
    expect(run.stdout).toContain('surprise.txt');
  });

  it('blocks a branch behind current clean origin/main and reports both counts', () => {
    const fixture = makeRepository();
    addFeature(fixture.main, fixture.target);
    commitReadyFeature(fixture.target);
    writeFileSync(join(fixture.main, 'README.md'), 'main advanced\n');
    git(fixture.main, 'add', 'README.md');
    git(fixture.main, 'commit', '-m', 'advance main');
    git(fixture.main, 'push', 'origin', 'main');
    const run = tool(fixture.target, readinessCli, '--issue', '145');
    expect(run.status).toBe(1);
    expect(run.stdout).toContain('ahead of main: 1; behind main: 1');
    expect(run.stdout).toContain('Merge readiness: BLOCKED');
  });

  it('blocks a migration-number collision', () => {
    const fixture = makeRepository();
    addFeature(fixture.main, fixture.target);
    writeFileSync(join(fixture.target, 'src', 'db', 'migrations', '001_feature.sql'), 'SELECT 2;\n');
    commitReadyFeature(fixture.target, {
      expectedFiles: [
        'src/change.txt',
        'src/db/migrations/001_feature.sql',
        'issues/open/AFLDB-ISSUE-145.md',
      ],
    });
    const run = tool(fixture.target, readinessCli, '--issue', '145');
    expect(run.status).toBe(1);
    expect(run.stdout).toContain('migration duplicate-number');
    expect(run.stdout).toContain('migration number 001 is claimed by');
  });

  it('blocks a committed file outside the declared issue scope', () => {
    const fixture = makeRepository();
    addFeature(fixture.main, fixture.target);
    commitReadyFeature(fixture.target, {
      expectedFiles: ['issues/open/AFLDB-ISSUE-145.md'],
    });
    const run = tool(fixture.target, readinessCli, '--issue', '145');
    expect(run.status).toBe(1);
    expect(run.stdout).toContain('unexpected: src/change.txt');
  });

  it('blocks an explicitly unresolved hard blocker in the runbook', () => {
    const fixture = makeRepository();
    addFeature(fixture.main, fixture.target);
    commitReadyFeature(fixture.target, { status: 'blocked', hardBlockers: ['operator decision pending'] });
    const run = tool(fixture.target, readinessCli, '--issue', '145');
    expect(run.status).toBe(1);
    expect(run.stdout).toContain('blocker: operator decision pending');
  });

  describe('AFLDB-ISSUE-364 lint ratchet gate in merge:ready', () => {
    const readiness = (lint: LintFixture) => {
      const fixture = makeRepository(lint);
      addFeature(fixture.main, fixture.target);
      commitReadyFeature(fixture.target);
      return tool(fixture.target, readinessCli, '--issue', '145');
    };

    it('runs the gate and reports it as a ratchet against recorded debt, not clean lint', () => {
      const run = readiness({
        output: [lintResult('src/a.ts', 'no-x', 'no-x')],
        baseline: { 'src/a.ts': { 'no-x': 2 } },
      });
      expect(run.status, run.stdout).toBe(0);
      expect(run.stdout).toContain('lint ratchet gate: no error count rose');
      expect(run.stdout).toContain('2 error(s) in 1 file(s) now; the ratchet baseline allows 2 in 1 (existing debt, not clean lint)');
      expect(run.stdout).toContain('Merge readiness: READY');
    });

    it('blocks when a file\'s error count rises', () => {
      const run = readiness({
        output: [lintResult('src/a.ts', 'no-x', 'no-x', 'no-x')],
        baseline: { 'src/a.ts': { 'no-x': 2 } },
      });
      expect(run.status).toBe(1);
      expect(run.stdout).toContain('REGRESSION: src/a.ts: no-x 2 -> 3');
      expect(run.stdout).toContain('Merge readiness: BLOCKED');
    });

    it('blocks a new rule in an old file and a new file with errors', () => {
      const run = readiness({
        output: [lintResult('src/a.ts', 'no-x', 'no-y'), lintResult('src/new.ts', 'no-x')],
        baseline: { 'src/a.ts': { 'no-x': 1 } },
      });
      expect(run.status).toBe(1);
      expect(run.stdout).toContain('REGRESSION: src/a.ts: no-y 0 -> 1');
      expect(run.stdout).toContain('REGRESSION: src/new.ts: no-x 0 -> 1');
    });

    it('passes a decrease but warns that the baseline is not yet tightened (ratchet slack is not forced out)', () => {
      const run = readiness({
        output: [lintResult('src/a.ts', 'no-x')],
        baseline: { 'src/a.ts': { 'no-x': 3 }, 'src/gone.ts': { 'no-y': 1 } },
      });
      expect(run.status, run.stdout).toBe(0);
      expect(run.stdout).toContain('WARN lint baseline has 2 paid-down pair(s) not yet tightened');
      expect(run.stdout).toContain('src/a.ts: no-x 3 -> 1');
      expect(run.stdout).toContain('src/gone.ts: no-y 1 -> 0');
    });

    it('refuses, with a named reason, when the baseline is missing', () => {
      const run = readiness({ baseline: 'missing' });
      expect(run.status).toBe(1);
      expect(run.stdout).toContain('lint ratchet gate refused (no verdict)');
      expect(run.stdout).toContain('tools/dev/lint-baseline.json is missing');
    });

    it.each([
      ['not JSON', '{not json', /is malformed: not valid JSON/],
      ['an array', '[]', /is malformed: top level must be an object/],
      ['a negative count', '{"src/a.ts":{"no-x":-1}}', /must be a non-negative integer count/],
      ['a fractional count', '{"src/a.ts":{"no-x":1.5}}', /must be a non-negative integer count/],
      ['a non-object rule map', '{"src/a.ts":3}', /must be an object of rule -> count/],
    ])('refuses a malformed baseline (%s)', (_label, baseline, reason) => {
      const run = readiness({ baseline });
      expect(run.status).toBe(1);
      expect(run.stdout).toContain('lint ratchet gate refused (no verdict)');
      expect(run.stdout).toMatch(reason);
      expect(run.stdout).toContain('Merge readiness: BLOCKED');
    });

    it('refuses, with a named reason, when ESLint is not installed or prints no JSON', () => {
      const missing = readiness({ eslint: false });
      expect(missing.status).toBe(1);
      expect(missing.stdout).toContain('ESLint is not installed at');
      const garbage = readiness({ output: 'this is not json' });
      expect(garbage.status).toBe(1);
      expect(garbage.stdout).toContain('ESLint produced no JSON (exit 1)');
    });
  });
});

describe('AFLDB-ISSUE-364 ratcheting lint gate', () => {
  const root = '/repo';
  const error = (ruleId: string | null) => ({ ruleId, severity: 2 });
  const warning = (ruleId: string) => ({ ruleId, severity: 1 });

  it('counts error severity per repository-relative file and rule, and ignores warnings', () => {
    const summary = summariseErrors([
      { filePath: '/repo/src/a.ts', messages: [error('no-x'), error('no-x'), error('no-y'), warning('no-z')] },
      { filePath: '/repo/tests/b.ts', messages: [warning('no-z')] },
      { filePath: '/repo/src/broken.ts', messages: [error(null)] },
    ], root);
    expect(summary).toEqual({
      'src/a.ts': { 'no-x': 2, 'no-y': 1 },
      'src/broken.ts': { '(no rule: parse or config error)': 1 },
    });
  });

  it('fails a new error, a new file and a rule above its baseline', () => {
    const baseline = { 'src/a.ts': { 'no-x': 2 } };
    expect(compareToBaseline({ 'src/a.ts': { 'no-x': 2 } }, baseline).regressions).toEqual([]);
    expect(compareToBaseline({ 'src/a.ts': { 'no-x': 3 } }, baseline).regressions)
      .toEqual(['src/a.ts: no-x 2 -> 3']);
    expect(compareToBaseline({ 'src/a.ts': { 'no-x': 2, 'no-y': 1 } }, baseline).regressions)
      .toEqual(['src/a.ts: no-y 0 -> 1']);
    expect(compareToBaseline({ 'src/new.ts': { 'no-x': 1 } }, baseline).regressions)
      .toEqual(['src/new.ts: no-x 0 -> 1']);
  });

  it('passes and reports paid-down debt without failing', () => {
    const baseline = { 'src/a.ts': { 'no-x': 2 }, 'src/gone.ts': { 'no-y': 1 } };
    const verdict = compareToBaseline({ 'src/a.ts': { 'no-x': 1 } }, baseline);
    expect(verdict.regressions).toEqual([]);
    expect(verdict.improvements).toEqual(['src/a.ts: no-x 2 -> 1', 'src/gone.ts: no-y 1 -> 0']);
  });

  it('B-07: a failed ESLint spawn is a named refusal (exit 2), not a TypeError', () => {
    childProcess.nodeOverride = () => ({
      status: null, stdout: null, stderr: null, error: new Error('spawnSync node ENOENT'),
    });
    const dir = mkdtempSync(join(tmpdir(), 'afldb-lintgate-b07-'));
    scratch.push(dir);
    writeLintFixture(dir); // ESLint file and baseline present, so only the spawn itself fails
    const stderr: string[] = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((...values) => stderr.push(values.join(' ')));
    try {
      expect(runLintGate([], dir)).toBe(2);
    } finally {
      spy.mockRestore();
    }
    expect(stderr.join('\n')).toMatch(/could not start ESLint.*ENOENT/);
  });

  describe('refusals (exit 2) never fall through to a pass', () => {
    const fixtureRoot = (lint: LintFixture = {}) => {
      const dir = mkdtempSync(join(tmpdir(), 'afldb-lintgate-'));
      scratch.push(dir);
      writeLintFixture(dir, lint);
      return dir;
    };

    it('ESLint ending abnormally or printing a non-list is refused, whatever it printed', () => {
      const dir = fixtureRoot();
      childProcess.nodeOverride = () => ({ status: 2, stdout: '[]', stderr: 'Oops! Something went wrong', error: undefined });
      const config = evaluateLintGate(dir);
      expect(config.exitCode).toBe(2);
      expect(config.summary).toContain('ESLint ended abnormally (exit 2)');
      childProcess.nodeOverride = () => ({ status: null, stdout: '', stderr: '', error: undefined });
      expect(evaluateLintGate(dir).summary).toContain('ESLint ended abnormally (exit signal');
      childProcess.nodeOverride = () => ({ status: 0, stdout: '{}', stderr: '', error: undefined });
      expect(evaluateLintGate(dir)).toMatchObject({ exitCode: 2, summary: expect.stringContaining('not a list of file results') });
    });

    it('an unspawnable ESLint is a refusal through the evaluation used by preflight too', () => {
      const dir = fixtureRoot();
      childProcess.nodeOverride = () => ({ status: null, stdout: null, stderr: null, error: new Error('spawnSync ENOBUFS') });
      expect(evaluateLintGate(dir)).toMatchObject({ exitCode: 2, summary: expect.stringContaining('could not start ESLint (spawnSync ENOBUFS)') });
    });

    it('the CLI refuses with exit 2 for a missing or malformed baseline, never a stack trace', () => {
      for (const baseline of ['missing', '{not json'] as const) {
        const dir = fixtureRoot({ baseline });
        const stderr: string[] = [];
        const spy = vi.spyOn(console, 'error').mockImplementation((...values) => stderr.push(values.join(' ')));
        try {
          expect(runLintGate([], dir)).toBe(2);
        } finally {
          spy.mockRestore();
        }
        expect(stderr.join('\n')).toMatch(baseline === 'missing' ? /baseline.*is missing/ : /is malformed/);
      }
    });
  });

  describe('the gate through the preflight step', () => {
    const outcome = (partial: Partial<LintGateOutcome>): LintGateOutcome =>
      ({ exitCode: 0, summary: 'summary line', problems: [], improvements: [], ...partial });

    it('runs only for implementation and merge, never read-only, rebuild, promotion or deploy', () => {
      expect([...LINT_GATE_MODES]).toEqual(['implementation', 'merge']);
      for (const mode of ['implementation', 'merge'] as const) {
        const evaluate = vi.fn(() => outcome({}));
        expect(lintGateStep(mode, '/r', evaluate)).toMatchObject([{ status: 'PASS' }]);
        expect(evaluate).toHaveBeenCalledWith('/r');
      }
      for (const mode of ['read-only', 'rebuild', 'promotion', 'deploy'] as const) {
        const evaluate = vi.fn(() => outcome({}));
        expect(lintGateStep(mode, '/r', evaluate)).toEqual([]);
        expect(evaluate).not.toHaveBeenCalled();
      }
    });

    it('a regression is a FAIL naming the pair, so the preflight is BLOCKED', () => {
      const findings = lintGateStep('implementation', '/r', () => outcome({
        exitCode: 1, summary: 'Lint gate: FAILED', problems: ['src/a.ts: no-x 2 -> 3'],
      }));
      expect(findings).toHaveLength(1);
      expect(findings[0].status).toBe('FAIL');
      expect(findings[0].details).toContain('REGRESSION: src/a.ts: no-x 2 -> 3');
    });

    it('a refusal and a thrown gate are both FAIL with the reason, never skipped', () => {
      const refused = lintGateStep('merge', '/r', () => outcome({
        exitCode: 2, summary: 'Lint gate: REFUSED - baseline gone', problems: ['baseline gone', 'extra'],
      }));
      expect(refused[0]).toMatchObject({ status: 'FAIL', label: 'lint ratchet gate refused (no verdict)' });
      expect(refused[0].details).toContain('Lint gate: REFUSED - baseline gone');
      const thrown = lintGateStep('merge', '/r', () => { throw new Error('boom'); });
      expect(thrown[0]).toMatchObject({ status: 'FAIL', label: 'lint ratchet gate could not run' });
      expect(thrown[0].details).toContain('boom');
    });

    it('preflight.ts feeds every finding of the step into the report that decides BLOCKED', () => {
      const source = readFileSync(join(__dirname, '..', 'tools', 'dev', 'preflight.ts'), 'utf8').replace(/\r\n/g, '\n');
      expect(source).toMatch(
        /for \(const finding of lintGateStep\(options\.mode, PROJECT_ROOT\)\) \{\n\s+report\.add\(finding\.status, finding\.label, finding\.details\);/);
      expect(source).toContain("if (report.failed) {");
    });
  });

  describe('the committed baseline is a ceiling, never a licence to grow', () => {
    it('parses, and holds no more than the 338 errors in 43 files recorded when the gate was wired', () => {
      const baseline = parseBaseline(readFileSync(join(__dirname, '..', 'tools', 'dev', 'lint-baseline.json'), 'utf8'));
      const totals = baselineTotals(baseline);
      expect(totals.errors).toBeLessThanOrEqual(338);
      expect(totals.files).toBeLessThanOrEqual(43);
    });
  });

  it('serialises with stable key order so a baseline diff shows only real change', () => {
    expect(serialiseBaseline({ 'b.ts': { z: 1, a: 2 }, 'a.ts': { m: 1 } }))
      .toBe('{\n  "a.ts": {\n    "m": 1\n  },\n  "b.ts": {\n    "a": 2,\n    "z": 1\n  }\n}\n');
  });
});

// ---------------------------------------------------------------------------
// AFLDB-ISSUE-415: the dedicated-suite runner must not report success when nothing (or not the expected case) ran.
// ---------------------------------------------------------------------------
import {
  checkDedicatedTargets, DEDICATED_PROFILES, DedicatedRefusal, evaluateDedicatedReport, freeFormExpectation,
  type JsonAssertion, type VitestJsonReport,
} from '../tools/dev/dedicated-suite-core';
import { rehearsalSourceProblem } from '../tools/dev/brownlow-2025-rehearsal-pin';

describe('AFLDB-ISSUE-415 dedicated-suite result verification', () => {
  const a = (fullName: string, status: string): JsonAssertion => ({ fullName, title: fullName, status });
  const report = (files: Array<{ name: string; tests: JsonAssertion[]; status?: string; message?: string }>): VitestJsonReport => {
    const all = files.flatMap((f) => f.tests);
    return {
      numTotalTests: all.length, numPassedTests: all.filter((t) => t.status === 'passed').length,
      numFailedTests: all.filter((t) => t.status === 'failed').length,
      numPendingTests: all.filter((t) => t.status === 'skipped' || t.status === 'pending').length, numTodoTests: 0,
      testResults: files.map((f) => ({ name: `/w/src/${f.name}`, status: f.status ?? (f.tests.some((t) => t.status === 'failed') ? 'failed' : 'passed'),
        message: f.message ?? '', assertionResults: f.tests })),
    };
  };
  const od5File = 'tests/integration/settle-afl-api.test.ts';
  const od5Title = 'AFLDB-ISSUE-235 OD-5 x OD-5 reinstate (rolled back, no rebuild) — reinstateAndReplay() puts a captured ledger back';
  const others = (n: number) => Array.from({ length: n }, (_, i) => a(`settle case ${i}`, 'passed'));
  const od5 = DEDICATED_PROFILES.od5.expect({});

  it('passes OD-5 only when the reinstate case itself passed and nothing skipped', () => {
    const v = evaluateDedicatedReport(report([{ name: od5File, tests: [...others(73), a(od5Title, 'passed')] }]), [od5File], od5);
    expect(v).toMatchObject({ ok: true, passed: 74, failed: 0, skipped: 0, problems: [] });
  });

  it('the false success of a wrong copy name: 73 passed + the OD-5 case skipped, vitest rc 0, is NOT verified', () => {
    const v = evaluateDedicatedReport(report([{ name: od5File, tests: [...others(73), a(`[runs in the dedicated OD-5 step] ${od5Title}`, 'skipped')] }]), [od5File], od5);
    expect(v.ok).toBe(false);
    expect(v.problems.join('\n')).toMatch(/undeclared skip/);
    expect(v.problems.join('\n')).toMatch(/required case did not pass exactly once \(0\)/);
    expect(v.problems.join('\n')).toMatch(/73 passed, fewer than the expected floor 74/);
  });

  it('zero executed tests, an entirely skipped file, a missing file or a load failure can never verify', () => {
    const pending = DEDICATED_PROFILES['brownlow-pending-populated'];
    const file = pending.files[0];
    const allSkipped = evaluateDedicatedReport(report([{ name: file, tests: [1, 2, 3, 4].map((i) => a(`case ${i}`, 'skipped')) }]), [file], pending.expect({}));
    expect(allSkipped.ok).toBe(false);
    expect(allSkipped.problems).toEqual(expect.arrayContaining(['zero tests executed', `every test in the file was skipped (wrong target or missing prerequisite?): /w/src/${file}`]));
    const nothing = evaluateDedicatedReport(report([]), [file], pending.expect({}));
    expect(nothing.problems).toEqual(expect.arrayContaining(['no test file ran (vitest found nothing for the given paths)', `required file did not run: ${file}`, 'zero tests executed']));
    const load = evaluateDedicatedReport(report([{ name: file, tests: [], status: 'failed', message: 'Error: Dedicated clone required\n  at x' }]), [file], pending.expect({}));
    expect(load.ok).toBe(false);
    expect(load.problems).toEqual(expect.arrayContaining([`file failed outside any test (load error or hook failure): /w/src/${file}: Error: Dedicated clone required`, `file collected zero tests: /w/src/${file}`]));
    const failed = evaluateDedicatedReport(report([{ name: file, tests: [a('x', 'passed'), a('y', 'failed'), a('z', 'passed'), a('w', 'passed')] }]), [file], { requiredPassed: [], minPassed: 1, allowedSkips: [] });
    expect(failed.problems).toContain('1 test(s) failed');
  });

  it('a declared optional skip stays distinguishable: counted by reason, exact count enforced, never a pass', () => {
    const policy = DEDICATED_PROFILES['brownlow-policy'];
    const file = policy.files[0];
    const blocked = (t: string) => a(`guarded x [blocked: owner-withheld 2025 AFL API Brownlow snapshot and afl_api identities; AFLDB-ISSUE-413] ${t}`, 'skipped');
    const run = ['plans read-only, refuses a wrong live target and pre-apply row drift', 'b', 'c', 'd', 'e'].map((t) => a(`guarded x ${t}`, 'passed'));
    const ok = evaluateDedicatedReport(report([{ name: file, tests: [...run, blocked('s3'), blocked('s5'), blocked('s7')] }]), [file], policy.expect({}));
    expect(ok).toMatchObject({ ok: true, passed: 5, skipped: 3 });
    expect(Object.values(ok.declaredSkips)).toEqual([3]);
    // One more declared-looking skip than declared, or an unrelated skip: refused.
    const extra = evaluateDedicatedReport(report([{ name: file, tests: [...run.slice(1), blocked('s1'), blocked('s3'), blocked('s5'), blocked('s7')] }]), [file], policy.expect({}));
    expect(extra.problems.join('\n')).toMatch(/expected exactly 3 declared skip\(s\).*saw 4/);
    // With the owner-authorised input present, a blocked skip is no longer legitimate.
    const withInput = evaluateDedicatedReport(report([{ name: file, tests: [...run, blocked('s3'), blocked('s5'), blocked('s7')] }]), [file],
      policy.expect({ AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT: '/x' }));
    expect(withInput.ok).toBe(false);
    expect(withInput.problems.filter((p) => p.startsWith('undeclared skip'))).toHaveLength(3);
  });

  it('refuses incorrect database targets and missing or contradicting environment before anything is created', () => {
    expect(checkDedicatedTargets('od5', 'afldb_v2_x1base_test', 'afldb_v2_rb_x1od5_test', {})).toEqual([od5File]);
    expect(() => checkDedicatedTargets('od5', 'afldb_v2_x1base_test', 'afldb_v2_x1od5_test', {})).toThrow(/copy 'afldb_v2_x1od5_test' refused: OD-5 reinstate/);
    expect(() => checkDedicatedTargets('od5', 'afldb_v2_rb_x1_test', 'afldb_v2_rb_x1od5_test', {})).toThrow(/base .* refused/);
    expect(() => checkDedicatedTargets('gridley-tierp', 'afldb_v2_x1base_test', 'afldb_v2_x1gc_test', {})).toThrow(/tier P overlay/);
    expect(() => checkDedicatedTargets('gridley-tierp', 'afldb_v2_rb_x1p_overlay_test', 'afldb_v2_rb_x1gc_test', {})).toThrow(/never a test target/);
    expect(checkDedicatedTargets('gridley-tierp', 'afldb_v2_rb_x1p_overlay_test', 'afldb_v2_x1gc_test', {})).toEqual(['tests/integration/gridley-corpus.test.ts']);
    expect(() => checkDedicatedTargets('gridley-tierp', 'afldb_v2_rb_x1p_overlay_test', 'afldb_v2_x1gc_test', { AFLDB_GRIDLEY_DIAGNOSTIC: '1' })).toThrow(/must be unset/);
    expect(() => checkDedicatedTargets('brownlow-pending-populated', 'afldb_v2_x1base_test', 'afldb_v2_x1bpop_test', {})).toThrow(/AFLDB_POPULATED_REHEARSAL_STATE=1 is required/);
    expect(() => checkDedicatedTargets('brownlow-policy', 'afldb_v2_x1base_test', 'afldb_v2_brownlow_other_test', {})).toThrow(/dedicated clone/);
    expect(() => checkDedicatedTargets('nope', 'a', 'b', {})).toThrow(DedicatedRefusal);
    expect(() => freeFormExpectation(0, [], [])).toThrow(/positive integer/);
    // ISSUE-413: the Brownlow profiles stage the re-pinned sources only when the root is set, after the match_id reset.
    const policyPrep = DEDICATED_PROFILES['brownlow-policy'].prepare!;
    expect(policyPrep({}).map((c) => c.at(-1))).toEqual(['tools/dev/prepare-brownlow-clean-clone.ts']);
    expect(policyPrep({ AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT: '/r' }).map((c) => c.slice(-3))).toEqual([
      ['--import', 'tsx', 'tools/dev/prepare-brownlow-clean-clone.ts'], ['tools/dev/prepare-brownlow-2025-rehearsal.ts', '--root', '/r']]);
    expect(DEDICATED_PROFILES['brownlow-eligibility'].prepare!({})).toEqual([]);
    // Review L5: the strict -2025 variants refuse without the root and then never accept a blocked skip.
    for (const name of ['brownlow-policy-2025', 'brownlow-eligibility-2025']) {
      const p = DEDICATED_PROFILES[name];
      const copy = name.startsWith('brownlow-policy') ? 'afldb_v2_brownlow_policy_final_test' : 'afldb_v2_brownlow_tristate_twelve_test';
      expect(() => checkDedicatedTargets(name, 'afldb_v2_xbase_test', copy, {})).toThrow(/must be set/);
      expect(checkDedicatedTargets(name, 'afldb_v2_xbase_test', copy, { AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT: '/r' })).toEqual(p.files);
      expect(p.expect({ AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT: '/r' }).allowedSkips).toEqual([]);
    }
    // Review L2: required files match at a path segment; a directory matches the files under it.
    const one = report([{ name: 'tests/integration/foo-x.test.ts', tests: [a('t', 'passed')] }]);
    const floor1 = freeFormExpectation(1, [], []);
    expect(evaluateDedicatedReport(one, ['x.test.ts'], floor1).problems.join(' ')).toMatch(/required file did not run: x\.test\.ts/);
    expect(evaluateDedicatedReport(one, ['foo-x.test.ts'], floor1).ok).toBe(true);
    expect(evaluateDedicatedReport(one, ['tests/integration'], floor1).ok).toBe(true);
    expect(evaluateDedicatedReport(one, ['tests/integration/'], floor1).ok).toBe(true);
    expect(evaluateDedicatedReport(one, ['tests/unit'], floor1).ok).toBe(false);
    // Every profile's files exist and every profile refuses the protected names through its own patterns too.
    for (const p of Object.values(DEDICATED_PROFILES)) {
      for (const f of p.files) expect(existsSync(join(__dirname, '..', f)), f).toBe(true);
      for (const bad of ['afldb_test', 'afldb_dev', 'afldb_prod']) expect(p.copy.pattern.test(bad)).toBe(false);
    }
  });

  // End to end through the real shell script, with a stub isolated-pg that only records what it is asked to do.
  describe.skipIf(process.platform !== 'linux')('[requires Linux: bash, POSIX symlinks] run-dedicated-suite.sh exit status', () => {
    const repo = join(__dirname, '..');
    let root = '';
    const setup = () => {
      root = mkdtempSync(join(tmpdir(), 'afldb-415-'));
      mkdirSync(join(root, 'tools', 'v2'), { recursive: true });
      mkdirSync(join(root, 'tools', 'dev'), { recursive: true });
      mkdirSync(join(root, 'cases'), { recursive: true });
      for (const f of ['run-dedicated-suite.sh', 'dedicated-suite-core.ts', 'dedicated-suite-verify.ts']) {
        writeFileSync(join(root, 'tools', 'dev', f), readFileSync(join(repo, 'tools', 'dev', f)));
      }
      // Stub: `list` reports the base as marked; create/drop are logged no-ops; `run <db> -- cmd` runs cmd.
      writeFileSync(join(root, 'tools', 'v2', 'isolated-pg.ts'), `import { spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
const [cmd, ...rest] = process.argv.slice(2);
appendFileSync('ir.log', cmd + ' ' + rest.join(' ') + '\\n');
if (cmd === 'list') console.log('afldb_v2_s415base_test\\tmarked\\t1');
if (cmd === 'run') { const i = rest.indexOf('--'); const r = spawnSync(rest[i + 1], rest.slice(i + 2), { stdio: 'inherit' }); process.exit(r.status ?? 1); }
`);
      spawnSync('ln', ['-s', join(repo, 'node_modules'), join(root, 'node_modules')]);
      writeFileSync(join(root, 'cases', 'skipped.test.ts'), "import { it } from 'vitest';\nit.skip('a', () => {});\nit.skip('b', () => {});\n");
      writeFileSync(join(root, 'cases', 'passing.test.ts'), "import { expect, it } from 'vitest';\nit('ok', () => expect(1).toBe(1));\nit.skip('[declared optional] later', () => {});\n");
      writeFileSync(join(root, 'cases', 'failing.test.ts'), "import { expect, it } from 'vitest';\nit('bad', () => expect(1).toBe(2));\n");
    };
    const run = (...args: string[]) => {
      const env: Record<string, string | undefined> = { ...process.env, AFLDB_V2_PG_ROOT: join(root, 'pg'), AFLDB_V2_PG_PORT: '55999', AFLDB_V2_PG_BIN: '/nonexistent' };
      delete env.AFLDB_TEST_DATABASE_URL;
      return spawnSync('bash', ['tools/dev/run-dedicated-suite.sh', 'afldb_v2_s415base_test', 'afldb_v2_s415copy_test', ...args],
        { cwd: root, env: env as NodeJS.ProcessEnv, encoding: 'utf8', timeout: 120_000 });
    };
    afterEach(() => { if (root) rmSync(root, { recursive: true, force: true }); root = ''; });

    it('an entirely skipped suite exits 1 although vitest exits 0; the copy is still dropped', () => {
      setup();
      const r = run('--min-passed', '1', '--', 'cases/skipped.test.ts');
      expect(r.stderr).toMatch(/vitest exit code 0/);
      expect(r.stderr).toMatch(/zero tests executed/);
      expect(r.status).toBe(1);
      expect(readFileSync(join(root, 'ir.log'), 'utf8')).toMatch(/drop-db afldb_v2_s415copy_test/);
    }, 150_000);

    it('a passing suite with a declared optional skip exits 0; an undeclared one exits 1; a failure keeps vitest\'s code', () => {
      setup();
      const ok = run('--min-passed', '1', '--require', 'ok', '--allow-skip', '\\[declared optional\\]', '--', 'cases/passing.test.ts');
      expect(ok.stdout).toMatch(/passed 1, failed 0, skipped 1 \[1 declared/);
      expect(ok.status).toBe(0);
      expect(run('--min-passed', '1', '--', 'cases/passing.test.ts').status).toBe(1);
      expect(run('--min-passed', '1', '--', 'cases/failing.test.ts').status).not.toBe(0);
    }, 300_000);

    it('refuses with exit 2 before creating anything: no expectation, a bad profile target, missing prerequisites', () => {
      setup();
      expect(run('--', 'cases/passing.test.ts')).toMatchObject({ status: 2 });
      expect(run('--profile', 'od5').stderr).toMatch(/copy 'afldb_v2_s415copy_test' refused/);
      expect(run('--profile', 'od5').status).toBe(2);
      expect(run('--profile', 'brownlow-pending-populated').status).toBe(2);
      expect(run('--profile', 'od5', '--', 'cases/passing.test.ts').status).toBe(2);
      // Review L1: an invalid expectation is refused before the copy is made, not after a full run.
      for (const bad of [['--min-passed', '0'], ['--min-passed', 'abc'], ['--min-passed', '1', '--min-passed', '2'], ['--min-passed', '1', '--allow-skip', '(']]) {
        expect(run(...bad, '--', 'cases/passing.test.ts').status, bad.join(' ')).toBe(2);
      }
      expect(existsSync(join(root, 'ir.log'))).toBe(false);
    }, 150_000);
  });
});

/*
 * AFLDB-ISSUE-362: the sensitive-evidence check. THE REPOSITORY IS PUBLIC, so every positive case is
 * SYNTHETIC and built at runtime (random digests, split e-mail literals): no realistic value is committed,
 * and this file passes the check itself.
 */
describe('AFLDB-ISSUE-362 sensitive-evidence check', () => {
  const hex = (n: number) => createHash('sha512').update(`issue362-synthetic-${Math.random()}`).digest('hex').slice(0, n);
  const digits = (n: number) => Array.from({ length: n }, (_, i) => String((i * 7 + 3) % 10)).join('');
  const mailbox = (local: string, domain: string) => [local, domain].join('@');
  const policy = evidence.parseAllowlist(JSON.stringify({
    emails: [{ value: mailbox('contact', 'public-footer.org'), reason: 'synthetic public contact' }],
    emailDomains: [],
    privateAddresses: [{ value: ['10', '9', '8', '7'].join('.'), reason: 'synthetic already-public address' }],
  }));
  const rules = (line: string) => evidence.scanLine(line, policy);

  describe('authentication digests', () => {
    it.each([
      ['a pipe record', () => `auth_users|6|${hex(32)}`],
      ['a schema-qualified rows= record', () => `public.admin_invites rows=0 md5=${hex(32)}`],
      ['a tab record with sha256', () => `beta_allowed_emails\t2\t${hex(64)}`],
      ['a JSON member', () => `{"public.auth_audit_log": {"count": 202, "sha256": "${hex(64)}"}}`],
      ['a truncated digest', () => `auth_sessions md5 \`${hex(8)}…${hex(4)}\``],
      ['a labelled short digest', () => `AUTH_USERS_BEFORE count=4 md5=${hex(14)}`.replace('AUTH_USERS_BEFORE', 'auth_users_before')],
      ['a 64-bit decimal fingerprint', () => `public.auth_users|6|${digits(19)}|-${digits(18)}`],
      ['a credential column', () => `password_hash ${hex(64)}`],
      ['a table row naming the table', () => `| auth_users excluding the actor (credential presence) |    5 | ${hex(32)} |`],
    ])('rejects %s', (_label, make) => {
      expect(rules(make())).toContain('auth-digest');
    });

    it('rejects a digest of a file named after an authentication table', () => {
      expect(rules(`${hex(64)}  evidence/dev/auth_users.tsv`)).toContain('auth-derived-digest');
    });

    it.each([
      ['a migration checksum', () => `023_auth_submissions.sql ${hex(64)}`],
      ['a migration ledger row', () => `030_admin_invites.sql\t${hex(64)}\t2026-09-27 20:53:29+00\t77`],
      ['a source path', () => `${hex(64)}  src/lib/auth/session.ts`],
      ['a count-only record', () => 'auth_users|6|count-only'],
      ['a host-only record', () => 'auth_users 7 host-only'],
      ['an unrelated digest after a sentence break', () => `no auth_audit_log write. The plan digest is ${hex(64)}`],
      ['an unrelated digest far from the table', () => `actor auth_users.id 1, my active, fully enrolled Super Admin, through the audited path only; nothing else at all is pinned here: ${hex(64)}`],
      ['a digest of a public table', () => `players|13365|${hex(32)}`],
    ])('accepts %s', (_label, make) => {
      expect(rules(make()).filter((r) => r.startsWith('auth'))).toEqual([]);
    });

    it('attributes a digest in a Markdown column whose header names the table', () => {
      const text = [
        '| Run | Base | `auth_users` before -> after | Raw |',
        '|---|---|---|---|',
        `| g1 | snapshot | 4 -> 4 (md5 \`${hex(8)}...\` unchanged) | \`raw/g1/\` |`,
        '| g2 | rebuild | 0 -> 0 | `raw/g2/` |',
        '',
        '| Run | players |',
        '|---|---|',
        `| g3 | ${hex(32)} |`,
      ].join('\n');
      const found = evidence.scanText('t.md', text, policy);
      expect(found.map((f: { line: number; rule: string }) => `${f.line}:${f.rule}`)).toEqual(['3:auth-digest']);
    });
  });

  describe('other sensitive material', () => {
    it('accepts reserved test domains and allowlisted addresses, rejects any other address', () => {
      for (const ok of [mailbox('a', 'example.com'), mailbox('b', 'afldb.test'), mailbox('c', 'x.invalid'),
        mailbox('d', 'host.localhost'), mailbox('contact', 'public-footer.org'), 'postgresql' + '@16-main.service']) {
        expect(rules(`mail ${ok}`)).not.toContain('email');
      }
      expect(rules(`mail ${mailbox('someone', 'personal-mail.net')}`)).toContain('email');
    });

    it('rejects a DSN or PGPASSWORD carrying a password, accepts placeholders', () => {
      const pw = hex(12);
      expect(rules(`postgresql://afldb_owner:${pw}@127.0.0.1:55432/afldb_v2_x_test`)).toContain('dsn-credential');
      expect(rules(`PGPASSWORD=${pw} psql`)).toContain('dsn-credential');
      // A value that is code (a kit deriving PGPASSWORD from a DSN at run time) is not a literal secret.
      expect(rules('console.log("export PGPASSWORD="+q(decodeURIComponent(u.password)))')).not.toContain('dsn-credential');
      expect(rules('export PGPASSWORD="$(cat "$SECRET_FILE")"')).not.toContain('dsn-credential');
      for (const placeholder of ['<password>', '${PW}', '${PW:-x}', '$PW', 'REDACTED', '***', '...', '%s', ...evidence.EXACT_PLACEHOLDERS]) {
        expect(rules(`postgresql://afldb_owner:${placeholder}@localhost/afldb`), placeholder).not.toContain('dsn-credential');
      }
    });

    it('RP R2-2: only the closed placeholder list is exempt, never a look-alike', () => {
      const tail = hex(6);
      for (const lookAlike of [`YOUR_${tail}`, `your-${tail}`, `SET_${tail}`, `fill-${tail}`, '$word', `$Word${tail}`,
        `{${tail}}`, `[${tail}]`, '%PW%', 'changeme', 'change-me', 'CHANGE_ME2', 'xxx', 'REPLACE_ME']) {
        expect(rules(`postgresql://afldb_owner:${lookAlike}@localhost/afldb`), lookAlike).toContain('dsn-credential');
        // In an env-style assignment a value starting $ { or [ is read as code (expansion, object, regex), so
        // only the look-alikes that start like a literal apply there.
        if (/^[A-Za-z0-9%]/.test(lookAlike)) expect(rules(`AFLDB_SESSION_SECRET=${lookAlike}`), lookAlike).toContain('credential-literal');
      }
      // A quoted shell variable is code, not a literal.
      expect(rules('env AFLDB_SESSION_SECRET="$secret" node app.js')).not.toContain('credential-literal');
      expect(rules('AFLDB_SESSION_SECRET=CHANGE_ME_TO_48_RANDOM_CHARACTERS')).toEqual([]);
    });

    it('RP H-1: a generated password is a credential whatever characters it holds; a bare word is not a placeholder', () => {
      const tail = hex(10);
      for (const pw of [`ab+${tail}`, `${tail}$x`, `${tail}(1)`, `{${tail}`, `${tail}}`, `${tail}+`, `+${tail}`]) {
        expect(rules(`postgresql://afldb_owner:${pw}@127.0.0.1/afldb`), 'a generated literal').toContain('dsn-credential');
        expect(rules(`PGPASSWORD=${pw.replace(/^\$/, 'q')} psql`), 'a generated literal').toContain('dsn-credential');
      }
      for (const word of ['password', 'secret', 'pass', 'pw', 'x', 'PASSWORD']) {
        expect(rules(`postgresql://u:${word}@db.example/afldb`), word).toContain('dsn-credential');
      }
      // Only the documentation notation, every part generic, is exempt.
      expect(rules('scheme://user:password@host')).not.toContain('dsn-credential');
      const word = ['pass', 'word'].join('');
      expect(rules(`postgresql://user:${word}@db.internal/afldb`)).toContain('dsn-credential');
      expect(rules(`postgresql://afldb_app:${word}@host/afldb`)).toContain('dsn-credential');
    });

    it('treats the published .env.example placeholder (and the same shape on a new line) as a placeholder', () => {
      const example = readFileSync(join(process.cwd(), '.env.example'), 'utf8').split(/\r?\n/);
      const dsnLines = example.filter((line) => /:\/\/[^:/@\s]+:[^@\s]+@/.test(line));
      expect(dsnLines.length).toBeGreaterThan(0);
      for (const line of dsnLines) expect(rules(line)).not.toContain('dsn-credential');
      // The shape stream N adds (c24-425 .env.example:91): another role, the same instruction placeholder.
      const password = /:\/\/[^:/@\s]+:([^@\s]+)@/.exec(dsnLines[0])![1];
      expect(rules(`#AFLDB_DEV_DATABASE_URL=postgresql://afldb_gate:${password}@localhost:5432/afldb_dev`)).not.toContain('dsn-credential');
    });

    it('RP L-3: conninfo password=, ROLE ... PASSWORD and *_SECRET= literals; never code or placeholders', () => {
      const pw = hex(12);
      expect(rules(`psql "host=db port=5432 user=u password=${pw} dbname=x"`)).toContain('credential-literal');
      expect(rules(`ALTER ROLE afldb_app WITH LOGIN PASSWORD '${pw}';`)).toContain('credential-literal');
      expect(rules(`AFLDB_SESSION_SECRET=${pw}`)).toContain('credential-literal');
      for (const ok of ['password=${PW}', "ALTER ROLE x PASSWORD '<password>'", 'AFLDB_SESSION_SECRET=process.env.X',
        'AFLDB_SESSION_SECRET=CHANGE_ME', 'AFLDB_REVALIDATE_SECRET=[^[:space:]]+', 'expect(line).toMatch(/password=/i)',
        'const password = await hash(input)', 'url.searchParams.set("password", value)']) {
        expect(rules(ok), ok).not.toContain('credential-literal');
      }
    });

    it('rejects key, token, password-hash, TOTP and session-cookie shapes', () => {
      const b64 = (n: number) => Buffer.from(hex(n * 2), 'hex').toString('base64url').slice(0, n);
      expect(rules(['-----BEGIN', 'OPENSSH PRIVATE KEY-----'].join(' '))).toContain('private-key');
      expect(rules(`token ${'gh' + 'p_'}${hex(36)}`)).toContain('token');
      expect(rules(`hash ${'$2b$'}12$${b64(53).replace(/[-_]/g, '.')}`)).toContain('password-hash');
      expect(rules(`stored ${['scrypt', '32768', '8', '1', b64(22), b64(43)].join('$')}`)).toContain('password-hash');
      expect(rules(`otpauth://totp/AFLDB:x?secret=${'JBSWY3DPEHPK3PXP'.split('').reverse().join('')}`)).toContain('totp-secret');
      expect(rules(`Cookie: ${'afldb_' + 'admin'}=${b64(40)}`)).toContain('cookie-value');
      expect(rules(`Cookie: ${'afldb_' + 'admin'}=\${TOKEN}`)).not.toContain('cookie-value');
    });

    it('rejects a private address unless allowlisted', () => {
      expect(rules(`host ${['192', '168', '1', '50'].join('.')}`)).toContain('private-address');
      expect(rules(`host ${['10', '9', '8', '7'].join('.')}`)).not.toContain('private-address');
      expect(rules('host 203.0.113.9 and version 10.0.40')).not.toContain('private-address');
    });
  });

  describe('baseline', () => {
    it('fingerprints a line without its sensitive values', () => {
      const a = evidence.lineFingerprint('auth-digest', `auth_users|6|${hex(32)}`);
      expect(evidence.lineFingerprint('auth-digest', `auth_users|6|${hex(32)}`)).toBe(a);
      expect(evidence.lineFingerprint('auth-digest', `auth_users|7|${hex(32)}`)).not.toBe(a);
      expect(a).toMatch(/^[0-9a-f]{16}$/);
    });

    it('pins exactly the recorded occurrences: one more of the same line fails', () => {
      const line = `auth_users|6|${hex(32)}`;
      const fp = evidence.lineFingerprint('auth-digest', line);
      const baseline = evidence.parseBaseline(JSON.stringify({ version: 1, entries: [{ path: 'e/fp.txt', rule: 'auth-digest', fp, count: 1 }] }));
      const one = { path: 'e/fp.txt', line: 1, rule: 'auth-digest', fp };
      expect(evidence.applyBaseline([one], baseline).fresh).toEqual([]);
      expect(evidence.applyBaseline([one, { ...one, line: 2 }], baseline).fresh).toHaveLength(1);
      expect(evidence.applyBaseline([{ ...one, path: 'other/fp.txt' }], baseline).fresh).toHaveLength(1);
      expect(evidence.applyBaseline([{ ...one, path: 'moved/fp.txt' }], baseline, new Map([['moved/fp.txt', 'e/fp.txt']])).fresh).toEqual([]);
    });

    it('refuses a malformed baseline or an allowlist entry without a reason', () => {
      expect(() => evidence.parseBaseline('{"version":1,"entries":[{"path":"a","rule":"email","fp":"zz","count":1}]}')).toThrow();
      expect(() => evidence.parseAllowlist('{"emails":[{"value":"x","reason":" "}]}')).toThrow();
    });

    it('the committed baseline and allowlist are well formed and record no digest', () => {
      const text = readFileSync(join(process.cwd(), evidence.BASELINE_FILE), 'utf8');
      const raw = JSON.parse(text);
      expect(raw.approval).toMatch(/NOT acceptance/);
      expect(evidence.parseBaseline(text).size).toBeGreaterThan(0);
      expect(raw.entries.reduce((n: number, e: { count: number }) => n + e.count, 0)).toBe(raw.totals.findings);
      expect(text).not.toMatch(/[0-9a-f]{32}/);
      evidence.parseAllowlist(readFileSync(join(process.cwd(), evidence.ALLOWLIST_FILE), 'utf8'));
    });
  });

  describe('diff parsing', () => {
    it('reads added lines with post-image numbers and never treats hunk content as a header', () => {
      const patch = [
        '\u0000COMMIT abc', 'diff --git a/old.txt b/new.txt', 'similarity index 90%', 'rename from old.txt', 'rename to new.txt',
        '--- a/old.txt', '+++ b/new.txt', '@@ -3,0 +4,2 @@', '+++ looks like a header', '+second', '@@ -9 +11 @@', '--- removed', '+third',
      ].join('\n');
      expect(evidence.parseUnifiedDiff(patch)).toEqual([
        { path: 'new.txt', oldPath: 'old.txt', line: 4, text: '++ looks like a header', commit: 'abc' },
        { path: 'new.txt', oldPath: 'old.txt', line: 5, text: 'second', commit: 'abc' },
        { path: 'new.txt', oldPath: 'old.txt', line: 11, text: 'third', commit: 'abc' },
      ]);
    });
  });

  describe('against a real git repository', () => {
    let repo = '';
    afterEach(() => { if (repo) rmSync(repo, { recursive: true, force: true }); repo = ''; });
    const run = (...args: string[]) => {
      const lines: string[] = [];
      const outcome = evidence.runEvidenceCheck(['--repo', repo, ...args], { log: (l: string) => lines.push(l) });
      return { ...outcome, out: lines.join('\n') };
    };
    const commit = (file: string, content: string, message = 'synthetic commit') => {
      mkdirSync(join(repo, file, '..'), { recursive: true });
      writeFileSync(join(repo, file), content);
      git(repo, 'add', '-A');
      git(repo, '-c', 'user.name=t', '-c', `user.email=${mailbox('t', 'example.test')}`, 'commit', '-q', '--no-verify', '-m', message);
    };

    it('checks publication history and proposal text without echoing values', () => {
      repo = mkdtempSync(join(tmpdir(), 'publication-'));
      git(repo, 'init', '-q', '-b', 'main');
      git(repo, 'config', 'user.name', 'Example');
      git(repo, 'config', 'user.email', 'ci@example.invalid');
      commit('README.md', 'base');
      const base = git(repo, 'rev-parse', 'HEAD');
      const proposal = join(repo, 'proposal.txt');
      const check = (body: string, from = base) => {
        writeFileSync(proposal, body);
        return spawnSync(process.execPath, [join(process.cwd(), 'tools/dev/publication.mjs'), from,
          git(repo, 'rev-parse', 'HEAD'), proposal], { cwd: repo, encoding: 'utf8' });
      };
      commit('README.md', 'clean');
      expect(check('Clean title\nClean body').status).toBe(0);
      expect(check('Clean', 'HEAD').status).toBe(2);
      const privatePath = ['~', '.ssh', 'example'].join('/');
      for (const body of [privatePath + '\nSummary', 'Summary\n' + privatePath]) {
        const result = check(body);
        expect(result.status).toBe(1);
        expect(result.stdout).not.toContain(privatePath);
      }
      commit('notes.md', '++ b/' + privatePath);
      git(repo, 'rm', 'notes.md');
      git(repo, 'commit', '-m', 'remove fixture');
      expect(check('Summary').stdout).toContain('operational-path');
      const clean = git(repo, 'rev-parse', 'HEAD');
      commit('README.md', 'changed', privatePath);
      expect(check('Summary', clean).status).toBe(1);
      const last = git(repo, 'rev-parse', 'HEAD');
      git(repo, 'config', 'user.email', mailbox('fixture', 'personal.org'));
      writeFileSync(join(repo, 'notes.md'), 'auth_users|6|' + hex(32));
      git(repo, 'add', 'notes.md');
      git(repo, 'commit', '-m', 'synthetic evidence');
      const refused = check('Summary', last);
      expect(refused.stdout).toContain('identity');
      expect(refused.stdout).toContain('evidence');
    });
    it('fails a range in which a commit added a digest later removed, and never prints the value', () => {
      repo = mkdtempSync(join(tmpdir(), 'afldb-362-'));
      git(repo, 'init', '-q', '-b', 'main');
      commit('README.md', 'clean\n');
      const base = git(repo, 'rev-parse', 'HEAD');
      const value = hex(32);
      commit('evidence/fp.txt', `players|10|${hex(32)}\nauth_users|6|${value}\n`);
      commit('evidence/fp.txt', 'players|10|redone\nauth_users|6|count-only\n');
      const result = run('--range', `${base}..HEAD`);
      expect(result.exitCode).toBe(1);
      expect(result.out).toMatch(/FAIL evidence\/fp\.txt:2: auth-digest \(commit [0-9a-f]{12}\)/);
      expect(result.out).not.toContain(value);
      expect(result.out).not.toContain(value.slice(0, 8));
      // The tip alone is clean: the whole-tree mode passes.
      expect(run('--all').exitCode).toBe(0);
    });

    it('checks commit messages, the staged diff, a message file and host-only file names', () => {
      repo = mkdtempSync(join(tmpdir(), 'afldb-362-'));
      git(repo, 'init', '-q', '-b', 'main');
      commit('README.md', 'clean\n');
      const base = git(repo, 'rev-parse', 'HEAD');
      commit('notes.md', 'fine\n', `reached ${mailbox('owner', 'personal-mail.net')}`);
      expect(run('--range', `${base}..HEAD`).out).toMatch(/<commit-message [0-9a-f]{40}>:1: email/);

      writeFileSync(join(repo, 'staged.md'), `| x | y |\n|---|---|\n| beta_login_tokens | ${hex(64)} |\n`);
      writeFileSync(join(repo, 'kit.host-only.json'), '{}\n');
      git(repo, 'add', '-A');
      const staged = run('--staged');
      expect(staged.exitCode).toBe(1);
      expect(staged.out).toContain('FAIL staged.md:3: auth-digest');
      expect(staged.out).toContain('FAIL kit.host-only.json:0: host-only-file');

      const msg = join(repo, 'MSG');
      writeFileSync(msg, 'subject\n\nPGPASSWORD=' + hex(16) + '\n');
      expect(run('--message-file', msg).out).toContain('<commit-message>:3: dsn-credential');
      writeFileSync(msg, 'subject\n\nCo-Authored-By: Claude <' + mailbox('noreply', 'anthropic.com') + '>\n');
      expect(run('--message-file', msg).exitCode).toBe(0);
    });

    it('the merge:ready / preflight gate fails closed on a finding and on a refusal', () => {
      repo = mkdtempSync(join(tmpdir(), 'afldb-362-'));
      git(repo, 'init', '-q', '-b', 'main');
      commit('README.md', 'clean\n');
      git(repo, 'checkout', '-q', '-b', 'topic');
      commit('e.txt', `admin_invites|2|${hex(32)}\n`);
      const quiet = (argv: string[], o: { cwd?: string } = {}) => evidence.runEvidenceCheck(argv, { ...o, log: () => {} });
      const gate = evidence.evidenceGateFindings(repo, { run: quiet });
      expect(gate).toHaveLength(1);
      expect(gate[0].status).toBe('FAIL');
      expect(evidence.evidenceGateFindings(repo, { base: 'refs/heads/absent', run: quiet })[0].status).toBe('FAIL');
      expect(evidence.evidenceGateStep('deploy', repo, quiet)).toEqual([]);
      expect(evidence.evidenceGateStep('implementation', repo, quiet).map((f: { label: string }) => f.label))
        .toEqual([expect.stringContaining('refs/heads/main..HEAD'), expect.stringContaining('staged')]);
    });
  });

  describe('RP H-2: digests not on the line that names the table', () => {
    const authLines = (text: string) => evidence.scanText('e.txt', text, policy)
      .filter((f: { rule: string }) => f.rule.startsWith('auth')).map((f: { line: number }) => f.line);
    it('attributes psql aligned output, psql expanded output, a heading and pretty JSON', () => {
      expect(authLines([` SELECT md5(string_agg(t::text, '|' ORDER BY t::text)) FROM auth_users t;`, '               md5',
        '----------------------------------', ` ${hex(32)}`, '(1 row)'].join('\n'))).toEqual([4]);
      expect(authLines(['SELECT count(*), md5(x) FROM auth_sessions x;', '-[ RECORD 1 ]-------', 'count | 3', `md5   | ${hex(32)}`].join('\n'))).toEqual([4]);
      expect(authLines(['## beta_login_tokens', '', 'x', '## auth_users', hex(64)].join('\n'))).toEqual([5]);
      // The shape rollback-fingerprint.ts wrote before this branch: JSON.stringify(result, null, 2).
      const old = JSON.stringify({ tables: { players: { rows: 9, digest: hex(32) }, auth_users: { rows: 4, digest: hex(32) } } }, null, 2);
      const lines = old.split('\n');
      expect(authLines(old)).toEqual([lines.findIndex((l) => l.includes('"auth_users"')) + 3]);
    });
    it('RP R2-4: one blank line keeps the context; a short space-separated record takes a 40-hex', () => {
      expect(authLines(['-- auth_users digest', '', hex(64)].join('\n'))).toEqual([3]);
      expect(rules(`auth_users 6 ${hex(40)}`)).toContain('auth-digest');
      expect(rules(`${hex(40)}  auth_users`)).toContain('auth-digest');
      expect(rules(`auth_users rows=6 sha1: ${hex(40)}`)).toContain('auth-digest');
      expect(rules(`auth_users fix merged in ${hex(40)}`).filter((r) => r.startsWith('auth'))).toEqual([]);
    });
    it('attributes delimited records at any distance and slash-qualified names', () => {
      expect(rules(`auth_users ${'and more words '.repeat(12)}| 4 | ${hex(32)}`)).toContain('auth-digest');
      expect(rules(`${hex(32)}\t4\t${'x'.repeat(20)}\tauth_users`)).toContain('auth-digest');
      expect(rules(`db/auth_users|6|${hex(32)}`)).toContain('auth-digest');
      expect(rules(`auth_users,6,${hex(64)}`)).toContain('auth-digest');
    });
    it.each([
      ['40-hex', () => `auth_users|6|${hex(40)}`], ['56-hex', () => `auth_users ${hex(56)}`], ['96-hex', () => `auth_users ${hex(96)}`],
      ['0x hex', () => `auth_users 0x${hex(64)}`], ['bytea hex', () => `auth_users \\x${hex(64)}`],
      ['base64 sha256', () => `auth_users|6|${Buffer.from(hex(64), 'hex').toString('base64')}`],
      ['a camelCase key', () => `{"authUsers": "${hex(32)}"}`],
    ])('attributes %s', (_label, make) => {
      expect(rules(make())).toContain('auth-digest');
    });
    it('does not carry the table past another subject, a blank line or a section header', () => {
      expect(authLines(['SELECT md5(x) FROM auth_users;', 'SELECT md5(y) FROM players;', `      ${hex(32)}`].join('\n'))).toEqual([]);
      expect(authLines(['auth_users 7 host-only', 'staging.source_records 0 x', `combined ${hex(64)}`].join('\n'))).toEqual([]);
      expect(authLines(['actor auth_users.id 1', '== plan summary', `  digest ${hex(64)}`].join('\n'))).toEqual([]);
      expect(authLines(['auth_users unchanged', '', '', hex(64)].join('\n'))).toEqual([]);
      expect(authLines(['auth_users change merged', `see commit ${hex(40)}`].join('\n'))).toEqual([]);
    });
  });

  describe('RP M-4: what is scanned and what is reported as not scanned', () => {
    const tar = (name: string, body: string) => {
      const header = Buffer.alloc(512);
      header.write(name, 0);
      header.write('0000644\0', 100);
      header.write(`${Buffer.byteLength(body).toString(8).padStart(11, '0')}\0`, 124);
      header.write('0', 156);
      header.write('ustar\u000000', 257, 'latin1');
      const data = Buffer.alloc(Math.ceil(Buffer.byteLength(body) / 512) * 512);
      data.write(body);
      return Buffer.concat([header, data, Buffer.alloc(1024)]);
    };
    const found = (path: string, buf: Buffer) => {
      const unscanned: { path: string; reason: string }[] = [];
      const decoded = evidence.decodeContent(path, buf);
      return { decoded, rules: (decoded.texts ?? []).flatMap((t: { name: string; text: string }) => evidence.scanText(t.name, t.text, policy)), unscanned };
    };
    it('decodes UTF-16 with a BOM, gzip, tar.gz members and Latin-1', () => {
      const line = `auth_users|6|${hex(32)}\n`;
      const le = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(line, 'utf16le')]);
      expect(found('a.log', le).rules.map((f: { rule: string }) => f.rule)).toEqual(['auth-digest']);
      const be = Buffer.from(Buffer.from(line, 'utf16le')); be.swap16();
      expect(found('b.log', Buffer.concat([Buffer.from([0xfe, 0xff]), be])).rules).toHaveLength(1);
      expect(found('c.json.gz', gzipSync(Buffer.from(line))).rules.map((f: { path: string }) => f.path)).toEqual(['c.json.gz!']);
      expect(found('d.tgz', gzipSync(tar('inner/fp.txt', line))).rules.map((f: { path: string }) => f.path)).toEqual(['d.tgz!inner/fp.txt']);
      expect(found('e.txt', Buffer.concat([Buffer.from('caf\xe9 ', 'latin1'), Buffer.from(line)])).rules).toHaveLength(1);
    });
    it('names what it cannot scan: binary, a git bundle, an oversize file', () => {
      expect(evidence.decodeContent('x.png', Buffer.from([0x89, 0x50, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2])).unscanned).toBe('binary');
      expect(evidence.decodeContent('x.bundle', Buffer.from('# v2 git bundle\nabc refs/heads/main\n')).unscanned).toMatch(/git bundle/);
      expect(evidence.decodeContent('big.json', Buffer.alloc(evidence.MAX_FILE_BYTES + 1, 32)).unscanned).toMatch(/larger than/);
      expect(evidence.decodeContent('t.txt', Buffer.from('a\u0000b fixture with one NUL')).texts).toHaveLength(1);
    });
  });

  describe('RP M-1/M-2/M-3: the baseline pins lines that exist, never new copies; policy changes are findings', () => {
    let repo = '';
    afterEach(() => { if (repo) rmSync(repo, { recursive: true, force: true }); repo = ''; });
    const pinned = `auth_users|6|${hex(32)}`;
    const commit = (files: Record<string, string>, message = 'synthetic commit') => {
      for (const [file, content] of Object.entries(files)) {
        mkdirSync(join(repo, file, '..'), { recursive: true });
        writeFileSync(join(repo, file), content);
      }
      git(repo, 'add', '-A');
      git(repo, '-c', 'user.name=t', '-c', `user.email=${mailbox('t', 'example.test')}`, 'commit', '-q', '--no-verify', '-m', message);
    };
    const baselineFor = (entries: { path: string; line: string; count?: number }[]) => JSON.stringify({ version: 1, entries:
      entries.map((e) => ({ path: e.path, rule: 'auth-digest', fp: evidence.lineFingerprint('auth-digest', e.line), count: e.count ?? 1 })) });
    const allow = JSON.stringify({ emails: [], emailDomains: [], privateAddresses: [] });
    const setup = () => {
      repo = mkdtempSync(join(tmpdir(), 'afldb-362-'));
      git(repo, 'init', '-q', '-b', 'main');
      commit({ 'e/old.txt': `header\n${pinned}\n`, [evidence.BASELINE_FILE]: baselineFor([{ path: 'e/old.txt', line: pinned }]), [evidence.ALLOWLIST_FILE]: allow });
      git(repo, 'checkout', '-q', '-b', 'topic');
      return git(repo, 'rev-parse', 'HEAD');
    };
    const range = (base: string) => {
      const lines: string[] = [];
      const r = evidence.runEvidenceCheck(['--repo', repo, '--policy-from-repo', '--range', `${base}..HEAD`], { log: (l: string) => lines.push(l) });
      return { ...r, out: lines.join('\n') };
    };
    it('fails a pinned line copied into another file, passes it moved or its file edited elsewhere', () => {
      const base = setup();
      commit({ 'e/old.txt': `header changed\n${pinned}\n` });
      expect(range(base).exitCode, range(base).out).toBe(0);
      commit({ 'e/copy.txt': `${pinned}\n` });
      const copied = range(base);
      expect(copied.exitCode).toBe(1);
      expect(copied.out).toContain('FAIL e/copy.txt:1: auth-digest');
      expect(copied.out).not.toContain(pinned.split('|')[2]);
      git(repo, 'reset', '-q', '--hard', 'HEAD~1');
      rmSync(join(repo, 'e/old.txt'));
      // Into a file git does not pair as a rename (little else in common).
      commit({ 'e/new-home.txt': `${Array.from({ length: 20 }, (_, i) => `unrelated ${i}`).join('\n')}\n${pinned}\n` });
      expect(range(base).exitCode, range(base).out).toBe(0);
    });
    it('fails a second copy added in the same file, and one added only by a merge commit', () => {
      const base = setup();
      commit({ 'e/old.txt': `header\n${pinned}\n${pinned}\n` });
      expect(range(base).exitCode).toBe(1);
      git(repo, 'reset', '-q', '--hard', 'HEAD~1');
      git(repo, 'checkout', '-q', '-b', 'side');
      commit({ 'side.txt': 'side\n' });
      git(repo, 'checkout', '-q', 'topic');
      commit({ 'topic.txt': 'topic\n' });
      git(repo, '-c', 'user.name=t', '-c', `user.email=${mailbox('t', 'example.test')}`, 'merge', '-q', '--no-ff', '--no-commit', 'side');
      writeFileSync(join(repo, 'e/old.txt'), `header\n${pinned}\n${pinned}\n`);
      git(repo, 'add', '-A');
      git(repo, '-c', 'user.name=t', '-c', `user.email=${mailbox('t', 'example.test')}`, 'commit', '-q', '--no-verify', '-m', 'evil merge');
      const merged = range(base);
      expect(merged.exitCode, merged.out).toBe(1);
      expect(merged.out).toMatch(/1 merge commit\(s\) covered by the whole-file pass/);
    });
    it('reports a policy change without an approval trailer as FAIL and keeps the base policy', () => {
      const base = setup();
      void base;
      const quiet = (argv: string[], o: { cwd?: string } = {}) => evidence.runEvidenceCheck(argv, { ...o, log: () => {} });
      const extra = `beta_login_tokens|1|${hex(32)}`;
      commit({ 'e/more.txt': `${extra}\n`, [evidence.BASELINE_FILE]: baselineFor([{ path: 'e/old.txt', line: pinned }, { path: 'e/more.txt', line: extra }]) });
      const unapproved = evidence.evidenceGateFindings(repo, { run: quiet });
      expect(unapproved[0]).toMatchObject({ status: 'FAIL', label: expect.stringContaining('without an owner approval trailer') });
      expect(unapproved.find((f: { label: string }) => f.label.includes('..HEAD'))?.status).toBe('FAIL');
      commit({ 'note.txt': 'x\n', [evidence.BASELINE_FILE]: `${baselineFor([{ path: 'e/old.txt', line: pinned }, { path: 'e/more.txt', line: extra }])}\n` },
        `pin more\n\n${evidence.POLICY_APPROVAL_TRAILER}: owner decision D-TEST-1`);
      const approved = evidence.evidenceGateFindings(repo, { run: quiet });
      expect(approved[0]).toMatchObject({ status: 'WARN', details: [expect.stringContaining('owner decision D-TEST-1')] });
      // A PENDING trailer is not an approval; an approval on a later (empty) commit is.
      commit({ [evidence.BASELINE_FILE]: `${baselineFor([{ path: 'e/old.txt', line: pinned }, { path: 'e/more.txt', line: extra }])}\n\n` },
        `touch baseline\n\n${evidence.POLICY_APPROVAL_TRAILER}: PENDING owner decision D-TEST-2`);
      const pending = evidence.evidenceGateFindings(repo, { run: quiet });
      expect(pending[0]).toMatchObject({ status: 'FAIL', details: expect.arrayContaining([expect.stringContaining('approval pending')]) });
      git(repo, '-c', 'user.name=t', '-c', `user.email=${mailbox('t', 'example.test')}`, 'commit', '-q', '--no-verify', '--allow-empty', '-m',
        `approve\n\n${evidence.POLICY_APPROVAL_TRAILER}: owner decision D-TEST-2`);
      expect(evidence.evidenceGateFindings(repo, { run: quiet })[0]).toMatchObject({ status: 'WARN' });
      expect(evidence.POLICY_FILES).toEqual(expect.arrayContaining([evidence.BASELINE_FILE, evidence.ALLOWLIST_FILE]));
    });
  });

  describe('RP M-6/M-7: the generators never report a pass that did not compare the authentication tables', () => {
    let repo362 = '';
    afterEach(() => { if (repo362) rmSync(repo362, { recursive: true, force: true }); repo362 = ''; });
    const recorded = { database: 'x', tables: { players: { rows: 9, digest: 'abc' }, auth_users: { rows: 4, digest: 'host-only' } } };
    it('rollback --compare: NOT COMPARED (exit 3) without both sidecars, IDENTICAL only when compared', () => {
      const a = recorded;
      const missing = rollbackFp.compareFingerprints({ a, b: a, aHost: null, bHost: null });
      expect(missing.exitCode).toBe(3);
      expect(missing.lines.join('\n')).toMatch(/NOT COMPARED/);
      expect(missing.lines).not.toContain('IDENTICAL');
      const oneSide = rollbackFp.compareFingerprints({ a, b: a, aHost: { auth_users: { rows: 4, digest: 'd1' } }, bHost: null });
      expect(oneSide.exitCode).toBe(3);
      const allowed = rollbackFp.compareFingerprints({ a, b: a, aHost: null, bHost: null, allowMissingHostOnly: true });
      expect(allowed).toMatchObject({ exitCode: 0, lines: expect.arrayContaining([expect.stringMatching(/^IDENTICAL EXCEPT NOT COMPARED: auth_users/)]) });
      const host = { auth_users: { rows: 4, digest: hex(32) } };
      const equal = rollbackFp.compareFingerprints({ a, b: a, aHost: host, bHost: { auth_users: { ...host.auth_users } } });
      expect(equal).toEqual({ exitCode: 0, lines: ['host-only auth_users: EQUAL', 'IDENTICAL'] });
      const differ = rollbackFp.compareFingerprints({ a, b: a, aHost: host, bHost: { auth_users: { rows: 4, digest: hex(32) } } });
      expect(differ.exitCode).toBe(1);
      expect(differ.lines).toContain('host-only auth_users: DIFFER');
      expect(differ.lines.join('\n')).not.toContain(host.auth_users.digest);
      expect(rollbackFp.compareHostOnly(host, host)).toEqual(['host-only auth_users: EQUAL']);
      expect(rollbackFp.hostOnlyTables(a)).toEqual(['auth_users']);
    });
    it('visual fingerprint: the auth digest is never printed or combined, and an unset target says so', () => {
      const secret = hex(32);
      const rows = (d: string) => [{ table: 'players', rows: 9, digest: 'p' }, { table: 'auth_users', rows: 4, digest: d }];
      const out = visualFp.formatFingerprint('db', rows(secret));
      expect(out.stdout).toContain('auth_users 4 host-only');
      expect(out.stdout.join('\n')).not.toContain(secret);
      expect(out.hostOnly).toEqual([`auth_users 4 ${secret}`]);
      expect(visualFp.formatFingerprint('db', rows(hex(32))).stdout).toEqual(out.stdout);
      expect(visualFp.hostOnlyDisposition(undefined, 1).line).toMatch(/NOT RETAINED and NOT COMPARED/);
      expect(() => visualFp.hostOnlyDisposition(join(process.cwd(), 'x.host-only'), 1)).toThrow(/outside the repository/);
      expect(() => visualFp.hostOnlyDisposition(join(tmpdir(), 'x.txt'), 1)).toThrow(/host-only/);
      expect(visualFp.hostOnlyDisposition(join(tmpdir(), 'x.host-only'), 1).write).toBe(true);
    });
    it('the gate is wired: preflight merge mode runs it, merge:ready and preflight feed it into the report', () => {
      repo362 = mkdtempSync(join(tmpdir(), 'afldb-362-'));
      git(repo362, 'init', '-q', '-b', 'main');
      writeFileSync(join(repo362, 'README.md'), 'x\n');
      git(repo362, 'add', '-A');
      git(repo362, '-c', 'user.name=t', '-c', `user.email=${mailbox('t', 'example.test')}`, 'commit', '-q', '--no-verify', '-m', 'init');
      const quiet = (argv: string[], o: { cwd?: string } = {}) => evidence.runEvidenceCheck(argv, { ...o, log: () => {} });
      const merge = evidence.evidenceGateStep('merge', repo362, quiet);
      expect(merge.map((f: { label: string }) => f.label)).toEqual([expect.stringContaining('refs/heads/main..HEAD')]);
      expect(merge[0].status).toBe('PASS');
      for (const [file, call] of [['preflight.ts', 'evidenceGateStep\\(options\\.mode, PROJECT_ROOT\\)'], ['merge-readiness.ts', 'evidenceGateFindings\\(root\\)']]) {
        const source = readFileSync(join(__dirname, '..', 'tools', 'dev', file), 'utf8').replace(/\r\n/g, '\n');
        expect(source).toMatch(new RegExp(`for \\(const finding of ${call}\\) \\{?\\s*report\\.add\\(finding\\.status, finding\\.label, finding\\.details\\)`));
      }
    });
  });

  it('the kits that fingerprint authentication tables keep the digest host-only', () => {
    for (const file of ['tools/v2/visual-db-fingerprint.mjs', 'tools/v2/rollback-fingerprint.ts']) {
      const text = readFileSync(join(process.cwd(), file), 'utf8');
      expect(text).toMatch(/isSensitiveTable\(/);
      expect(text).toMatch(/host-only/);
    }
    expect(evidence.isSensitiveTable('public.auth_users')).toBe(true);
    expect(evidence.isSensitiveTable('beta_login_tokens')).toBe(true);
    expect(evidence.isSensitiveTable('players')).toBe(false);
  });
});

/*
 * AFLDB-ISSUE-362: the commit-identity gate. Synthetic addresses only, joined at runtime.
 */
describe('AFLDB-ISSUE-362 commit identity', () => {
  const at = (local: string, domain: string) => [local, domain].join('@');
  const noreply = at('123+owner', 'users.noreply.github.com');
  const personal = at('some.person', 'personal-mail.net');
  const identityEnv = ['GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_EMAIL', 'GIT_AUTHOR_NAME', 'GIT_COMMITTER_NAME'];
  beforeEach(() => { for (const name of identityEnv) vi.stubEnv(name, undefined); });
  afterEach(() => { vi.unstubAllEnvs(); });

  /** A feature worktree on a pushed main; every commit of `emails` is [author, committer]. */
  function feature(...emails: [string, string][]) {
    const fixture = makeRepository();
    addFeature(fixture.main, fixture.target);
    commitReadyFeature(fixture.target);
    for (const [author, committer] of emails) {
      vi.stubEnv('GIT_AUTHOR_EMAIL', author);
      vi.stubEnv('GIT_COMMITTER_EMAIL', committer);
      git(fixture.target, 'commit', '--allow-empty', '-m', 'more');
      vi.stubEnv('GIT_AUTHOR_EMAIL', undefined);
      vi.stubEnv('GIT_COMMITTER_EMAIL', undefined);
    }
    return fixture;
  }
  const cli = (cwd: string, ...args: string[]) => {
    const lines: string[] = [];
    const status = identity.runCommitIdentity(args, { cwd, log: (line: string) => lines.push(line) });
    return { status, out: lines.join('\n') };
  };

  it('accepts no-reply and reserved addresses, refuses mailboxes, machine addresses and none', () => {
    for (const ok of [noreply, at('owner', 'users.noreply.github.com'), at('41898282+github-actions[bot]', 'users.noreply.github.com'),
      at('noreply', 'github.com'), at('noreply', 'anthropic.com'), at('NoReply', 'GitHub.com'), at('t', 'example.test'), at('t', 'example.com')]) {
      expect(identity.identityProblem(ok), ok).toBeNull();
    }
    for (const bad of [personal, at('noreply', 'personal-mail.net'), at('owner', 'github.com'), at('owner', 'users.noreply.github.com.evil.net'),
      at('owner', 'myexample.com'), at(at('a', 'b.net'), 'users.noreply.github.com')]) {
      expect(identity.identityProblem(bad), bad).toMatch(/mailbox/);
    }
    for (const made of [at('arm', 'devhost'), at('arm', 'devhost.(none)'), at('arm', 'devhost.localdomain'), at('arm', 'localhost')]) {
      expect(identity.identityProblem(made), made).toMatch(/machine name/);
    }
    expect(identity.identityProblem('')).toBe('no address');
  });

  it('merge:ready is BLOCKED by a refused author or committer, and never prints the address', () => {
    const fixture = feature([noreply, at('noreply', 'github.com')], [personal, noreply], [noreply, personal]);
    const run = tool(fixture.target, readinessCli, '--issue', '145');
    expect(run.status).toBe(1);
    expect(run.stdout).toContain('FAIL commit identity (ISSUE-362): 2 of 4 commit(s) in refs/remotes/origin/main..HEAD');
    const listed = run.stdout.split('\n').filter((line) => /^ {5}[0-9a-f]{12} (author|committer):/.test(line));
    expect(listed.map((line) => line.trim().split(' ')[1])).toEqual(['committer:', 'author:']);
    expect(run.stdout + run.stderr).not.toContain('some.person');
    expect(run.stdout + run.stderr).not.toContain('personal-mail');
  });

  it('refuses an address in the author or committer name, in a commit and in the current identity', () => {
    const { target } = feature([noreply, noreply]);
    vi.stubEnv('GIT_COMMITTER_NAME', personal);
    git(target, 'commit', '--allow-empty', '-m', 'address as name');
    const now = cli(target, '--effective');
    vi.stubEnv('GIT_COMMITTER_NAME', undefined);
    const range = cli(target, '--range', 'origin/main..HEAD');
    for (const run of [now, range]) {
      expect(run.status).toBe(1);
      expect(run.out).toContain('committer: the name holds an address');
      expect(run.out).not.toContain('author: ');
      expect(run.out).not.toContain('personal-mail');
    }
    expect(range.out).toContain('1 of 3 commit(s)');
    expect(identity.personProblem('A @ B', noreply)).toBeNull();
    expect(identity.personProblem(noreply, noreply)).toBeNull();
  });

  it('judges the commit that a push would send, not a local replacement of it', () => {
    const { target } = feature([personal, noreply]);
    const bad = git(target, 'rev-parse', 'HEAD');
    const clean = git(target, 'commit-tree', `${bad}^{tree}`, '-p', `${bad}~1`, '-m', 'clean copy');
    git(target, 'replace', bad, clean);
    expect(git(target, 'log', '-1', '--format=%ae', bad)).not.toBe(personal);
    expect(cli(target, '--range', 'origin/main..HEAD')).toMatchObject({ status: 1, out: expect.stringContaining('1 of 2 commit(s)') });
  });

  it('merge:ready stays READY for clean commits, with a WARN when the current identity is refused', () => {
    const fixture = feature([noreply, at('noreply', 'github.com')]);
    git(fixture.target, 'config', 'user.email', personal);
    const run = tool(fixture.target, readinessCli, '--issue', '145');
    expect(run.status, run.stdout).toBe(0);
    expect(run.stdout).toContain('PASS commit identity (ISSUE-362): 2 commit(s)');
    expect(run.stdout).toContain('WARN commit identity (ISSUE-362): a new commit here would publish a refused address');
    expect(run.stdout).not.toContain('personal-mail');
  });

  it('does not judge a commit that is already on origin/main, merged into the branch or not', () => {
    const fixture = feature();
    vi.stubEnv('GIT_AUTHOR_EMAIL', personal);
    git(fixture.main, 'commit', '--allow-empty', '-m', 'published');
    git(fixture.main, 'push', '-q', 'origin', 'main');
    vi.stubEnv('GIT_AUTHOR_EMAIL', undefined);
    git(fixture.target, 'merge', '-q', '--no-ff', '-m', 'take main', 'main');
    expect(identity.commitIdentityFindings(fixture.target).map((f) => f.status)).toEqual(['PASS', 'PASS']);
    // The same commit is refused while it is not yet published.
    expect(cli(fixture.target, '--range', 'main~1..main')).toMatchObject({ status: 1 });
  });

  it('the preflight step is a FAIL for the current identity, from configuration or environment, in commit modes only', () => {
    const { target } = feature();
    const statuses = () => identity.commitIdentityStep('implementation', target).map((f) => f.status);
    // The WARN: this fixture's git runs no hooks.
    expect(statuses()).toEqual(['PASS', 'PASS', 'WARN']);
    vi.stubEnv('GIT_COMMITTER_EMAIL', personal);
    expect(statuses()).toEqual(['FAIL', 'PASS', 'WARN']);
    vi.stubEnv('GIT_COMMITTER_EMAIL', undefined);
    git(target, 'config', 'user.email', personal);
    const before = readFileSync(join(target, '..', 'main', '.git', 'config'), 'utf8');
    const [finding] = identity.commitIdentityStep('merge', target);
    expect(finding).toMatchObject({ status: 'FAIL', details: expect.arrayContaining([expect.stringMatching(/^author: /), expect.stringMatching(/^committer: /)]) });
    expect(JSON.stringify(finding)).not.toContain('personal-mail');
    expect(readFileSync(join(target, '..', 'main', '.git', 'config'), 'utf8')).toBe(before);
    for (const mode of ['read-only', 'deploy', 'rebuild', 'promotion', 'test']) expect(identity.commitIdentityStep(mode, target)).toEqual([]);
    const source = readFileSync(join(__dirname, '..', 'tools', 'dev', 'preflight.ts'), 'utf8').replace(/\r\n/g, '\n');
    expect(source).toMatch(/for \(const finding of commitIdentityStep\(options\.mode, PROJECT_ROOT\)\) \{\s*report\.add\(finding\.status, finding\.label, finding\.details\)/);
  });

  it('fails closed when git gives no identity or the range cannot be read, without quoting git', () => {
    const { target } = feature();
    childProcess.gitOverride = (args) => (args[0] === 'var' ? { status: 128, stdout: '', stderr: `unable to auto-detect (got '${personal}')` } : undefined);
    const run = cli(target, '--effective');
    expect(run).toMatchObject({ status: 1 });
    expect(run.out).toContain('author: no address');
    expect(run.out).not.toContain('personal-mail');
    childProcess.gitOverride = undefined;
    git(target, 'update-ref', '-d', 'refs/remotes/origin/main');
    expect(identity.commitIdentityFindings(target)[1]).toMatchObject({ status: 'FAIL', label: expect.stringContaining('could not check') });
    expect(cli(target).status).toBe(2);
    expect(cli(target, '--range', '--all').status).toBe(2);
    expect(cli(target, '--nonsense').status).toBe(2);
  });

  it('the pre-commit hook refuses the commit, also for --author, and runs the evidence check after it', () => {
    const hook = readFileSync(join(__dirname, '..', '.githooks', 'pre-commit'), 'utf8').replace(/\r\n/g, '\n');
    expect(hook).toMatch(/commit-identity\.mjs" --effective \|\| exit 1\nexec node "\$root\/tools\/dev\/evidence-check\.mjs" --staged/);
    const { target } = feature();
    mkdirSync(join(target, 'tools', 'dev'), { recursive: true });
    for (const file of ['commit-identity.mjs', 'evidence-check.mjs', 'evidence-check-allowlist.json', 'evidence-check-baseline.json']) {
      writeFileSync(join(target, 'tools', 'dev', file), readFileSync(join(__dirname, '..', 'tools', 'dev', file)));
    }
    const hooks = join(target, '..', 'hooks');
    mkdirSync(hooks);
    writeFileSync(join(hooks, 'pre-commit'), hook, { mode: 0o755 });
    const commit = (...args: string[]) => spawnSync('git', ['-c', `core.hooksPath=${hooks.replace(/\\/g, '/')}`, 'commit', '--allow-empty', '-m', 'x', ...args],
      { cwd: target, encoding: 'utf8', windowsHide: true });
    const refused = commit(`--author=Some Person <${personal}>`);
    expect(refused.status).not.toBe(0);
    expect(refused.stdout + refused.stderr).toContain('author: a mailbox address');
    expect(refused.stdout + refused.stderr).not.toContain('personal-mail');
    const accepted = commit();
    expect(accepted.status, accepted.stderr).toBe(0);
    expect(accepted.stdout + accepted.stderr).toContain('Evidence check: PASS');
  });

  it('refuses an address in a trailer, in a tagger and in the tag that a merge embeds, and names no address', () => {
    const person = (name: string, address: string) => `${name} <${address}> 1700000000 +0000`;
    const commit = (extra: string, message: string) => `tree 0\nauthor ${person('A', noreply)}\ncommitter ${person('A', noreply)}\n${extra}\n${message}\n`;
    expect(identity.objectProblems(commit('', `fix\n\nCo-Authored-By: B <${at('noreply', 'anthropic.com')}>`))).toEqual([]);
    for (const [raw, role] of [
      [commit('', `fix\n\nCo-authored-by: B <${personal}>`), 'message, Co-authored-by'],
      [commit('', `fix\r\n\r\nSigned-off-by: B <${personal}>\r`), 'message, Signed-off-by'],
      [commit(`mergetag object 0\n type commit\n tag v1\n tagger ${person('B', personal)}\n \n note\n`, 'merge v1'), 'embedded tag, tagger'],
      [`object 0\ntype commit\ntag v1\ntagger ${person('B', personal)}\n\nnote\n`, 'tagger'],
    ]) expect(identity.objectProblems(raw)).toEqual([`${role}: a mailbox address, not a no-reply address`]);
    expect(identity.objectProblems('tree 0\n\nno people\n')).toEqual(['author: no address', 'committer: no address']);
  });

  describe('the hooks, run by git', () => {
    /** A feature worktree whose git runs the repository's own hooks, and a push from it. */
    function hooked(...emails: [string, string][]) {
      const fixture = feature(...emails);
      for (const [from, names] of [['tools/dev', ['commit-identity.mjs', 'evidence-check.mjs', 'evidence-check-allowlist.json', 'evidence-check-baseline.json']],
        ['.githooks', ['pre-commit', 'commit-msg', 'pre-merge-commit', 'pre-push']]] as const) {
        mkdirSync(join(fixture.target, from), { recursive: true });
        for (const name of names) {
          writeFileSync(join(fixture.target, from, name), readFileSync(join(__dirname, '..', from, name), 'utf8').replace(/\r\n/g, '\n'), { mode: 0o755 });
        }
      }
      const run = (...args: string[]) => {
        const r = spawnSync('git', ['-c', 'core.hooksPath=.githooks', ...args], { cwd: fixture.target, encoding: 'utf8', windowsHide: true });
        const out = r.stdout + r.stderr;
        if (args[0] === 'push' || args[0] === 'merge') expect(out).not.toContain('personal-mail'); // `git commit` itself shows the author
        return { ok: r.status === 0, out };
      };
      return { ...fixture, run };
    }
    const as = (address: string, act: () => void) => {
      vi.stubEnv('GIT_AUTHOR_EMAIL', address);
      vi.stubEnv('GIT_COMMITTER_EMAIL', address);
      act();
      vi.stubEnv('GIT_AUTHOR_EMAIL', undefined);
      vi.stubEnv('GIT_COMMITTER_EMAIL', undefined);
    };

    it('a push is refused however the commit was made: --no-verify, cherry-pick, rebase, amend, a trailer', () => {
      const { target, run } = hooked();
      const good = git(target, 'rev-parse', 'HEAD');
      const refuses = (what: string, make: () => void) => {
        git(target, 'checkout', '-q', '-B', 'attempt', good);
        make();
        const push = run('push', 'origin', 'HEAD:refs/heads/attempt');
        expect(push.ok, what).toBe(false);
        expect(push.out, what).toMatch(/FAIL commit identity \(ISSUE-362\): 1 of \d+ commit\(s\) in this push/);
      };
      let bad = '';
      refuses('--no-verify', () => {
        as(personal, () => { expect(run('commit', '--no-verify', '--allow-empty', '-m', 'x').ok).toBe(true); });
        bad = git(target, 'rev-parse', 'HEAD');
      });
      refuses('cherry-pick keeps the author', () => { expect(run('cherry-pick', '--allow-empty', bad).ok).toBe(true); });
      refuses('rebase keeps the author', () => {
        git(target, 'commit', '-q', '--allow-empty', '-m', 'new base');
        const base = git(target, 'rev-parse', 'HEAD');
        git(target, 'checkout', '-q', '-B', 'attempt', bad);
        expect(run('rebase', '--onto', base, good).ok).toBe(true);
        expect(git(target, 'rev-parse', 'HEAD~1')).toBe(base);
      });
      refuses('amend keeps the author', () => {
        git(target, 'reset', '-q', '--hard', bad);
        expect(run('commit', '--no-verify', '--amend', '--allow-empty', '-m', 'amended').ok).toBe(true);
      });
      refuses('trailer', () => { git(target, 'commit', '-q', '--allow-empty', '-m', 'x', '-m', `Co-Authored-By: B <${personal}>`); });
      git(target, 'checkout', '-q', '-B', 'attempt', good);
      const clean = run('push', 'origin', 'HEAD:refs/heads/attempt');
      expect(clean.ok, clean.out).toBe(true);
      expect(clean.out).toContain('PASS commit identity (ISSUE-362)');
    });

    it('every ref of a push is judged: another branch, an annotated tag; a deletion and published commits are not', () => {
      const { target, run } = hooked();
      git(target, 'tag', '-a', 'good', '-m', 'note');
      as(personal, () => {
        git(target, 'tag', '-a', 'bad', '-m', 'note');
        git(target, 'commit', '-q', '--allow-empty', '-m', 'personal');
      });
      git(target, 'branch', 'other');
      git(target, 'reset', '-q', '--hard', 'HEAD~1');
      expect(run('push', 'origin', 'HEAD:refs/heads/a', 'good').ok).toBe(true);
      const tagged = run('push', 'origin', 'bad');
      expect(tagged).toMatchObject({ ok: false, out: expect.stringContaining('tagger: a mailbox address') });
      expect(run('push', 'origin', 'HEAD:refs/heads/b', 'other').ok).toBe(false);
      // By address instead of by name, the refs recorded for origin still say what is published.
      const url = git(target, 'remote', 'get-url', 'origin');
      expect(run('push', url, 'other').ok).toBe(false);
      expect(run('push', url, 'HEAD:refs/heads/c').ok).toBe(true);
      // Once a commit is public, new work on top of it is judged alone.
      git(target, 'push', '-q', 'origin', 'other');
      git(target, 'checkout', '-q', 'other');
      git(target, 'commit', '-q', '--allow-empty', '-m', 'on top');
      const onTop = run('push', 'origin', 'other');
      expect(onTop.ok, onTop.out).toBe(true);
      expect(onTop.out).toContain('1 commit(s) in this push');
      // A first push to a new remote is not refused for what origin has already published, only for what is new.
      git(target, 'init', '-q', '--bare', '../copy.git');
      git(target, 'remote', 'add', 'copy', '../copy.git');
      git(target, 'fetch', '-q', 'origin');
      const copied = run('push', 'copy', 'other');
      expect(copied.ok, copied.out).toBe(true);
      as(personal, () => { git(target, 'commit', '-q', '--allow-empty', '--no-verify', '-m', 'new and personal'); });
      expect(run('push', 'copy', 'other').ok).toBe(false);
      expect(run('push', 'origin', ':other').ok).toBe(true);
    });

    it('a merge commit is refused before it exists', () => {
      const { target, run } = hooked();
      git(target, 'checkout', '-q', '-b', 'side', 'HEAD~1');
      git(target, 'commit', '-q', '--allow-empty', '-m', 'side');
      const before = git(target, 'rev-parse', 'HEAD');
      as(personal, () => { expect(run('merge', '--no-ff', '-m', 'merge', '@{-1}')).toMatchObject({ ok: false, out: expect.stringContaining('committer: a mailbox address') }); });
      expect(git(target, 'rev-parse', 'HEAD')).toBe(before);
    });

    it('preflight says whether git runs the hooks, and a push that cannot be judged is refused', () => {
      const { target } = hooked();
      const last = () => identity.commitIdentityStep('implementation', target).at(-1);
      expect(last()).toMatchObject({ status: 'WARN', label: expect.stringContaining('pre-commit, pre-merge-commit, pre-push') });
      git(target, 'config', 'core.hooksPath', '.githooks');
      expect(last()).toMatchObject({ status: 'PASS' });
      for (const stdin of ['garbage\n', `refs/heads/x ${'1'.repeat(40)} refs/heads/x ${'0'.repeat(40)}\n`]) {
        const lines: string[] = [];
        expect(identity.runCommitIdentity(['--pre-push', 'origin'], { cwd: target, log: (l: string) => lines.push(l), stdin: () => stdin })).toBe(2);
        expect(lines.join('\n')).toContain('could not check');
      }
    });
  });
});

describe('publication boundaries', () => {
  it('distinguishes operational locators from technical discussion', async () => {
    const { operationalRules } = await import('../tools/dev/publication.mjs');
    const samples = [
      ['/mnt/', 'backups/', 'example.sql.gz'],
      ['/srv/', 'recovery/', 'test.tar'],
      ['~/', '.ssh/', 'example'],
      ['staging', ' service ', 'recovery ', 'console'],
      ['dev ', 'x'.repeat(81), ' production ', 'recovery ', 'console'],
      ['ssh ', 'operator', '@', 'box', '.internal'],
      ['/home/', 'sample/', '.ssh/', 'fixture'],
      ['D:', '\\', 'offline', '\\', 'fixture', '.dump'],
      ['admin', ' login', ' = ', 'sample'],
      ['prod', 'uction ', 'backup ', 'mount ', 'details'],
    ];
    for (const parts of samples) expect(operationalRules(parts.join(''))).not.toEqual([]);
    for (const prose of ['Use SSH for transport', 'Backups require periodic restore tests', 'The public endpoint uses TLS']) {
      expect(operationalRules(prose)).toEqual([]);
    }
  });
});