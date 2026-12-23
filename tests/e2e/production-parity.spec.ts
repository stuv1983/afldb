import { expect, test } from '@playwright/test';

import { COUNTS, MATCHES, PLAYERS, formatCount, player, type PlayerKey } from './support/fixtures';
import { TAGS } from './support/lane';

/**
 * PRODUCTION PARITY (@parity): the historic production identities and counts the suite used to assert in every
 * lane, kept here so their purpose survives in a separately defined lane (owner instruction 23 Dec 2026 (b)
 * section 5). Runs ONLY under playwright.prod-parity.config.ts, which refuses to load without
 * AFLDB_E2E_PRODUCTION_PARITY=read-only and an https production base URL; every other lane excludes @parity.
 *
 * The values are pins, not observations: a failure here is a parity finding for the operator to adjudicate,
 * never a cue to regenerate the expectation.
 */

test.describe('production parity (pinned historic values)', { tag: TAGS.parity }, () => {
  for (const key of Object.keys(PLAYERS) as PlayerKey[]) {
    test(`${PLAYERS[key].name} is production player ${PLAYERS[key].productionId}`, () => {
      // Resolved by natural key through the public autocomplete API (global setup), compared with the pin.
      expect(player(key).id).toBe(PLAYERS[key].productionId);
      expect(player(key).path).toMatch(new RegExp(`-${PLAYERS[key].productionId}$`));
    });
  }

  test('the stale slug for 4182 redirects to Scott Pendlebury', async ({ page }) => {
    await page.goto('/players/some-old-name-4182');
    await expect(page).toHaveURL(/\/players\/scott-pendlebury-4182$/);
  });

  test('bob-skilton-3702 shows 180 authoritative Brownlow votes and three medals', async ({ page }) => {
    await page.goto('/players/bob-skilton-3702');
    const brownlowStat = page.locator('.stat').filter({ hasText: 'Brownlow votes' });
    await expect(brownlowStat.locator('.value')).toHaveText('180');
    await expect(brownlowStat.locator('.note')).toHaveText('3× medallist');
  });

  test('haydn-bunton-1466 renders unrecorded statistics as an em dash', async ({ page }) => {
    await page.goto('/players/haydn-bunton-1466');
    await expect(page.getByRole('heading', { name: 'Haydn Bunton', level: 1 })).toBeVisible();
    await expect(page.locator('table').filter({ hasText: 'Season' }).first()).toContainText('—');
  });

  test(`the games 200-249 / finals >= 16 player search returns ${COUNTS.playersGames200to249Finals16.production}`, async ({ page }) => {
    const expected = `${formatCount(COUNTS.playersGames200to249Finals16.production)} players`;
    await page.goto('/players?games_min=200&games_max=249&finals_min=16');
    await expect(page.locator('.subtitle')).toContainText(expected);
    await page.goto('/advanced-search?games_min=200&games_max=249&finals_min=16');
    await expect(page.locator('.subtitle')).toContainText(expected);
  });

  test(`match ${MATCHES.adelaideStKilda2026.productionId} is described as an Adelaide home win`, async ({ page }) => {
    await page.goto(`/matches/${MATCHES.adelaideStKilda2026.productionId}`);
    await expect(page.locator('meta[name="description"]'))
      .toHaveAttribute('content', /Adelaide 103 defeated St Kilda 102/);
  });
});
