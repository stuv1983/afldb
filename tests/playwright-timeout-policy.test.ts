import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { verifyClaim } from '@/lib/auth/tokens';

import a11yConfig, { a11yBaseURL } from '../playwright.a11y.config';
import adminComponentsConfig from '../playwright.admin-components.config';
import adminNavConfig from '../playwright.admin-nav.config';
import ordinaryConfig from '../playwright.config';
import nlStressConfig from '../playwright.nl-stress.config';
import { betaClaimFromEnvFile } from './e2e/support/global-setup';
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
    // The axe scan keeps its two projects; the Firefox project runs only the long-page check (AFLDB-ISSUE-435), and
    // the search-fields project only the field contrast check (AFLDB-ISSUE-441).
    expect(a11yConfig.projects?.map((p) => p.testMatch)).toEqual(['a11y.spec.ts', 'a11y.spec.ts', 'long-page.spec.ts', 'search-fields.spec.ts']);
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
