/**
 * The three browser-test lanes (owner instruction 23 Dec 2026 (b) section 5).
 *
 *   seeded       The supported suite. A production build served on loopback from a disposable copy of the
 *                seeded base (docs/testing.md section 4), with the E2E seed applied (`npm run e2e:seed`).
 *                Identities and counts come from that database through a read-only session, so the suite
 *                never depends on one base's id numbering. `playwright.config.ts`.
 *   dev-smoke    Read-only checks against DEV on loopback (on-host, or through an SSH tunnel), with a
 *                short-lived beta claim and analytics consent declined. No admin sign-in, no test that makes
 *                the server write. Identities come from the public autocomplete API. `playwright.dev-smoke.config.ts`.
 *   prod-parity  Read-only production parity, for FUTURE authorised execution only. It pins the historic
 *                production identities and counts the other lanes cannot assert. It refuses to load unless
 *                AFLDB_E2E_PRODUCTION_PARITY=read-only AND an https production base URL are both given.
 *                `playwright.prod-parity.config.ts`.
 *
 * Pure: no I/O. The refusals are unit-tested in tests/playwright-timeout-policy.test.ts.
 */

import { checkIsolatedTestDsn, type IsolatedTargetFinding } from '@afldb/domain';

export const E2E_LANES = ['seeded', 'dev-smoke', 'prod-parity'] as const;
export type E2eLane = typeof E2E_LANES[number];

/** The value the production parity lane requires, spelled out so a stray `=1` does not unlock it. */
export const PRODUCTION_PARITY_FLAG_VALUE = 'read-only';

/** Tags (Playwright `tag`) that route a test to, or away from, a lane. */
export const TAGS = {
  /** Needs the seeded database: an oracle count, a seeded state or the E2E seed. Seeded lane only. */
  seededOnly: '@seeded-only',
  /** Asserts a pinned historic production value. Production parity lane only. */
  parity: '@parity',
  /** Makes the server write (for example /search logs every answer). Never against DEV or production. */
  writes: '@writes',
} as const;

const DEFAULT_SEEDED_BASE_URL = 'http://127.0.0.1:3100';

/** The environment a lane reads: `process.env`, or a plain record in the unit tests. */
export type E2eEnv = Readonly<Record<string, string | undefined>>;

export function isLoopbackUrl(raw: string): boolean {
  let url: URL;
  try { url = new URL(raw); } catch { return false; }
  return url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
}

function isPrivateHost(hostname: string): boolean {
  return hostname === 'localhost'
    || /^127\./.test(hostname)
    || /^10\./.test(hostname)
    || /^192\.168\./.test(hostname)
    || /^172\.(1[6-9]|2\d|3[01])\./.test(hostname)
    || hostname.startsWith('[');
}

export function parseLane(raw: string | undefined): E2eLane {
  const lane = raw?.trim() || 'seeded';
  if (!(E2E_LANES as readonly string[]).includes(lane)) {
    throw new Error(`AFLDB_E2E_LANE must be one of ${E2E_LANES.join(', ')}; got "${lane}".`);
  }
  return lane as E2eLane;
}

export type LaneSettings = {
  lane: E2eLane;
  baseURL: string;
  /** Only the seeded lane may start its own server (`node .next/standalone/server.js` on 3100). */
  startServer: boolean;
};

/**
 * The seeded lane: loopback only. With no base URL the config starts the standalone build on 3100.
 */
export function seededLane(env: E2eEnv): LaneSettings {
  const given = env.AFLDB_E2E_BASE_URL;
  const baseURL = given ?? DEFAULT_SEEDED_BASE_URL;
  if (!isLoopbackUrl(baseURL)) {
    throw new Error(
      `The seeded E2E lane runs only against a loopback build (http://127.0.0.1:<port>); got ${baseURL}. `
      + 'Use playwright.dev-smoke.config.ts for DEV and playwright.prod-parity.config.ts for production parity.',
    );
  }
  return { lane: 'seeded', baseURL, startServer: given === undefined };
}

/**
 * DEV smoke: an explicit loopback base URL (DEV's 127.0.0.1:3100 on the host, or a local SSH tunnel to it).
 */
