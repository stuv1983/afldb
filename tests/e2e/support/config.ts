import { defineConfig, devices, type PlaywrightTestConfig } from '@playwright/test';

import { markTestRun } from '../../test-run';
import { BY_DESIGN_SKIPS, laneGrepInvert, type LaneSettings } from './lane';
import { storageStatePath } from './state';

/**
 * The one Playwright configuration the three E2E lanes share (tests/e2e/support/lane.ts). Only the base URL,
 * the tagged-test selection and whether a server is started differ by lane; the timeout policy is the
 * ordinary deterministic E2E policy pinned by tests/playwright-timeout-policy.test.ts (AFLDB-ISSUE-088).
 *
 * E2E runs against a production build, not `next dev`: a feature that only works in development is not
 * deployment-ready.
 */
export function e2eConfig(settings: LaneSettings): PlaywrightTestConfig {
  markTestRun(process.env);
  const { lane, baseURL, startServer } = settings;
  return defineConfig({
    // Relative paths resolve against the lane config file at the repository root, not this module.
    testDir: './tests/e2e',
    // Playwright empties it at every start: the default, test-results itself, would take the kept evidence of other runs with it.
    outputDir: './test-results/e2e',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    reporter: [[process.env.CI ? 'line' : 'list'], ['./tests/no-silent-skip-reporter.ts', { allowed: BY_DESIGN_SKIPS }],
      // Seeded lane only: the others keep no traces, and what their failures leave must not pile up.
      ...(lane === 'seeded' ? [['./tests/e2e/support/stall-evidence.ts'] as [string]] : [])],
    timeout: 30_000,
    expect: { timeout: 5_000 },
    globalTimeout: 30 * 60_000,
    // Read by global-setup.ts, which resolves the lane's fixtures and writes its browser state.
    metadata: { lane },
    globalSetup: './tests/e2e/support/global-setup.ts',
    grepInvert: laneGrepInvert(lane),

    use: {
      baseURL,
      actionTimeout: 10_000,
      navigationTimeout: 30_000,
      // Off outside the seeded lane: a DEV smoke trace would hold the beta claim cookie.
      trace: lane === 'seeded' ? 'retain-on-failure' : 'off',
      screenshot: 'only-on-failure',
      storageState: storageStatePath(lane),
    },

    projects: [
      { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
      { name: 'mobile', use: { ...devices['Pixel 7'] } },
    ],

    /**
     * Start the server rather than testing whatever happens to be on 3100.
     *
     * Without this the suite silently ran against a stale process still
     * bound to the port, reporting failures for code that had already been
     * fixed. `reuseExistingServer: false` makes a leftover server an
     * immediate, loud EADDRINUSE instead of a misleading test result —
     * clear it with `fuser -k 3100/tcp`.
     *
     * Only the seeded lane without AFLDB_E2E_BASE_URL starts one.
     */
    webServer: startServer ? {
      command: 'node .next/standalone/server.js',
      url: 'http://127.0.0.1:3100/api/health',
      env: {
        ...process.env,
        HOSTNAME: '127.0.0.1',
        PORT: '3100',
      },
      reuseExistingServer: false,
      timeout: 60_000,
      stdout: 'ignore',
      stderr: 'pipe',
    } : undefined,
  });
}
