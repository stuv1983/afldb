import { defineConfig, devices } from '@playwright/test';

import { markTestRun } from './tests/test-run';

markTestRun(process.env);

/**
 * Admin/Super Admin navigation diagnostic — a SEPARATE harness from the
 * 12k NL sweep (playwright.nl-stress.config.ts), deliberately: this is a
 * timing instrument, not a load generator. One worker, sequential
 * clicks, because the symptom under investigation is interactive
 * ("I clicked a nav link and nothing seemed to happen"), and parallel
 * load would confound the per-click timings it exists to capture.
 *
 *   AFLDB_E2E_BASE_URL            deployment under test (default: dev)
 *   AFLDB_E2E_ADMIN_EMAIL         admin account email
 *   AFLDB_E2E_ADMIN_PASSWORD      admin account password
 *   AFLDB_E2E_ADMIN_TOTP_SECRET   base32 TOTP secret for that account
 *
 * AFLDB-ISSUE-388 (site designs) adds five projects on top of the two
 * above, used only by the preview and capture specs:
 *
 *   site-design-preview   tests/admin-nav/site-design-preview.spec.ts
 *   capture-1440 / -834 / -390
 *                         tests/admin-nav/site-design-capture.spec.ts
 *   site-design-signout   the `@signout` test of the preview spec; it
 *                         destroys the shared admin session, so it depends
 *                         on every other new project and runs last
 *
 *   site-design-save      tests/admin-nav/site-design-save.spec.ts
 *                         (AFLDB-ISSUE-417). WRITES the database: present
 *                         only with AFLDB_E2E_ALLOW_DESIGN_SAVE=1, and only
 *                         for a loopback build on an isolated database
 *
 *   AFLDB_E2E_LOOPBACK_ONLY=1     every project is given a black-hole proxy
 *                                 so a request to any host other than
 *                                 localhost / 127.0.0.1 fails. (Playwright
 *                                 1.62 proxies loopback too unless the
 *                                 bypass names it, hence the explicit
 *                                 bypass.) The specs add a second,
 *                                 route-level guard that counts aborts.
 *   AFLDB_E2E_EVIDENCE_DIR        where the specs write evidence JSON/PNG
 *   AFLDB_E2E_SESSION_SECRET      signs the beta cookie and the forged
 *                                 preview claims (never printed)
 *   AFLDB_E2E_CAPTURE_ROUTES      JSON route list for the capture specs
 *   AFLDB_E2E_CAPTURE_BANNER=1    also run the "banner on" capture pass
 *   AFLDB_E2E_BUILD_ID, AFLDB_E2E_AFLDB_ENV, AFLDB_E2E_BETA_EPOCH
 *                                 recorded in / used by the evidence
 */
const baseURL = process.env.AFLDB_E2E_BASE_URL ?? 'http://10.0.40.100:8090';

const ADMIN_STATE = 'tests/admin-nav/.auth/state.json';

// Black-hole proxy: port 9 (discard) on loopback never accepts a proxied
// request. The bypass list names loopback so the app under test is reached
// directly; everything else is sent to the dead proxy and fails.
const proxy = process.env.AFLDB_E2E_LOOPBACK_ONLY === '1'
  ? { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' }
  : undefined;

// AFLDB_E2E_RUN_TAG: every request carries `x-afldb-run-tag`, so a /search
// render the run causes is logged as synthetic (nl_search_log.run_tag,
// migration 051; honoured only by a server started with AFLDB_NL_RUN_TAG=accept).
// The specs' own contexts read the same value through `use.extraHTTPHeaders`.
const extraHTTPHeaders = process.env.AFLDB_E2E_RUN_TAG
  ? { 'x-afldb-run-tag': process.env.AFLDB_E2E_RUN_TAG }
  : undefined;

/** A capture project: one viewport, desktop UA, device scale factor 1. */
function captureProject(width: number, height: number) {
  return {
    name: `capture-${width}`,
    testMatch: /site-design-capture\.spec\.ts/,
    dependencies: ['setup'],
    use: {
      ...devices['Desktop Chrome'],
      viewport: { width, height },
      deviceScaleFactor: 1,
      storageState: ADMIN_STATE,
    },
  };
}

export default defineConfig({
  testDir: './tests/admin-nav',
  outputDir: './test-results/admin-nav', // Playwright empties it at every start; the default would empty all of test-results
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 15 * 60_000,
  expect: { timeout: 5_000 },
  globalTimeout: 60 * 60_000,
  reporter: [['list'], ['./tests/no-silent-skip-reporter.ts', { allowed: 'any' }]],
  use: {
    baseURL,
    actionTimeout: 60_000,
    navigationTimeout: 60_000,
    trace: 'off',
    screenshot: 'off',
    video: 'off',
    proxy,
    extraHTTPHeaders,
  },
  projects: [
    {
      name: 'setup',
      testMatch: /auth\.setup\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'admin-nav',
      testMatch: /admin-nav\.spec\.ts/,
      dependencies: ['setup'],
      use: {
        ...devices['Desktop Chrome'],
        storageState: ADMIN_STATE,
      },
    },
    {
      name: 'site-design-preview',
      testMatch: /site-design-preview\.spec\.ts/,
      grepInvert: /@signout/,
      dependencies: ['setup'],
      use: {
        ...devices['Desktop Chrome'],
        storageState: ADMIN_STATE,
      },
    },
    captureProject(1440, 900),
    captureProject(834, 1112),
    captureProject(390, 844),
    // AFLDB-ISSUE-417: WRITES the database (design and settings saves), so it exists only when explicitly enabled,
    // and the spec itself refuses anything but a loopback build on an isolated `afldb_v2_*_test` database.
    ...(process.env.AFLDB_E2E_ALLOW_DESIGN_SAVE === '1'
      ? [{
          name: 'site-design-save',
          testMatch: /site-design-save\.spec\.ts/,
          dependencies: ['setup'],
          use: { ...devices['Desktop Chrome'], storageState: ADMIN_STATE },
        }]
      : []),
    {
      // Ends the shared admin session, so it must run after everything else
      // that signs in with it (plan 5.2).
      name: 'site-design-signout',
      testMatch: /site-design-preview\.spec\.ts/,
      grep: /@signout/,
      dependencies: [
        'site-design-preview',
        'capture-1440',
        'capture-834',
        'capture-390',
        // Only present with the opt-in flag (AFLDB-ISSUE-417 review A-L5).
        ...(process.env.AFLDB_E2E_ALLOW_DESIGN_SAVE === '1' ? ['site-design-save'] : []),
      ],
      use: {
        ...devices['Desktop Chrome'],
        storageState: ADMIN_STATE,
      },
    },
  ],
});
