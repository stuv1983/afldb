import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { verifyClaim } from '@/lib/auth/tokens';
import { SITE_DESIGNS } from '@/lib/site-design-names';

import { designWitness, servingDesignOf } from '../deploy/release.mjs';
import a11yConfig, { a11yBaseURL } from '../playwright.a11y.config';
import adminComponentsConfig from '../playwright.admin-components.config';
import adminNavConfig from '../playwright.admin-nav.config';
import ordinaryConfig from '../playwright.config';
import nlStressConfig from '../playwright.nl-stress.config';
import {
  ALL_DESIGNS,
  BY_DESIGN_SKIPS,
  MIN_PASSED,
  finish,
  missingBrowsers,
  evaluateDesign,
  evaluateRun,
  parseOptions,
  type DesignRun,
  type JsonReport,
} from '../tools/dev/run-e2e-designs';
import { parseDesign, witnessDesign, type SiteDesign } from './e2e/support/design';
import { betaClaimFromEnvFile } from './e2e/support/global-setup';
import KeepFailedEvidence from './e2e/support/stall-evidence';
import { skipProblems } from './no-silent-skip-reporter';
import { busyProcesses, pressure, processes, startTicks } from '../tools/dev/host-pressure.mjs';
import {
  devSmokeLane,
  laneGrepInvert,
  laneIsReadOnly,
  parseLane,
  productionParityLane,
  readOnlyVerdict,
  seededDatabaseName,
  seededLane,
  seededTargetFindings,
} from './e2e/support/lane';
import {
  DEFAULT_NL_UI_OPERATION_TIMEOUT_MS,
  positiveTimeout,
  withDeadline,
} from './nl-ui/timeout-policy';

function expectFinitePositive(value: unknown): void {
  expect(typeof value).toBe('number');
  expect(Number.isFinite(value)).toBe(true);
  expect(value).toBeGreaterThan(0);
}

