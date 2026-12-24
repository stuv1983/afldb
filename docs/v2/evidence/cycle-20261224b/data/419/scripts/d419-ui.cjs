// Stream data (c24b, AFLDB-ISSUE-419): the real page on the PRIVATE stand-in only (127.0.0.1:55931, app 127.0.0.1:3816). Synthetic administrators, real login,
// real TOTP, real Server Actions of the DEV release's build. The crypto helpers are stream J's (cycle-20261224/426/scripts/ui-j.cjs).
//   node d419-ui.cjs seed <outdir>                                      (AFLDB_OWNER_DATABASE_URL = the stand-in) two synthetic administrators
//   node d419-ui.cjs perms <outdir> <baseUrl>                           anonymous and plain-admin refusal
//   node d419-ui.cjs <accept|reopen> <outdir> <baseUrl> <dob|backlog>   one decision through the form, then screenshots at 1280 and 390
'use strict';
const { createHmac, randomBytes, scryptSync } = require('node:crypto');
const { existsSync, readFileSync, writeFileSync, mkdirSync } = require('node:fs');
const { join } = require('node:path');
const [mode, out, base, kind] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const PAGE = '/admin/player-links/discrepancies';
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function b32(bytes) {
  let bits = 0, val = 0, s = '';
  for (const b of bytes) { val = (val << 8) | b; bits += 8; while (bits >= 5) { s += A[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) s += A[(val << (5 - bits)) & 31];
  return s;
}
function b32decode(s) {
  let bits = 0, val = 0; const o = [];
  for (const c of s.replace(/=+$/, '')) { val = (val << 5) | A.indexOf(c); bits += 5; if (bits >= 8) { o.push((val >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(o);
}
function totp(secret, at = Date.now()) {
  const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / 30)));
  const d = createHmac('sha1', b32decode(secret)).update(counter).digest(); const off = d[d.length - 1] & 15;
  return String((d.readUInt32BE(off) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
function hash(password) {
  const salt = randomBytes(32);
  const key = scryptSync(password, salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 128 * 1024 * 1024 });
  return ['scrypt', 2 ** 15, 8, 1, salt.toString('base64url'), key.toString('base64url')].join('$');
}

async function seed() {
  const postgres = require('postgres');
  const u = new URL(process.env.AFLDB_OWNER_DATABASE_URL);
  if (u.hostname !== '127.0.0.1' || u.port !== '55931') throw new Error('refusing: not the private stand-in');
  const sql = postgres(u.href, { max: 1, onnotice: () => {} });
  const [c] = await sql`SELECT current_setting('cluster_name') AS n`;
  if (c.n !== 'afldb_v2_isolated') throw new Error('refusing: not an isolated cluster');
  const who = {};
  for (const role of ['super_admin', 'admin']) {
    const email = `d419-${role.replace('_', '-')}@example.invalid`; const password = randomBytes(18).toString('base64url'); const secret = b32(randomBytes(20));
    const [r] = await sql`INSERT INTO auth_users (email, role, password_hash, totp_secret) VALUES (${email}, ${role}, ${hash(password)}, ${secret}) RETURNING id`;
    who[role] = { email, password, secret }; console.log(`seeded synthetic ${role} id=${r.id}`);
  }
  writeFileSync(join(out, 'admin.json'), JSON.stringify(who), { mode: 0o600 }); await sql.end({ timeout: 5 });
}
const STATE = join(out, 'state.json');
async function open(role, width, height) {
  if (!/^http:\/\/127\.0\.0\.1:3816$/.test(base)) throw new Error('refusing: loopback 3816 only');
  const { chromium } = require('@playwright/test');
  const browser = await chromium.launch(); const reuse = role === 'super_admin' && existsSync(STATE);
  const context = await browser.newContext({ viewport: { width, height }, ...(reuse ? { storageState: STATE } : {}) });
  const s = { browser, errors: [], off: 0 };
  await context.route((x) => new URL(x).hostname !== '127.0.0.1', (r) => { s.off += 1; return r.abort(); });
  s.page = await context.newPage(); s.page.on('console', (m) => m.type() === 'error' && s.errors.push(m.text().slice(0, 160)));
  if (role && !reuse) {
    const w = JSON.parse(readFileSync(join(out, 'admin.json'), 'utf8'))[role]; await s.page.goto(`${base}/admin/login`);
    const d = s.page.getByRole('button', { name: 'Decline' }); if (await d.count() > 0) await d.click();
    await s.page.locator('input[name="email"]').fill(w.email); await s.page.locator('input[name="password"]').fill(w.password); await s.page.locator('input[name="totp"]').fill(totp(w.secret));
    await s.page.getByRole('button', { name: 'Sign in' }).click(); await s.page.waitForURL(/\/admin(?!\/login)/, { timeout: 20000 });
    if (role === 'super_admin') { await context.storageState({ path: STATE }); require('node:fs').chmodSync(STATE, 0o600); }
  }
  return s;
}
const done = async (s) => { console.log(`console errors=${s.errors.length} off-host requests=${s.off}`); s.errors.forEach((e) => console.log('  ' + e)); await s.browser.close(); };
async function perms() {
  const s = await open(null, 1280, 800); const r = await s.page.request.get(base + PAGE, { maxRedirects: 0 });
  console.log(`anonymous -> ${r.status()} ${(r.headers().location ?? '').replace(base, '')}`); await done(s);
  const a = await open('admin', 1280, 800); await a.page.goto(base + PAGE);
  console.log(`plain admin -> ${new URL(a.page.url()).pathname}; page heading shown=${await a.page.getByRole('heading', { name: 'Player discrepancies' }).count()}`); await done(a);
}
async function decide() {
  const [heading, param] = kind === 'dob' ? ['dob-heading', 'dob'] : ['backlog-heading', 'backlog'];
  const openView = `${base}${PAGE}`; const acceptedView = `${base}${PAGE}?${param}=accepted`;
  const s = await open('super_admin', 1280, 900); const { page } = s;
  await page.goto(mode === 'accept' ? openView : acceptedView);
  const button = mode === 'accept' ? (kind === 'dob' ? 'Accept: keep the stored date' : 'Accept discrepancy') : 'Reopen this acceptance';
  const forms = page.locator(`section[aria-labelledby="${heading}"] form`).filter({ has: page.getByRole('button', { name: button }) });
  console.log(`${mode} ${kind}: forms offered=${await forms.count()}`);
  const id = await forms.first().locator('input[name="issueId"]').inputValue();
  const form = page.locator(`section[aria-labelledby="${heading}"] form:has(input[name="issueId"][value="${id}"])`);
  if (mode === 'accept') {   // a whitespace-only reason is refused by the server first
    await form.locator('textarea').fill('            '); await form.getByRole('button', { name: button }).click();
    await form.getByRole('alert').waitFor({ timeout: 15000 }); console.log(`whitespace reason -> ${await form.getByRole('alert').innerText()}`);
  }
  await form.locator('textarea').fill(`Stand-in rehearsal: ${mode} through the real page (synthetic administrator).`);
  await form.getByRole('button', { name: button }).click(); await form.waitFor({ state: 'detached', timeout: 20000 });
  await page.waitForTimeout(1500); await page.goto(mode === 'accept' ? acceptedView : openView);
  const text = await page.locator(`section[aria-labelledby="${heading}"]`).innerText();
  console.log(`issue ${id} left the list; the ${mode === 'accept' ? 'accepted' : 'open'} view names it: ${text.includes(id)}`); await done(s);
  for (const [w, h] of [[1280, 900], [390, 844]]) {
    const v = await open('super_admin', w, h); await v.page.goto(mode === 'accept' ? acceptedView : openView);
    const d = v.page.getByRole('button', { name: 'Decline' }); if (await d.count() > 0) await d.click();
    await v.page.evaluate(() => document.querySelectorAll('main details').forEach((x) => { x.open = true; })); await v.page.locator(`#${heading}`).scrollIntoViewIfNeeded();
    const over = await v.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await v.page.locator(`#${heading}`).evaluate((e) => e.scrollIntoView()); await v.page.screenshot({ path: join(out, `${mode}-${kind}-${w}.png`) }); console.log(`shot ${mode}-${kind}-${w} overflow=${over}`); await done(v);
  }
}
({ seed, perms, accept: decide, reopen: decide }[mode] ?? (() => { throw new Error('mode'); }))().catch((e) => { console.log(`FAILED ${String(e.stack ?? e).split('\n').slice(0, 3).join(' / ')}`); process.exit(1); });
