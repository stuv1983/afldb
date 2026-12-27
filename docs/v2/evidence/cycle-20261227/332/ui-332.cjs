// AFLDB-ISSUE-332 browser evidence: /admin/player-links/afl-api on a PRIVATE disposable copy, loopback ports 3750-3754.
// Synthetic administrator, real login form, real TOTP, real Server Action. Adapted from cycle-20261223b/mig120/scripts/ui-q.cjs.
//   node ui-332.cjs seed <outdir>                      inside `isolated-pg run afldb_v2_c332ui*_test`
//   node ui-332.cjs scan <outdir> <baseUrl> <design>   screenshots and axe, light and dark, 1440 and 390 px
//   node ui-332.cjs flow <outdir> <baseUrl> <design>   tick, confirm, read the result
'use strict';
const { createHmac, randomBytes, scryptSync } = require('node:crypto');
const { readFileSync, writeFileSync, mkdirSync } = require('node:fs');
const { join } = require('node:path');

const [mode, out, base, design] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const PAGE = '/admin/player-links/afl-api';
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const b32 = (bytes) => {
  let bits = 0, val = 0, s = '';
  for (const b of bytes) { val = (val << 8) | b; bits += 8; while (bits >= 5) { s += A[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  return bits > 0 ? s + A[(val << (5 - bits)) & 31] : s;
};
const unb32 = (s) => {
  let bits = 0, val = 0; const o = [];
  for (const c of s) { val = (val << 5) | A.indexOf(c); bits += 5; if (bits >= 8) { o.push((val >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(o);
};
const totp = (secret) => {
  const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const d = createHmac('sha1', unb32(secret)).update(counter).digest(); const off = d[d.length - 1] & 15;
  return String((d.readUInt32BE(off) & 0x7fffffff) % 1_000_000).padStart(6, '0');
};

async function seed() {
  const db = process.env.AFLDB_OWNER_DATABASE_URL;
  if (!/^\/afldb_v2_c332ui[a-z0-9_]*_test$/.test(new URL(db).pathname) || new URL(db).hostname !== '127.0.0.1') throw new Error('refusing: not a 332 UI copy');
  const owner = require('postgres')(db, { max: 1, onnotice: () => {} });
  const password = randomBytes(18).toString('base64url'), secret = b32(randomBytes(20)), salt = randomBytes(32);
  const key = scryptSync(password, salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 128 * 1024 * 1024 });
  const hash = ['scrypt', 2 ** 15, 8, 1, salt.toString('base64url'), key.toString('base64url')].join('$');
  await owner`INSERT INTO auth_users (email, role, password_hash, totp_secret) VALUES ('ui332@example.invalid', 'super_admin', ${hash}, ${secret})`;
  writeFileSync(join(out, 'admin.json'), JSON.stringify({ email: 'ui332@example.invalid', password, secret }), { mode: 0o600 });
  await owner.end({ timeout: 5 });
  console.log('seeded a synthetic administrator');
}

async function open(width, height, theme) {
  if (!/^http:\/\/127\.0\.0\.1:375[0-4]$/.test(base)) throw new Error('refusing: base must be loopback 3750-3754');
  const browser = await require('@playwright/test').chromium.launch();
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme });
  await context.addInitScript((t) => { try { localStorage.setItem('theme', t); localStorage.setItem('afldb-theme', t); } catch { /* none */ } }, theme);
  await context.route((url) => url.hostname !== '127.0.0.1', (r) => r.abort());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const who = JSON.parse(readFileSync(join(out, 'admin.json'), 'utf8'));
  await page.goto(`${base}/admin/login`);
  const decline = page.getByRole('button', { name: 'Decline' });
  if (await decline.count() > 0) await decline.click();
  await page.locator('input[name="email"]').fill(who.email);
  await page.locator('input[name="password"]').fill(who.password);
  // A TOTP step is single use: wait for the next one so four sign-ins in a row are all accepted.
  await page.waitForTimeout(30_500 - (Date.now() % 30_000));
  await page.locator('input[name="totp"]').fill(totp(who.secret));
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(/\/admin(?!\/login)/, { timeout: 30_000 });
  return { browser, page, errors };
}

async function scan() {
  const { default: AxeBuilder } = require('@axe-core/playwright');
  let failed = 0;
  for (const theme of ['light', 'dark']) {
    const { browser, page, errors } = await open(1440, 1000, theme);
    for (const [width, height] of [[1440, 1000], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await page.goto(`${base}${PAGE}`);
      await page.waitForSelector('h1');
      const box = page.getByRole('checkbox').first();
      const ticked = await page.getByRole('checkbox', { checked: true }).count();
      if (await box.count() > 0) await box.check(); // scan the enabled state of the form too
      await page.mouse.move(0, 0); // the resting state; the hovered row is measured on its own below
      const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
      await page.locator('tbody tr').first().hover();
      const hovered = (await new AxeBuilder({ page }).include('tbody tr:first-child').withTags(WCAG).analyze()).violations;
      await page.mouse.move(0, 0);
      const cut = await page.locator('.table-wrap').evaluateAll((els) => els.map((el) => el.scrollWidth - el.clientWidth));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      failed += violations.length;
      console.log(`${design} ${theme} ${width}: theme=${await page.evaluate(() => document.documentElement.dataset.theme ?? '')} boxes=${await page.getByRole('checkbox').count()} ticked-on-arrival=${ticked} wcag-violations=${violations.length} page-overflow=${overflow}px table-overflow=${cut.join('/')}px errors=${errors.length}`);
      for (const v of violations) console.log(`  ${v.id} (${v.impact}): ${v.nodes.length} node(s), first ${v.nodes[0].target.join(' ')}`);
      for (const v of hovered) console.log(`  hovered row, ${v.id}: ${v.nodes.length} node(s), ${JSON.stringify(v.nodes[0].any[0]?.data ?? {}).slice(0, 200)}`);
      if (theme === 'light') await page.screenshot({ path: join(out, `${design}-${width}.png`), fullPage: true });
      else if (width === 1440) await page.screenshot({ path: join(out, `${design}-dark-${width}.png`), fullPage: true });
    }
    await browser.close();
  }
  process.exitCode = failed === 0 ? 0 : 1;
}

async function flow() {
  const { browser, page, errors } = await open(1440, 1000, 'light');
  await page.goto(`${base}${PAGE}`);
  const ready = page.getByRole('heading', { name: /Ready to confirm/ });
  console.log(await ready.innerText());
  const boxes = page.getByRole('checkbox');
  const button = page.getByRole('button', { name: /^Confirm \d+ players?$/ });
  console.log(`nothing ticked: button disabled ${await button.isDisabled()}`);
  await boxes.nth(0).check(); await boxes.nth(1).check();
  console.log(`two ticked, no note: "${await button.innerText()}" disabled ${await button.isDisabled()}`);
  await page.getByLabel(/Note for every ticked player/).fill('Checked against the draft record (332 browser run, synthetic admin).');
  await button.click();
  await page.locator('ul[role="status"]').waitFor({ timeout: 60_000 });
  console.log(await page.locator('ul[role="status"]').innerText());
  await page.getByRole('heading', { name: /Linked, waiting for the next settle \(2\)/ }).waitFor({ timeout: 30_000 });
  console.log(await ready.innerText());
  await page.screenshot({ path: join(out, `flow-after-${design}-1440.png`), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: join(out, `flow-after-${design}-390.png`), fullPage: true });
  const anonymous = await (await require('@playwright/test').request.newContext()).get(`${base}${PAGE}`, { maxRedirects: 0 });
  console.log(`signed out: ${anonymous.status()} ${anonymous.headers().location ?? ''}; page errors ${errors.length}`);
  await browser.close();
}

({ seed, scan, flow })[mode]().catch((error) => { console.error(error); process.exit(1); });
