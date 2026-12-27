import { expect, test, type Locator } from './support/test';

import { completeSeason, count, formatCount, inProgressSeason, matchId, player } from './support/fixtures';
import { TAGS } from './support/lane';

/**
 * Bound for the URL to change after a click on a link (inside the 30 s test timeout). The router changes it only once
 * the next page is ready to show, and on a busy host that has taken over 5 s although the server had answered in
 * 0.2 s (cycle 27 Dec 2026, Classic included). `toHaveURL` still returns as soon as the URL is right.
 */
const CLIENT_NAVIGATION_MS = 15_000;

/**
 * Core user journeys, run against the production build.
 *
 * Identities and counts come from tests/e2e/support/fixtures.ts, resolved for the lane by global setup: never a
 * hard-coded id or count from one base. The pinned production values these tests once asserted live in
 * production-parity.spec.ts (the @parity lane).
 */

/** An exact path, as a URL pattern (no id prefix or suffix may match). */
function exactPath(path: string): RegExp {
  return new RegExp(path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$');
}

test('home → search → player', async ({ page, site, isMobile }) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: /Every player\. Every game\./, level: 1 }),
  ).toBeVisible();

  const search = await site.openSuggestingSearch(isMobile);
  await search.fill('pendlebury');

  // Autocomplete is debounced; wait for the listbox rather than a fixed delay.
  const option = page.getByRole('option').first();
  await expect(option).toBeVisible({ timeout: 10_000 });
  await option.click();

  // The first suggestion for "pendlebury" is Scott Pendlebury, whose id this lane resolved independently.
  await expect(page).toHaveURL(exactPath(player('scottPendlebury').path), { timeout: CLIENT_NAVIGATION_MS });
  await expect(page.getByRole('heading', { name: 'Scott Pendlebury' })).toBeVisible();
});

// Every design's home page has its own search form; submitting it is the journey that needs no suggestion.
// @writes: every /search answer is logged (nl_search_log), so this never runs against DEV or production.
test('home → search form → results → player', { tag: TAGS.writes }, async ({ page, site }) => {
  await page.goto('/');
  const form = site.main.getByRole('search');
  await form.locator('input[name="q"]').fill('scott pendlebury');
  await form.getByRole('button', { name: 'Search', exact: true }).click();

  await expect(page).toHaveURL((url) => url.pathname === '/search' && url.searchParams.get('q') === 'scott pendlebury', { timeout: CLIENT_NAVIGATION_MS });
  await expect(page.getByRole('heading', { name: 'Search', level: 1 })).toBeVisible();
  const { path } = player('scottPendlebury');
  await site.main.locator(`a[href="${path}"]`).first().click();
  await expect(page).toHaveURL(exactPath(path), { timeout: CLIENT_NAVIGATION_MS });
});

test('players → sort → player profile', async ({ page }) => {
  await page.goto('/players');
  await expect(page.getByRole('heading', { name: 'Players', level: 1 })).toBeVisible();

  await page.getByRole('link', { name: 'Goals', exact: true }).click();
  await expect(page).toHaveURL(/sort=goals/, { timeout: CLIENT_NAVIGATION_MS });

  // The all-time leading goalkicker should head a goals-sorted list.
  await page.getByRole('row').nth(1).getByRole('link').first().click();
  await expect(page).toHaveURL(/\/players\/[a-z0-9-]+-\d+/, { timeout: CLIENT_NAVIGATION_MS });
});

test('season → match', async ({ page, site }) => {
  await page.goto('/seasons/1989');
  await expect(page.getByRole('heading', { name: /1989 VFL Season/ })).toBeVisible();
  // Exact: the per-round tables are headed "Ladder after Round N", and role
  // name matching is substring by default — 'Ladder' alone matches them all.
  await expect(page.getByRole('heading', { name: 'Ladder', exact: true })).toBeVisible();

  // The 1989 Grand Final is the most famous match in the database. Rounds
  // are <details> whose <summary> holds the round heading: collapsed, except in
  // Footy Record, whose programme opens on the matches. Open the Grand Final
  // section where it ships shut and follow its match link.
  const gf = page.locator('details').filter({
    has: page.getByRole('heading', { name: 'Grand Final' }),
  });
  await expect(gf).toHaveJSProperty('open', site.facts.roundsStartOpen);
  if (!site.facts.roundsStartOpen) await gf.locator('summary').click();
  await gf.locator('a[href^="/matches/"]').first().click();

  await expect(page).toHaveURL(/\/matches\/\d+/, { timeout: CLIENT_NAVIGATION_MS });
  await expect(page.getByRole('heading', { name: 'Quarter by quarter' })).toBeVisible();
});

test('player search → results → player', async ({ page }) => {
  // Advanced Player Search merged into the index; the filter panel there is
  // the search, so it has to be opened before it can be filled.
  await page.goto('/players');
  await page.locator('summary', { hasText: 'Advanced search' }).click();
  await page.getByLabel('Games minimum').fill('300');
  await page.getByRole('button', { name: 'Apply filters' }).click();

  await expect(page).toHaveURL(/games_min=300/, { timeout: CLIENT_NAVIGATION_MS });

  await page.getByRole('row').nth(1).getByRole('link').first().click();
  await expect(page).toHaveURL(/\/players\/[a-z0-9-]+-\d+/, { timeout: CLIENT_NAVIGATION_MS });
});

/** "<n> players" as the subtitle states it, for the oracle's count (not a larger number ending in n). */
function playersCount(n: number): RegExp {
  return new RegExp(`(^|[^\\d,])${formatCount(n)} players\\b`);
}