describe('Playwright timeout policy', () => {
  it('bounds the ordinary deterministic E2E harness at every timeout layer', () => {
    expect(ordinaryConfig.timeout).toBe(30_000);
    expect(ordinaryConfig.expect?.timeout).toBe(5_000);
    expect(ordinaryConfig.use?.actionTimeout).toBe(10_000);
    expect(ordinaryConfig.use?.navigationTimeout).toBe(30_000);
    expect(ordinaryConfig.globalTimeout).toBe(30 * 60_000);
  });

  it('keeps the admin timing diagnostic finite but independent', () => {
    expect(adminNavConfig.timeout).toBe(15 * 60_000);
    expect(adminNavConfig.use?.actionTimeout).toBe(60_000);
    expect(adminNavConfig.use?.navigationTimeout).toBe(60_000);
    expect(adminNavConfig.globalTimeout).toBe(60 * 60_000);
    expect(adminNavConfig.workers).toBe(1);
  });

  it('bounds the admin component lane at every timeout layer', () => {
    expect(adminComponentsConfig.testDir).toBe('./tests/admin-components');
    expect(adminComponentsConfig.timeout).toBe(30_000);
    expect(adminComponentsConfig.expect?.timeout).toBe(5_000);
    expect(adminComponentsConfig.use?.actionTimeout).toBe(10_000);
    expect(adminComponentsConfig.use?.navigationTimeout).toBe(15_000);
    expect(adminComponentsConfig.globalTimeout).toBe(10 * 60_000);
    expect(adminComponentsConfig.retries).toBe(0);
  });

  it('retains the separate long-running NL stress policy', () => {
    const configuredOperationTimeout = positiveTimeout(
      'NL_UI_TIMEOUT_MS',
      process.env.NL_UI_TIMEOUT_MS,
      DEFAULT_NL_UI_OPERATION_TIMEOUT_MS,
    );
    expect(nlStressConfig.timeout).toBe(30 * 60_000);
    expect(nlStressConfig.expect?.timeout).toBe(5_000);
    expect(nlStressConfig.use?.actionTimeout).toBe(configuredOperationTimeout);
    expect(nlStressConfig.use?.navigationTimeout).toBe(configuredOperationTimeout);
    expect(nlStressConfig.globalTimeout).toBe(2 * 60 * 60_000);
    expect(nlStressConfig.retries).toBe(0);
    expectFinitePositive(nlStressConfig.workers);
  });

  it('bounds the separate accessibility (axe) harness, outside the E2E testDir, with a loopback-only switch', () => {
    expect(a11yConfig.testDir).toBe('./tests/a11y');
    expect(a11yConfig.testDir).not.toBe(ordinaryConfig.testDir);
    expect(a11yConfig.timeout).toBe(90_000);
    expect(a11yConfig.expect?.timeout).toBe(5_000);
    expect(a11yConfig.use?.actionTimeout).toBe(15_000);
    expect(a11yConfig.use?.navigationTimeout).toBe(45_000);
    expect(a11yConfig.globalTimeout).toBe(30 * 60_000);
    expect(a11yConfig.retries).toBe(0);
    expect(a11yConfig.projects?.map((p) => p.name)).toEqual(['a11y-desktop', 'a11y-mobile', 'long-page-firefox', 'search-fields']);
    // The two axe projects also run the suggestion-outline check; the Firefox project runs only the long-page check
    // (AFLDB-ISSUE-435), and the search-fields project only the field contrast check (AFLDB-ISSUE-441).
    const scan = ['a11y.spec.ts', 'suggestion-outline.spec.ts'];
    expect(a11yConfig.projects?.map((p) => p.testMatch)).toEqual([scan, scan, 'long-page.spec.ts', 'search-fields.spec.ts']);
  });

  it('the accessibility harness runs only against loopback (its search writes nl_search_log) and aborts the health beacon', () => {
    expect(a11yBaseURL({})).toBe('http://127.0.0.1:3100');
    for (const ok of ['http://127.0.0.1:3750', 'http://localhost:3100', 'http://[::1]:3100']) {
      expect(a11yBaseURL({ AFLDB_E2E_BASE_URL: ok })).toBe(ok);
    }
    for (const refused of ['https://afldb.com.au', 'https://dev.afldb.example', 'http://10.0.40.100:3100', 'https://127.0.0.1:3100', 'not a url']) {
      expect(() => a11yBaseURL({ AFLDB_E2E_BASE_URL: refused }), refused).toThrow(/only against a loopback build/);
    }
    for (const name of ['a11y.spec.ts', 'long-page.spec.ts', 'search-fields.spec.ts']) {
      const spec = readFileSync(join(__dirname, 'a11y', name), 'utf8');
      expect(spec, name).toContain("await page.route('**/api/health-event', (route) => route.abort());");
    }
  });

  it('rejects zero, negative, non-integral and non-finite timeout overrides', () => {
    for (const raw of ['0', '-1', '1.5', 'Infinity', 'not-a-number']) {
      expect(() => positiveTimeout('NL_UI_TIMEOUT_MS', raw, 15_000)).toThrow(
        /NL_UI_TIMEOUT_MS must be a positive integer number of milliseconds/,
      );
    }
  });

  it('terminates arbitrary promises with a labelled diagnostic', async () => {
    await expect(withDeadline('raw document response body', new Promise<never>(() => {}), 5))
      .rejects.toThrow('raw document response body did not complete within 5 ms.');
  });

  it('contains no zero timeout in the imported live configs', () => {
    for (const config of [ordinaryConfig, adminNavConfig, nlStressConfig, a11yConfig, adminComponentsConfig]) {
      for (const timeout of [
        config.timeout,
        config.expect?.timeout,
        config.use?.actionTimeout,
        config.use?.navigationTimeout,
        config.globalTimeout,
      ]) {
        expectFinitePositive(timeout);
      }
    }
  });
});

/**
 * The E2E lanes (owner instruction 23 Dec 2026 (b) section 5; tests/e2e/support/lane.ts). The production
 * parity lane must refuse unless BOTH its explicit flag and an https production origin are given.
 */
