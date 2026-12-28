/**
 * The seeded browser suite in every site design (docs/testing.md section 10): `npm run test:e2e:designs`.
 *
 *   npm run test:e2e:designs -- [--designs a,b] [--with-a11y] [--port 3130] [--out test-results/e2e-designs]
 *
 * The design is a BUILD input (AFLDB_SITE_DESIGN), so for each design this builds the app, serves that build on
 * loopback, proves from the served HTML which design it renders, runs `playwright.config.ts` against it and stops its
 * own server. Run it from a build clone, under `tools/v2/isolated-pg.ts run <disposable copy of the seeded base> --`;
 * it applies the E2E seed itself. It overwrites the clone's `.next`.
 *
 * Exit code: 0 only when all four designs were built, witnessed and ran the same tests with no failure, no flaky test
 * and no skip outside BY_DESIGN_SKIPS. 1 on any of those. 2 on a usage error or a refused target. 3 when `--designs`
 * named a subset and that subset passed: a partial run is never reported as the four-design result. 4 when the tests passed but
 * summary.json could not be written. Each design must also pass MIN_PASSED tests, and with --with-a11y as many accessibility tests.
 *
 * The verdict is the exported `evaluateDesign` / `evaluateRun` (tests/playwright-timeout-policy.test.ts); `main()` runs
 * only when this file is the script being executed.
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';

import { SITE_DESIGNS, isSiteDesign, type SiteDesign } from '../../src/lib/site-design-names';
import { witnessDesign } from '../../tests/e2e/support/design';
import { assertSeededTarget, BY_DESIGN_SKIPS } from '../../tests/e2e/support/lane';
import { markTestRun } from '../../tests/test-run';

export const ALL_DESIGNS: readonly SiteDesign[] = SITE_DESIGNS.map((d) => d.value);

export { BY_DESIGN_SKIPS };

/** The fewest tests that must PASS in each design. The designs are otherwise compared only with each other. Raise them when tests are added. */
export const MIN_PASSED = { e2e: 191, a11y: 83 } as const;

/* ------------------------------------------------------------------------------------------ the verdict, pure */

/** The parts of Playwright's JSON report this reads. */
export type JsonSuite = {
  title: string;
  file?: string;
  suites?: JsonSuite[];
  specs?: { title: string; tests: { projectName: string; status: string }[] }[];
};
export type JsonReport = { suites: JsonSuite[]; errors?: { message?: string }[] };

export type DesignRun = {
  design: SiteDesign;
  /** The design in the build record, and the design the served HTML carried before and after the tests. */
  built: string | null;
  rendered: (string | null)[];
  /** Playwright's exit code and report; null when it never ran. */
  exitCode: number | null;
  report: JsonReport | null;
  /** The accessibility run; absent when it was not asked for. */
  a11y?: { exitCode: number | null; report: JsonReport | null };
  /** Why the design was not executed, or a later step failed. */
  problems: string[];
};

export type DesignVerdict = {
  design: SiteDesign;
  ok: boolean;
  passed: number;
  failed: number;
  flaky: number;
  skipped: number;
  tests: string[];
  a11y?: { passed: number; failed: number; flaky: number; skipped: number; exitCode: number | null };
  problems: string[];
};

/** Every test of a report as `project › file › title path`, with Playwright's status for it. */
export function flattenReport(report: JsonReport): { id: string; status: string }[] {
  const out: { id: string; status: string }[] = [];
  const walk = (suite: JsonSuite, path: string[]) => {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests) out.push({ id: [t.projectName, ...path, spec.title].join(' › '), status: t.status });
    }
    for (const child of suite.suites ?? []) walk(child, [...path, child.title]);
  };
  for (const file of report.suites) walk(file, [file.title]);
  return out;
}

