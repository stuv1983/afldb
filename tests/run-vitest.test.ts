import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';

import { repositoryFiles, repositoryText } from './repository-files';
import { isFullUnitRun, judge, main, nodeProblem } from '../tools/dev/run-vitest.mjs';

/** AFLDB-ISSUE-445: `npm test`, `test:unit` and `test:integration` cannot report success for a run in which nothing ran. */
const repo = join(__dirname, '..');
const file = (name: string, passed: number, skipped: string[] = [], failed: string[] = []) => ({ file: `tests/${name}`, state: 'passed', passed, failed, skipped });
const result = (...files: ReturnType<typeof file>[]) => ({ reason: 'passed', unhandledErrors: 0, files });
const verdict = (over: object) => judge({ status: 0, signal: null, result: result(file('a.test.ts', 1)), full: null, platform: 'linux', ...over });

describe('run-vitest: the verdict', () => {
  it('passes only a run that finished, has a result and passed something', () => {
    expect(verdict({}).code).toBe(0);
    for (const over of [{ result: null }, { result: result() }, { result: result(file('a.test.ts', 0, ['x'])) }, { status: null, signal: 'SIGKILL' },
      { result: result(file('a.test.ts', 1, [], ['x'])) }, { result: { ...result(file('a.test.ts', 1)), unhandledErrors: 1 } }]) {
      const v = verdict(over);
      expect(v.code, JSON.stringify(over)).toBeGreaterThan(0);
      expect(v.problems.length).toBeGreaterThan(0);
    }
    expect(verdict({ status: null, signal: 'SIGKILL' }).code).toBe(137);
  });

  it('keeps the exit code of vitest', () => {
    for (const status of [1, 130]) expect(verdict({ status }).code).toBe(status);
  });

  it('a full DB-free run must load every file and, on Linux, skip only what is declared', () => {
    const full = { files: ['tests/a.test.ts', 'tests/b.test.ts'], skips: { 'tests/b.test.ts': { titles: ['x'] } } };
    const run = (b: ReturnType<typeof file>[], platform = 'linux') => verdict({ full, platform, result: result(file('a.test.ts', 1), ...b) });
    expect(run([file('b.test.ts', 1, ['x'])]).code).toBe(0);
    expect(run([]).problems).toEqual(['not run: tests/b.test.ts']);
    expect(run([file('b.test.ts', 1, ['x', 'y'])]).problems).toEqual(['tests/b.test.ts: 1 skipped, not declared in tests/unit-skips.json: y']);
    expect(run([file('b.test.ts', 1, ['x', 'y'])], 'win32').code).toBe(0);
  });

  it('declares skips only for files that exist', () => {
    const { linux } = JSON.parse(readFileSync(join(repo, 'tests/unit-skips.json'), 'utf8')) as { linux: Record<string, { titles: string[]; reason: string }> };
    for (const [path, { titles, reason }] of Object.entries(linux)) {
      expect(existsSync(join(repo, path)), path).toBe(true);
      expect(titles.length > 0 && reason.length > 0, path).toBe(true);
    }
  });
});