export function devSmokeLane(env: E2eEnv): LaneSettings {
  const baseURL = env.AFLDB_E2E_BASE_URL;
  if (!baseURL || !isLoopbackUrl(baseURL)) {
    throw new Error(
      'The DEV smoke lane needs AFLDB_E2E_BASE_URL set to DEV on loopback (on the DEV host, or an SSH tunnel: '
      + `http://127.0.0.1:<port>); got ${baseURL ?? 'nothing'}.`,
    );
  }
  if (env.AFLDB_E2E_PRODUCTION_PARITY) {
    throw new Error('AFLDB_E2E_PRODUCTION_PARITY is set: refusing to run the DEV smoke lane with the production flag present.');
  }
  return { lane: 'dev-smoke', baseURL, startServer: false };
}

/**
 * Production parity: refuses unless BOTH the explicit flag and an https production base URL are given.
 */
export function productionParityLane(env: E2eEnv): LaneSettings {
  const flag = env.AFLDB_E2E_PRODUCTION_PARITY;
  const baseURL = env.AFLDB_E2E_BASE_URL;
  if (flag !== PRODUCTION_PARITY_FLAG_VALUE) {
    throw new Error(
      'REFUSED: the production parity lane runs only with AFLDB_E2E_PRODUCTION_PARITY='
      + `${PRODUCTION_PARITY_FLAG_VALUE} (an explicit, authorised, read-only production check). Nothing was run.`,
    );
  }
  let url: URL | null = null;
  try { url = baseURL ? new URL(baseURL) : null; } catch { url = null; }
  if (!url || url.protocol !== 'https:' || isPrivateHost(url.hostname)) {
    throw new Error(
      'REFUSED: the production parity lane needs AFLDB_E2E_BASE_URL set to the https production origin; '
      + `got ${baseURL ?? 'nothing'}. Nothing was run.`,
    );
  }
  if (env.AFLDB_TEST_DATABASE_URL) {
    throw new Error('REFUSED: AFLDB_TEST_DATABASE_URL is set; the production parity lane never holds a database connection.');
  }
  return { lane: 'prod-parity', baseURL: url.origin, startServer: false };
}

export function laneSettings(lane: E2eLane, env: E2eEnv): LaneSettings {
  if (lane === 'seeded') return seededLane(env);
  if (lane === 'dev-smoke') return devSmokeLane(env);
  return productionParityLane(env);
}

/** Which tagged tests a lane excludes (Playwright `grepInvert`). */
export function laneGrepInvert(lane: E2eLane): RegExp {
  if (lane === 'seeded') return new RegExp(TAGS.parity);
  if (lane === 'dev-smoke') return new RegExp(`${TAGS.parity}|${TAGS.seededOnly}|${TAGS.writes}`);
  return new RegExp(`${TAGS.seededOnly}|${TAGS.writes}`);
}

/**
 * The database name in a connection string, for the seeded lane's guard. Integration databases must end in
 * `_test` (tests/integration/guard.ts); the shared `afldb_test` is refused because the E2E seed writes a site
 * setting and the seeded lane needs the seeded base, which a shared database is not guaranteed to be.
 */
/**
 * The seeded base a lane's copy is made from (`afldb_v2_<label>base_test`, docs/testing.md section 10) is never
 * written: the E2E seed writes a site setting and the server under test writes search logs, so both go to a copy.
 */
export const SEEDED_BASE_NAME_PATTERN = /base_test$/;

/**
 * The first half of the seeded lane's isolated-target proof (the DSN, before any connection), for the E2E seed
 * (a writer) and for global setup (whose database the server under test also writes). Same standard as
 * tests/integration/guard.ts: run under tools/v2/isolated-pg.ts (AFLDB_V2_ISOLATED_PG=1), an `afldb_v2_*_test`
 * database on loopback at the isolated cluster's port, no libpq redirection; and never the seeded base itself.
 * The second half (cluster name, marker comment, current database) is checked on the connection
 * (tests/e2e/support/target.ts). Findings name checks only, never a host, role or password.
 */
