import { defineConfig, devices } from '@playwright/test';

import { isLoopbackUrl } from './tests/e2e/support/lane';
import { markTestRun } from './tests/test-run';

markTestRun(process.env);

/**
 * Automated accessibility (axe-core) over representative public routes and the admin sign-in page
 * (AFLDB-ISSUE-406 follow-on, owner instruction 23 Dec 2026 (b) section 6). A SEPARATE config from
 * playwright.config.ts on purpose: the spec lives in tests/a11y/, outside the E2E suite's testDir, so neither
 * suite changes the other's file list, projects or server.
 *
 *   AFLDB_E2E_BASE_URL         the build under test (the same variable playwright.config.ts reads); loopback only, any
 *                              other host is refused. Unset: start `node .next/standalone/server.js` on
 *                              127.0.0.1:3100, as the E2E suite does.
 *   AFLDB_E2E_LOOPBACK_ONLY=1  every request to a host other than localhost / 127.0.0.1 fails (black-hole proxy),
 *                              so an isolated run cannot reach DEV, production or the internet.
 *   AFLDB_A11Y_EVIDENCE_DIR    where the spec writes one JSON result per route x theme x viewport (optional).
 *   AFLDB_A11Y_SEASON          the season the season, fixtures and match routes use (default 2025).
 *   AFLDB_A11Y_CLUB            the club slug for the club route (default footscray).
 *   AFLDB_A11Y_LONG_CLUB       the club slug of the Firefox long-page check (default carlton).
 *
 * The design under test is whatever the build serves (`AFLDB_SITE_DESIGN` is a build input); the spec records it
 * from the page. Run it once per design build to cover all four designs.
 */
/**
 * The base URL, loopback only (review RA-05, cycle 23 Dec 2026 (b)): the spec issues a search (`/search?q=`, which
 * writes nl_search_log), so it must never run against DEV or production. DEV through an SSH tunnel is still loopback;
 * an isolated build is the intended target.
 */
export function a11yBaseURL(env: Readonly<Record<string, string | undefined>>): string {
  const baseURL = env.AFLDB_E2E_BASE_URL ?? 'http://127.0.0.1:3100';
  if (!isLoopbackUrl(baseURL)) {
    throw new Error(`playwright.a11y.config.ts runs only against a loopback build (http://127.0.0.1:<port>); got ${baseURL}.`);
  }
  return baseURL;
}

const baseURL = a11yBaseURL(process.env);

const proxy = process.env.AFLDB_E2E_LOOPBACK_ONLY === '1'
  ? { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' }
  : undefined;

export default defineConfig({
  testDir: './tests/a11y',
  outputDir: './test-results/a11y', // Playwright empties it at every start; the default would empty all of test-results
  fullyParallel: true,
  workers: 2,
  retries: 0,
  reporter: [['list'], ['./tests/no-silent-skip-reporter.ts']],
  timeout: 90_000,
  expect: { timeout: 5_000 },
  globalTimeout: 30 * 60_000,
  use: {
    baseURL,
    actionTimeout: 15_000,
    navigationTimeout: 45_000,
    trace: 'off',
    screenshot: 'off',
    proxy,
  },
  projects: [
    { name: 'a11y-desktop', testMatch: ['a11y.spec.ts', 'suggestion-outline.spec.ts'], use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    // Chromium at the 390 px phone width the ISSUE-406 measurements use (the fixed tab bar is shown at 640 px and below).
    { name: 'a11y-mobile', testMatch: ['a11y.spec.ts', 'suggestion-outline.spec.ts'], use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, isMobile: false } },
    // The longest public page opens in Firefox (AFLDB-ISSUE-435); needs `npx playwright install firefox`.
    { name: 'long-page-firefox', testMatch: 'long-page.spec.ts', use: { ...devices['Desktop Firefox'], viewport: { width: 390, height: 844 } } },
    // Fields, suggestions and text in every site theme, light and dark, at three widths (AFLDB-ISSUE-441); 2x so glyph pixels are solid.
    { name: 'search-fields', testMatch: 'search-fields.spec.ts', use: { ...devices['Desktop Chrome'], deviceScaleFactor: 2 } },
  ],
  webServer: process.env.AFLDB_E2E_BASE_URL ? undefined : {
    command: 'node .next/standalone/server.js',
    url: 'http://127.0.0.1:3100/api/health',
    env: { ...process.env, HOSTNAME: '127.0.0.1', PORT: '3100' },
    reuseExistingServer: false,
    timeout: 60_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
