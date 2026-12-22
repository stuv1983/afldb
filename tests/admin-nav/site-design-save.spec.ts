// tests | Playwright spec proving ISSUE-417: the settings save forms show what was stored and rewrite nothing unchanged
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test, type Locator, type Page } from '@playwright/test';
import postgres from 'postgres';

/**
 * AFLDB-ISSUE-417 in a real browser, against a production build.
 *
 * THIS SPEC WRITES THE DATABASE (it saves the site design and the runtime settings), so it runs only against a
 * disposable isolated database, never DEV or production. The project exists only when AFLDB_E2E_ALLOW_DESIGN_SAVE=1
 * (playwright.admin-nav.config.ts), and `beforeAll` refuses unless the base URL is loopback and
 * AFLDB_TEST_DATABASE_URL (set by `tools/v2/isolated-pg.ts run`) names an `afldb_v2_*_test` database on 127.0.0.1.
 * Saving a design only selects it for the next release; nothing here builds or activates one.
 *
 *   AFLDB_E2E_ALLOW_DESIGN_SAVE=1   required
 *   AFLDB_TEST_DATABASE_URL         the isolated database (read-only checks: site_settings, auth_audit_log)
 *   AFLDB_E2E_EVIDENCE_DIR          writes site-design-save-evidence.json and element screenshots (optional)
 *
 * The admin session is the shared `setup` project's (tests/admin-nav/auth.setup.ts), a synthetic super admin made
 * in that same disposable database.
 */

const LOOPBACK = new Set(['127.0.0.1', 'localhost']);
const DESIGN_KEY = 'site.frontend_design';
const FORM_KEYS = [
  'home.sections', 'home.record_of_the_week', 'home.aflw_leaders', 'grid_solver.audience', 'early_access.open',
  'early_access.intro', 'early_access.questions', 'early_access.notify', 'early_access.notify_to',
  'search.placeholders_afl', 'search.placeholders_aflw', 'search.placeholder_interval',
  'search.placeholder_animation', 'site.frontend_theme', 'site.frontend_layout',
];

const EVIDENCE_DIR = process.env.AFLDB_E2E_EVIDENCE_DIR;
const evidence: Record<string, unknown> = {};
let sql: ReturnType<typeof postgres>;

