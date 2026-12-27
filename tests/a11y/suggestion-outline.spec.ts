import { expect, test, type Locator, type Page } from '@playwright/test';

import { settledOutline } from './support/settled';

/**
 * The suggestion chosen with the arrow keys is marked by a visible outline (WCAG 1.4.11, 2.4.7; AFLDB-ISSUE-406 G2):
 * solid, 2px, at least 3:1 against what is behind it, in both themes, with reduced motion on. axe cannot see this.
 *
 * Every design has the suggesting box on /search; Classic has it on the home page as well, and both are checked there.
 * The two controls prove the check can fail: on a real contrast defect, and on an outline that never settles.
 */

const THEMES = ['light', 'dark'] as const;

async function open(page: Page, theme: (typeof THEMES)[number], baseURL: string) {
  await page.route('**/api/health-event', (route) => route.abort());
  await page.context().addCookies([{ name: 'afldb_consent', value: 'declined', url: baseURL }]);
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
  await page.addInitScript((t) => { window.localStorage.setItem('afldb-theme', t); }, theme);
}

/** The suggestion the first ArrowDown selects on `path`. */
async function chosenSuggestion(page: Page, path: string): Promise<Locator> {
  const response = await page.goto(path);
  expect(response?.status(), path).toBe(200);
  const box = page.locator('main').getByRole('combobox');
  await box.pressSequentially('pendleb');
  await expect(page.getByRole('option').first()).toBeVisible();
  await box.press('ArrowDown');
  const chosen = page.locator('[role="option"][aria-selected="true"]');
  await expect(chosen).toHaveCount(1);
  return chosen;
}

for (const theme of THEMES) {
  test(`the chosen search suggestion has a visible outline (${theme})`, async ({ page, baseURL }) => {
    await open(page, theme, baseURL!);
    await page.goto('/');
    const onHome = await page.locator('main').getByRole('combobox').count() > 0;
    expect(onHome, 'the home page suggests in Classic only').toBe(await page.locator('[data-site-design]').count() === 0);

    for (const path of onHome ? ['/', '/search'] : ['/search']) {
      const outline = await settledOutline(await chosenSuggestion(page, path));
      expect(outline, path).toMatchObject({ style: 'solid', width: '2px', offset: '-2px' });
      expect(outline.ratio, `${path}: contrast of the outline`).toBeGreaterThanOrEqual(3);
    }
  });

  test(`control: a low-contrast outline is measured as one (${theme})`, async ({ page, baseURL }) => {
    await open(page, theme, baseURL!);
    const chosen = await chosenSuggestion(page, '/search');
    const before = await settledOutline(chosen);
    // The defect at its source: the focus token itself, set close to the panel behind the suggestion.
    const defect = theme === 'light' ? '#e4e4e4' : '#2c2c2c';
    await chosen.evaluate((node, colour) => { (node as HTMLElement).style.setProperty('--focus', colour); }, defect);
    const after = await settledOutline(chosen);
    expect(after).toMatchObject({ style: 'solid', width: '2px' });
    expect(after.ratio).toBeLessThan(3);
    expect(after.ratio).toBeLessThan(before.ratio);
  });
}

test('control: an outline that never settles is refused, not read', async ({ page, baseURL }) => {
  await open(page, 'light', baseURL!);
  const chosen = await chosenSuggestion(page, '/search');
  await chosen.evaluate((node) => {
    node.animate([{ outlineOffset: '0px' }, { outlineOffset: '-20px' }], { duration: 400, iterations: Infinity });
  });
  await expect(settledOutline(chosen, 500)).rejects.toThrow(/did not settle within 500 ms/);
});
