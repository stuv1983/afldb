import { expect, test } from './support/test';

import type { SiteView } from './support/design';
import { player } from './support/fixtures';
import { TAGS } from './support/lane';

/**
 * AFLDB-ISSUE-147 — the public responsive navigation contract.
 *
 * The defect this guards against: the phone nav and the desktop nav were
 * two hand-kept lists, and the phone one had dropped Clubs, Venues,
 * Coaches, Brownlow, Awards, Draft and Match Search. These tests assert
 * the two presentations expose the SAME set of primary destinations, that
 * the phone "More" sheet behaves as a dialog, and that a few
 * representative pages stay within the viewport with their data and
 * controls reachable at 320–390px.
 *
 * Expectations are derived from what the wide layout actually renders, not
 * from a copied list, so a destination added to the masthead in future
 * fails here until it is reachable on a phone too.
 *
 * The contract holds in every site design; how each one presents it differs
 * (support/design.ts): Classic has a masthead, a phone bar and a "More" sheet;
 * Stats Desk a section rail, a phone bar and a "More" panel; Footy Record a
 * section bar and one phone "Menu"; Club Archive an archive nav and one phone
 * "Menu". "The sheet" below is whichever of those lists every section.
 */

const PHONE = { width: 375, height: 667 };
const SMALL_PHONE = { width: 320, height: 568 };

// Labels are compared case-insensitively: the masthead upper-cases its
// links in CSS (so innerText comes back "PLAYERS") while the sheet does
// not. The accessible name — what a reader and a screen reader get — is
// the same either way.
function norm(labels: string[]): string[] {
  return labels.map((s) => s.trim().toLowerCase()).filter(Boolean);
}

async function mastheadLabels(site: SiteView): Promise<string[]> {
  await site.page.setViewportSize({ width: 1280, height: 800 });
  await site.page.goto('/');
  const nav = await site.revealWideNav();
  await expect(nav.getByRole('link').last()).toBeVisible();
  return norm(await nav.getByRole('link').allInnerTexts());
}

async function openMoreSheet(site: SiteView) {
  await expect(site.menuButton).toBeVisible();
  const sheet = await site.openMenu();
  await expect(sheet).toBeVisible();
  return sheet;
}