export function evaluateDesign(run: DesignRun): DesignVerdict {
  const problems = [...run.problems];
  const tests = run.report ? flattenReport(run.report) : [];
  const of = (status: string) => tests.filter((t) => t.status === status);
  if (run.built !== run.design) problems.push(`the build record says ${run.built ?? 'nothing'}, not ${run.design}`);
  if (run.rendered.length < 2) problems.push('the rendered design was not proved both before and after the tests');
  for (const rendered of run.rendered) {
    if (rendered !== run.design) problems.push(`the server rendered ${rendered ?? 'an unknown design'}, not ${run.design}`);
  }
  if (run.exitCode === null || !run.report) problems.push('NOT EXECUTED: no Playwright result');
  else if (run.exitCode !== 0) problems.push(`Playwright exited ${run.exitCode}`);
  for (const error of run.report?.errors ?? []) problems.push(`Playwright error: ${(error.message ?? '').split('\n')[0]}`);
  for (const t of of('unexpected')) problems.push(`failed: ${t.id}`);
  for (const t of of('flaky')) problems.push(`flaky: ${t.id}`);
  const skipped = of('skipped').map((t) => t.id);
  for (const id of skipped) if (!BY_DESIGN_SKIPS.includes(id)) problems.push(`skipped or did not run: ${id}`);
  for (const id of BY_DESIGN_SKIPS) if (run.report && !skipped.includes(id)) problems.push(`expected skip is absent: ${id}`);
  if (run.report && of('expected').length < MIN_PASSED.e2e) problems.push(`${of('expected').length} passed, fewer than the floor of ${MIN_PASSED.e2e} (MIN_PASSED)`);
  const a11y = run.a11y && evaluateA11y(run.a11y);
  problems.push(...(a11y?.problems ?? []));
  return {
    design: run.design,
    ok: problems.length === 0,
    passed: of('expected').length,
    failed: of('unexpected').length,
    flaky: of('flaky').length,
    skipped: skipped.length,
    tests: tests.map((t) => t.id).sort(),
    ...(a11y ? { a11y: a11y.counts } : {}),
    problems,
  };
}

/** The accessibility run declares no skip at all, so any skip is a problem. */
function evaluateA11y({ exitCode, report }: NonNullable<DesignRun['a11y']>): { counts: NonNullable<DesignVerdict['a11y']>; problems: string[] } {
  const tests = report ? flattenReport(report) : [];
  const of = (status: string) => tests.filter((t) => t.status === status);
  const counts = { passed: of('expected').length, failed: of('unexpected').length, flaky: of('flaky').length, skipped: of('skipped').length, exitCode };
  const problems = exitCode === 0 ? [] : [`exited ${exitCode ?? 'without a result'}`];
  if (!report) problems.push('NOT EXECUTED: no report');
  for (const error of report?.errors ?? []) problems.push(`Playwright error: ${(error.message ?? '').split('\n')[0]}`);
  for (const [status, word] of [['unexpected', 'failed'], ['flaky', 'flaky'], ['skipped', 'skipped or did not run']]) {
    for (const t of of(status)) problems.push(`${word}: ${t.id}`);
  }
  if (report && counts.passed < MIN_PASSED.a11y) problems.push(`${counts.passed} passed, fewer than the floor of ${MIN_PASSED.a11y} (MIN_PASSED)`);
  return { counts, problems: problems.map((p) => `accessibility: ${p}`) };
}

/** The whole run: every design of `requested` executed the same tests cleanly; all four, or it is partial. */
export function evaluateRun(requested: readonly SiteDesign[], runs: readonly DesignRun[]): {
  verdicts: DesignVerdict[]; exitCode: 0 | 1 | 3; summary: string;
} {
  const verdicts = requested.map((design) => evaluateDesign(
    runs.find((r) => r.design === design)
      ?? { design, built: null, rendered: [], exitCode: null, report: null, problems: [] },
  ));
  const reference = verdicts.find((v) => v.tests.length > 0);
  for (const v of verdicts) {
    if (!reference || v === reference || v.tests.length === 0) continue;
    const missing = reference.tests.filter((id) => !v.tests.includes(id));
    const extra = v.tests.filter((id) => !reference.tests.includes(id));
    if (missing.length + extra.length > 0) {
      v.problems.push(`ran a different set of tests from ${reference.design}: ${missing.length} missing, ${extra.length} extra (${[...missing, ...extra][0]})`);
      v.ok = false;
    }
  }
  const omitted = ALL_DESIGNS.filter((d) => !requested.includes(d));
  if (requested.length === 0 || verdicts.some((v) => !v.ok)) return { verdicts, exitCode: 1, summary: 'FAILED' };
  if (omitted.length > 0) {
    return { verdicts, exitCode: 3, summary: `PARTIAL: ${requested.join(', ')} passed; NOT EXECUTED: ${omitted.join(', ')}` };
  }
  return { verdicts, exitCode: 0, summary: `PASSED in all ${ALL_DESIGNS.length} designs` };
}

