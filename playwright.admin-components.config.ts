import { defineConfig, devices } from '@playwright/test';

/**
 * Admin client components on a blank page (AFLDB-ISSUE-406): keyboard focus and announcements, by behaviour. Needs the
 * browsers only: no app, server, database or session. Server actions are stubs (tests/admin-components/bundle.ts).
 */
export default defineConfig({
  testDir: './tests/admin-components',
  retries: 0,
  forbidOnly: true,
  reporter: [['list']],
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  ],
});