test.describe('primary navigation is the same set on phone and desktop', () => {
  test('every masthead destination is reachable from the phone "More" sheet', async ({ page, site }) => {
    const wide = await mastheadLabels(site);
    expect(wide).toContain('clubs');
    expect(wide.length).toBeGreaterThanOrEqual(9);

    await page.setViewportSize(PHONE);
    await page.goto('/');

    // The masthead nav must not be reachable on a phone...
    await expect(site.wideNav).toBeHidden();

    // ...its destinations are, via the sheet.
    const sheet = await openMoreSheet(site);
    const sheetLabels = norm(await sheet.getByRole('link').allInnerTexts());

    for (const label of wide) {
      expect(sheetLabels, `"${label}" missing from the phone More sheet`).toContain(label);
    }
  });

  test('the quick bar plus the sheet cover every destination, Clubs included', async ({ page, site }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/');

    const quickBar = page.getByRole('navigation', { name: 'Sections' });
    if (site.facts.quickBar === null) {
      // Footy Record and Club Archive have no quick bar: one Menu button opens every section in the design's own
      // order, so the list alone must cover what the bar and the sheet cover together elsewhere, Clubs included.
      await expect(quickBar).toHaveCount(0);
      const sections = (await openMoreSheet(site)).locator('[data-ds-nav="primary"]');
      expect(norm(await sections.getByRole('link').allInnerTexts())).toEqual(norm(site.facts.wideLabels));
      await sections.getByRole('link', { name: site.label('Clubs'), exact: true }).click();
      await expect(page).toHaveURL(/\/clubs$/);
      return;
    }
    expect(norm(await quickBar.getByRole('link').allInnerTexts())).toEqual(norm(site.facts.quickBar));

    // Clubs has a one-tap slot now; following it lands on the index.
    await quickBar.getByRole('link', { name: 'Clubs' }).click();
    await expect(page).toHaveURL(/\/clubs$/);
  });

  test('the desktop masthead still carries the full set on one screen', async ({ page, site }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/players');
    const nav = await site.revealWideNav();
    for (const label of site.facts.wideLabels) {
      await expect(nav.getByRole('link', { name: label, exact: true })).toBeVisible();
    }
    // The nine sections in every design, under the design's own words and in its own order, and nothing else.
    for (const section of ['Players', 'Clubs', 'Seasons', 'Venues', 'Records', 'Coaches', 'Awards', 'Draft', 'AFLW'] as const) {
      expect(site.facts.wideLabels).toContain(site.label(section));
    }
    expect(norm(await nav.getByRole('link').allInnerTexts())).toEqual(norm(site.facts.wideLabels));
    // Match Search and Brownlow are deliberately NOT top-level items
    // (AFLDB-ISSUE-172): Match Search overlaps the Players filter set, and
    // Brownlow is reachable from Awards instead. Both routes stay live.
    await expect(nav.getByRole('link', { name: 'Match Search', exact: true })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Brownlow', exact: true })).toHaveCount(0);
    // No bottom bar, and no phone menu button, on the desktop layout.
    await expect(page.getByRole('navigation', { name: 'Sections' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeHidden();
  });

  test('under /aflw the sheet carries the AFLW set, not the AFL one', async ({ page, site }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/aflw');
    const sheet = await openMoreSheet(site);
    const labels = norm(await sheet.getByRole('link').allInnerTexts());
    expect(labels).toContain('venues');
    expect(labels).toContain('match search');
    expect(labels).toContain(site.facts.aflHome.toLowerCase());
    expect(labels).not.toContain('brownlow');
  });
});

test.describe('the "More" sheet behaves as a dialog', () => {
  test('opens, traps nothing, closes on Escape, backdrop and link', async ({ page, site }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/');
    const more = site.menuButton;

    await more.click();
    const sheet = site.menuPanel;
    await expect(sheet).toBeVisible();
    await expect(more).toHaveAttribute('aria-expanded', 'true');

    // Escape closes and returns focus to the trigger.
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(more).toHaveAttribute('aria-expanded', 'false');
    await expect(more).toBeFocused();

    // Backdrop click closes.
    await more.click();
    await expect(sheet).toBeVisible();
    await page.mouse.click(5, 5); // top-left: backdrop (or the page outside the panel), well clear of the panel
    await expect(sheet).toBeHidden();

    // A link inside navigates and the sheet is gone on the next page.
    // Awards, not Brownlow: Brownlow is no longer a top-level nav entry
    // (AFLDB-ISSUE-172), so it is no longer in this sheet either.
    await more.click();
    await sheet.getByRole('link', { name: 'Awards', exact: true }).click();
    await expect(page).toHaveURL(/\/awards$/);
    await expect(sheet).toBeHidden();
  });

  test('the sheet scrolls when it is taller than the screen', async ({ page, site }) => {
    await page.setViewportSize({ width: 320, height: 480 }); // deliberately short
    await page.goto('/');
    const sheet = await openMoreSheet(site);
    const last = sheet.getByRole('link').last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
  });
});

test.describe('representative pages stay inside the viewport on a phone', () => {
  // A long career's profile (Scott Pendlebury) is resolved for the lane at run time, so its title is a label:
  // test titles must not depend on fixtures, which the runner lists before global setup resolves them.
  const PENDLEBURY = '/players/<Scott Pendlebury>';
  const routes = [
    '/',
    '/players',
    '/players?games_min=200&games_max=249&finals_min=16',
    PENDLEBURY,
    '/clubs',
    '/clubs/compare?club1=carlton&club2=collingwood',
    '/seasons/1989',
    '/records/most-games',
    '/brownlow/2003',
    '/match-search',
    '/grid-solver',
  ];

  for (const width of [320, 375]) {
    for (const path of routes) {
      test(`no document-level horizontal scroll: ${path} @ ${width}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 720 });
        await page.goto(path === PENDLEBURY ? player('scottPendlebury').path : path, { waitUntil: 'domcontentloaded' });
        await page.waitForLoadState('networkidle').catch(() => {});
        const overflow = await page.evaluate(() => {
          const de = document.documentElement;
          return de.scrollWidth - de.clientWidth;
        });
        expect(overflow, `${path} overflows the document by ${overflow}px`).toBeLessThanOrEqual(1);
      });
    }
  }
});

test.describe('data and controls stay reachable on a phone', () => {
  test('a wide table scrolls inside its own region, not the page', async ({ page, site }) => {
    await page.setViewportSize(SMALL_PHONE);
    await page.goto('/players', { waitUntil: 'networkidle' });

    const state = await page.evaluate((region) => {
      const wrap = document.querySelector(region) as HTMLElement | null;
      if (!wrap) return null;
      const de = document.documentElement;
      wrap.scrollLeft = wrap.scrollWidth; // drive it to the far end
      return {
        regionScrolls: wrap.scrollWidth > wrap.clientWidth + 1,
        landedRight: wrap.scrollLeft > 0,
        pageStill: de.scrollWidth - de.clientWidth,
      };
    }, site.facts.playersTable);
    expect(state).not.toBeNull();
    expect(state!.regionScrolls, 'the players table region does not scroll').toBe(true);
    expect(state!.landedRight, 'scrolling the region had no effect').toBe(true);
    expect(state!.pageStill, 'scrolling the table moved the page').toBeLessThanOrEqual(1);

    // The columns that were off-screen carry the sort controls — they must
    // exist and be reachable once the region is scrolled.
    const goals = page.getByRole('link', { name: 'Goals', exact: true });
    await goals.scrollIntoViewIfNeeded();
    await expect(goals).toBeVisible();
    await goals.click();
    await expect(page).toHaveURL(/sort=goals/);
  });

  // Every lane declines consent up front (a returning reader), so this is the one first-visit case: the banner is
  // shown, the page still fits the small phone, and after Decline the wide table's sort controls are reachable.
  // @seeded-only: answering the banner posts a server action, which the read-only lanes refuse.
  test.describe('on a first visit, with the consent banner showing', () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    test('the banner fits a small phone and, once answered, uncovers the table', { tag: TAGS.seededOnly }, async ({ page }) => {
      await page.setViewportSize(SMALL_PHONE);
      await page.goto('/players', { waitUntil: 'networkidle' });
      const banner = page.getByRole('region', { name: 'Cookies' });
      await expect(banner).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `the page overflows by ${overflow}px with the banner showing`).toBeLessThanOrEqual(1);

      await banner.getByRole('button', { name: 'Decline' }).click();
      await expect(banner).toBeHidden();
      const goals = page.getByRole('link', { name: 'Goals', exact: true });
      await goals.scrollIntoViewIfNeeded();
      await goals.click();
      await expect(page).toHaveURL(/sort=goals/);
    });
  });

  test('the players filter panel opens and applies at 320px', async ({ page }) => {
    await page.setViewportSize(SMALL_PHONE);
    await page.goto('/players');
    await page.locator('summary', { hasText: 'Advanced search' }).click();
    const gamesMin = page.getByLabel('Games minimum');
    await gamesMin.scrollIntoViewIfNeeded();
    await gamesMin.fill('300');
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await expect(page).toHaveURL(/games_min=300/);
  });

  test('pagination is usable at 320px', async ({ page }) => {
    await page.setViewportSize(SMALL_PHONE);
    await page.goto('/players');
    const next = page.getByRole('link', { name: /Next/ });
    await next.scrollIntoViewIfNeeded();
    await expect(next).toBeInViewport();
    await next.click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.getByRole('row').nth(1)).toBeVisible();
  });

  test('the club comparison is reachable and legible at 320px', async ({ page }) => {
    await page.setViewportSize(SMALL_PHONE);
    await page.goto('/clubs/compare?club1=carlton&club2=collingwood', { waitUntil: 'networkidle' });
    await expect(
      page.getByRole('heading', { name: 'Carlton v Collingwood', level: 1 }),
    ).toBeVisible();
    // Head-to-head figures render and the page did not blow out sideways.
    await expect(page.getByRole('heading', { name: 'Head-to-head' })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