export function seededTargetFindings(env: E2eEnv): IsolatedTargetFinding[] {
  const name = seededDatabaseName(env.AFLDB_TEST_DATABASE_URL);
  const findings: IsolatedTargetFinding[] = [];
  if (env.AFLDB_V2_ISOLATED_PG !== '1') {
    findings.push({ check: 'runner', detail: 'not run under tools/v2/isolated-pg.ts run (AFLDB_V2_ISOLATED_PG=1)' });
  }
  findings.push(...checkIsolatedTestDsn(env.AFLDB_TEST_DATABASE_URL!, Number(env.AFLDB_V2_ISOLATED_PORT)));
  if (SEEDED_BASE_NAME_PATTERN.test(name)) {
    findings.push({ check: 'seeded_base', detail: `${name} is a seeded base; use a disposable copy (IR create-db <copy> --template ${name})` });
  }
  return findings;
}

/** Throws, naming every failed check, when {@link seededTargetFindings} finds anything. */
export function assertSeededTarget(env: E2eEnv, purpose: string): string {
  const findings = seededTargetFindings(env);
  if (findings.length > 0) {
    throw new Error(`${purpose} refused: ${findings.map((f) => `${f.check} (${f.detail})`).join('; ')}.`);
  }
  return seededDatabaseName(env.AFLDB_TEST_DATABASE_URL);
}

/* ------------------------------------------------------------------------------ read-only lanes, enforced */

/** The lanes that must never make the server write. The seeded lane writes only to its own disposable copy. */
export function laneIsReadOnly(lane: E2eLane): boolean {
  return lane !== 'seeded';
}

export type ReadOnlyVerdict = {
  /** Abort the request. */
  block: boolean;
  /** Also fail the test: the test (or the page under it) attempted a write. False for framework prefetches. */
  violation: boolean;
  reason: string;
};

/**
 * The routing rule the read-only lanes enforce on every browser request (tests/e2e/support/test.ts):
 *
 *   - `/api/health-event` (the client health beacon inserts into app_health_events) is aborted and is a violation:
 *     it fires only on a client error, which is itself a finding;
 *   - any method other than GET and HEAD (form posts, server actions, beacons) is aborted and is a violation;
 *   - a `/search` answer (`?q=`: every answer is logged to nl_search_log) is aborted; it is a violation unless it
 *     is a Next router PREFETCH (`Next-Router-Prefetch: 1`), which a link on the page issues by itself and which
 *     aborting is enough to make harmless.
 *
 * Returns null for a request that may proceed.
 */
export function readOnlyVerdict(method: string, rawUrl: string, headers: Readonly<Record<string, string>> = {}): ReadOnlyVerdict | null {
  const verb = method.toUpperCase();
  let url: URL;
  try { url = new URL(rawUrl); } catch { return null; }
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (path === '/api/health-event') {
    return { block: true, violation: true, reason: `${verb} /api/health-event (a client error reported itself)` };
  }
  if (verb !== 'GET' && verb !== 'HEAD') {
    return { block: true, violation: true, reason: `${verb} ${path} (a write-capable request)` };
  }
  if (path === '/search' && url.searchParams.has('q')) {
    const prefetch = headers['next-router-prefetch'] === '1';
    return {
      block: true,
      violation: !prefetch,
      reason: `${prefetch ? 'prefetch of ' : ''}/search?q= (every answer is logged to nl_search_log)`,
    };
  }
  return null;
}

export function seededDatabaseName(dsn: string | undefined): string {
  if (!dsn) {
    throw new Error(
      'The seeded E2E lane needs AFLDB_TEST_DATABASE_URL: run it under `tools/v2/isolated-pg.ts run <copy-of-seeded-base> --` '
      + '(docs/testing.md section 10), the same database the server under test reads.',
    );
  }
  let name: string;
  try { name = decodeURIComponent(new URL(dsn).pathname.replace(/^\//, '')); } catch {
    throw new Error('AFLDB_TEST_DATABASE_URL is not a URL.');
  }
  if (!name.endsWith('_test')) throw new Error(`Refusing database "${name}": the seeded E2E lane needs a *_test database.`);
  if (name === 'afldb_test') throw new Error('Refusing the shared afldb_test: use a disposable copy of the seeded base.');
  return name;
}

/** The only skips a run may have, in every lane and design (docs/testing.md section 10, "Skips"). */
export const BY_DESIGN_SKIPS: readonly string[] = [
  'desktop › journeys.spec.ts › statistical tables stay usable on mobile',
  'desktop › journeys.spec.ts › the comparison stays inside the viewport on mobile',
  'mobile › journeys.spec.ts › the comparison controls are labelled and keyboard-operable',
];