/**
 * Writes the summary after the verdict was printed. A summary that cannot be written is not a failed test: it is named as what it is and
 * gives 4, unless the tests failed too.
 */
export function finish(exitCode: 0 | 1 | 3, write: () => void, report: (line: string) => void): number {
  try { write(); return exitCode; } catch (error) {
    report(`SUMMARY NOT WRITTEN (${message(error)}). The result above stands; the reports and logs of each design are kept`);
    return exitCode === 1 ? 1 : 4;
  }
}

/** The browsers this run needs and the installed Playwright does not have. */
export async function missingBrowsers(withA11y: boolean, exists: (path: string) => boolean = existsSync): Promise<string[]> {
  const { chromium, firefox } = await import('@playwright/test');
  return [chromium, ...(withA11y ? [firefox] : [])].filter((b) => !exists(b.executablePath())).map((b) => b.name());
}

export type Options = { designs: SiteDesign[]; withA11y: boolean; port: number; out: string };

export function parseOptions(argv: readonly string[]): Options {
  const options: Options = { designs: [...ALL_DESIGNS], withA11y: false, port: 3130, out: 'test-results/e2e-designs' };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (flag === '--with-a11y') { options.withA11y = true; continue; }
    if (!['--designs', '--port', '--out'].includes(flag)) throw new Error(`unknown argument ${flag}`);
    const value = argv[i += 1];
    if (!value || value.startsWith('--')) throw new Error(`${flag} needs a value`);
    if (flag === '--out') options.out = value;
    if (flag === '--port') {
      options.port = Number(value);
      if (!/^\d+$/.test(value) || options.port < 1024 || options.port > 65535) throw new Error('--port must be 1024 to 65535');
    }
    if (flag === '--designs') {
      const names = value.split(',').map((n) => n.trim());
      for (const name of names) if (!isSiteDesign(name)) throw new Error(`unknown design "${name}" (${ALL_DESIGNS.join(', ')})`);
      options.designs = ALL_DESIGNS.filter((d) => names.includes(d));
    }
  }
  return options;
}

/* ------------------------------------------------------------------------------------------------ the I/O */

const say = (line: string) => process.stdout.write(`[e2e:designs] ${line}\n`);
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

function portIsFree(port: number): Promise<boolean> {
  return new Promise((done) => {
    const probe = createServer();
    probe.once('error', () => done(false));
    probe.listen(port, '127.0.0.1', () => probe.close(() => done(true)));
  });
}

/** Runs one step with its output in `log`; throws on a non-zero exit. */
function step(name: string, log: string, command: string, args: string[], env: NodeJS.ProcessEnv): void {
  const fd = openSync(log, 'w');
  const r = spawnSync(command, args, { env, stdio: ['ignore', fd, fd] });
  closeSync(fd);
  if (r.status !== 0) throw new Error(`${name} exited ${r.status ?? r.signal ?? message(r.error)} (${log})`);
}

