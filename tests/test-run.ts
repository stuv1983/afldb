/**
 * AFLDB-ISSUE-445: the one switch between test runs and the channels that reach a person.
 *
 * A test run calls `markTestRun` before anything else: vitest in tests/setup.ts, every Playwright config, the runners in
 * tools/dev and `tools/v2/isolated-pg.ts run`. It does two things, and children inherit both:
 *   1. it removes the settings that name a real channel, so a test that forgets its stand-in has nothing to send to. A test that
 *      wants an alarm command sets its own afterwards;
 *   2. it sets AFLDB_TEST_RUN. The programs with a channel of their own, or one given as an argument, refuse while it is set:
 *      src/lib/email/send.ts (except a relay in `.invalid`, which cannot exist), tools/maintenance/archive/ (afldb_archive.py and the
 *      two watch scripts) and tools/maintenance/archive-workstation/.
 *
 * In production the mark cannot hide an alarm: nothing under deploy/ sets it (tests/test-run.test.ts), and a refusal counts as a
 * FAILED delivery, with its own exit code and message. docs/testing.md section 14.
 */
export const TEST_RUN_ENV = 'AFLDB_TEST_RUN';

export const REAL_CHANNEL_ENV: readonly string[] = [
  'AFLDB_ALARM_CMD', 'AFLDB_FAILURE_TRANSPORT',
  'AFLDB_SMTP_HOST', 'AFLDB_SMTP_PORT', 'AFLDB_SMTP_SECURE', 'AFLDB_SMTP_USER', 'AFLDB_SMTP_PASSWORD', 'AFLDB_SMTP_FROM',
];

export function markTestRun<T extends Record<string, string | undefined>>(env: T): T {
  for (const name of REAL_CHANNEL_ENV) delete env[name];
  (env as Record<string, string | undefined>)[TEST_RUN_ENV] = '1';
  return env;
}
