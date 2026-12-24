import { expect, test } from '@playwright/test';

/**
 * The longest public page stays usable in Firefox (AFLDB-ISSUE-435). A design rule that asks a table about its rows with
 * `:has(tbody ...)` makes Firefox re-read the whole table for each row it parses: a club page of 2,000 rows took 72 to
 * 89 s, against 2 to 4 s without such rules. The limit is far from both, so host load does not decide the result. The
 * structural half of the check is in tests/site-design.test.ts.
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
