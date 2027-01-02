import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';
import postgres from 'postgres';

import { generateTotpSecret, hashPassword } from '../../src/lib/auth/crypto';
import { SITE_LAYOUTS, SITE_THEMES } from '../../src/lib/site-settings';
import { totpCode } from '../admin-nav/totp';

/**
 * AFLDB-ISSUE-452 in a browser: every account here is made by this file in an isolated database (the config refuses
 * any other) and the real login form, page and Server Actions are used.
 */
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL!, { max: 1, onnotice: () => {} });
const PASSWORD = `pw-${randomUUID()}`;
const EVIDENCE = process.env.AFLDB_E2E_EVIDENCE_DIR;
const made: number[] = [];

type Account = { id: number; email: string; secret: string };

async function account(role: 'admin' | 'super_admin', label: string, disabled = false): Promise<Account> {
  const secret = generateTotpSecret();
  const email = `i452-${label}-${randomUUID().slice(0, 8)}@example.test`;
  const [{ id }] = await sql<{ id: number }[]>`
    INSERT INTO auth_users (email, role, password_hash, totp_secret, disabled_at)
    VALUES (${email}, ${role}, ${await hashPassword(PASSWORD)}, ${secret}, ${disabled ? new Date() : null})
    RETURNING id`;
  made.push(id);
  return { id, email, secret };
}

async function signIn(page: Page, who: Account): Promise<void> {
  // A code works once; the tests sign in and delete within one 30-second step.
  await sql`UPDATE auth_users SET totp_last_step = NULL WHERE id = ${who.id}`;
  await page.goto('/admin/login');
  const decline = page.getByRole('button', { name: 'Decline' });
  // It appears after hydration and would cover the page on a phone; the answer is kept in the context's state.
  await decline.waitFor({ timeout: 10_000 }).then(() => decline.click(), () => undefined);
  await page.locator('input[name="email"]').fill(who.email);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.locator('input[name="totp"]').fill(totpCode(who.secret));
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(/\/admin(?!\/login)/);
  await sql`UPDATE auth_users SET totp_last_step = NULL WHERE id = ${who.id}`;
}

/** One super admin does everything here: the login form allows few sign-ins from one address. */
let boss: Account;
let bossState: Awaited<ReturnType<BrowserContext['storageState']>>;
test.beforeAll(async ({ browser }) => {
  boss = await account('super_admin', 'boss');
  const page = await (await browser.newContext()).newPage();
  await signIn(page, boss);
  bossState = await page.context().storageState();
  await page.context().close();
});

async function bossPage(browser: Browser, options = {}): Promise<Page> {
  const page = await (await browser.newContext({ ...options, storageState: bossState })).newPage();
  await page.goto('/admin/admins');
  return page;
}

/** The card of one account: a disclosure titled with its address, closed for a deactivated one. */
async function card(page: Page, email: string): Promise<Locator> {
  const found = page.locator('details').filter({ has: page.locator('> summary', { hasText: email }) });
  if (!(await found.evaluate((d: HTMLDetailsElement) => d.open))) await found.locator('> summary').click();
  return found;
}

async function openForm(page: Page, target: Account): Promise<Locator> {
  await (await card(page, target.email)).getByRole('button', { name: 'Delete permanently…' }).click();
  const form = page.getByRole('region', { name: `Permanently delete ${target.email}` });
  await expect(form).toBeVisible();
  return form;
}

async function fill(form: Locator, email: string, over: { password?: string; code?: string } = {}) {
  await sql`UPDATE auth_users SET totp_last_step = NULL WHERE id = ${boss.id}`; // a code works once
  await form.getByLabel(/to confirm/).fill(email);
  await form.getByLabel('Your password').fill(over.password ?? PASSWORD);
  await form.getByLabel(/code from your authenticator/).fill(over.code ?? totpCode(boss.secret));
}

const exists = async (id: number) => (await sql`SELECT 1 FROM auth_users WHERE id = ${id}`).length === 1;

test.afterAll(async () => {
  await sql`DELETE FROM admin_invites WHERE invited_by = ANY(${made})`;
  await sql`DELETE FROM auth_audit_log WHERE actor_user_id = ANY(${made}) OR detail->>'targetUserId' = ANY(${made.map(String)})`;
  await sql`DELETE FROM auth_users WHERE id = ANY(${made})`;
  await sql.end();
});

test('deletes an active admin: preview, confirmation, notice with focus, and the open session ends', async ({ browser }) => {
  const target = await account('admin', 'target');
  const theirs = await (await browser.newContext()).newPage();
  await signIn(theirs, target);
  await theirs.goto('/admin/admins');
  // An admin sees the list and no way to delete anybody.
  await expect(theirs.getByText(target.email).first()).toBeVisible();
  await expect(theirs.getByRole('button', { name: /Delete/ })).toHaveCount(0);

  const page = await bossPage(browser);
  const form = await openForm(page, target);
  await expect(form).toContainText('This cannot be undone');
  await expect(form).toContainText('use Deactivate instead');
  await expect(form.getByText(/historical records? will be kept/)).toBeVisible(); // the sign-in above
  const submit = form.getByRole('button', { name: 'Delete this account permanently' });
  await fill(form, 'somebody@example.test');
  await expect(submit).toBeDisabled();
  await fill(form, target.email);
  await expect(submit).toBeEnabled();
  await submit.click();

  const notice = page.getByRole('status').filter({ hasText: 'is permanently deleted' });
  await expect(notice).toContainText(target.email);
  await expect(notice).toContainText(`Deleted account #${target.id}`);
  await expect(notice).toBeFocused();
  await expect(page.getByRole('button', { name: 'Delete permanently…' })).toHaveCount(0);
  expect(await exists(target.id)).toBe(false);

  await theirs.goto('/admin/admins');
  await expect(theirs).toHaveURL(/\/admin\/login/);

  // History still names them, as a deleted account.
  await page.goto('/admin/audit');
  await expect(page.getByText(`#${target.id} · account deleted`).first()).toBeVisible();
});