async function serve(baseURL: string, port: number, log: string, env: NodeJS.ProcessEnv): Promise<ChildProcess> {
  if (!(await portIsFree(port))) throw new Error(`port ${port} is in use; the tests could reach another server`);
  const fd = openSync(log, 'w');
  const server = spawn(process.execPath, ['server.js'], {
    cwd: resolve('.next/standalone'),
    env: { ...env, NODE_ENV: 'production', HOSTNAME: '127.0.0.1', PORT: String(port) },
    stdio: ['ignore', fd, fd],
  });
  closeSync(fd);
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null || server.signalCode !== null) throw new Error(`the server exited ${server.exitCode ?? server.signalCode} (${log})`);
    const ok = await fetch(`${baseURL}/api/health`, { signal: AbortSignal.timeout(5_000) }).then((r) => r.ok, () => false);
    if (ok) return server;
    await new Promise((next) => { setTimeout(next, 250); });
  }
  await stop(server);
  throw new Error(`the server was not healthy within 60 s (${log})`);
}

/** Stops the server this run started, by its own process handle, and waits until it is gone. */
async function stop(server: ChildProcess): Promise<void> {
  if (server.exitCode !== null || server.signalCode !== null) return;
  const gone = new Promise<void>((done) => { server.once('exit', () => done()); });
  server.kill('SIGTERM');
  const force = setTimeout(() => server.kill('SIGKILL'), 10_000);
  await gone;
  clearTimeout(force);
}

async function rendered(baseURL: string): Promise<string | null> {
  const response = await fetch(`${baseURL}/`, { redirect: 'manual', signal: AbortSignal.timeout(30_000) });
  if (response.status !== 200) return null;
  try { return witnessDesign(await response.text(), null, `${baseURL}/`); } catch { return null; }
}