describe('E2E lanes', () => {
  const PROD = 'https://afldb.example.org';

  it('the ordinary config is the seeded lane: parity tests excluded, fixtures resolved in global setup', () => {
    expect(ordinaryConfig.metadata).toEqual({ lane: 'seeded' });
    expect(ordinaryConfig.globalSetup).toBe('./tests/e2e/support/global-setup.ts');
    expect(String(ordinaryConfig.grepInvert)).toBe(String(/@parity/));
    expect(String(ordinaryConfig.use?.storageState)).toMatch(/[\\/]\.playwright[\\/]e2e-state[\\/]seeded\.json$/);
  });

  it('the seeded lane is loopback only and starts its own server only without a base URL', () => {
    expect(seededLane({})).toEqual({ lane: 'seeded', baseURL: 'http://127.0.0.1:3100', startServer: true });
    expect(seededLane({ AFLDB_E2E_BASE_URL: 'http://127.0.0.1:3730' }))
      .toEqual({ lane: 'seeded', baseURL: 'http://127.0.0.1:3730', startServer: false });
    for (const url of ['http://10.0.40.100:3100', PROD, 'http://dev.example.org', 'not a url']) {
      expect(() => seededLane({ AFLDB_E2E_BASE_URL: url }), url).toThrow(/loopback/);
    }
  });

  it('the DEV smoke lane needs an explicit loopback base URL and refuses the production flag', () => {
    expect(devSmokeLane({ AFLDB_E2E_BASE_URL: 'http://127.0.0.1:3100' }).lane).toBe('dev-smoke');
    expect(() => devSmokeLane({})).toThrow(/AFLDB_E2E_BASE_URL/);
    expect(() => devSmokeLane({ AFLDB_E2E_BASE_URL: PROD })).toThrow(/loopback/);
    expect(() => devSmokeLane({ AFLDB_E2E_BASE_URL: 'http://127.0.0.1:3100', AFLDB_E2E_PRODUCTION_PARITY: 'read-only' }))
      .toThrow(/production flag/);
  });

  it('the production parity lane refuses without both the flag and an https production origin', () => {
    expect(() => productionParityLane({})).toThrow(/REFUSED.*AFLDB_E2E_PRODUCTION_PARITY=read-only/);
    expect(() => productionParityLane({ AFLDB_E2E_BASE_URL: PROD })).toThrow(/REFUSED/);
    for (const flag of ['1', 'true', 'yes', 'READ-ONLY', ' read-only']) {
      expect(() => productionParityLane({ AFLDB_E2E_PRODUCTION_PARITY: flag, AFLDB_E2E_BASE_URL: PROD }), flag).toThrow(/REFUSED/);
    }
    for (const url of [undefined, 'http://afldb.example.org', 'https://127.0.0.1', 'https://localhost:3100',
      'https://10.0.40.100', 'https://192.168.1.5', 'https://172.20.0.1', 'garbage']) {
      expect(() => productionParityLane({ AFLDB_E2E_PRODUCTION_PARITY: 'read-only', AFLDB_E2E_BASE_URL: url }), String(url))
        .toThrow(/REFUSED.*https production origin/);
    }
    expect(() => productionParityLane({
      AFLDB_E2E_PRODUCTION_PARITY: 'read-only', AFLDB_E2E_BASE_URL: PROD, AFLDB_TEST_DATABASE_URL: 'postgres://x/y_test',
    })).toThrow(/never holds a database connection/);
    expect(productionParityLane({ AFLDB_E2E_PRODUCTION_PARITY: 'read-only', AFLDB_E2E_BASE_URL: `${PROD}/x` }))
      .toEqual({ lane: 'prod-parity', baseURL: PROD, startServer: false });
  });

  it('each lane excludes exactly its tagged tests', () => {
    const excluded = (lane: Parameters<typeof laneGrepInvert>[0]) =>
      ['@parity', '@seeded-only', '@writes'].filter((tag) => laneGrepInvert(lane).test(`title ${tag}`));
    expect(excluded('seeded')).toEqual(['@parity']);
    expect(excluded('dev-smoke')).toEqual(['@parity', '@seeded-only', '@writes']);
    expect(excluded('prod-parity')).toEqual(['@seeded-only', '@writes']);
    expect(() => parseLane('production')).toThrow(/AFLDB_E2E_LANE/);
    expect(parseLane(undefined)).toBe('seeded');
  });

  it('the seeded lane and the E2E seed refuse anything but a disposable *_test database', () => {
    expect(seededDatabaseName('postgres://u@127.0.0.1:55840/afldb_v2_e23bapp_test')).toBe('afldb_v2_e23bapp_test');
    expect(() => seededDatabaseName(undefined)).toThrow(/AFLDB_TEST_DATABASE_URL/);
    expect(() => seededDatabaseName('postgres://u@h/afldb_dev')).toThrow(/\*_test/);
    expect(() => seededDatabaseName('postgres://u@h/afldb')).toThrow(/\*_test/);
    expect(() => seededDatabaseName('postgres://u@h/afldb_test')).toThrow(/shared afldb_test/);
  });

  it('the E2E seed and the seeded lane require the isolated-target proof, and never the seeded base', () => {
    const ok = {
      AFLDB_V2_ISOLATED_PG: '1',
      AFLDB_V2_ISOLATED_PORT: '55840',
      AFLDB_TEST_DATABASE_URL: 'postgres://u@127.0.0.1:55840/afldb_v2_e23bapp_test',
    };
    const checks = (env: Record<string, string | undefined>) => seededTargetFindings(env).map((f) => f.check);
    expect(checks(ok)).toEqual([]);
    // Not under tools/v2/isolated-pg.ts run.
    expect(checks({ ...ok, AFLDB_V2_ISOLATED_PG: undefined })).toEqual(['runner']);
    // A *_test database that is not isolated: another host, another port, a non afldb_v2_* name, a libpq redirect.
    expect(checks({ ...ok, AFLDB_TEST_DATABASE_URL: 'postgres://u@10.0.40.100:55840/afldb_v2_e23bapp_test' })).toEqual(['loopback_host']);
    expect(checks({ ...ok, AFLDB_TEST_DATABASE_URL: 'postgres://u@127.0.0.1:5432/afldb_v2_e23bapp_test' })).toEqual(['port']);
    expect(checks({ ...ok, AFLDB_TEST_DATABASE_URL: 'postgres://u@127.0.0.1:55840/afldb_other_test' })).toEqual(['database_name']);
    expect(checks({ ...ok, AFLDB_TEST_DATABASE_URL: 'postgres://u@127.0.0.1:55840/afldb_v2_e23bapp_test?host=/tmp' }))
      .toEqual(['libpq_redirect']);
    // The seeded base itself is never written: only a disposable copy of it.
    expect(checks({ ...ok, AFLDB_TEST_DATABASE_URL: 'postgres://u@127.0.0.1:55840/afldb_v2_e23bbase_test' })).toEqual(['seeded_base']);
    // The name rules still come first (seededDatabaseName).
    expect(() => seededTargetFindings({ ...ok, AFLDB_TEST_DATABASE_URL: 'postgres://u@127.0.0.1:55840/afldb_test' }))
      .toThrow(/shared afldb_test/);
  });

  it('the read-only lanes abort the health beacon, every write-capable request and search answers', () => {
    const base = 'http://127.0.0.1:3100';
    expect(laneIsReadOnly('seeded')).toBe(false);
    expect(laneIsReadOnly('dev-smoke')).toBe(true);
    expect(laneIsReadOnly('prod-parity')).toBe(true);
    const verdict = (method: string, path: string, headers: Record<string, string> = {}) => readOnlyVerdict(method, base + path, headers);
    // Reads proceed: pages, RSC payloads, autocomplete (not logged), static assets, HEAD.
    expect(verdict('GET', '/players/scott-pendlebury-11797')).toBeNull();
    expect(verdict('GET', '/players?games_min=200&_rsc=1')).toBeNull();
    expect(verdict('GET', '/api/search/autocomplete?q=pendlebury&scope=players')).toBeNull();
    expect(verdict('HEAD', '/')).toBeNull();
    expect(verdict('get', '/search')).toBeNull();
    // The client health beacon inserts into app_health_events: blocked and a violation, whatever the method.
    expect(verdict('POST', '/api/health-event')).toMatchObject({ block: true, violation: true });
    expect(verdict('GET', '/api/health-event/')).toMatchObject({ block: true, violation: true });
    // Any other write-capable method: form posts, server actions, beacons.
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'post']) {
      expect(verdict(method, '/')).toMatchObject({ block: true, violation: true });
    }
    // A search answer is logged: blocked; a violation unless it is a router prefetch the page issued by itself.
    expect(verdict('GET', '/search?q=ablett')).toMatchObject({ block: true, violation: true });
    expect(verdict('GET', '/search?q=Michael+Tuck&_rsc=x', { 'next-router-prefetch': '1' }))
      .toMatchObject({ block: true, violation: false });
    expect(verdict('GET', '/search/?q=')).toMatchObject({ block: true, violation: true });
  });

  it('every E2E spec takes test and expect from the read-only guard, never from @playwright/test', () => {
    const dir = join(__dirname, 'e2e');
    const specs = readdirSync(dir).filter((f) => f.endsWith('.spec.ts'));
    expect(specs.length).toBeGreaterThanOrEqual(5);
    for (const spec of specs) {
      const text = readFileSync(join(dir, spec), 'utf8');
      expect(text, spec).toMatch(/from '\.\/support\/test'/);
      expect(text, spec).not.toMatch(/from '@playwright\/test'/);
    }
  });

  it('the DEV smoke beta claim verifies with the application verifier, and needs a secret', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'afldb-e2e-claim-'));
    try {
      const file = join(dir, 'env');
      writeFileSync(file, 'AFLDB_SESSION_SECRET="unit-test-secret-not-a-real-one"\nAFLDB_BETA_EPOCH=3\n');
      const token = betaClaimFromEnvFile(file);
      const claim = await verifyClaim(token ?? undefined, 'unit-test-secret-not-a-real-one', { kind: 'beta', minEpoch: 3 });
      expect(claim).toMatchObject({ v: 1, kind: 'beta', sub: 'e2e-dev-smoke', epoch: 3 });
      expect(await verifyClaim(token ?? undefined, 'another-secret', { kind: 'beta' })).toBeNull();
      expect(await verifyClaim(token ?? undefined, 'unit-test-secret-not-a-real-one', { kind: 'admin' })).toBeNull();
      expect(betaClaimFromEnvFile(undefined)).toBeNull();
      writeFileSync(file, 'AFLDB_BETA_EPOCH=1\n');
      expect(() => betaClaimFromEnvFile(file)).toThrow(/no AFLDB_SESSION_SECRET/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('the four-design E2E run (npm run test:e2e:designs)', () => {
  const page = (design: SiteDesign) => (design === 'classic'
    ? '<html lang="en" data-site-layout="full"><body><header class="site-header"></header></body></html>'
    : `<html lang="en" data-site-layout="full"><body><div class="site-design ds-root ds-${design}" data-site-design="${design}"></div></body></html>`);

  type Status = 'expected' | 'unexpected' | 'flaky' | 'skipped';
  const report = (extra: { title: string; status: Status }[] = []): JsonReport => ({
    suites: [{
      title: 'journeys.spec.ts',
      specs: Array.from({ length: MIN_PASSED.e2e }, (_, i) => ({ title: `journey ${i}`, tests: [{ projectName: 'desktop', status: 'expected' }] })),
      suites: [{ title: 'a group', specs: extra.map((s) => ({ title: s.title, tests: [{ projectName: 'desktop', status: s.status }] })) }],
    }, {
      title: 'journeys.spec.ts',
      specs: BY_DESIGN_SKIPS.map((id) => ({ title: id.split(' › ')[2], tests: [{ projectName: id.split(' › ')[0], status: 'skipped' }] })),
    }],
  });
  const clean = (design: SiteDesign, over: Partial<DesignRun> = {}): DesignRun => ({
    design, built: design, rendered: [design, design], exitCode: 0, report: report(), problems: [], ...over,
  });
  const all = (over: Partial<Record<SiteDesign, Partial<DesignRun>>> = {}) => ALL_DESIGNS.map((d) => clean(d, over[d]));

  it('passes only when all four designs ran the same tests cleanly', () => {
    expect(ALL_DESIGNS).toEqual(SITE_DESIGNS.map((d) => d.value));
    expect(ALL_DESIGNS).toHaveLength(4);
    const { exitCode, summary, verdicts } = evaluateRun(ALL_DESIGNS, all());
    expect(exitCode).toBe(0);
    expect(summary).toBe('PASSED in all 4 designs');
    expect(verdicts.map((v) => [v.passed, v.failed, v.flaky, v.skipped])).toEqual(ALL_DESIGNS.map(() => [MIN_PASSED.e2e, 0, 0, 3]));
  });

  it('fails on a failure, a flaky test, an undeclared skip, a missing skip or a Playwright error', () => {
    for (const status of ['unexpected', 'flaky', 'skipped'] as const) {
      // Even with exit code 0: Playwright reports a flaky or skipped test as a success.
      const v = evaluateDesign(clean('stats-desk', { report: report([{ title: 'x', status }]) }));
      expect(v.ok, status).toBe(false);
      expect(v.problems.join('\n')).toContain('desktop › journeys.spec.ts › a group › x');
    }
    const noSkips = report();
    noSkips.suites.pop();
    expect(evaluateDesign(clean('classic', { report: noSkips })).problems[0]).toMatch(/expected skip is absent/);
    expect(evaluateDesign(clean('classic', { report: { ...report(), errors: [{ message: 'global setup\nstack' }] } })).problems)
      .toEqual(['Playwright error: global setup']);
    expect(evaluateDesign(clean('classic', { exitCode: 1 })).ok).toBe(false);
    expect(evaluateRun(ALL_DESIGNS, all({ 'club-archive': { exitCode: 1 } })).exitCode).toBe(1);
  });

  it('fails when a design was not executed, whether its run is empty or absent', () => {
    const empty = evaluateRun(ALL_DESIGNS, all({ 'footy-record': { exitCode: null, report: null, rendered: [], built: null, problems: ['the build exited 1'] } }));
    expect(empty.exitCode).toBe(1);
    expect(empty.verdicts[1].problems).toEqual(expect.arrayContaining(['the build exited 1', 'NOT EXECUTED: no Playwright result']));
    const absent = evaluateRun(ALL_DESIGNS, all().slice(0, 3));
    expect(absent.exitCode).toBe(1);
    expect(absent.verdicts[3]).toMatchObject({ design: 'club-archive', ok: false });
    expect(evaluateRun(ALL_DESIGNS, []).exitCode).toBe(1);
    expect(evaluateRun([], []).exitCode).toBe(1);
  });

  it('fails when the build record or the served page is of another design, or was not proved twice', () => {
    expect(evaluateDesign(clean('stats-desk', { rendered: ['stats-desk', 'classic'] })).problems).toEqual(['the server rendered classic, not stats-desk']);
    expect(evaluateDesign(clean('stats-desk', { rendered: ['stats-desk', null] })).ok).toBe(false);
    expect(evaluateDesign(clean('stats-desk', { rendered: ['stats-desk'] })).ok).toBe(false);
    expect(evaluateDesign(clean('stats-desk', { built: 'classic' })).problems).toEqual(['the build record says classic, not stats-desk']);
  });

  it('fails when one design ran fewer tests than another, and never calls a subset complete', () => {
    const fewer = evaluateRun(ALL_DESIGNS, all({ classic: { report: report([{ title: 'only here', status: 'expected' }]) } }));
    expect(fewer.exitCode).toBe(1);
    expect(fewer.verdicts[1].problems[0]).toMatch(/different set of tests from classic: 1 missing, 0 extra/);
    const subset = evaluateRun(['classic'], [clean('classic')]);
    expect(subset.exitCode).toBe(3);
    expect(subset.summary).toBe('PARTIAL: classic passed; NOT EXECUTED: footy-record, stats-desk, club-archive');
  });

  it('fails when all four designs lose the same tests: each has a floor (AFLDB-ISSUE-445)', () => {
    const short = report();
    short.suites[0].specs!.pop();
    const run = evaluateRun(ALL_DESIGNS, ALL_DESIGNS.map((d) => clean(d, { report: short })));
    expect(run.exitCode).toBe(1);
    for (const v of run.verdicts) expect(v.problems).toEqual([`${MIN_PASSED.e2e - 1} passed, fewer than the floor of ${MIN_PASSED.e2e} (MIN_PASSED)`]);
  });

  it('counts the accessibility run from its report, and a skip, a loss or a missing report in it fails the design', () => {
    const scan = (status: Status, length: number = MIN_PASSED.a11y): JsonReport => ({
      suites: [{ title: 'a11y.spec.ts', specs: Array.from({ length }, (_, i) => ({ title: `page ${i}`, tests: [{ projectName: 'a11y-desktop', status: i === 0 ? status : 'expected' }] })) }],
    });
    const good = evaluateDesign(clean('classic', { a11y: { exitCode: 0, report: scan('expected') } }));
    expect(good).toMatchObject({ ok: true, a11y: { passed: MIN_PASSED.a11y, failed: 0, flaky: 0, skipped: 0, exitCode: 0 } });
    expect(evaluateDesign(clean('classic')).a11y).toBeUndefined();
    const skipped = evaluateDesign(clean('classic', { a11y: { exitCode: 0, report: scan('skipped', MIN_PASSED.a11y + 1) } }));
    expect(skipped).toMatchObject({ ok: false, a11y: { passed: MIN_PASSED.a11y, skipped: 1 }, problems: ['accessibility: skipped or did not run: a11y-desktop › a11y.spec.ts › page 0'] });
    for (const a11y of [{ exitCode: 1, report: scan('unexpected') }, { exitCode: 0, report: scan('expected', 3) }, { exitCode: 0, report: scan('expected', 0) }, { exitCode: null, report: null }]) {
      expect(evaluateRun(ALL_DESIGNS, all({ 'stats-desk': { a11y } })).exitCode).toBe(1);
    }
  });

  it('tells a summary that cannot be written from a failed test, and names a missing browser before anything is built', async () => {
    const broken = () => { throw new Error('ENOSPC'); };
    const said: string[] = [];
    expect([0, 3, 1].map((code) => finish(code as 0 | 1 | 3, broken, (line) => said.push(line)))).toEqual([4, 4, 1]);
    expect(said[0]).toMatch(/^SUMMARY NOT WRITTEN \(ENOSPC\)/);
    expect([0, 3, 1].map((code) => finish(code as 0 | 1 | 3, () => {}, broken))).toEqual([0, 3, 1]);
    expect(await missingBrowsers(true, () => false)).toEqual(['chromium', 'firefox']);
    expect(await missingBrowsers(false, () => false)).toEqual(['chromium']);
    expect(await missingBrowsers(true, () => true)).toEqual([]);
  });

  it('a plain Playwright run fails on an undeclared skip and when nothing passed', () => {
    const passed = { id: 'desktop › a.spec.ts › x', outcome: 'expected' };
    expect(skipProblems([passed, ...BY_DESIGN_SKIPS.map((id) => ({ id, outcome: 'skipped' }))], BY_DESIGN_SKIPS)).toEqual([]);
    expect(skipProblems([passed, { id: 'desktop › a.spec.ts › y', outcome: 'skipped' }], BY_DESIGN_SKIPS)).toEqual(['skipped or did not run: desktop › a.spec.ts › y']);
    expect(skipProblems([{ id: BY_DESIGN_SKIPS[0], outcome: 'skipped' }], BY_DESIGN_SKIPS)).toEqual(['no test passed']);
    expect(skipProblems([], [])).toEqual(['no test passed']);
    expect(skipProblems([passed, { id: 'x', outcome: 'skipped' }], 'any')).toEqual([]);
    expect(skipProblems([{ id: 'x', outcome: 'skipped' }], 'any')).toEqual(['no test passed']);
    for (const config of ['admin-nav', 'nl-stress', 'telemetry-clear']) expect(readFileSync(`playwright.${config}.config.ts`, 'utf8')).toContain("['./tests/no-silent-skip-reporter.ts', { allowed: 'any' }]");
    for (const config of ['a11y', 'admin-components']) expect(readFileSync(`playwright.${config}.config.ts`, 'utf8')).toContain("['./tests/no-silent-skip-reporter.ts']");
    expect(readFileSync('tests/e2e/support/config.ts', 'utf8')).toContain("['./tests/no-silent-skip-reporter.ts', { allowed: BY_DESIGN_SKIPS }]");
  });

  it('a failed browser run keeps its evidence out of the folder that Playwright empties, a passed one does not (AFLDB-ISSUE-451)', () => {
    const top = mkdtempSync(join(tmpdir(), 'afldb-evidence-'));
    try {
      const out = join(top, 'e2e');
      mkdirSync(join(out, 'one'), { recursive: true });
      writeFileSync(join(out, 'one', 'trace.zip'), 'x');
      const keep = new KeepFailedEvidence({ now: () => new Date('2026-12-30T01:02:03.004Z') });
      keep.onBegin({ projects: [{ outputDir: out }] } as unknown as Parameters<typeof keep.onBegin>[0]);
      keep.onEnd({ status: 'passed' } as Parameters<typeof keep.onEnd>[0]);
      expect(readdirSync(top)).toEqual(['e2e']);
      keep.onEnd({ status: 'failed' } as Parameters<typeof keep.onEnd>[0]);
      expect(readFileSync(join(top, 'e2e-failed', '2026-12-30T01-02-03-004Z', 'one', 'trace.zip'), 'utf8')).toBe('x');
      for (let day = 1; day <= 6; day += 1) {
        const later = new KeepFailedEvidence({ now: () => new Date(Date.UTC(2027, 0, day)) });
        later.onBegin({ projects: [{ outputDir: out }] } as unknown as Parameters<typeof keep.onBegin>[0]);
        later.onEnd({ status: 'failed' } as Parameters<typeof keep.onEnd>[0]);
      }
      expect(readdirSync(join(top, 'e2e-failed')).map((n) => n.slice(0, 10))).toEqual(['2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06']);
    } finally { rmSync(top, { recursive: true, force: true }); }
    expect(readFileSync('tests/e2e/support/config.ts', 'utf8')).toContain("lane === 'seeded' ? [['./tests/e2e/support/stall-evidence.ts']");
  });

  it('finds left-over and busy processes from /proc, with odd names, and names only the program of a busy one', () => {
    const stat = (pid: number, name: string, ppid: number, group: number, cpu: number, start: number) => `${pid} (${name}) S ${ppid} ${group} 1 0 -1 0 0 0 0 0 ${cpu} 0 0 0 20 0 1 0 ${start} 0`;
    const files: Record<string, string> = {
      '/proc/uptime': '1000.00 0', '/proc/pressure/io': 'some avg10=61.50 avg60=70.00 avg300=1 total=1\nfull avg10=1 avg60=1 avg300=1 total=1',
      '/proc/10/stat': stat(10, 'node', 1, 10, 100, 90000), '/proc/10/cmdline': 'node\0run',
      '/proc/11/stat': stat(11, 'headless) (shell', 10, 10, 200, 90000), '/proc/11/cmdline': '/x/headless_shell\0--type=renderer',
      '/proc/12/stat': stat(12, 'chrome', 1, 12, 80000, 10000), '/proc/12/cmdline': '/x/chrome\0--token=private',
      '/proc/13/stat': stat(13, 'chrome', 10, 10, 0, 90000), '/proc/13/cmdline': '',
    };
    const read = (p: string) => files[p] ?? null;
    const find = (pattern: RegExp, where?: Parameters<typeof processes>[1]) => processes(pattern, where, read, () => ['10', '11', '12', '13', 'self']);
    expect(find(/chrom|headless_shell/, { under: 10 }).map((p) => [p.pid, p.cpuSeconds, p.ageSeconds])).toEqual([[11, 2, 100]]);
    expect(find(/chrom|headless_shell/, { notUnder: 10 }).map((p) => p.pid)).toEqual([12]);
    expect(find(/./, { inGroup: 10 }).map((p) => p.pid)).toEqual([10, 11]);
    expect(busyProcesses({}, find)).toEqual([{ pid: 12, name: 'chrome', ageSeconds: 900, cpuSeconds: 800 }]);
    expect(pressure('io', read)).toEqual({ avg10: 61.5, avg60: 70 });
    expect(pressure('io', () => null)).toBeNull();
    expect(startTicks(12, read)).toBe('10000');
    expect(startTicks(99, read)).toBeNull();
  });

  it('refuses unknown arguments and designs', () => {
    expect(parseOptions([])).toMatchObject({ designs: [...ALL_DESIGNS], withA11y: false });
    expect(parseOptions(['--designs', 'club-archive,classic', '--port', '3140']).designs).toEqual(['classic', 'club-archive']);
    for (const argv of [['--designs', 'retro'], ['--designs'], ['--port', '80'], ['--skip']]) expect(() => parseOptions(argv)).toThrow();
  });

  it('reads the design from the page, refusing an ambiguous page and any design but the one asked for', () => {
    for (const design of ALL_DESIGNS) {
      // The same answers as the release tool's witness, which Playwright cannot import.
      const response = { status: 200, type: 'text/html', body: page(design) };
      expect(servingDesignOf(response).design).toBe(design);
      expect(witnessDesign(page(design), null, '/')).toBe(design);
      for (const asked of ALL_DESIGNS) {
        expect(designWitness(response, { expect: asked }).ok).toBe(asked === design);
        if (asked === design) expect(witnessDesign(page(design), asked, '/')).toBe(design);
        else expect(() => witnessDesign(page(design), asked, '/')).toThrow(`renders the ${design} design, not ${asked}`);
      }
    }
    for (const body of ['<html></html>', '<div data-site-design="retro"></div>', '<html data-site-layout="full"></html>', '<b class="site-header"></b>']) {
      expect(servingDesignOf({ status: 200, type: 'text/html', body }).design).toBeNull();
      expect(() => witnessDesign(body, null, '/')).toThrow(/Cannot tell which site design/);
    }
    expect(() => witnessDesign(page('stats-desk') + page('footy-record'), null, '/')).toThrow(/"stats-desk", "footy-record"/);
    expect(parseDesign(undefined)).toBeNull();
    expect(parseDesign('stats-desk')).toBe('stats-desk');
    expect(() => parseDesign('Classic')).toThrow(/AFLDB_E2E_DESIGN must be one of/);
  });
});
