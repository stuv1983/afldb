import { expect, test, type Page } from '@playwright/test';

import { componentPage } from './bundle';

/** AFLDB-ISSUE-406: keyboard focus and announcements of admin controls, by behaviour. No app, database or session. */
const html = componentPage('page.tsx');
test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.setContent(html);
  await expect(page.getByRole('button', { name: 'After', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true });
const calls = (page: Page) => page.evaluate(() => (window as unknown as { actionCalls: string[] }).actionCalls);
const answer = (page: Page, result: object) => page.evaluate((r) => { Object.assign(window, { answerAction: () => r }); }, result);

const CONFIRMATIONS = [
  { name: 'clear search telemetry', opener: /Clear search telemetry$/, field: /^Type CLEAR SEARCH TELEMETRY to confirm/, submit: 'Yes, clear search telemetry', warning: /Permanently deletes/ },
  { name: 'delete a match', opener: /Delete match$/, field: /^Reason for deletion/, submit: 'Yes, delete match', warning: /permanently remove the match/ },
];
for (const { name, opener, field, submit, warning } of CONFIRMATIONS) {
  test(`${name}: opening moves focus to the text field of a described group, Cancel gives it back`, async ({ page }) => {
    await button(page, opener).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByLabel(field)).toBeFocused();
    const group = page.getByRole('group');
    await expect(group).toHaveAccessibleName(/^⚠ (Clear search telemetry|Confirm Deletion of Match #7)$/);
    await expect(group).toHaveAccessibleDescription(warning);
    await expect(button(page, submit)).toHaveClass(/\bbtn-danger\b/);
    await button(page, 'Cancel').focus();
    await page.keyboard.press('Enter');
    await expect(button(page, opener)).toBeFocused();
    expect(await calls(page)).toEqual([]);
  });
}

test('nothing takes focus when the page loads, and a closed confirmation never takes it from another control', async ({ page }) => {
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  await button(page, /Delete match$/).click();
  await button(page, 'Cancel').evaluate((cancel: HTMLElement) => {
    [...document.querySelectorAll('button')].find((b) => b.textContent === 'Before')!.focus();
    cancel.click();
  });
  await expect(button(page, /Delete match$/)).toBeVisible();
  await expect(button(page, 'Before')).toBeFocused();
});

test('a finished clear is announced, and focus returns to its button; a refused one is an alert and keeps the panel', async ({ page }) => {
  await button(page, /Clear search telemetry$/).click();
  const submit = button(page, 'Yes, clear search telemetry');
  await expect(submit).toBeDisabled();
  await page.keyboard.type('CLEAR SEARCH TELEMETRY');
  await answer(page, { error: 'Refused for the test.' });
  await submit.click();
  await expect(page.getByRole('alert')).toContainText('Refused for the test.');
  await expect(page.getByRole('status')).toHaveCount(0);
  await answer(page, { message: 'Cleared 3 rows.', counts: { deletedRows: 3, retainedReviewRows: 1, retainedFeedbackRows: 2, detachedAppHealthLinks: 0 } });
  await submit.click();
  await expect(page.getByRole('status')).toContainText('Cleared 3 rows.');
  await expect(button(page, /Clear search telemetry$/)).toBeFocused();
  expect(await calls(page)).toEqual(['clearTelemetry', 'clearTelemetry']);
});

test('the Resolve dialog takes focus, keeps Tab and Shift+Tab inside, and gives focus back to the button that opened it', async ({ page }) => {
  for (const name of ['First', 'Second']) {
    await button(page, `Resolve ${name}`).focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: `Resolve ${name}` });
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
    const inside = () => dialog.evaluate((el) => el.contains(document.activeElement));
    for (const key of ['Shift+Tab', 'Tab']) {
      for (let i = 0; i < 25; i += 1) {
        await page.keyboard.press(key);
        expect(await inside(), `${key} ${i + 1}`).toBe(true);
      }
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(button(page, `Resolve ${name}`)).toBeFocused();
  }
});
