// tools-ops | Runs vitest and proves that tests really ran: `npm test`, `test:unit`, `test:integration` (AFLDB-ISSUE-445)
/**
 *   node tools/dev/run-vitest.mjs [--no-preflight] <vitest run arguments>
 *
 * vitest's own exit code says that nothing failed, not that anything ran: a run whose every test is skipped is a success to it. This
 * command keeps vitest's output and exit code and adds:
 *   - before: Node 22 or later. A full `test:unit` (no file or filter given) also needs what `npm run test:preflight` checks for
 *     the DB-free suite, so a missing Python or source snapshot is named once instead of as some 120 failures;
 *   - after: a result file must exist and at least one test must have passed. A full `test:unit` must have loaded every DB-free test
 *     file and, on Linux, may skip only what tests/unit-skips.json declares.
 *
 * Exit: vitest's own code when that is not 0; 0 passed; 1 nothing ran or an undeclared skip; 2 refused, no test was started. The
 * result file (test-results/vitest/) is kept. Plain JavaScript, so that an old Node can still read the refusal.
 */
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { constants } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { OwnChildren } from './own-children.mjs';
import { startedDirectly } from '../started-directly.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const UNIT = ['--exclude', 'tests/integration/**'];
const SELECTS = /^(-t|--(testNamePattern|exclude|shard|changed|related|project|dir|root|config))(=|$)/;

/** `test:unit` without a file or filter. An option such as `--maxWorkers=2` or `--reporter dot` leaves it full; its value is not a file. */
export function isFullUnitRun(args) {
  const rest = args.slice(UNIT.length);
  return UNIT.every((a, i) => args[i] === a)
    && !rest.some((a, i) => SELECTS.test(a) || (!a.startsWith('-') && !/^--[^=]+$/.test(rest[i - 1] ?? '')));
}
const REAL_CHANNELS = /^AFLDB_(ALARM_CMD|FAILURE_TRANSPORT|SMTP_\w+)$/; // as tests/test-run.ts, for vitest's own main process

export function nodeProblem(version) {
  const major = Number(/^v(\d+)\./.exec(version)?.[1]);
  return major >= 22 ? null : `Node ${version} cannot run this suite; put Node 22 first on PATH (docs/testing.md section 1)`;
}

/** The verdict on one run. `full` holds the DB-free test files on disk and the declared skips; null for a selection. */
export function judge({ status, signal, result, full, platform }) {
  const problems = [];
  const files = result?.files ?? [];
  const passed = files.reduce((n, f) => n + f.passed, 0);
  const failed = files.reduce((n, f) => n + f.failed.length, 0);
  const skipped = files.reduce((n, f) => n + f.skipped.length, 0);
  if (signal) problems.push(`vitest was ended by ${signal}`);
  if (!result) problems.push(`vitest exited ${status} without a result: no test is known to have run`);
  else if (passed === 0) problems.push('no test passed: an empty or wholly skipped run is not a success');
  if (status === 0 && (failed > 0 || result?.unhandledErrors > 0 || files.some((f) => f.state === 'failed'))) {
    problems.push('vitest exited 0 although its result holds failures');
  }
  if (result && full) {
    const seen = new Set(files.map((f) => f.file));
    for (const file of full.files) if (!seen.has(file)) problems.push(`not run: ${file}`);
    if (platform === 'linux') {
      for (const f of files) {
        const undeclared = f.skipped.filter((title) => !full.skips[f.file]?.titles.includes(title));
        if (undeclared.length) problems.push(`${f.file}: ${undeclared.length} skipped, not declared in tests/unit-skips.json: ${undeclared.slice(0, 5).join(' | ')}`);
      }
    }
  }
  const code = status || (signal ? 128 + (constants.signals[signal] ?? 0) : 0) || (problems.length ? 1 : 0);
  return { code, problems, summary: `${passed} passed, ${failed} failed, ${skipped} skipped in ${files.length} files; vitest exit ${status ?? signal}` };
}

/**
 * `run` starts the preflight; `runTests` starts vitest, and must let a signal through while it waits.
 * @param {string[]} argv
 * @param {{ root?: string, run?: any, runTests?: any, version?: string, platform?: string, say?: (line: string) => void }} [options]
 */
export async function main(argv, { root = process.cwd(), run = spawnSync, runTests, version = process.version, platform = process.platform, say = console.error } = {}) {
  const refuse = (why) => { say(`run-vitest: REFUSED, no test was started: ${why}`); return 2; };
  const wrong = nodeProblem(version);
  if (wrong) return refuse(wrong);
  const args = argv.filter((a) => a !== '--no-preflight');
  const isFull = isFullUnitRun(args);

  const env = { ...process.env, AFLDB_TEST_RUN: '1' };
  for (const name of Object.keys(env)) if (REAL_CHANNELS.test(name)) delete env[name];
  if (isFull && args.length === argv.length) {
    const check = run(process.execPath, ['--import', 'tsx', 'tools/dev/preflight.ts', '--mode', 'test', '--db-free', '--allow-unsupported-node'], { cwd: root, env, encoding: 'utf8' });
    if (check.status !== 0) {
      const missing = `${check.stdout ?? ''}`.split('\n').filter((l) => /FAIL/.test(l)).map((l) => `\n  ${l.trim()}`).join('');
      return refuse(`a prerequisite is missing (npm run test:preflight says more; --no-preflight runs all the same)${missing || `\n  ${check.stderr ?? check.error}`}`);
    }
  }

  const out = join(root, 'test-results', 'vitest', `${new Date().toISOString().replace(/[:.]/g, '')}-${process.pid}.json`);
  const reporters = [...(args.some((a) => a.startsWith('--reporter')) ? [] : ['--reporter=default']), `--reporter=${join(HERE, 'vitest-result-reporter.mjs')}`];
  const own = new OwnChildren();
  if (!runTests) own.stopOnSignals((line) => say(`run-vitest: ${line}`));
  const start = runTests ?? ((command, args, options) => own.run(command, args, options, false)); // vitest keeps the terminal
  const r = await start(process.execPath, [join(root, 'node_modules', 'vitest', 'vitest.mjs'), 'run', ...args, ...reporters], { cwd: root, env: { ...env, AFLDB_VITEST_RESULT: out }, stdio: 'inherit' });
  if (r.error) return refuse(`vitest could not be started: ${r.error.message}`);
  let result = null;
  let unreadable = '';
  try { result = JSON.parse(readFileSync(out, 'utf8')); } catch (error) { unreadable = ` (${error.code ?? error.message})`; }
  const full = isFull ? {
    files: readdirSync(join(root, 'tests'), { recursive: true }).map((f) => `tests/${f.replaceAll('\\', '/')}`)
      .filter((f) => f.endsWith('.test.ts') && !f.startsWith('tests/integration/')),
    skips: JSON.parse(readFileSync(join(root, 'tests', 'unit-skips.json'), 'utf8')).linux,
  } : null;
  const { code, problems, summary } = judge({ status: r.status, signal: r.signal, result, full, platform });
  say(`run-vitest: ${summary}; result ${result ? out : `not written${unreadable}`}`);
  for (const p of problems) say(`run-vitest: ${p}`);
  if (code !== 0) say(`run-vitest: FAILED (exit ${code})`);
  return code;
}

if (startedDirectly(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
