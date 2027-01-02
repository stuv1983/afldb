import { defineConfig, devices } from '@playwright/test';

import { markTestRun } from './tests/test-run';

markTestRun(process.env);

/**
 * Permanent account deletion in a browser (AFLDB-ISSUE-452). Separate from `npm run test:e2e` because it deletes
 * accounts: it runs only under `tools/v2/isolated-pg.ts run <copy> --`, on loopback, against accounts it makes itself.
 *
 *   AFLDB_E2E_BASE_URL       a server on loopback reading the same isolated database, with the beta gate off
 *   AFLDB_E2E_EVIDENCE_DIR   optional: where the screenshots go
 */
const base = new URL(process.env.AFLDB_E2E_BASE_URL ?? 'http://unset.invalid');
if (!['127.0.0.1', 'localhost'].includes(base.hostname)
    || process.env.AFLDB_V2_ISOLATED_PG !== '1'
    || !/^\/afldb_v2_[a-z0-9_]+_test$/.test(new URL(process.env.AFLDB_TEST_DATABASE_URL ?? 'postgres://x/none').pathname)) {
  throw new Error('This suite deletes accounts. Run it under tools/v2/isolated-pg.ts on an afldb_v2_*_test database, '
    + 'with AFLDB_E2E_BASE_URL naming a loopback server that reads the same database.');
}

export default defineConfig({
  testDir: './tests/admin-account-deletion',
  outputDir: './test-results/account-deletion',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 20_000 },
  reporter: [['list'], ['./tests/no-silent-skip-reporter.ts', { allowed: [] }]],
  use: { ...devices['Desktop Chrome'], baseURL: base.origin, trace: 'off', video: 'off' },
});
