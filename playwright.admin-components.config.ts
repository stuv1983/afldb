import { defineConfig, devices } from '@playwright/test';

import { markTestRun } from './tests/test-run';

markTestRun(process.env);

/**
 * Admin client components on a blank page (AFLDB-ISSUE-406): keyboard focus and announcements, by behaviour. Needs the
 * browsers only: no app, server, database or session. Server actions are stubs (tests/admin-components/bundle.ts).
 */
export default defineConfig({
  testDir: './tests/admin-components',
  outputDir: './test-results/admin-components', // Playwright empties it at every start; the default would empty all of test-results
  timeout: 30_000,
  globalTimeout: 10 * 60_000,
  expect: { timeout: 5_000 },
  use: { actionTimeout: 10_000, navigationTimeout: 15_000 },
  retries: 0,
  forbidOnly: true,
  reporter: [['list'], ['./tests/no-silent-skip-reporter.ts']],
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  ],
});