function decode(value: unknown): unknown {
  // site_settings rows are stored double-encoded by the admin writers (AFLDB-ISSUE-393); decode like fromStore.
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

async function storedDesign(): Promise<unknown> {
  const rows = await sql<{ value: unknown }[]>`SELECT value FROM site_settings WHERE key = ${DESIGN_KEY}`;
  return rows.length ? decode(rows[0].value) : null;
}

async function auditCount(action: string): Promise<number> {
  const [row] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM auth_audit_log WHERE action = ${action}`;
  return row.n;
}

async function formRows(): Promise<Map<string, { value: string; updated: string }>> {
  const rows = await sql<{ key: string; value: string; updated: string }[]>`
    SELECT key, value::text AS value, to_char(updated_at, 'YYYY-MM-DD"T"HH24:MI:SS.US') AS updated
      FROM site_settings WHERE key = ANY(${FORM_KEYS}) ORDER BY key`;
  return new Map(rows.map((row) => [row.key, { value: row.value, updated: row.updated }]));
}

function settingsForm(page: Page): Locator {
  return page.locator('form', { has: page.getByRole('button', { name: /^(Save settings|Saving…)$/ }) });
}

function designSection(page: Page): Locator {
  return page.locator('[data-site-design-settings]');
}

async function shownSelection(page: Page): Promise<{ line: string | null; checked: string | null; expected: string | null }> {
  const section = designSection(page);
  const form = section.locator('form').first();
  return {
    line: await section.locator('[data-site-design-selected]').getAttribute('data-site-design-selected'),
    checked: await form.locator('input[name="design"]:checked').getAttribute('value').catch(() => null),
    expected: await form.locator('input[name="expected"]').getAttribute('value'),
  };
}

async function saveDesign(page: Page, design: string | null): Promise<void> {
  const form = designSection(page).locator('form').first();
  if (design) await form.locator(`input[name="design"][value="${design}"]`).check();
  await form.getByRole('button', { name: 'Save for next release' }).click();
  // The pending state flips the button to "Saving…"; wait until it is back.
  await expect(form.getByRole('button', { name: 'Save for next release' })).toBeEnabled({ timeout: 30_000 });
}

async function capture(page: Page, name: string): Promise<void> {
  if (!EVIDENCE_DIR) return;
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  await designSection(page).screenshot({ path: join(EVIDENCE_DIR, `${name}.png`) });
}

test.describe('ISSUE-417 site design save and settings save', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeAll(async ({ baseURL }) => {
    if (process.env.AFLDB_E2E_ALLOW_DESIGN_SAVE !== '1') throw new Error('AFLDB_E2E_ALLOW_DESIGN_SAVE=1 is required');
    if (!baseURL || !LOOPBACK.has(new URL(baseURL).hostname)) throw new Error(`refusing a non-loopback base URL: ${baseURL}`);
    const dsn = process.env.AFLDB_TEST_DATABASE_URL ?? '';
    const url = dsn ? new URL(dsn) : null;
    const name = url?.pathname.slice(1) ?? '';
    if (!url || url.hostname !== '127.0.0.1' || !/^afldb_v2_[a-z0-9_]+_test$/.test(name) || process.env.AFLDB_V2_ISOLATED_PG !== '1') {
      throw new Error('refusing: AFLDB_TEST_DATABASE_URL must name an isolated afldb_v2_*_test database on 127.0.0.1');
    }
    sql = postgres(dsn, { max: 1, onnotice: () => {} });
    evidence.database = name;
  });

  test.afterAll(async () => {
    await sql?.end({ timeout: 5 });
    if (EVIDENCE_DIR) {
      mkdirSync(EVIDENCE_DIR, { recursive: true });
      writeFileSync(join(EVIDENCE_DIR, 'site-design-save-evidence.json'), `${JSON.stringify(evidence, null, 2)}\n`);
    }
  });

  test('a save shows the stored selection; an unchanged second save and a double click cannot revert it', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/admin/settings');
    const start = await shownSelection(page);
    const startStored = await storedDesign();
    const ready = await designSection(page).locator('form').first()
      .locator('input[name="design"]:not([disabled])').evaluateAll((inputs) => inputs.map((i) => (i as HTMLInputElement).value));
    const target = ready.find((value) => value !== start.line);
    expect(target, `a ready design other than ${start.line}`).toBeTruthy();
    const back = start.line!;
    const audits0 = await auditCount('settings.design_selected');

    await saveDesign(page, target!);
    const notice = designSection(page).locator('form').first().locator('p.notice').first();
    await expect(notice).toContainText('Saved as the design for the next release');
    const afterSave = await shownSelection(page);
    expect(afterSave).toEqual({ line: target, checked: target, expected: target });
    expect(await storedDesign()).toBe(target);
    expect(await auditCount('settings.design_selected')).toBe(audits0 + 1);
    await capture(page, '01-after-save');

    // The 22 Dec 2026 DEV failure: a second click re-saved the stale design. Now it is a no-op.
    await saveDesign(page, null);
    await expect(notice).toContainText('is already the design selected for the next release. Nothing was changed.');
    const afterSecond = await shownSelection(page);
    expect(afterSecond).toEqual({ line: target, checked: target, expected: target });
    expect(await storedDesign()).toBe(target);
    expect(await auditCount('settings.design_selected')).toBe(audits0 + 1);
    await capture(page, '02-after-unchanged-second-save');

    // A rapid double click back to the starting design: one change, one audit row.
    const form = designSection(page).locator('form').first();
    await form.locator(`input[name="design"][value="${back}"]`).check();
    await form.getByRole('button', { name: 'Save for next release' }).dblclick();
    await expect(form.getByRole('button', { name: 'Save for next release' })).toBeEnabled({ timeout: 30_000 });
    await expect.poll(storedDesign).toBe(back);
    await expect.poll(async () => (await shownSelection(page)).checked).toBe(back);
    expect(await shownSelection(page)).toEqual({ line: back, checked: back, expected: back });
    expect(await auditCount('settings.design_selected')).toBe(audits0 + 2);

    await page.reload();
    expect(await shownSelection(page)).toEqual({ line: back, checked: back, expected: back });
    expect(errors).toEqual([]);
    evidence.designSave = { start, startStored, target, afterSave, afterSecond, auditRowsAdded: 2, pageErrors: errors };
  });

  test('a stale tab is refused, writes nothing and switches to the stored selection', async ({ page, context }) => {
    await page.goto('/admin/settings');
    const stale = await context.newPage();
    await stale.goto('/admin/settings');
    const start = (await shownSelection(page)).line!;
    const ready = await designSection(page).locator('form').first()
      .locator('input[name="design"]:not([disabled])').evaluateAll((inputs) => inputs.map((i) => (i as HTMLInputElement).value));
    const [first, second] = ready.filter((value) => value !== start);
    expect(second, 'two other ready designs').toBeTruthy();
    const audits0 = await auditCount('settings.design_selected');

    await saveDesign(page, first);
    await expect(designSection(page).locator('form').first().locator('p.notice').first()).toContainText('Saved as the design');
    expect(await storedDesign()).toBe(first);

    await saveDesign(stale, second);
    const alert = designSection(stale).locator('form').first().locator('[role="alert"]');
    await expect(alert).toContainText('The selection changed to');
    await expect(alert).toContainText('Nothing was saved.');
    await expect(designSection(stale).locator('form').first().locator('p.notice:not([role])')).toHaveCount(0);
    expect(await shownSelection(stale)).toEqual({ line: first, checked: first, expected: first });
    expect(await storedDesign()).toBe(first);
    expect(await auditCount('settings.design_selected')).toBe(audits0 + 1);
    await capture(stale, '03-stale-tab-refused');

    // Restore the starting selection through the form (one more real change).
    await saveDesign(page, start);
    expect(await storedDesign()).toBe(start);
    await stale.close();
    evidence.staleTab = { start, first, refusedSecond: second, auditRowsAdded: 2 };
  });

  test('a settings save after another tab changed the design shows the stored design (key remount, review A-L2)', async ({ page, context }) => {
    await page.goto('/admin/settings');
    const start = (await shownSelection(page)).line!;
    const ready = await designSection(page).locator('form').first()
      .locator('input[name="design"]:not([disabled])').evaluateAll((inputs) => inputs.map((i) => (i as HTMLInputElement).value));
    const [first, second] = ready.filter((value) => value !== start);
    expect(second, 'two other ready designs').toBeTruthy();

    // This tab saves one design: its answer carries `selected`, and nothing is revalidated.
    await saveDesign(page, first);
    await expect(designSection(page).locator('form').first().locator('p.notice').first()).toContainText('Saved as the design');
    expect((await shownSelection(page)).line).toBe(first);

    // Another tab, loaded afterwards, saves a different one.
    const other = await context.newPage();
    await other.goto('/admin/settings');
    await saveDesign(other, second);
    await expect(designSection(other).locator('form').first().locator('p.notice').first()).toContainText('Saved as the design');
    expect(await storedDesign()).toBe(second);
    await other.close();

    // The first tab still shows its own answer until something revalidates the page.
    expect((await shownSelection(page)).line).toBe(first);

    // A settings save that changes something revalidates the page: the section, keyed by the stored design, starts
    // again from the server's value rather than keeping the older answer's selection.
    const theme = await page.locator('input[name="frontendTheme"]:checked').getAttribute('value');
    const otherTheme = await page.locator(`input[name="frontendTheme"]:not([value="${theme}"])`).first().getAttribute('value');
    await page.locator(`input[name="frontendTheme"][value="${otherTheme}"]`).check();
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect(settingsForm(page).locator('p.notice').first()).toContainText(/^Saved\./);
    await expect.poll(async () => (await shownSelection(page)).line).toBe(second);
    const afterRevalidate = await shownSelection(page);
    expect(afterRevalidate).toEqual({ line: second, checked: second, expected: second });
    await capture(page, '04-key-remount-after-settings-save');

    // Restore: the starting design through the form (now posting the right `expected`), then the theme.
    await saveDesign(page, start);
    await expect(designSection(page).locator('form').first().locator('p.notice').first()).toContainText('Saved as the design');
    expect(await storedDesign()).toBe(start);
    await page.reload();
    await page.locator(`input[name="frontendTheme"][value="${theme}"]`).check();
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect(settingsForm(page).locator('p.notice').first()).toHaveText('Saved. 1 setting was updated.');
    evidence.keyRemount = { start, savedHere: first, savedElsewhere: second, afterRevalidate, themeFrom: theme, themeTo: otherTheme };
  });

  test('settings save: an unchanged save writes and audits nothing; one change writes one key', async ({ page }) => {
    await page.goto('/admin/settings');
    const save = page.getByRole('button', { name: 'Save settings' });
    const settingsNotice = settingsForm(page).locator('p.notice').first();
    const audits0 = await auditCount('settings.saved');
    const designBefore = await storedDesign();

    // Establish the rows (a fresh database has none, and an absent row is always written).
    await save.click();
    await expect(settingsNotice).toContainText(/^Saved\. \d+ settings? (was|were) updated\.$|^Nothing changed/);
    const baseline = await formRows();
    expect([...baseline.keys()].sort()).toEqual([...FORM_KEYS].sort());
    const audits1 = await auditCount('settings.saved');

    await page.reload();
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect(settingsForm(page).locator('p.notice').first())
      .toHaveText('Nothing changed. No settings were written.');
    expect(await formRows()).toEqual(baseline);
    expect(await auditCount('settings.saved')).toBe(audits1);

    // Change one setting: the theme.
    await page.reload();
    const current = await page.locator('input[name="frontendTheme"]:checked').getAttribute('value');
    const other = await page.locator(`input[name="frontendTheme"]:not([value="${current}"])`).first().getAttribute('value');
    await page.locator(`input[name="frontendTheme"][value="${other}"]`).check();
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect(settingsForm(page).locator('p.notice').first()).toHaveText('Saved. 1 setting was updated.');
    const after = await formRows();
    const changed = FORM_KEYS.filter((key) => JSON.stringify(after.get(key)) !== JSON.stringify(baseline.get(key)));
    expect(changed).toEqual(['site.frontend_theme']);
    expect(await auditCount('settings.saved')).toBe(audits1 + 1);
    const [last] = await sql<{ detail: { changed: string[] } }[]>`
      SELECT detail FROM auth_audit_log WHERE action = 'settings.saved' ORDER BY id DESC LIMIT 1`;
    expect(last.detail.changed).toEqual(['site.frontend_theme']);
    expect(await storedDesign()).toBe(designBefore);

    // Put the theme back (one more change), so the database ends as it began.
    await page.reload();
    await page.locator(`input[name="frontendTheme"][value="${current}"]`).check();
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect(settingsForm(page).locator('p.notice').first()).toHaveText('Saved. 1 setting was updated.');
    evidence.settingsSave = {
      firstSaveAuditRows: audits1 - audits0, unchangedSaveAuditRows: 0, oneChange: changed, themeFrom: current, themeTo: other,
    };
  });
});