function playwright(args: string[], log: string, env: NodeJS.ProcessEnv): number {
  const fd = openSync(log, 'w');
  const r = spawnSync(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', ...args], { env, stdio: ['ignore', fd, fd] });
  closeSync(fd);
  return r.status ?? 1;
}

function readReport(path: string, exitCode: number, log: string): JsonReport {
  try { return JSON.parse(readFileSync(path, 'utf8')) as JsonReport; } catch (error) {
    throw new Error(`Playwright exited ${exitCode} and its report cannot be read (${message(error)}); see ${log}`);
  }
}

async function runDesign(design: SiteDesign, options: Options, env: NodeJS.ProcessEnv): Promise<DesignRun> {
  const run: DesignRun = { design, built: null, rendered: [], exitCode: null, report: null, problems: [] };
  const baseURL = `http://127.0.0.1:${options.port}`;
  const file = (name: string) => join(options.out, `${design}-${name}`);
  const designEnv: NodeJS.ProcessEnv = { ...env, AFLDB_SITE_DESIGN: design, AFLDB_BASE_URL: baseURL };
  let server: ChildProcess | null = null;
  try {
    say(`${design}: building`);
    rmSync('.next', { recursive: true, force: true });
    rmSync('site-design.build.json', { force: true });
    // The build prerenders some 1,500 pages at once: on a busy host one can pass the application's 5 s statement limit
    // and end the build. The limit is raised for the build only; the server under test keeps the default.
    step('the build', file('build.log'), 'npm', ['run', 'build'],
      { ...designEnv, AFLDB_STATEMENT_TIMEOUT_MS: env.AFLDB_STATEMENT_TIMEOUT_MS ?? '30000' });
    run.built = (JSON.parse(readFileSync('site-design.build.json', 'utf8')) as { design: string }).design;

    server = await serve(baseURL, options.port, file('server.log'), designEnv);
    run.rendered.push(await rendered(baseURL));
    say(`${design}: built ${run.built}, serving ${run.rendered[0] ?? 'an unknown design'} on ${baseURL}; running the suite`);

    const testEnv = { ...designEnv, AFLDB_E2E_BASE_URL: baseURL, AFLDB_E2E_DESIGN: design };
    const json = file('report.json');
    rmSync(json, { force: true });
    run.exitCode = playwright(['--reporter=list,json', `--output=${file('artifacts')}`], file('e2e.log'),
      { ...testEnv, PLAYWRIGHT_JSON_OUTPUT_NAME: resolve(json) });
    run.report = readReport(json, run.exitCode, file('e2e.log'));
    if (options.withA11y) {
      const a11yJson = file('a11y-report.json');
      rmSync(a11yJson, { force: true });
      run.a11y = { exitCode: null, report: null };
      run.a11y.exitCode = playwright(['--config', 'playwright.a11y.config.ts', '--reporter=list,json', `--output=${file('a11y-artifacts')}`], file('a11y.log'),
        { ...testEnv, PLAYWRIGHT_JSON_OUTPUT_NAME: resolve(a11yJson) });
      say(`${design}: accessibility config exited ${run.a11y.exitCode}`);
      run.a11y.report = readReport(a11yJson, run.a11y.exitCode, file('a11y.log'));
    }
    run.rendered.push(await rendered(baseURL));
  } catch (error) {
    run.problems.push(message(error));
  } finally {
    if (server) await stop(server);
  }
  return run;
}

async function main(): Promise<number> {
  let options: Options;
  try {
    options = parseOptions(process.argv.slice(2));
    assertSeededTarget(process.env, 'test:e2e:designs');
    const missing = await missingBrowsers(options.withA11y);
    if (missing.length) throw new Error(`browser not installed: ${missing.join(', ')} (npx playwright install ${missing.join(' ')})`);
    markTestRun(process.env);
  } catch (error) {
    process.stderr.write(`test:e2e:designs: REFUSED. ${message(error)}\n`);
    return 2;
  }
  mkdirSync(options.out, { recursive: true });
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    AFLDB_ENV: 'development',
    AFLDB_BETA_GATE: 'off',
    NEXT_TELEMETRY_DISABLED: '1',
    // For this run's own loopback servers only; never printed.
    AFLDB_SESSION_SECRET: process.env.AFLDB_SESSION_SECRET || randomBytes(36).toString('hex'),
  };
  // Playwright's `CI` retry would hide a flaky test's first failure as a pass.
  delete env.CI;

  const runs: DesignRun[] = [];
  try {
    step('the E2E seed', join(options.out, 'seed.log'), 'npm', ['run', 'e2e:seed'], env);
    for (const design of options.designs) {
      const run = await runDesign(design, options, env);
      runs.push(run);
      const v = evaluateDesign(run);
      say(`${design}: ${v.passed} passed, ${v.failed} failed, ${v.flaky} flaky, ${v.skipped} skipped${v.ok ? '' : `; ${v.problems.length} problem(s)`}`);
    }
  } catch (error) {
    say(message(error));
  }

  const { verdicts, exitCode, summary } = evaluateRun(options.designs, runs);
  say('design         rendered       tests  passed  failed  flaky  skipped  result');
  for (const v of verdicts) {
    const shown = runs.find((r) => r.design === v.design)?.rendered.at(-1) ?? '-';
    say([v.design.padEnd(14), shown.padEnd(14), String(v.tests.length).padStart(5), String(v.passed).padStart(7),
      String(v.failed).padStart(7), String(v.flaky).padStart(6), String(v.skipped).padStart(8), ` ${v.ok ? 'ok' : 'FAILED'}`].join(' '));
    if (v.a11y) say(`  ${v.design}: accessibility ${v.a11y.passed} passed, ${v.a11y.failed} failed, ${v.a11y.flaky} flaky, ${v.a11y.skipped} skipped`);
    for (const problem of v.problems) say(`  ${v.design}: ${problem}`);
  }
  say(summary);
  return finish(exitCode, () => writeFileSync(join(options.out, 'summary.json'), `${JSON.stringify({
    summary, exitCode, minPassed: MIN_PASSED,
    designs: verdicts.map(({ tests, ...v }) => ({ ...v, tests: tests.length, rendered: runs.find((r) => r.design === v.design)?.rendered ?? [] })),
  }, null, 2)}\n`), say);
}

// Run only as the executed script (tsx tools/dev/run-e2e-designs.ts), never on import.
if (/\/run-e2e-designs\.[cm]?[jt]s$/.test((process.argv[1] ?? '').replace(/\\/g, '/'))) {
  main().then((code) => { process.exitCode = code; }, (error) => {
    process.stderr.write(`test:e2e:designs: ${message(error)}\n`);
    process.exitCode = 1;
  });
}
