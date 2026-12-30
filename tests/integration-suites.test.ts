// tests | DB-free contract and end-to-end checks of the integration suite manifest and its runner
/**
 * `npm run test:integration:all` (tools/dev/integration-suites.ts). The first block is the CONTRACT: a new integration test
 * file fails this suite until tests/integration/suites.json assigns it to a profile. The rest proves that nothing but real,
 * complete execution on the right database can end in exit 0. The end-to-end block runs the real command and the real
 * vitest in a throwaway repository, with a stub in place of isolated-pg (no database).
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { DEDICATED_PROFILES, type VitestJsonReport } from '../tools/dev/dedicated-suite-core';
import {
  classifyDatabase, crossProfileProblems, deselectPattern, duplicateKeys, evaluateProfileReport, EXIT, judgeRunState, MANIFEST_PATH, manifestProblems,
  budgetProblem, overallResult, profileFiles, type Outcome, type SuiteManifest,
} from '../tools/dev/integration-suites-core';

const repo = join(__dirname, '..');
const manifest = JSON.parse(readFileSync(join(repo, MANIFEST_PATH), 'utf8')) as SuiteManifest;
const onDisk = readdirSync(join(repo, 'tests', 'integration'), { recursive: true, encoding: 'utf8' })
  .map((f) => `tests/integration/${f.replace(/\\/g, '/')}`).filter((f) => f.endsWith('.test.ts'));
const exists = (p: string) => existsSync(join(repo, p));

describe('integration suite manifest contract', () => {
  it('assigns every integration test file to a profile, and names no file or profile that does not exist', () => {
    expect(onDisk.length).toBeGreaterThan(100);
    expect(manifestProblems(manifest, onDisk, exists)).toEqual([]);
  });

  it('names every key once: JSON.parse would silently keep the last of two entries for a file', () => {
    expect(duplicateKeys(readFileSync(join(repo, MANIFEST_PATH), 'utf8'))).toEqual([]);
    expect(duplicateKeys('{"a":{"x":1,"y":"a\\":{"},"b":[{"x":1},{"x":"x"}],"\\u0061":2}')).toEqual(['a']);
    expect(duplicateKeys('{"files":{"f":{"n":2,"n":1},"f":{}}}')).toEqual(['n', 'f']);
  });

  it('assigns the DB-backed test files outside tests/integration', () => {
    const outside = readdirSync(join(repo, 'tests')).filter((f) => f.endsWith('.test.ts')
      && /process\.env\.AFLDB_TEST_DATABASE_URL\b(?!\s*=[^=])/.test(readFileSync(join(repo, 'tests', f), 'utf8')))
      .map((f) => `tests/${f}`);
    // These read the variable but open no connection to it: they test refusals and environment handling.
    const noDatabase = ['tests/afl-api-player-bridge-cli.test.ts', 'tests/db-test-rebuild.test.ts'];
    expect(outside.filter((f) => !noDatabase.includes(f)).sort()).toEqual(Object.keys(manifest.files).filter((f) => !f.startsWith('tests/integration/')).sort());
  });

  it('keeps full data and basic data as distinct profiles over the same files', () => {
    expect(manifest.profiles.filter((p) => p.mode === 'per-file').map((p) => [p.id, p.data, p.source])).toEqual([['tier-p', 'tier-p', 'overlay'], ['seeded', 'seeded', 'base']]);
    expect(profileFiles(manifest, 'seeded')).toEqual(profileFiles(manifest, 'tier-p'));
    // Only the three cases that assert tier P data are left out of basic data, and each must pass on tier P.
    const left = Object.entries(manifest.files).flatMap(([f, e]) => (e.expectedSkips ?? []).filter((s) => s.deselect).map((s) => [f, s.profiles.join(), s.passesIn?.profile]));
    expect(left).toEqual(Array.from({ length: 3 }, () => ['tests/integration/gridley-corpus.test.ts', 'seeded', 'tier-p']));
    const gridley = DEDICATED_PROFILES['gridley-tierp'].expect({}).requiredPassed;
    for (const s of manifest.files['tests/integration/gridley-corpus.test.ts'].expectedSkips ?? []) expect(gridley.some((t) => s.title.includes(t)), s.title).toBe(true);
  });

  it('gives Coleman its own schema-only database and the Brownlow suites their strict, sourced contracts', () => {
    expect(manifest.files['tests/integration/v2-coleman-publication.test.ts'].minPassed).toEqual({ 'schema-only': 29 });
    expect(manifest.profiles.find((p) => p.id === 'schema-only')).toMatchObject({ data: 'schema-only', source: 'migrate' });
    for (const [id, contract] of [['brownlow-policy', 'brownlow-policy-2025'], ['brownlow-eligibility', 'brownlow-eligibility-2025']]) {
      expect(manifest.profiles.find((p) => p.id === id)?.contract).toBe(contract);
      expect(DEDICATED_PROFILES[contract].requireSetEnv).toEqual(['AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT']);
    }
  });

  it('reports each kind of manifest defect', () => {
    const broken = (edit: (m: SuiteManifest) => void, disk = onDisk) => {
      const m = structuredClone(manifest);
      edit(m);
      return manifestProblems(m, disk, exists).join('\n');
    };
    const f = 'tests/integration/access-codes.test.ts';
    expect(broken(() => {}, [...onDisk, 'tests/integration/new.test.ts'])).toBe(`unassigned integration file: tests/integration/new.test.ts (add it to ${MANIFEST_PATH})`);
    expect(broken((m) => { delete m.files[f]; })).toMatch(/unassigned integration file: .*access-codes/);
    expect(broken((m) => { m.files[f].minPassed = {}; })).toMatch(/assigned to no profile/);
    expect(broken((m) => { m.files[f].minPassed = { seeded: 0 }; })).toMatch(/must be a positive integer/);
    expect(broken((m) => { m.files[f].minPassed = { nope: 1 }; })).toMatch(/unknown profile 'nope'/);
    expect(broken((m) => { m.files['tests/integration/gone.test.ts'] = { minPassed: { seeded: 1 } }; })).toMatch(/does not exist: tests\/integration\/gone/);
    expect(broken((m) => { m.profiles[0].source = 'base'; })).toMatch(/source 'base' does not give data 'tier-p'/);
    expect(broken((m) => { m.files[f].expectedSkips = [{ title: 'x', profiles: ['seeded'], reason: '' }]; })).toMatch(/needs a title and a reason/);
    expect(broken((m) => { m.files[f].expectedSkips = [{ title: 'x', profiles: ['seeded'], reason: 'r', passesIn: { profile: 'od5', title: 'x' } }]; })).toMatch(/says it passes in 'od5', which does not run it/);
    expect(broken((m) => { m.files[f].expectedSkips = [{ title: 'x', profiles: ['seeded'], reason: 'r', deselect: true }]; })).toMatch(/deselected but passes nowhere/);
  });
});

describe('a run that ended without saying so (30 December 2026)', () => {
  const run = { state: 'running' as const, pid: 7, startTicks: '100', startedAt: 's', updatedAt: 'u', head: 'h', exit: null, profile: 'seeded', attempt: 'attempt-1' };
  it('is running only while the SAME process lives, and never a pass', () => {
    expect(judgeRunState(run, () => '100')).toMatchObject({ exit: EXIT.partial, line: expect.stringMatching(/^RUNNING/) });
    for (const ticks of [null, '101']) expect(judgeRunState(run, () => ticks)).toMatchObject({ exit: EXIT.failed, line: expect.stringMatching(/^DIED in seeded, attempt-1/) });
    expect(judgeRunState({ ...run, startTicks: null }, () => null).exit).toBe(EXIT.failed);
    expect(judgeRunState({ ...run, state: 'ended' }, () => null).exit).toBe(EXIT.failed);
    expect(judgeRunState({ ...run, state: 'ended', exit: 0 }, () => null).exit).toBe(0);
    expect(judgeRunState(null, () => null).exit).toBe(EXIT.refused);
  });
  it('a budget must hold the measured time of what is left', () => {
    const p = (id: string) => manifest.profiles.filter((x) => x.id === id);
    expect(budgetProblem(p('seeded'), 75)).toBeNull();
    expect(budgetProblem([...p('tier-p'), ...p('seeded')], 120)).toMatch(/120 minutes are left and tier-p, seeded need about 150/);
  });
});

describe('integration suite verdicts', () => {
  const mini: SuiteManifest = {
    version: 1,
    profiles: [
      { id: 'tier-p', data: 'tier-p', source: 'overlay', mode: 'per-file', timeoutMinutes: 1, expectedMinutes: 1, summary: 's' },
      { id: 'seeded', data: 'seeded', source: 'base', mode: 'per-file', timeoutMinutes: 1, expectedMinutes: 1, summary: 's' },
    ],
    optional: [],
    files: {
      'tests/integration/a.test.ts': { minPassed: { 'tier-p': 2, seeded: 1 }, expectedSkips: [{ title: 'g (needs+tier P)', profiles: ['seeded'], reason: 'r', deselect: true, passesIn: { profile: 'tier-p', title: 'g (needs+tier P)' } }] },
      'tests/integration/b.test.ts': { minPassed: { 'tier-p': 1, seeded: 1 } },
    },
  };
  type T = [string, string];
  const rep = (files: Record<string, T[]>, over: Partial<VitestJsonReport> = {}, message = ''): VitestJsonReport => {
    const all = Object.values(files).flat();
    const n = (s: string) => all.filter((t) => t[1] === s).length;
    return { numTotalTests: all.length, numPassedTests: n('passed'), numFailedTests: n('failed'), numPendingTests: n('skipped'), numTodoTests: 0, success: true,
      testResults: Object.entries(files).map(([f, ts]) => ({ name: `/w/${f}`, status: message && ts.length === 0 ? 'failed' : 'passed', message, assertionResults: ts.map(([fullName, status]) => ({ fullName, title: fullName, status })) })), ...over };
  };
  const A = 'tests/integration/a.test.ts'; const B = 'tests/integration/b.test.ts';
  const good = { [A]: [['one', 'passed'], ['g (needs+tier P)', 'skipped']] as T[], [B]: [['b', 'passed']] as T[] };
  const problems = (report: VitestJsonReport, exit: number | null = 0) => evaluateProfileReport(mini, 'seeded', report, exit).problems.join('\n');

  it('verifies a complete run and lists the declared skip with its reason', () => {
    expect(evaluateProfileReport(mini, 'seeded', rep(good), 0)).toMatchObject({ ok: true, passed: 2, failed: 0, skipped: 1, problems: [], skips: [{ file: A, title: 'g (needs+tier P)', reason: 'r' }] });
  });

  it.each<[string, VitestJsonReport, number | null, RegExp]>([
    ['a non-zero exit although every test passed', rep(good), 1, /exited 1, not 0/],
    ['a process ended by a signal', rep(good), null, /exited on a signal/],
    ['vitest reporting no success', rep(good, { success: false }), 0, /did not report success/],
    ['a failed test', rep({ ...good, [B]: [['b', 'passed'], ['c', 'failed']] }), 1, /b\.test\.ts: failed: c/],
    ['a required file that did not run', rep({ [A]: good[A] }), 0, /required file did not run: tests\/integration\/b/],
    ['a file that was wholly skipped', rep({ ...good, [B]: [['b', 'skipped']] }), 0, /b\.test\.ts: every test was skipped/],
    ['a file that collected nothing', rep({ ...good, [B]: [] }), 0, /collected zero tests/],
    ['a load error', rep({ ...good, [B]: [] }, {}, 'Error: refused'), 0, /failed outside any test: Error: refused/],
    ['fewer passes than the floor', rep({ ...good, [A]: [['g (needs+tier P)', 'skipped'], ['z', 'skipped']] }), 0, /0 passed, fewer than its floor 1/],
    ['an undeclared skip', rep({ ...good, [B]: [['b', 'passed'], ['c', 'skipped']] }), 0, /unexpected skipped: c/],
    ['an unfinished test', rep({ ...good, [B]: [['b', 'passed'], ['c', 'pending']] }), 0, /unexpected pending: c/],
    ['a second skip hiding behind a declared title', rep({ ...good, [A]: [['one', 'passed'], ['g (needs+tier P)', 'skipped'], ['g (needs+tier P)', 'skipped']] }), 0, /unexpected skipped: g/],
    ['a declared skip whose test is gone', rep({ ...good, [A]: [['one', 'passed']] }), 0, /expects a skip that no longer exists/],
    ['a file of another profile', rep({ ...good, 'tests/integration/x.test.ts': [['x', 'passed']] }), 0, /outside the profile ran/],
    ['counters that disagree', rep(good, { numPassedTests: 9 }), 0, /counters disagree/],
    ['an empty report', rep({}), 0, /zero tests executed/],
  ])('fails on %s', (_name, report, exit, expected) => {
    expect(problems(report, exit)).toMatch(expected);
  });

  it('a declared skip that now passes is a note, not a failure', () => {
    const v = evaluateProfileReport(mini, 'seeded', rep({ ...good, [A]: [['one', 'passed'], ['g (needs+tier P)', 'passed']] }), 0);
    expect(v).toMatchObject({ ok: true, skipped: 0 });
    expect(v.notes.join()).toMatch(/declared as a skip but passed/);
  });

  it('also applies the dedicated contract of a profile', () => {
    const file = DEDICATED_PROFILES.od5.files[0];
    const v = evaluateProfileReport(manifest, 'od5', rep({ [file]: Array.from({ length: manifest.files[file].minPassed.od5 }, (_, i): T => [`t${i}`, 'passed']) }), 0);
    expect(v.problems).toEqual(['contract od5: required case did not pass exactly once (0): OD-5 reinstate (rolled back, no rebuild)']);
  });

  it('deselects exactly the declared titles', () => {
    const pattern = new RegExp(deselectPattern(mini, 'seeded') as string);
    expect([' g (needs+tier P)', 'g (needs+tier P)', 'g (needs+tier P) more', 'one'].map((t) => pattern.test(t))).toEqual([false, false, true, true]);
    expect(deselectPattern(mini, 'tier-p')).toBeNull();
    expect(deselectPattern(manifest, 'tier-p')).toBeNull();
  });

  it('a case skipped in one profile must have passed in the profile that owns it', () => {
    const full = (status: string) => rep({ [A]: [['one', 'passed'], ['g (needs+tier P)', status]], [B]: good[B] });
    expect(crossProfileProblems(mini, { seeded: rep(good), 'tier-p': full('passed') })).toEqual([]);
    expect(crossProfileProblems(mini, { seeded: rep(good), 'tier-p': full('skipped') })).toHaveLength(1);
    expect(crossProfileProblems(mini, { seeded: rep(good) })).toEqual([]);
  });

  it('only every profile verified is exit 0; a partial run says PARTIAL and exits 3', () => {
    const r = (o: Record<string, Outcome>, cross = 0, dirty = false) => overallResult(mini, o, cross, dirty);
    expect(r({ 'tier-p': 'verified', seeded: 'verified' })).toEqual({ exit: EXIT.full, headline: 'FULL PASS: all 2 profiles verified' });
    expect(r({ 'tier-p': 'verified', seeded: 'verified' }, 1).exit).toBe(EXIT.failed);
    expect(r({ 'tier-p': 'verified', seeded: 'verified' }, 0, true)).toMatchObject({ exit: EXIT.partial, headline: expect.stringMatching(/^MODIFIED TREE: .*NOT the full integration result/) });
    expect(r({ seeded: 'verified' })).toMatchObject({ exit: EXIT.partial, headline: expect.stringMatching(/^PARTIAL: 1 of 2 .*NOT the full integration result\. Not run: tier-p/) });
    expect(r({ 'tier-p': 'refused', seeded: 'verified' }).exit).toBe(EXIT.refused);
    expect(r({ 'tier-p': 'refused', seeded: 'failed' }).exit).toBe(EXIT.failed);
    expect(r({}).exit).toBe(EXIT.refused);
    expect(new Set(Object.values(EXIT)).size).toBe(5);
  });

  it('classifies a database by what it holds', () => {
    const c = (clubs: number, players: number) => ({ clubs, organizations: clubs, afltables_source: clubs, seasons: clubs, players, matches: players, draft_picks: players, award_winners: players });
    const signal = (l: number, k: number) => ({ label_overrides: l, rookie_overrides: k, labelled_matches: l });
    expect(classifyDatabase(c(0, 0), null)).toBe('schema-only');
    expect(classifyDatabase(c(1, 0), null)).toBe('reference-only');
    expect(classifyDatabase(c(1, 1), signal(0, 0))).toBe('seeded');
    expect(classifyDatabase(c(1, 1), signal(64, 8))).toBe('tier-p');
    expect(classifyDatabase(c(1, 1), signal(63, 8))).toBe('partial');
    expect(classifyDatabase(c(1, 1), null)).toBe('partial');
    expect(classifyDatabase({ ...c(1, 0), players: 1 }, null)).toBe('partial');
  });
});

describe.skipIf(process.platform !== 'linux')('[requires Linux: process groups, POSIX symlinks] test:integration:all exit status', () => {
  let top = ''; // the mkdtemp directory, the only thing removed
  let root = '';
  const at = (...p: string[]) => join(root, ...p);
  const write = (p: string, text: string) => { mkdirSync(join(at(p), '..'), { recursive: true }); writeFileSync(at(p), text); };
  const PASS = "import { expect, it } from 'vitest';\nit('works', () => expect(1).toBe(1));\nit('works too', () => expect(1).toBe(1));\n";
  const commit = () => {
    for (const a of [['add', '-A'], ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '-q', '--no-verify', '--allow-empty', '-m', 'x']]) {
      expect(spawnSync('git', a, { cwd: root }).status).toBe(0);
    }
  };
  /** A repository with three profiles and a stub isolated-pg that tracks database names and what each one holds. */
  const setup = (files: Record<string, string> = {}, timeoutMinutes = 2) => {
    top = mkdtempSync(join(tmpdir(), 'afldb-itall-'));
    root = join(top, 'repo');
    write('tests/integration/suites.json', JSON.stringify({
      version: 1,
      profiles: [
        { id: 'tier-p', data: 'tier-p', source: 'overlay', mode: 'per-file', timeoutMinutes: 2, expectedMinutes: 1, summary: 's' },
        { id: 'seeded', data: 'seeded', source: 'base', mode: 'per-file', timeoutMinutes: 2, expectedMinutes: 1, summary: 's' },
        { id: 'schema-only', data: 'schema-only', source: 'migrate', mode: 'shared', timeoutMinutes, expectedMinutes: 0.1, summary: 's' },
      ],
      optional: [{ id: 'extra', reason: 'why', how: 'how' }],
      files: { 'tests/integration/both.test.ts': { minPassed: { 'tier-p': 2, seeded: 2 } }, 'tests/integration/own.test.ts': { minPassed: { 'schema-only': 2 } } },
    }));
    write('tests/integration/both.test.ts', PASS);
    write('tests/integration/own.test.ts', PASS);
    write('tools/v2/isolated-pg.ts', `import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const file = process.env.AFLDB_V2_PG_ROOT + '/dbs.json';
const dbs = JSON.parse(readFileSync(file, 'utf8'));
const save = () => writeFileSync(file, JSON.stringify(dbs));
const [cmd, name, ...rest] = process.argv.slice(2);
if (cmd === 'list') for (const n of Object.keys(dbs)) console.log(n + '\\tmarked\\t1');
if (cmd === 'create-db') { if (dbs[name]) process.exit(2); dbs[name] = rest[0] === '--template' ? dbs[rest[1]] : 'schema-only'; save(); }
if (cmd === 'drop-db') { delete dbs[name]; save(); }
if (cmd === 'run') {
  const argv = rest.slice(1);
  const tool = argv.find((a) => a.startsWith('tools/'));
  if (tool && tool.endsWith('integration-suites-probe.ts')) {
    console.log('integration-suites-probe: ' + JSON.stringify({ database: name, oid: '1', data: dbs[name] }));
    process.exit(dbs[name] === argv.at(-1) ? 0 : 1);
  }
  if (tool) process.exit(0);
  process.exit(spawnSync(argv[0], argv.slice(1), { stdio: 'inherit' }).status ?? 1);
}
`);
    write('../pg/dbs.json', JSON.stringify({ afldb_v2_xbase_test: 'seeded', afldb_v2_rb_xp_overlay_test: 'tier-p' }));
    write('../bridge.json', '{}');
    for (const [p, text] of Object.entries(files)) write(p, text);
    spawnSync('ln', ['-s', join(repo, 'node_modules'), at('node_modules')]);
    write('.gitignore', 'node_modules\n');
    spawnSync('git', ['init', '-q'], { cwd: root });
    commit();
  };
  const args = (base = 'afldb_v2_xbase_test') => ['--import', 'tsx', join(repo, 'tools/dev/integration-suites.ts'), '--label', 'x', '--base', base,
    '--overlay', 'afldb_v2_rb_xp_overlay_test', '--bridge', at('..', 'bridge.json'), '--trust-base'];
  const env = () => {
    const e: Record<string, string | undefined> = { ...process.env, AFLDB_V2_PG_ROOT: at('..', 'pg'), AFLDB_V2_PG_PORT: '55999', AFLDB_V2_PG_BIN: '/nonexistent' };
    delete e.AFLDB_TEST_DATABASE_URL;
    return e as NodeJS.ProcessEnv;
  };
  const go = (extra: string[] = [], base?: string) => {
    const r = spawnSync(process.execPath, [...args(base), ...extra], { cwd: root, env: env(), encoding: 'utf8', timeout: 120_000 });
    return { status: r.status, text: `${r.stdout}\n${r.stderr}` };
  };
  const databases = () => Object.keys(JSON.parse(readFileSync(at('..', 'pg', 'dbs.json'), 'utf8')) as object).sort();
  const ORIGINAL = ['afldb_v2_rb_xp_overlay_test', 'afldb_v2_xbase_test'];
  afterEach(() => { if (top) rmSync(top, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 }); top = ''; });

  it('exits 0 with FULL PASS only for every profile, prints what is optional, and drops its databases', () => {
    setup();
    const full = go();
    expect(full.text).toMatch(/FULL PASS: all 3 profiles verified \(exit 0\)/);
    expect(full.text).toMatch(/NOT RUN \(optional\) extra: why/);
    expect(full.text).toMatch(/6 passed, 0 failed, 0 skipped/);
    expect(full.status).toBe(0);
    expect(databases()).toEqual(ORIGINAL);
    // A selection is never the full pass; a resume completes it from reports that still prove themselves.
    const partial = go(['--only', 'seeded']);
    expect(partial.text).toMatch(/PARTIAL: 1 of 3 profiles verified; NOT the full integration result/);
    expect(partial.text).not.toMatch(/FULL PASS/);
    expect(partial.status).toBe(3);
    const resumed = go(['--resume']);
    expect(resumed.text.match(/: kept, verified/g)).toHaveLength(3);
    expect(resumed.status).toBe(0);
    // Another revision keeps nothing.
    commit();
    expect(go(['--resume', '--only', 'seeded']).text).not.toMatch(/: kept, verified/);
  }, 240_000);

  it.each<[string, Record<string, string>, string[], RegExp]>([
    ['a failing test', { 'tests/integration/both.test.ts': PASS.replace('toBe(1)', 'toBe(2)') }, ['--only', 'seeded'], /both\.test\.ts: failed: works/],
    ['a required suite that skipped wholly', { 'tests/integration/own.test.ts': PASS.replace(/it\(/g, 'it.skip(') }, ['--only', 'schema-only'], /every test was skipped/],
    ['a removed test (below the floor)', { 'tests/integration/own.test.ts': PASS.split('\n').slice(0, 2).join('\n') }, ['--only', 'schema-only'], /1 passed, fewer than its floor 2/],
    ['a crashed worker', { 'tests/integration/own.test.ts': `${PASS}it('dies', () => { process.kill(process.pid, 'SIGKILL'); });\n` }, ['--only', 'schema-only'], /schema-only: FAILED/],
    ['a killed vitest process', { 'tests/integration/own.test.ts': `${PASS}it('kills its parent', () => { process.kill(process.ppid, 'SIGKILL'); });\n` }, ['--only', 'schema-only'], /report missing or unreadable/],
  ])('exits 1 on %s', (_name, files, extra, expected) => {
    setup(files);
    const r = go(extra);
    expect(r.text).toMatch(expected);
    expect(r.text).toMatch(/FAILED: .* \(exit 1\)/);
    expect(r.status).toBe(1);
    expect(databases()).toEqual(ORIGINAL);
  }, 150_000);

  it('refuses with exit 2, before any test: a missing or wrong base, an unassigned file, a modified tree, a foreign database', () => {
    setup();
    const refused = (r: { status: number | null; text: string }, expected: RegExp) => {
      expect(r.text).toMatch(expected);
      expect(r.text).not.toMatch(/passed,/);
      expect(r.status).toBe(2);
    };
    refused(go([], 'afldb_v2_absent_test'), /'afldb_v2_absent_test' is not a marked isolated database/);
    refused(go([], 'afldb_v2_rb_xp_overlay_test'), /wrong database: 'afldb_v2_rb_xp_overlay_test' holds 'tier-p' data, 'seeded' is required/);
    refused(go(['--only', 'nope']), /unknown profile: nope/);
    write('../pg/dbs.json', JSON.stringify({ afldb_v2_xbase_test: 'seeded', afldb_v2_rb_xp_overlay_test: 'tier-p', afldb_v2_xsd_test: 'seeded' }));
    const foreign = go(['--only', 'seeded']);
    expect(foreign.text).toMatch(/'afldb_v2_xsd_test' exists and was not created here/);
    expect(foreign.status).toBe(2);
    expect(databases()).toContain('afldb_v2_xsd_test');
    write('tests/integration/new.test.ts', PASS);
    refused(go(), /unassigned integration file: tests\/integration\/new\.test\.ts/);
    rmSync(at('tests/integration/new.test.ts'));
    write('tests/integration/own.test.ts', `${PASS}\n`);
    refused(go(), /working tree is modified/);
  }, 150_000);

  it('with --allow-dirty every profile may verify, and the result is still not the full pass', () => {
    setup();
    write('tests/integration/own.test.ts', `${PASS}\n`);
    const dirty = go(['--allow-dirty']);
    expect(dirty.text).toMatch(/MODIFIED TREE: all 3 profiles verified.*\(exit 3\)/);
    expect(dirty.text).not.toMatch(/FULL PASS/);
    expect(dirty.status).toBe(3);
  }, 150_000);

  it('exits 4 when the profiles are verified and only the summary cannot be written, 1 when a profile failed as well', () => {
    setup();
    mkdirSync(at('..', 'pg', 'integration', 'x', 'summary.json'), { recursive: true }); // a folder where the file must go
    const r = go(['--only', 'schema-only']);
    expect(r.text).toMatch(/SUMMARY FAILED, not a test: .*Every profile that ran was verified/);
    expect(r.status).toBe(4);
    write('tests/integration/own.test.ts', PASS.replace('toBe(1)', 'toBe(2)'));
    commit();
    const failed = go(['--only', 'schema-only']);
    expect(failed.text).toMatch(/SUMMARY FAILED, not a test: .*Profiles not verified: schema-only/);
    expect(failed.status).toBe(1);
  }, 150_000);

  it('refuses a second entry for a file, which JSON.parse would accept', () => {
    setup();
    const text = readFileSync(at('tests/integration/suites.json'), 'utf8');
    write('tests/integration/suites.json', text.replace('"files":{', '"files":{"tests/integration/own.test.ts":{"minPassed":{"schema-only":1}},'));
    commit();
    const r = go(['--only', 'schema-only']);
    expect(r.text).toMatch(/key 'tests\/integration\/own\.test\.ts' occurs twice/);
    expect(r.status).toBe(2);
  }, 150_000);

  it('a profile that exceeds its time limit fails, ends its children and drops its database', async () => {
    setup({ 'tests/integration/own.test.ts': `import { writeFileSync } from 'node:fs';\n${PASS}it('waits', async () => { writeFileSync('../pid', String(process.pid)); await new Promise((r) => setTimeout(r, 60000)); }, 70000);\n` }, 0.4);
    const r = go(['--only', 'schema-only']);
    expect(r.text).toMatch(/stopped after 0\.4 minutes/);
    expect(r.status).toBe(1);
    expect(databases()).toEqual(ORIGINAL);
    expect(go(['--status'])).toMatchObject({ status: 1, text: expect.stringMatching(/ENDED .*FAILED/) });
    const worker = Number(readFileSync(at('..', 'pid'), 'utf8'));
    await expect.poll(() => { try { process.kill(worker, 0); return 'alive'; } catch { return 'gone'; } }, { timeout: 30_000 }).toBe('gone');
  }, 150_000);

  it('keeps what each finished file said when the run is stopped, tells a file that failed around passed tests, and refuses a budget that is too small', () => {
    setup({
      'tests/integration/own.test.ts': `import { afterAll, expect, it } from 'vitest';\nit('works', () => expect(1).toBe(1));\nit('works too', () => expect(1).toBe(1));\nafterAll(() => { throw new Error('the clean-up of postgresql://' + 'u:s3cret' + '@h/x broke'); });\n`,
      'tests/integration/slow.test.ts': PASS.replace("it('works too', () => expect(1).toBe(1));", "it('waits', async () => { await new Promise((r) => setTimeout(r, 60000)); }, 70000);"),
    }, 0.4);
    const m = JSON.parse(readFileSync(at('tests/integration/suites.json'), 'utf8')) as SuiteManifest;
    m.files['tests/integration/slow.test.ts'] = { minPassed: { 'schema-only': 2 } };
    write('tests/integration/suites.json', JSON.stringify(m));
    commit();
    const small = go(['--budget', '1']);
    expect(small.text).toMatch(/--budget is too small: 1(\.\d+)? minutes are left|--budget is too small: 0\.\d+ minutes are left/);
    expect(small.status).toBe(2);
    expect(go(['--status']).status).toBe(2);
    const r = go(['--only', 'schema-only']);
    expect(r.text).toMatch(/stopped after 0\.4 minutes/);
    expect(r.text).toMatch(/SEEN 1 file\(s\) finished, 1 failed/);
    expect(r.text).toMatch(/own\.test\.ts \(2 passed, 0 failed; its tests passed, the file failed around them\)/);
    expect(r.text).toMatch(/the clean-up of postgresql:\/\/<hidden>@h\/x broke/);
    expect(r.text).not.toMatch(/SEEN.*s3cret/);
    expect(r.status).toBe(1);
  }, 150_000);

  it('a runner that was killed is reported as died by --status, whatever its wrapper said; the next run says so and cleans up', async () => {
    setup({ 'tests/integration/own.test.ts': `import { existsSync, writeFileSync } from 'node:fs';\n${PASS}it('waits once', async () => { if (existsSync('../pid')) return; writeFileSync('../pid', String(process.pid)); await new Promise((r) => setTimeout(r, 100000)); }, 110000);\n` });
    const child = spawn(process.execPath, [...args(), '--only', 'schema-only'], { cwd: root, env: env(), stdio: 'ignore' });
    const ended = new Promise((r) => { child.on('exit', r); });
    while (!existsSync(at('..', 'pid')) && child.exitCode === null) await new Promise((r) => setTimeout(r, 200));
    expect(go(['--status'])).toMatchObject({ status: 3, text: expect.stringMatching(/RUNNING .*schema-only, attempt-1/) });
    child.kill('SIGKILL');
    await ended;
    try {
      expect(go(['--status'])).toMatchObject({ status: 1, text: expect.stringMatching(/DIED in schema-only/) });
      const next = go(['--only', 'schema-only']);
      expect(next.text).toMatch(/the run before this one DIED in schema-only/);
      expect(next.text).toMatch(/its test program \(process group \d+\) was still running and is stopped/);
      expect(next.status).toBe(3);
      expect(databases()).toEqual(ORIGINAL);
    } finally { try { process.kill(Number(readFileSync(at('..', 'pid'), 'utf8')), 'SIGKILL'); } catch { /* gone */ } }
  }, 150_000);

  it('a program that a passed profile leaves behind is stopped and named', () => {
    setup({ 'tests/integration/own.test.ts': `import { spawn } from 'node:child_process';\n${PASS}it('leaves one', () => { spawn('bash', ['-c', 'sleep 307; :', 'postgresql://' + 'u:s3cret' + '@h/x'], { stdio: 'ignore' }).unref(); });\n` });
    const r = go(['--only', 'schema-only']);
    expect(r.text).toMatch(/LEFT pid \d+, .*sleep 307 \(stopped\)/);
    expect(r.text).toContain('postgresql://<hidden>');
    expect(r.text).not.toContain('s3cret');
    expect(r.status).toBe(3);
    expect(spawnSync('pgrep', ['-f', 'sleep 307']).status).toBe(1);
  }, 150_000);

  it('an interrupted run is non-zero, ends its children and drops its database', async () => {
    setup({ 'tests/integration/own.test.ts': `import { writeFileSync } from 'node:fs';\n${PASS}it('waits', async () => { writeFileSync('../pid', String(process.pid)); await new Promise((r) => setTimeout(r, 100000)); }, 110000);\n` });
    const child = spawn(process.execPath, [...args(), '--only', 'schema-only'], { cwd: root, env: env(), stdio: 'ignore' });
    const ended = new Promise<number | null>((r) => { child.on('exit', (code) => r(code)); });
    while (!existsSync(at('..', 'pid')) && child.exitCode === null) await new Promise((r) => setTimeout(r, 200));
    const worker = Number(readFileSync(at('..', 'pid'), 'utf8'));
    child.kill('SIGTERM');
    expect(await ended).toBe(143);
    expect(databases()).toEqual(ORIGINAL);
    await expect.poll(() => { try { process.kill(worker, 0); return 'alive'; } catch { return 'gone'; } }, { timeout: 30_000 }).toBe('gone');
  }, 150_000);
});