describe('run-vitest: the command', () => {
  const UNIT = ['--exclude', 'tests/integration/**'];
  const go = async (args: string[], run: (...a: never[]) => unknown, version = 'v22.23.2') => {
    const said: string[] = [];
    return { code: await main(args, { root: repo, run: run as never, runTests: run as never, version, say: (l: string) => { said.push(l); } }), text: said.join('\n') };
  };

  it('stays a full run with an option that selects nothing', () => {
    for (const more of [[], ['--maxWorkers=2'], ['--maxWorkers', '2'], ['--reporter', 'dot', '--bail=1']]) expect(isFullUnitRun([...UNIT, ...more]), more.join(' ')).toBe(true);
    for (const more of [['tests/a.test.ts'], ['-t', 'x'], ['--testNamePattern=x'], ['--shard=1/2'], ['--bail=1', 'like']]) expect(isFullUnitRun([...UNIT, ...more]), more.join(' ')).toBe(false);
    expect(isFullUnitRun([])).toBe(false);
  });

  it('refuses an old Node before anything is started', async () => {
    const run = vi.fn();
    const r = await go(UNIT, run, 'v18.19.1');
    expect(r).toEqual({ code: 2, text: expect.stringContaining('REFUSED, no test was started: Node v18.19.1') });
    expect(run).not.toHaveBeenCalled();
    expect(['v22.23.2', 'v26.13.1', 'v20.1.0', 'nonsense'].map((v) => nodeProblem(v) === null)).toEqual([true, true, false, false]);
  });

  it('names a missing prerequisite of the full DB-free suite once and starts no test; a selection needs none', async () => {
    const run = vi.fn(() => ({ status: 1, stdout: 'PASS a\nFAIL source snapshot x is missing\n', stderr: '' }));
    const r = await go(UNIT, run);
    expect(r.code).toBe(2);
    expect(r.text).toMatch(/npm run test:preflight says more[\s\S]*FAIL source snapshot x is missing/);
    expect(run).toHaveBeenCalledOnce();
    for (const args of [[...UNIT, 'tests/a.test.ts'], ['--no-preflight', ...UNIT]]) {
      const child = vi.fn((_node: string, _args: string[], _options: { env: NodeJS.ProcessEnv }) => ({ status: 0, signal: null }));
      const started = await go(args, child as never);
      expect(child.mock.calls[0][1]).toEqual(expect.arrayContaining(['run', ...UNIT]));
      expect(child.mock.calls[0][1]).not.toContain('--no-preflight');
      expect(child.mock.calls[0][2].env.AFLDB_TEST_RUN).toBe('1');
      // Exit 0 and no result file: what an old Node or a broken wrapper gives.
      expect(started).toEqual({ code: 1, text: expect.stringContaining('exited 0 without a result') });
    }
  });

  describe('with the real vitest', () => {
    let root = '';
    // The link goes first, by itself: nothing recursive may ever follow it into the real node_modules.
    afterEach(() => { if (root) { unlinkSync(join(root, 'node_modules')); rmSync(root, { recursive: true, force: true }); } root = ''; });

    it.each([
      ['a passing test', "it('a', () => {});", 0, /1 passed, 0 failed, 0 skipped/],
      ['only skipped tests', "it.skip('a', () => {});", 1, /no test passed/],
      ['a failing test', "it('a', () => { throw new Error('x'); });", 1, /0 passed, 1 failed/],
    ])('%s', (_name, body, code, expected) => {
      root = mkdtempSync(join(tmpdir(), 'afldb-run-vitest-'));
      mkdirSync(join(root, 'tests'));
      symlinkSync(join(repo, 'node_modules'), join(root, 'node_modules'), 'junction');
      writeFileSync(join(root, 'tests/a.test.ts'), `import { it } from 'vitest';\n${body}\n`);
      const r = spawnSync(process.execPath, [join(repo, 'tools/dev/run-vitest.mjs'), 'tests/a.test.ts'], { cwd: root, encoding: 'utf8', env: { ...process.env, VITEST: undefined } });
      expect(r.stderr).toMatch(expected);
      expect(r.status).toBe(code);
      expect(readdirSync(join(root, 'test-results/vitest'))).toHaveLength(1); // the evidence is kept
    }, 60_000);
  });
});

