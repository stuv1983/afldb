/**
 * The `/admin/fixtures/revalidate` route's path allowlist (AFLDB-ISSUE-411; the route home AFLDB-ISSUE-162 §22/D-7
 * reserved in `submit-helper.ts`), extracted for direct unit testing (`tests/public-fixtures.test.ts`).
 *
 * One shape only: a season's fixture page, `/seasons/<yyyy>/fixtures`. Anchored, digits only: no traversal, scheme,
 * host or query string, and no pattern. The club pages' upcoming-fixture panels are refreshed by the route itself
 * from a fixed literal (never caller input), and the season fan-out (`src/lib/admin/fixture-season-fanout.ts`)
 * refreshes every worker.
 */

const SEASON_FIXTURES_PATH = /^\/seasons\/\d{4}\/fixtures$/;

export function isAllowedRevalidatePath(path: string): boolean {
  return SEASON_FIXTURES_PATH.test(path);
}