test('refuses a wrong password and a wrong code alike, keeps the typed address and clears the secrets', async ({ browser }) => {
  const target = await account('admin', 'target');
  const page = await bossPage(browser);
  const form = await openForm(page, target);
  await expect(form.getByLabel(/to confirm/)).toBeFocused(); // the button that opened it is gone
  for (const wrong of [{ password: 'wrong password' }, { code: '000000' }]) {
    await fill(form, target.email, wrong);
    await form.getByRole('button', { name: 'Delete this account permanently' }).click();
    await expect(form.getByRole('alert')).toContainText('password or authenticator code was not accepted');
    await expect(form.getByLabel('Your password')).toBeFocused();
    await expect(form.getByLabel('Your password')).toHaveAccessibleDescription(/was not accepted/);
    await expect(form.getByLabel('Your password')).toHaveValue('');
    await expect(form.getByLabel(/to confirm/)).toHaveValue(target.email);
  }
  expect(await exists(target.id)).toBe(true);
  await form.getByRole('button', { name: 'Cancel' }).click();
  await expect(form).toBeHidden();
  const opener = (await card(page, target.email)).getByRole('button', { name: 'Delete permanently…' });
  await expect(opener).toBeFocused();
  // By keyboard again: a fresh form, without the address or the refusal of the cancelled one.
  await page.keyboard.press('Enter');
  await expect(form.getByLabel(/to confirm/)).toBeFocused();
  await expect(form.getByLabel(/to confirm/)).toHaveValue('');
  await expect(form.getByRole('alert')).toHaveCount(0);
});

test('deletes a deactivated super admin from the closed list', async ({ browser }) => {
  const target = await account('super_admin', 'old', true);
  const page = await bossPage(browser);
  const form = await openForm(page, target);
  await expect(form).not.toContainText('use Deactivate instead');
  await fill(form, target.email);
  await form.getByRole('button', { name: 'Delete this account permanently' }).click();
  await expect(page.getByRole('status').filter({ hasText: target.email })).toBeVisible();
  expect(await exists(target.id)).toBe(false);
});

test('a page left open acts on nothing: the account was deleted elsewhere', async ({ browser }) => {
  const target = await account('admin', 'target');
  const page = await bossPage(browser);
  const form = await openForm(page, target);
  await sql`DELETE FROM auth_users WHERE id = ${target.id}`;
  await fill(form, target.email);
  await form.getByRole('button', { name: 'Delete this account permanently' }).click();
  await expect(form.getByRole('alert')).toContainText('No such account');
});

test('a signed-out browser cannot reach the page', async ({ page }) => {
  await page.goto('/admin/admins');
  await expect(page).toHaveURL(/\/admin\/login/);
});

for (const [name, width, height] of [['desktop', 1440, 900], ['tablet', 834, 1112], ['phone', 390, 844], ['small phone', 375, 667], ['narrow', 320, 640]] as const) {
  test(`fits and stays usable at ${name} width`, async ({ browser }) => {
    const target = await account('admin', `a-rather-long-administrator-address-${name.replace(' ', '-')}`);
    for (const colorScheme of ['light', 'dark'] as const) {
      const page = await bossPage(browser, { viewport: { width, height }, colorScheme });
      const form = await openForm(page, target);
      await expect(form.getByText(/No historical record|historical records? will be kept/)).toBeVisible();
      // Nothing makes the page scroll sideways that did not before, and no part of the form leaves the screen.
      const box = (await form.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      for (const control of await form.locator('input:not([type=hidden]), button').all()) {
        const c = (await control.boundingBox())!;
        expect(c.x + c.width).toBeLessThanOrEqual(box.x + box.width - 8); // inside the padding, not on the border
        expect(c.height).toBeGreaterThanOrEqual(40);
      }
      // The five themes and two layouts an administrator can choose also apply here; none may push the form out.
      for (const layout of SITE_LAYOUTS) {
        for (const theme of SITE_THEMES) {
          await page.evaluate(([t, l]) => {
            document.documentElement.dataset.siteTheme = t;
            document.documentElement.dataset.siteLayout = l;
          }, [theme.value, layout.value]);
          const themed = (await form.boundingBox())!;
          expect(themed.x + themed.width, `${theme.value}/${layout.value}`).toBeLessThanOrEqual(width);
          if (EVIDENCE && layout.value === 'classic' && (name === 'desktop' || name === 'phone')) {
            mkdirSync(EVIDENCE, { recursive: true });
            await form.screenshot({ path: join(EVIDENCE, `theme-${theme.value}-${name}-${colorScheme}.png`) });
          }
        }
      }
      await page.evaluate(() => {
        document.documentElement.dataset.siteTheme = 'classic';
        document.documentElement.dataset.siteLayout = 'classic';
      });
      if (EVIDENCE) {
        mkdirSync(EVIDENCE, { recursive: true });
        await form.scrollIntoViewIfNeeded();
        await form.screenshot({ path: join(EVIDENCE, `form-${name}-${colorScheme}.png`) });
        await page.screenshot({ path: join(EVIDENCE, `page-${name}-${colorScheme}.png`), fullPage: true });
      }
      await page.context().close();
    }
  });
}
