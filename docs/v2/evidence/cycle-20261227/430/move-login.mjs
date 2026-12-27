// AFLDB-ISSUE-430, cycle c1227: a super administrator moves to a new address with the application's own screens:
// invite, enrol, deactivate the old account, and back again. Synthetic accounts, disposable isolated database, through a proxy.
//   node move-login.mjs <proxy base url> <state.json> <label>        (under isolated-pg.ts run; the old account made by create-admin.ts)
// Every secret value it meets is added to state.secrets, for ../../cycle-20261226/430/leaks.mjs to search the logs with.
import { createHmac, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(`${process.cwd()}/package.json`);
const { chromium } = require('@playwright/test'), postgres = require('postgres');
const [, , BASE, STATE, LABEL] = process.argv;
if (process.env.AFLDB_V2_ISOLATED_PG !== '1') throw new Error('REFUSE: not under isolated-pg.ts run');
const sql = postgres(process.env.AFLDB_OWNER_DATABASE_URL ?? process.env.AFLDB_TEST_DATABASE_URL, { max: 1 });
const state = JSON.parse(readFileSync(STATE, 'utf8'));
const save = () => writeFileSync(STATE, JSON.stringify(state), { mode: 0o600 });
const secret = (v) => { state.secrets.push(v); save(); return v; };
let pass = 0, fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : `  got ${JSON.stringify(got)} want ${JSON.stringify(want)}`}`); };
const totp = (key, step) => {
  const bits = [...key].map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('');
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step));
  const d = createHmac('sha1', Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)))).update(msg).digest();
  return String((d.readUInt32BE(d[19] & 15) & 0x7fffffff) % 1e6).padStart(6, '0');
};
const used = new Map(); // a code works once, so each sign-in waits for a step the account has not used
const code = async (a) => { let s; while ((s = Math.floor(Date.now() / 30000)) <= (used.get(a.email) ?? 0)) await new Promise((r) => setTimeout(r, 500)); used.set(a.email, s); return totp(a.key, s); };
const browser = await chromium.launch();
const open = async () => { const ctx = await browser.newContext(); await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: BASE }]); return ctx.newPage(); };
const says = (page, role, text) => page.waitForSelector(`p[role=${role}]:has-text("${text}")`, { timeout: 20000 }).then(() => true, () => false);
const signIn = async (a) => {
  const page = await open(); await page.goto(`${BASE}/admin/login`);
  await page.fill('input[name=email]', a.email); await page.fill('input[name=password]', a.password); await page.fill('input[name=totp]', await code(a));
  await page.click('button[type=submit]');
  const ok = await Promise.race([page.waitForURL((u) => u.pathname === '/admin', { timeout: 20000 }).then(() => true, () => false), says(page, 'alert', 'Sign-in failed').then(() => false)]);
  return { page, ok };
};
const signedIn = async (page) => { await page.goto(`${BASE}/admin/admins`); return new URL(page.url()).pathname === '/admin/admins'; };
const id = async (a) => (await sql`SELECT id FROM auth_users WHERE email = ${a.email}`)[0]?.id;
const lifecycle = async (page, a, button) => { // the control in the account's own card, found by its hidden user id
  await page.goto(`${BASE}/admin/admins`);
  const uid = await id(a);
  if (button === 'Reactivate') { await page.click(`details:has(input[name=userId][value="${uid}"]) > summary`); await page.locator(`form:has(input[name=userId][value="${uid}"]) button:has-text("Reactivate")`).first().click(); return says(page, 'status', 'can sign in again'); }
  const card = page.locator(`:has(> div form input[name=userId][value="${uid}"])`).last();
  await card.locator('button:text-is("Deactivate")').click();
  await page.fill(`#deactivate-reason-${uid}`, 'moved to a new address'); await page.fill(`#deactivate-confirm-${uid}`, a.email);
  await page.click('button:has-text("Deactivate account")');
  return says(page, 'status', 'is deactivated and signed out');
};
const old = state.old, fresh = { email: `zqnew-${LABEL}@example.invalid`, password: secret(`zqpass-${randomBytes(12).toString('hex')}`) };

