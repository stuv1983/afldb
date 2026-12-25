import { expect, test } from '@playwright/test';

/**
 * The longest public page stays usable in Firefox (AFLDB-ISSUE-435). With design rules that ask a table about its rows
 * with `:has(tbody ...)`, a club page of 2,000 rows took 65 to 89 s at 390 px, against 2 to 6 s without them. That Firefox
 * re-reads the whole table as it parses rows is inferred from the measurements.
 *
 * Host load can decide the result. The whole test normally takes 3.7 to 5.4 s; with 48 busy loops on a 24-core host it
 * passed, but in 25 to 29 s, near the 30 s navigation limit. On an overloaded host a failure may be false: run it again
 * on a quiet one. The structural half of the check, which no load affects, is in tests/site-design.test.ts.
 */
const CLUB = process.env.AFLDB_A11Y_LONG_CLUB ?? 'carlton';
const LOAD_LIMIT_MS = 30_000;

test(`the ${CLUB} club page loads within ${LOAD_LIMIT_MS / 1000} s`, async ({ page, baseURL }) => {
  await page.route('**/api/health-event', (route) => route.abort());
  await page.context().addCookies([{ name: 'afldb_consent', value: 'declined', url: baseURL! }]);
  const path = `/clubs/${CLUB}`;
  // Render once first, so a cold server or database is not counted.
  expect((await page.request.get(path)).status(), path).toBe(200);
  const response = await page.goto(path, { waitUntil: 'load', timeout: LOAD_LIMIT_MS });
  expect(response?.status(), path).toBe(200);
  expect(await page.locator('tr').count(), 'a long page needs a populated database').toBeGreaterThan(1000);
});