test('player search state is shareable via URL', { tag: TAGS.seededOnly }, async ({ page, site }) => {
  await page.goto('/players?games_min=200&games_max=249&finals_min=16');
  // The known regression case must hold through the UI, and must survive the merge. The expected count is
  // the independent oracle (raw appearances, fixtures.ts COUNT_ORACLES), not the page's own query; the
  // historic production 117 is asserted in production-parity.spec.ts.
  await expect(site.intro).toContainText(playersCount(count('playersGames200to249Finals16')));
});

test('the old advanced-search URL still resolves, filters intact', { tag: TAGS.seededOnly }, async ({ page, site }) => {
  await page.goto('/advanced-search?games_min=200&games_max=249&finals_min=16');
  await expect(page).toHaveURL('/players?games_min=200&games_max=249&finals_min=16');
  await expect(site.intro).toContainText(playersCount(count('playersGames200to249Finals16')));
});

test('records → category', async ({ page }) => {
  await page.goto('/records');
  // The card whose own heading is "Most Games": other cards' names also contain the words (Most Games by
  // Family, Coach Records' "Most games"), so a name match alone is ambiguous.
  await page.getByRole('link')
    .filter({ has: page.getByRole('heading', { name: 'Most Games', exact: true }) })
    .click();

  await expect(page).toHaveURL(/\/records\/most-games/, { timeout: CLIENT_NAVIGATION_MS });
  await expect(page.getByRole('heading', { name: 'Most Games', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Michael Tuck' })).toBeVisible();
});

test('unknown player returns HTTP 404', async ({ page }) => {
  const response = await page.goto('/players/nobody-99999999');
  expect(response?.status()).toBe(404);
});

test('stale slug redirects to the canonical URL', async ({ page }) => {
  const pendlebury = player('scottPendlebury');
  await page.goto(`/players/some-old-name-${pendlebury.id}`);
  await expect(page).toHaveURL(exactPath(pendlebury.path));
  // The literal canonical slug (global setup also refuses a fixture whose slug differs); only the id varies by base.
  expect(pendlebury.path).toBe(`/players/scott-pendlebury-${pendlebury.id}`);
});

test('unrecorded statistics render as an em dash, not zero', async ({ page, site }) => {
  // Haydn Bunton played 1931-1942, before disposals were recorded.
  await page.goto(player('haydnBunton').path);
  // The page is his (a pinned id once rendered another player here and still passed).
  await expect(page.getByRole('heading', { name: 'Haydn Bunton', level: 1 })).toBeVisible();
  const seasonTable = page.locator('table').filter({ hasText: 'Season' }).first();
  if (site.isClassic) {
    await expect(seasonTable).toContainText('—');
    return;
  }
  // The other designs print a mark of their own ("n/r", "not rec.") with the words for a screen reader, and explain it
  // under the table. Every one of his seasons is before 1965, so every disposals cell carries it, and none a zero.
  const disposals = seasonTable.locator('td[data-ds-col="disposals"]');
  expect(await disposals.count()).toBeGreaterThan(0);
  for (const cell of await disposals.all()) {
    await expect(cell.locator('[data-not-recorded]')).toHaveText(`${site.facts.notRecorded}not recorded`);
  }
});

test('a mid-century career shows authoritative Brownlow votes', async ({ page, site }) => {
  // Bob Skilton: 180 votes and three medals, which the legacy per-game
  // derivation reported as NULL.
  await page.goto(player('bobSkilton').path);
  await expect(page.getByRole('heading', { name: 'Bob Skilton', level: 1 })).toBeVisible();
  const brownlowStat = site.careerFigure('Brownlow votes');
  await expect(brownlowStat.value).toHaveText('180');
  await expect(brownlowStat.note).toHaveText('3× medallist');
});

test('an unfinished season is visibly provisional', { tag: TAGS.seededOnly }, async ({ page, site }) => {
  // The season the data marks in_progress (2026 when this was written, loaded to 9 August with no finals; the
  // seeded base now carries 2026 complete and 2027 opened). Resolved from the database, not assumed.
  await page.goto(`/seasons/${inProgressSeason()}`);
  const notice = site.notice.filter({ hasText: 'Season in progress' });
  await expect(notice).toBeVisible();
  await expect(notice).toContainText('provisional');
  // No premier may be claimed while the season is still being played.
  // Club Archive prints no such line at all until there is a premier, so this counts lines rather than reads one.
  await expect(site.intro.filter({ hasText: 'Premiers:' })).toHaveCount(0);

  // That negative means something only if the label exists: the latest complete season (from the database) names
  // its premier in the same subtitle. Without this, a renamed label (or an opened season with no matches, as 2027
  // is on the seeded base) would let the check above pass vacuously.
  await page.goto(`/seasons/${completeSeason()}`);
  await expect(site.intro).toContainText('Premiers:');
});

test('a pending Brownlow reads by season state, never as zero or as an award claim', { tag: TAGS.seededOnly }, async ({ page, site, isMobile }) => {
  // ISSUE-370 owner decision (2026-11-21). Max Gawn's 2026 Brownlow is pending on every seeded base. @seeded-only:
  // DEV publishes the 2026 count (his 2026 row reads 28 votes, DEV smoke 23 Dec 2026), so the pending state this
  // test needs exists only where the seeded data guarantees it.
  // The expected wording follows the season's own state as the season page shows it, not a hard-coded
  // assumption about the base: a completed season reads "Awaiting verification", an unfinished one
  // "Not yet available". Neither may claim the medal was (or was not) awarded or that results are unloaded.
  await page.goto('/seasons/2026');
  const unfinished = await site.notice.filter({ hasText: 'Season in progress' }).count() > 0;
  const [label, note] = unfinished
    ? ['Not yet available', 'Brownlow votes for this season are published once the count has been verified.']
    : ['Awaiting verification', 'AFLDB has not yet verified and published the Brownlow results for this season.'];

  // Reach the player through search, so the journey does not depend on one base's player ids.
  await (await site.openSuggestingSearch(isMobile)).fill('max gawn');
  const option = page.getByRole('option').filter({ hasText: 'Max Gawn' }).first();
  await expect(option).toBeVisible({ timeout: 10_000 });
  await option.click();
  await expect(page).toHaveURL(/\/players\/max-gawn-\d+$/, { timeout: CLIENT_NAVIGATION_MS });
  const seasonTable = page.getByRole('table', { name: /not recorded in that era/ });
  const row2026 = seasonTable.locator('tr').filter({ hasText: '2026' }).first();
  await expect(row2026.locator('td').getByTitle(note, { exact: true }).or(row2026.locator(`td[title="${note}"]`))).toHaveText(label);
  await expect(row2026).not.toContainText(/Not yet awarded|Results not loaded|been awarded/);
});

test('a club page names each era by the identity of the time', async ({ page, site }) => {
  // Footscray's ladder history was empty until rows were resolved to the
  // identity trading that season, so its 1954 premiership had nowhere to
  // sit. Scope to the season history table: the leaders tables also have
  // a "Seasons" column and would otherwise match first.
  await page.goto('/clubs/footscray');
  const history = site.section('Season history').locator('table');
  await expect(history).toContainText('1954');
  await expect(history).toContainText('1925');
  // The Western Bulldogs era belongs to the other identity's page.
  await expect(history).not.toContainText('2026');
});

test('a merger is presented as a link, not a merged record', async ({ page, site }) => {
  await page.goto('/clubs/fitzroy');
  // "counted towards" is unique to the merger notice; filtering on the
  // club name alone also matches the club's own historical note.
  const notice = site.notice.filter({ hasText: 'counted towards' });
  await expect(notice).toContainText('Brisbane Lions');
  await expect(notice).toContainText('kept separate');
});

test('health endpoint reports database reachability', async ({ request }) => {
  const response = await request.get('/api/health');
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body).toMatchObject({ status: 'ok', database: 'ok' });
  // Must not leak version or connection detail.
  expect(JSON.stringify(body)).not.toMatch(/postgres|password|@|5432/i);
});

test('robots.txt matches the deployment it is serving', async ({ request }) => {
  // AFLDB_ENV gates indexing, so the correct answer differs by
  // environment. Asserting "Disallow: /" unconditionally meant a
  // correctly indexable production site would fail its own smoke test.
  const body = await (await request.get('/robots.txt')).text();

  if (process.env.AFLDB_ENV === 'production') {
    expect(body).not.toMatch(/^Disallow: \/$/m);
    expect(body).toContain('Allow: /');
    // Whatever it advertises as the sitemap has to exist.
    const advertised = body.match(/^Sitemap:\s*(\S+)$/m)?.[1];
    expect(advertised).toBeTruthy();
    const sitemap = await request.get(advertised!);
    expect(sitemap.status()).toBe(200);
  } else {
    expect(body).toContain('Disallow: /');
  }
});

test('the sitemap index resolves to segments that have URLs in them', async ({ request }) => {
  // The sitemap follows the same fail-closed gate robots.txt answers from
  // (src/app/sitemap.ts): a deployment that says "Disallow: /" must not
  // publish a map of itself either, so there the index has to 404. The
  // robots response, not a rebuilt env rule, decides which contract applies.
  const robots = await (await request.get('/robots.txt')).text();
  const index = await request.get('/sitemap.xml');
  if (/^Disallow: \/$/m.test(robots)) {
    expect(index.status()).toBe(404);
    return;
  }

  // /sitemap.xml returned 404 while the segments existed, so nothing
  // published pointed at any of them.
  expect(index.status()).toBe(200);

  const body = await index.text();
  const locations = [...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(locations.length).toBeGreaterThan(1);

  // Segment 0 carries the static routes and the reference collections; it
  // came back as an empty urlset because the id arrived as a string.
  const segment0 = await request.get(new URL(locations[0]).pathname);
  expect(segment0.status()).toBe(200);
  const segment0Body = await segment0.text();
  expect(segment0Body).toContain('/clubs/');
  expect(segment0Body).toContain('/match-search');

  const last = await request.get(new URL(locations[locations.length - 1]).pathname);
  expect((await last.text()).match(/<url>/g)?.length).toBeGreaterThan(0);
});

test('match search → results → match', async ({ page, site }) => {
  await page.goto('/match-search');
  await page.getByLabel('Margin (points) maximum').fill('3');
  await page.getByLabel('Match type').selectOption('finals');
  await page.getByRole('button', { name: 'Search matches' }).click();

  await expect(page).toHaveURL(/margin_max=3/, { timeout: CLIENT_NAVIGATION_MS });
  await expect(site.resultNote).toContainText('matches');

  await page.getByRole('row').nth(1).getByRole('link').first().click();
  await expect(page).toHaveURL(/\/matches\/\d+/, { timeout: CLIENT_NAVIGATION_MS });
});

test('match search describes the search it actually ran', async ({ page, site }) => {
  // The form echoed the raw 999 while the query was capped at 400.
  await page.goto('/match-search?search=1&margin_min=999');
  await expect(page.getByLabel('Margin (points) minimum')).toHaveValue('400');
  await expect(site.notice).toContainText('400');
});

test('match search shows every active club filter', async ({ page, site }) => {
  await page.goto('/match-search?search=1&club=collingwood,carlton');
  const note = site.resultNote;
  await expect(note).toContainText('Collingwood');
  // The second club was applied but invisible, and was lost on resubmit.
  await expect(note).toContainText('Carlton');
});

test('match search is no longer in primary navigation, but is reachable from the home browse grid (AFLDB-ISSUE-172)', async ({ page, site, isMobile }) => {
  await page.goto('/');

  if (isMobile) {
    const sheet = await site.openMenu();
    await expect(sheet.getByRole('link', { name: site.label('Clubs'), exact: true })).toBeVisible();
    await expect(sheet.getByRole('link', { name: 'Match Search', exact: true })).toHaveCount(0);
    await page.keyboard.press('Escape');
  } else {
    const nav = await site.revealWideNav();
    await expect(nav.getByRole('link', { name: site.label('Clubs'), exact: true })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Match Search', exact: true })).toHaveCount(0);
    if (site.facts.wideMore.length > 0) await page.keyboard.press('Escape');
  }

  // The route and its home-page "Browse the record" tile are unchanged.
  // Inside <main>: Stats Desk's section rail is a navigation named "Browse" too.
  const browseGrid = site.main.getByRole('navigation', { name: 'Browse', exact: true });
  await browseGrid.scrollIntoViewIfNeeded();
  const matchSearchTile = browseGrid.locator('a[href="/match-search"]');
  await expect(matchSearchTile).toBeVisible();
  await matchSearchTile.click();
  await expect(page).toHaveURL(/\/match-search/, { timeout: CLIENT_NAVIGATION_MS });
});

test('venues is reachable from the primary navigation', async ({ page, site, isMobile }) => {
  await page.goto('/');
  await site.reach('Venues', isMobile);
  await expect(page).toHaveURL(/\/venues/);
});

test('clubs is reachable from the primary navigation', async ({ page, site, isMobile }) => {
  // The AFLDB-ISSUE-147 regression: Clubs had no path in the phone nav.
  await page.goto('/');
  await site.reach('Clubs', isMobile);
  await expect(page).toHaveURL(/\/clubs$/);
});

test('the AFLW landing is reachable from site navigation', async ({ page, site, isMobile }) => {
  // Start on a static route so this UI-only check does not depend on the database.
  await page.goto('/not-a-real-page');

  await site.reach('AFLW', isMobile);

  await expect(page).toHaveURL(/\/aflw$/);
  await expect(
    page.getByRole('heading', { name: /Every player\. Every game\. Since \d{4}\./ }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Browse the record' })).toBeVisible();
});

test('a drawn match reads as a draw, not as a defeat', async ({ page }) => {
  // The description was a fixed "defeated by", which was backwards for
  // every home win and wrong for every draw.
  await page.goto('/match-search?search=1&outcome=draw&match_type=finals&sort=date_asc');
  await page.getByRole('row').nth(1).getByRole('link').first().click();

  const description = page.locator('meta[name="description"]');
  await expect(description).toHaveAttribute('content', /drew with/);
});

test('a home win is not described as a defeat', { tag: TAGS.seededOnly }, async ({ page }) => {
  // Adelaide 103, St Kilda 102 (18 April 2026; 16887 on production, production-parity.spec.ts). The home
  // side won by a point, and the description read "Adelaide 103 defeated by St Kilda".
  await page.goto(`/matches/${matchId('adelaideStKilda2026')}`);
  const description = page.locator('meta[name="description"]');
  await expect(description).toHaveAttribute('content', /Adelaide 103 defeated St Kilda 102/);
});

test('a shared Brownlow names every winner', async ({ page, site }) => {
  // 2003 was shared by Buckley, Goodes and Ricciuto; the summary named
  // only whichever one sorted first.
  await page.goto('/brownlow/2003');
  const subtitle = site.intro.first();
  await expect(subtitle).toContainText('Shared by');
  await expect(subtitle).toContainText('Nathan Buckley');
  await expect(subtitle).toContainText('Adam Goodes');
  await expect(subtitle).toContainText('Mark Ricciuto');
});

test('a merged club is discoverable from the index and names its successor', async ({ page, site }) => {
  // AFLDB-ISSUE-172 removed the clubs index filters (its "Outcome" filter included): /clubs is a plain browse
  // of cards, and the merger's destination is spelled out on the club's own page rather than on the card.
  await page.goto('/clubs');
  const fitzroy = site.main.getByRole('link', { name: site.facts.clubEntry('Fitzroy') }).first();
  await expect(fitzroy).toBeVisible();

  await fitzroy.click();
  await expect(page).toHaveURL(/\/clubs\/fitzroy$/, { timeout: CLIENT_NAVIGATION_MS });
  // "counted towards" is unique to the merger notice; it must still name
  // where Fitzroy's record went.
  const notice = site.notice.filter({ hasText: 'counted towards' });
  await expect(notice).toContainText('Brisbane Lions');

  // University folded with no successor: its page must not present it as a merger.
  await page.goto('/clubs/university');
  await expect(page.getByRole('heading', { name: 'University', level: 1 })).toBeVisible();
  // "left the competition" is how a fold with no successor is stated: the notices are there, the merger's is not.
  await expect(site.notice.filter({ hasText: 'left the competition' })).toHaveCount(1);
  await expect(site.notice.filter({ hasText: 'counted towards' })).toHaveCount(0);
});

test('a page past the last one lands on a page that exists', async ({ page, site }) => {
  await page.goto('/players?page=999');
  // Previously reported "0 players" while claiming the full total in the
  // same view. A formatted, non-zero total keeps that regression caught
  // without pinning the count to a moving dev-database datum.
  await expect(page).toHaveURL(/page=\d+/);
  await expect(site.intro).toContainText(/\b[1-9]\d{0,2}(?:,\d{3})+ players\b/);
  await expect(page.getByRole('row').nth(1)).toBeVisible();
});

test('the reader can choose light or dark, and the choice survives navigation', async ({ page }) => {
  await page.goto('/');
  const root = page.locator('html');

  // Nothing stored: the palette follows the operating system and no
  // choice is stamped on the document.
  await expect(root).not.toHaveAttribute('data-theme', /.*/);

  // The control offers exactly one action, named for what it will do.
  await page.getByRole('button', { name: /Switch to (dark|light) mode/ }).click();
  const chosen = await root.getAttribute('data-theme');
  expect(chosen === 'dark' || chosen === 'light').toBe(true);

  // Persisted, and applied before paint on the next page rather than
  // flashing the other palette first.
  await page.goto('/players');
  await expect(root).toHaveAttribute('data-theme', chosen!);

  // Toggling back returns the other palette.
  await page.getByRole('button', { name: /Switch to (dark|light) mode/ }).click();
  await expect(root).toHaveAttribute('data-theme', chosen === 'dark' ? 'light' : 'dark');
});

test('statistical tables stay usable on mobile', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile-only check');

  await page.goto(player('scottPendlebury').path);
  // Wide tables scroll inside their own container; the page must not.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
  );
  expect(overflow).toBe(true);
});

/**
 * AFLDB-ISSUE-144 Stage 9 — /clubs/compare in a browser (all-time only
 * since the Club Rivalry Explorer follow-up, FR-1 — season removed).
 *
 * Stages 1-8 proved the queries, the route state and the rendered markup;
 * what none of them could prove is that a reader arrives at the surface at
 * all, that the collapsed sections open, that a shareable URL survives a
 * real navigation, and that a bad parameter is an explanation rather than a
 * 500. The pair (Adelaide, Brisbane Lions) is the runbook witness.
 */

test('clubs → compare clubs', async ({ page }) => {
  await page.goto('/clubs');
  await page.getByRole('link', { name: /Compare clubs/ }).click();

  await expect(page).toHaveURL(/\/clubs\/compare$/, { timeout: CLIENT_NAVIGATION_MS });
  await expect(page.getByRole('heading', { name: 'Compare clubs', level: 1 })).toBeVisible();
  // Nothing is chosen for the reader, and no comparison is rendered.
  await expect(page.getByLabel('First club')).toHaveValue('');
  await expect(page.getByLabel('Second club')).toHaveValue('');
  await expect(page.getByRole('heading', { name: 'Head-to-head' })).toHaveCount(0);
});

test('a club page seeds a comparison with that club', async ({ page }) => {
  await page.goto('/clubs/adelaide');
  await page.getByRole('link', { name: /Compare with another club/ }).click();

  await expect(page).toHaveURL(/\/clubs\/compare\?club1=adelaide/, { timeout: CLIENT_NAVIGATION_MS });
  await expect(page.getByLabel('First club')).toHaveValue('adelaide');
  await expect(page.getByLabel('Second club')).toHaveValue('');
});

test('a rivalry renders every section of the comparison', async ({ page, site }) => {
  await page.goto('/clubs/compare?club1=adelaide&club2=brisbane-lions');

  await expect(
    page.getByRole('heading', { name: 'Adelaide v Brisbane Lions', level: 1 }),
  ).toBeVisible();

  // Section titles are visible on load whether or not the section is
  // collapsed (Club Rivalry Explorer follow-up, FR-3): a collapsed
  // section's title lives in its <summary>, which a closed <details>
  // never hides. "By decade" and "Period records" are subsections of the
  // always-expanded Rivalry records, so they need no disclosure opened.
  const headingsVisibleOnLoad: (string | RegExp)[] = [
    'Head-to-head',
    'Rivalry records',
    'By decade',
    'Period records',
    'Venues',
    'Players',
    'Brownlow',
    'Match history',
  ];
  for (const heading of headingsVisibleOnLoad) {
    await expect(
      page.getByRole('heading', { name: heading, exact: true }).first(),
      String(heading),
    ).toBeVisible();
  }

  // The approved section order (Club Rivalry Explorer follow-up, FR-3) is
  // Header → Hero → Era explorer → Rivalry records → Venues → Players →
  // Brownlow → Match history. Every top-level section renders its name as
  // an <h2> (the hero's is "Head-to-head"; the era explorer is a <nav>,
  // not a heading), so the document's own <h2> order is the direct proof
  // of layout, independent of which disclosures happen to be open. Only the
  // page's own headings: Stats Desk's compare tray, beside <main>, has one too.
  const h2Order = (await site.main.locator('h2').allTextContents()).map((h) => h.trim());
  expect(h2Order).toEqual([
    'Head-to-head',
    'Rivalry records',
    'Venues',
    'Players',
    'Brownlow',
    'Match history',
  ]);

  // Players is one collapsed disclosure (FR-3): its subsections are
  // hidden until it is opened, exactly like Match history's table below.
  // Scoped by id, not `details.filter({ has: heading })`: Players is the
  // only top-level disclosure with nested disclosures of its own ("Every
  // connected player", "Average leaderboards"), and the fresh full FR-4
  // acceptance run showed that filter matching the outer Players
  // `<details>` on its "Players" heading also matched both of those
  // nested `<details>` elements, so `players.locator('summary')` resolved
  // to three elements instead of one. `#players` (the id
  // `ClubComparisonPlayers` gives its own `CollapsiblePanel`) plus the
  // direct-child `> summary` combinator names the outer disclosure and
  // only its own summary, excluding the nested disclosures entirely.
  const players = page.locator('#players');
  await players.locator('> summary').click();
  for (const heading of ['Player rivalry leaders', 'Connected players', 'Player averages in this rivalry']) {
    await expect(players.getByRole('heading', { name: heading }), heading).toBeVisible();
  }

  // A collapsed section opens without client state: it is <details>
  // (Club Rivalry Explorer follow-up, FR-3 — Match history is itself the
  // one collapsed disclosure now, not a nested "Every meeting" table).
  const history = page.locator('details').filter({
    has: page.getByRole('heading', { name: 'Match history', exact: true }),
  });
  await history.locator('summary').click();
  await expect(history.getByRole('table').first()).toBeVisible();
});

test('reversing the pair in the URL reverses the presentation, not the canonical', async ({ page }) => {
  // AFLDB-ISSUE-172 removed the "Swap the order of the two clubs" control
  // (presentation-only, no data-semantics value); this now covers the same
  // reversed-pair/canonical-URL property via a direct navigation instead of
  // a click on that control.
  await page.goto('/clubs/compare?club1=brisbane-lions&club2=adelaide');
  await expect(
    page.getByRole('heading', { name: 'Brisbane Lions v Adelaide', level: 1 }),
  ).toBeVisible();

  const canonical = await page.locator('link[rel="canonical"]').first().getAttribute('href');
  expect(new URL(canonical!).search).toBe('?club1=adelaide&club2=brisbane-lions');

  await page.goto('/clubs/compare?club1=adelaide&club2=brisbane-lions');
  await expect(
    page.getByRole('heading', { name: 'Adelaide v Brisbane Lions', level: 1 }),
  ).toBeVisible();

  await expect(page).toHaveTitle('Adelaide vs Brisbane Lions — Club Comparison | AFLDB');
  const ogTitleReversed = await page.locator('meta[property="og:title"]').first().getAttribute('content');
  expect(ogTitleReversed).toBe('Adelaide vs Brisbane Lions — Club Comparison | AFLDB');
  const canonicalReversed = await page.locator('link[rel="canonical"]').first().getAttribute('href');
  // The pair is alphabetically ordered either way round.
  expect(new URL(canonicalReversed!).search).toBe('?club1=adelaide&club2=brisbane-lions');
});

test('the match filter and the history page are shareable state', async ({ page }) => {
  await page.goto('/clubs/compare?club1=carlton&club2=collingwood&matchType=finals');
  await expect(page.getByLabel('Match type')).toHaveValue('finals');

  await page.goto('/clubs/compare?club1=carlton&club2=collingwood');
  const history = page.locator('details').filter({
    has: page.getByRole('heading', { name: 'Match history', exact: true }),
  });
  await history.locator('summary').click();
  await history.getByRole('link', { name: 'Next →' }).click();

  // A client navigation: the URL changes once the next page's payload has arrived (CLIENT_NAVIGATION_MS).
  await expect(page).toHaveURL(/page=2/, { timeout: CLIENT_NAVIGATION_MS });
  await expect(page).toHaveURL(/club1=carlton&club2=collingwood/);
  await expect(page.getByText(/Page 2 of/).first()).toBeVisible();
});

/**
 * AFLDB-ISSUE-144 Club Rivalry Explorer follow-up, FR-4 — mobile/desktop
 * layout and URL behaviour acceptance. FR-2 built the era explorer and
 * query-layer era filtering but deliberately deferred a browser pass on it
 * to this stage (its own exit note); FR-3 then reordered the page around
 * it. This is that deferred pass, against the finished FR-3 layout.
 */

test('the era explorer narrows rivalry records and match history, resets pagination, and is shareable', async ({ page }) => {
  // Carlton/Collingwood long-history decade witness recorded in the
  // runbook: the 1990s alone carries 19 of the pair's 268 all-time meetings
  // (`1990:19(13/6/0)`), so era=1990 is a real, populated chip for this pair.
  await page.goto('/clubs/compare?club1=carlton&club2=collingwood&page=2');

  const eraNav = page.getByRole('navigation', { name: /era/i });
  await expect(eraNav.getByRole('link', { name: 'All time', exact: true }))
    .toHaveAttribute('aria-current', 'true');

  // Choosing an era is a new population: it drops the page the reader was
  // on, exactly as changing the match-type filter already does.
  await eraNav.getByRole('link', { name: /^1990s/ }).click();
  // A client navigation: the URL changes only once the era's server payload (every rivalry section, re-queried)
  // has arrived, which on a loaded host has taken longer than the 5 s default (stream V 23 Dec, stream E 23 Dec (b)).
  // The bound is the navigation's, not the assertion's: what must hold once it lands is unchanged.
  await expect(page).toHaveURL(/era=1990/, { timeout: CLIENT_NAVIGATION_MS });
  await expect(page).not.toHaveURL(/page=/);
  await expect(eraNav.getByRole('link', { name: /^1990s/ }))
    .toHaveAttribute('aria-current', 'true');

  // Rivalry records (always expanded) reflects the chosen era in its own
  // caption, and states plainly that streaks stay all-time regardless.
  const rivalryRecords = page.locator('section').filter({
    has: page.getByRole('heading', { name: 'Rivalry records', exact: true }),
  });
  await expect(rivalryRecords.locator('table caption').first()).toContainText('1990s');
  await expect(rivalryRecords).toContainText('Streaks are always all-time');

  // Venues stays all-time and says so once an era is chosen, even though
  // its own data never changes.
  const venues = page.locator('details').filter({
    has: page.getByRole('heading', { name: 'Venues', exact: true }),
  });
  await venues.locator('summary').click();
  await expect(venues).toContainText('Venue records are always all-time');

  // Match history (collapsed) reflects the same era in its own caption.
  const history = page.locator('details').filter({
    has: page.getByRole('heading', { name: 'Match history', exact: true }),
  });
  await history.locator('summary').click();
  await expect(history.locator('table caption').first()).toContainText('1990s');

  // Title, og:title and canonical after this client-side <Link> navigation
  // used to race: Next's default prefetching of the OTHER links on this
  // page (Swap, Reset) left their resolved <head> in the router's client
  // cache, and this era-only navigation could surface one of THOSE instead
  // of its own (AFLDB-ISSUE-144 follow-up defect). Fixed by `prefetch=false`
  // on every link on this route (ClubComparisonControls.tsx /
  // ClubComparisonEraExplorer.tsx), so asserting it here is now safe and is
  // the dedicated proof that an era-only transition — club1/club2 unchanged
  // — does not disturb metadata that never depended on era in the first
  // place. The ordered-pair-alone canonical CONTRACT (era, matchType and
  // page all dropped) remains `tests/e2e/seo.spec.ts`'s "a club comparison
  // canonicalises to its ordered pair alone", via a full `page.goto`.
  await expect(page).toHaveTitle('Carlton vs Collingwood — Club Comparison | AFLDB');
  const ogTitleAtEra = await page.locator('meta[property="og:title"]').first().getAttribute('content');
  expect(ogTitleAtEra).toBe('Carlton vs Collingwood — Club Comparison | AFLDB');
  const canonicalAtEra = await page.locator('link[rel="canonical"]').first().getAttribute('href');
  expect(new URL(canonicalAtEra!).search).toBe('?club1=carlton&club2=collingwood');

  // Choosing "All time" again clears the era from the URL and the chips.
  await eraNav.getByRole('link', { name: 'All time', exact: true }).click();
  await expect(page).not.toHaveURL(/era=/, { timeout: CLIENT_NAVIGATION_MS });
});

test('era and match type combine, and both are shareable together', async ({ page }) => {
  await page.goto('/clubs/compare?club1=carlton&club2=collingwood&era=1990&matchType=finals');

  const eraNav = page.getByRole('navigation', { name: /era/i });
  await expect(eraNav.getByRole('link', { name: /^1990s/ }))
    .toHaveAttribute('aria-current', 'true');

  const history = page.locator('details').filter({
    has: page.getByRole('heading', { name: 'Match history', exact: true }),
  });
  await history.locator('summary').click();
  await expect(page.getByLabel('Match type')).toHaveValue('finals');
  // The section-note states both filters regardless of how many meetings
  // the combination narrows to (Carlton/Collingwood's 1990s finals count is
  // not a value this stage independently verified), so it is the safe
  // assertion here rather than a table caption that may not render.
  await expect(history).toContainText('1990s');
  await expect(history).toContainText('Finals:');

  // A fresh navigation to the exact URL a reader would have shared lands on
  // the same state — the round-trip this test exists to prove.
  await page.goto('/clubs/compare?club1=carlton&club2=collingwood&era=1990&matchType=finals');
  await expect(eraNav.getByRole('link', { name: /^1990s/ }))
    .toHaveAttribute('aria-current', 'true');
});

test('every invalid comparison state answers 200 with an explanation', async ({ page }) => {
  const cases: [string, RegExp][] = [
    ['club1=not-a-club&club2=adelaide', /could not be found/],
    ['club1=adelaide&club2=adelaide', /Choose two different clubs/],
    ['club1=footscray&club2=western-bulldogs', /could not be found|different clubs/],
    ['club1=adelaide&club2=carlton&matchType=nonsense', /Adelaide v Carlton/],
    ['club1=adelaide&club2=carlton&page=99999', /Adelaide v Carlton/],
    ['club1=adelaide&club2=carlton&era=1700', /Adelaide v Carlton/],
  ];

  for (const [query, expected] of cases) {
    const response = await page.goto('/clubs/compare?' + query);
    expect(response?.status(), query).toBe(200);
    await expect(page.locator('body'), query).toContainText(expected);
    // One h1 on every state, and never Next's error page.
    await expect(page.locator('h1'), query).toHaveCount(1);
  }
});

test('the comparison stays inside the viewport on mobile', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile-only check');

  await page.goto('/clubs/compare?club1=adelaide&club2=brisbane-lions');
  // Wide tables scroll inside .table-wrap; the document must not.
  const contained = await page.evaluate(
    () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
  );
  expect(contained).toBe(true);

  // The same holds at the narrowest supported width with EVERY disclosure
  // open, which is how the Stage 9 defect was found: a grid column holding
  // a `.table-wrap` took its minimum width from the table inside it, so the
  // track — and with it the page — grew instead of the table scrolling.
  await page.setViewportSize({ width: 360, height: 900 });
  await page.evaluate(() => {
    for (const disclosure of document.querySelectorAll('details')) disclosure.open = true;
  });
  // Club Rivalry Explorer follow-up, FR-3: "Club Brownlow history" is a
  // plain subsection now, not its own <details> — Brownlow itself is the
  // one collapsed disclosure that contains it.
  await expect(
    page.locator('details').filter({
      has: page.getByRole('heading', { name: 'Brownlow', exact: true }),
    }).getByRole('table').first(),
  ).toBeVisible();
  const stillContained = await page.evaluate(
    () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
  );
  expect(stillContained).toBe(true);
});

test('the comparison controls are labelled and keyboard-operable', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard traversal is a pointer-free check');

  await page.goto('/clubs/compare?club1=adelaide&club2=brisbane-lions');

  // Every control is reachable by its label, which is the association.
  for (const label of ['First club', 'Second club']) {
    await expect(page.getByLabel(label), label).toBeVisible();
  }

  // Match type (Club Rivalry Explorer follow-up, FR-3) is local to Match
  // History, which is collapsed by default — its label only resolves to a
  // visible control once that section is opened.
  const matchHistory = page.locator('details').filter({
    has: page.getByRole('heading', { name: 'Match history', exact: true }),
  });
  await matchHistory.locator('summary').click();
  await expect(page.getByLabel('Match type')).toBeVisible();

  await page.getByLabel('First club').focus();
  const reached: string[] = [];
  for (let i = 0; i < 8; i += 1) {
    await page.keyboard.press('Tab');
    reached.push(await page.evaluate(() => {
      const active = document.activeElement as HTMLElement | null;
      if (!active) return '';
      return (active.getAttribute('aria-label') ?? active.textContent ?? '').trim();
    }));
  }
  // The keyboard reaches Reset from the first selector without being
  // trapped on the way.
  expect(reached.join(' | ')).toContain('Reset');

  // Focus is visible rather than suppressed.
  const focusStyle = await page.evaluate(() => {
    const active = document.activeElement as HTMLElement | null;
    if (!active) return '';
    const style = getComputedStyle(active);
    return style.outlineStyle + ':' + style.outlineWidth + ':' + style.boxShadow;
  });
  expect(focusStyle).not.toBe('');
  expect(focusStyle).not.toBe('none:0px:none');
});

/**
 * AFLDB-ISSUE-170 Stage 1E — route context decides presentation.
 *
 * Mick Malthouse both played and coached, which is exactly the case the
 * acceptance defect was found on: entering through Coaches used to deliver
 * his PLAYER profile, because /coaches/[slug] permanently redirected a
 * player-linked coach to /players. The two routes now present two different
 * careers for one person, and this walks both of them in one pass.
 */
test('coaches → a coach who also played → coach profile, then his playing career', async ({ page }) => {
  await page.goto('/coaches');
  await expect(page.getByRole('heading', { name: 'Coaches', level: 1 })).toBeVisible();

  const malthouse = page.getByRole('link', { name: 'Mick Malthouse', exact: true });
  await expect(malthouse).toBeVisible();
  // The index itself must point at the coach page: a /players href here
  // would reinstate the defect without needing a redirect to do it.
  await expect(malthouse).toHaveAttribute('href', /^\/coaches\/mick-malthouse-\d+$/);
  await malthouse.click();

  // No redirect: the URL that was linked is the URL that renders.
  await expect(page).toHaveURL(/\/coaches\/mick-malthouse-\d+$/, { timeout: CLIENT_NAVIGATION_MS });
  await expect(page.getByRole('heading', { name: 'Mick Malthouse', level: 1 })).toBeVisible();

  // Coaching is the primary content, visible without scrolling past a
  // playing career to reach it.
  await expect(page.getByText('W–L–D', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Coaching record' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'History against club' })).toBeVisible();

  // The primary compare action belongs to the career being presented.
  const compareCoach = page.getByRole('link', { name: /Compare with another coach/ });
  await expect(compareCoach).toBeVisible();
  await expect(compareCoach).toHaveAttribute('href', /^\/coaches\/compare\?a=\d+$/);
  await expect(page.getByRole('link', { name: /Compare with another player/ })).toHaveCount(0);

  // The other presentation of the same person is one link away, not a redirect.
  await page.getByRole('link', { name: /View playing career/ }).click();
  await expect(page).toHaveURL(/\/players\/mick-malthouse-\d+$/, { timeout: CLIENT_NAVIGATION_MS });
  await expect(page.getByRole('heading', { name: 'Mick Malthouse', level: 1 })).toBeVisible();

  // The player route stays player-centric, with its own primary compare action.
  const comparePlayer = page.getByRole('link', { name: /Compare with another player/ });
  await expect(comparePlayer).toBeVisible();
  await expect(comparePlayer).toHaveAttribute('href', /^\/players\/compare\?a=\d+$/);
  await expect(page.getByRole('link', { name: /Compare with another coach/ })).toHaveCount(0);
});

test('the Coaches table expands to fill the viewport, keeps its sort, and restores focus on close (AFLDB-ISSUE-172)', async ({ page, site, isMobile }) => {
  // Compares individual cell values rather than a row's serialized text:
  // innerText() inserts layout-driven whitespace between <td>s that
  // toHaveText()'s normalization does not reproduce, which is a mismatch
  // between text-extraction methods, not a real behavioural difference —
  // the thing actually under test is "does the same row/state survive
  // expanding", not whitespace serialization.
  async function rowCells(row: Locator) {
    return (await row.locator('td').allTextContents()).map((cell) => cell.trim());
  }

  await page.goto('/coaches');
  const table = page.locator('#coaches');
  await expect(table.getByRole('heading', { name: 'Coaches' })).toBeVisible();

  if (!site.isClassic) {
    // Expanding and re-sorting do not exist in the other designs, by decision: ISSUE-388 P3 (execution plan, the
    // "Reuse" table) replaces both client components with the design's own scroll region, and prints the order Classic
    // opens in. So what a reader needs of this table is asserted instead: that order, the whole table reachable from the
    // keyboard inside its own region, and no control that promises what is not there.
    await expect(table.getByRole('button')).toHaveCount(0);
    const names = await table.locator('tbody [data-ds-col="name"], tbody th[scope="row"]').allInnerTexts();
    expect(names.length).toBeGreaterThan(300);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en-AU')));

    const region = table.getByRole('region', { name: 'Coaches' });
    await region.focus();
    await expect(region).toBeFocused();
    const last = table.getByRole('row').last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    return;
  }

  // Sort by name before expanding, so the same in-memory SortableTable
  // state can be checked to have survived the toggle below.
  await table.getByRole('button', { name: 'Name' }).click();
  const cellsBefore = await rowCells(table.getByRole('row').nth(1));

  const toggle = table.getByRole('button', { name: 'Expand table' });
  await toggle.click();

  const dialog = page.getByRole('dialog', { name: 'Coaches' });
  await expect(dialog).toBeVisible();
  await expect(page.getByRole('button', { name: 'Close expanded view' })).toBeVisible();

  // Same table, same state: sort survived because nothing unmounted.
  expect(await rowCells(dialog.getByRole('row').nth(1))).toEqual(cellsBefore);

  // The page behind the expanded view cannot be scrolled.
  const bodyOverflow = await page.evaluate(() => document.body.style.overflow);
  expect(bodyOverflow).toBe('hidden');

  // Escape closes and returns focus to the trigger, which is the same
  // control now labelled "Expand table" again.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Coaches' })).toBeHidden();
  await expect(table.getByRole('button', { name: 'Expand table' })).toBeFocused();
  expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');

  // The sort is still applied after collapsing back too.
  expect(await rowCells(table.getByRole('row').nth(1))).toEqual(cellsBefore);
});