describe('a program reached through a link (tools/started-directly.mjs)', () => {
  let base = '';
  // Each link by itself first: nothing recursive may follow one.
  afterAll(() => { for (const l of ['link', 'work/node_modules']) unlinkSync(join(base, l)); rmSync(base, { recursive: true, force: true }); });

  it('run-vitest still runs, and a failing test gives a non-zero exit', () => {
    base = mkdtempSync(join(tmpdir(), 'afldb-link-'));
    symlinkSync(repo, join(base, 'link'), 'junction');
    mkdirSync(join(base, 'work/tests'), { recursive: true });
    symlinkSync(join(repo, 'node_modules'), join(base, 'work/node_modules'), 'junction');
    writeFileSync(join(base, 'work/tests/a.test.ts'), "import { it } from 'vitest';\nit('a', () => { throw new Error('x'); });\n");
    const start = (args: string[]) => spawnSync(process.execPath, args, { cwd: join(base, 'work'), encoding: 'utf8', env: { ...process.env, VITEST: undefined } });
    const r = start([join(base, 'link/tools/dev/run-vitest.mjs'), 'tests/a.test.ts']);
    expect(r.stderr).toMatch(/0 passed, 1 failed/);
    expect(r.status).toBe(1);
    // Programs with their own copy of the guard, and a TypeScript one with the shared one.
    for (const program of ['deploy/release.mjs', 'tools/dev/evidence-check.mjs', 'tools/dev/commit-identity.mjs', 'tools/v2/rehearsal-package.mjs']) {
      const p = start([join(base, 'link', program), '--no-such-option']);
      expect(p.status, program).not.toBe(0);
      expect(p.stdout + p.stderr, program).not.toBe('');
    }
    const ts = spawnSync(process.execPath, ['--import', 'tsx', join(base, 'link/tools/v2/isolated-pg.ts'), 'no-such-command'], { cwd: repo, encoding: 'utf8', env: { ...process.env, AFLDB_V2_PG_ROOT: '' } });
    expect(ts.status).not.toBe(0);
    expect(ts.stdout + ts.stderr).toContain('AFLDB_V2_PG_ROOT');
  }, 90_000);

  it('no program compares the started path as text', () => {
    const text = repositoryFiles('tools', 'deploy').filter((f) => /\.[cm]?[jt]s$/.test(f) && f !== 'tools/started-directly.mjs')
      .filter((f) => /(?:resolve|samePath|pathToFileURL)\(\s*process\.argv\[1\]|[=!]==\s*process\.argv\[1\]/.test(repositoryText(f)));
    expect(text).toEqual([]);
  });
});

describe.skipIf(process.platform === 'win32')('a signal to a runner alone (tools/dev/own-children.mjs) [requires POSIX signals]', () => {
  const alive = (pid: number) => { try { process.kill(pid, 0); return true; } catch { return false; } };

  it.each([['SIGINT', 130], ['SIGTERM', 143]] as const)('%s stops its children and theirs, also one that ignores SIGTERM, and exits %i', async (signal, code) => {
    // The child starts a grandchild, prints both ids and ignores SIGTERM; the runner stops it with a short grace.
    const grandchild = `setInterval(() => {}, 1000)`;
    const child = `process.on('SIGTERM', () => {}); const g = require('node:child_process').spawn(process.execPath, ['-e', ${JSON.stringify(grandchild)}]);
      console.log(process.pid + ' ' + g.pid); setInterval(() => {}, 1000)`;
    const runner = spawn(process.execPath, ['--input-type=module', '-e', `
      import { OwnChildren } from ${JSON.stringify(pathToFileURL(join(repo, 'tools/dev/own-children.mjs')).href)};
      const own = new OwnChildren(); own.stopOnSignals(console.error);
      const r = await own.run(process.execPath, ['-e', ${JSON.stringify(child)}], { stdio: ['ignore', 'inherit', 'inherit'] });
      process.exit(0); // what the runner would have said must not win`], { stdio: ['ignore', 'pipe', 'ignore'] });
    const ids = await new Promise<number[]>((done) => { runner.stdout.once('data', (d: Buffer) => done(String(d).trim().split(' ').map(Number))); });
    expect(ids).toHaveLength(2);
    expect(ids.every(alive)).toBe(true);
    const ended = new Promise((done) => { runner.once('exit', done); });
    runner.kill(signal);
    expect(await ended).toBe(code);
    await vi.waitFor(() => expect(ids.filter(alive)).toEqual([]), { timeout: 5_000 });
  }, 40_000);
});