const first = await signIn(old), second = await signIn(old);
eq('the old account signs in, on two devices', [first.ok, second.ok], [true, true]);
const oldId = await id(old);
await sql`INSERT INTO data_edits (table_name, row_id, field_group, old_values, new_values, admin_user_id) VALUES ('players', 1, ${`zq-${LABEL}`}, '{}', '{}', ${oldId})`
  .catch((e) => { throw new Error(`attribution row: ${e.message}`); });

await first.page.goto(`${BASE}/admin/admins`);
await first.page.fill('input[name=email]', fresh.email); await first.page.selectOption('select[name=role]', 'super_admin');
await first.page.click('button:has-text("Create invite")');
const link = (await first.page.locator('p.notice code').textContent({ timeout: 20000 })).trim();
const token = secret(link.split('/').at(-1));
eq('the invite link is for this site', link.startsWith(`${BASE}/admin/invite/`), true);

const page = await open(); const referrers = [];
page.on('request', (r) => { const v = r.headers().referer; if (v?.includes(token)) referrers.push(r.url()); });
await page.goto(`${BASE}/admin/invite/${token}`);
await page.evaluate(() => { window.dispatchEvent(new ErrorEvent('error', { message: `zqfailure at ${location.href}` })); });
await page.fill('input[name=password]', fresh.password); await page.fill('input[name=confirmPassword]', fresh.password); await page.click('button:has-text("Continue")');
fresh.key = secret((await page.locator('details code').textContent({ timeout: 20000 })).trim());
await page.fill('input[name=totp]', await code(fresh)); await page.click('button:has-text("Confirm")');
await page.waitForURL('**/admin/login', { timeout: 20000 });
console.log(`INFO requests whose referrer held the token: ${referrers.length}`);
await page.waitForTimeout(1000);
const [report] = await sql`SELECT route, detail FROM app_health_events ORDER BY id DESC LIMIT 1`;
console.log(`INFO failure report stored the token: ${report ? [report.route, report.detail].join(' ').includes(token) : 'no report'}`);

const now = await signIn(fresh);
eq('the new account signs in while the old one still works', [now.ok, await signedIn(first.page)], [true, true]);
eq('the new account deactivates the old one', await lifecycle(now.page, old, 'Deactivate'), true);
eq('both old sessions are dead', [await signedIn(first.page), await signedIn(second.page)], [false, false]);
eq('the old account cannot sign in', (await signIn(old)).ok, false);
eq('the used invite does nothing', await (async () => { const p = await open(); await p.goto(`${BASE}/admin/invite/${token}`); return p.textContent('h1'); })(), 'Invite not available');
const row = async () => (await sql`SELECT id, disabled_at IS NOT NULL AS disabled FROM auth_users WHERE email = ${old.email}`)[0];
eq('the old account keeps its id', await row(), { id: oldId, disabled: true });
eq('its edits still name it', (await sql`SELECT admin_user_id AS id FROM data_edits WHERE field_group = ${`zq-${LABEL}`}`)[0].id, oldId);
const newId = await id(fresh);
const trail = async () => (await sql`SELECT action, actor_user_id AS actor, (detail->>'targetUserId')::int AS target FROM auth_audit_log
  WHERE action IN ('admin.invited', 'admin.invite_accepted', 'admin.deactivated', 'admin.reactivated') AND (detail->>'email' = ${fresh.email} OR (detail->>'targetUserId')::int IN (${oldId}, ${newId})) ORDER BY id`).map((r) => [r.action, r.actor, r.target]);
const moved = [['admin.invited', oldId, null], ['admin.invite_accepted', null, null], ['admin.deactivated', newId, oldId]];
eq('the audit trail links the two accounts', (await trail()).slice(-3), moved);

eq('rollback: the new account reactivates the old one', await lifecycle(now.page, old, 'Reactivate'), true);
eq('rollback: no old session comes back', await signedIn(first.page), false);
const back = await signIn(old);
eq('rollback: the old account signs in with its old password and authenticator', back.ok, true);
eq('rollback: the old account deactivates the new one', await lifecycle(back.page, fresh, 'Deactivate'), true);
eq('rollback: the new session is dead', await signedIn(now.page), false);
eq('rollback: the audit trail records it', (await trail()).slice(-2), [['admin.reactivated', newId, oldId], ['admin.deactivated', oldId, newId]]);
await browser.close(); await sql.end();
console.log(`TOTAL pass ${pass} fail ${fail}`);
process.exit(fail ? 1 : 0);
