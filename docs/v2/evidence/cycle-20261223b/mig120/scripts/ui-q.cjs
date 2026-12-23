// Stream Q (cycle 23 Dec 2026 b, ISSUE-419 / migration 120) browser evidence on PRIVATE disposable copies only, on
// loopback 127.0.0.1:3710-3719. Synthetic administrator only; real login form, real TOTP, real Server Actions.
// Adapted from stream P's ui-p.cjs (cycle 23 Dec). Modes:
//   node ui-q.cjs seed <outdir>                synthetic super admin (inside `isolated-pg run afldb_v2_q*_test`)
//   node ui-q.cjs compat <outdir> <baseUrl>    the SERVING a46d8917 app on a migration-120 copy of DEV: admin pages and
//                                              key public routes render; console errors recorded
//   node ui-q.cjs capture <outdir> <baseUrl>   the branch build: whitespace reason refused, accept (DOB + backlog),
//                                              decision history, audited reopen; 1440 and 390 px
'use strict';
const { createHmac, randomBytes, scryptSync } = require('node:crypto');
const { readFileSync, writeFileSync, appendFileSync, mkdirSync } = require('node:fs');
const { join } = require('node:path');

const [mode, out, base] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const PAGE = '/admin/player-links/discrepancies';
const log = (line) => { appendFileSync(join(out, `ui-${mode}.log`), `${new Date().toISOString()} ${mode} ${line}\n`); console.log(line); };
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
  const db = process.env.AFLDB_OWNER_DATABASE_URL;
  const name = new URL(db).pathname.slice(1);
  if (!/^afldb_v2_q(120|419)[a-z0-9_]*_test$/.test(name) || new URL(db).hostname !== '127.0.0.1') throw new Error('refusing: not a Q disposable copy');
  const owner = postgres(db, { max: 1, onnotice: () => {} });
  const email = `q-${name}-super@example.invalid`;
  const password = randomBytes(18).toString('base64url');
  const secret = b32(randomBytes(20));
  const [u] = await owner`INSERT INTO auth_users (email, role, password_hash, totp_secret)
                          VALUES (${email}, 'super_admin', ${hash(password)}, ${secret}) RETURNING id`;
  writeFileSync(join(out, 'admin.json'), JSON.stringify({ id: u.id, email, password, secret }), { mode: 0o600 });
  console.log(`seeded synthetic admin ${u.id} in ${name}`);
  await owner.end({ timeout: 5 });
}

async function open(width = 1440, height = 1000) {
  if (!/^http:\/\/127\.0\.0\.1:371[0-9]$/.test(base)) throw new Error('refusing: base must be loopback 3710-3719');
  const { chromium } = require('@playwright/test');
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width, height } });
  const state = { aborted: 0, errors: [], browser, context };
  await context.route((url) => !['127.0.0.1', 'localhost'].includes(new URL(url).hostname), (r) => { state.aborted += 1; return r.abort(); });
  state.page = await context.newPage();
  state.page.on('console', (m) => { if (m.type() === 'error') state.errors.push(m.text()); });
  return state;
}
async function signIn(page) {
  const who = JSON.parse(readFileSync(join(out, 'admin.json'), 'utf8'));
  await page.goto(`${base}/admin/login`);
  const decline = page.getByRole('button', { name: 'Decline' });
  if (await decline.count() > 0) await decline.click();
  await page.locator('input[name="email"]').fill(who.email);
  await page.locator('input[name="password"]').fill(who.password);
  await page.locator('input[name="totp"]').fill(totp(who.secret));
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(/\/admin(?!\/login)/, { timeout: 20_000 });
}

async function compat() {
  const s = await open();
  const { page } = s;
  const results = { routes: [] };
  try {
    // Public, unauthenticated (beta gate off in this private run): status codes only.
    for (const path of ['/api/health', '/', '/seasons', '/seasons/2026', '/clubs/carlton', '/search?q=Bontempelli', '/players/compare', '/records']) {
      const r = await page.request.get(`${base}${path}`, { maxRedirects: 0 });
      results.routes.push({ path, status: r.status() });
      log(`GET ${path} -> ${r.status()}`);
    }
    const anon = await page.request.get(`${base}${PAGE}`, { maxRedirects: 0 });
    results.anonymousDiscrepancies = { status: anon.status(), location: anon.headers().location ?? null };
    log(`anonymous GET ${PAGE} -> ${anon.status()} ${anon.headers().location ?? ''}`);
    await signIn(page);
    for (const [width, height] of [[1440, 1000], [390, 844]]) {
      await page.setViewportSize({ width, height });
      for (const path of ['/admin', '/admin/player-links', PAGE, `${PAGE}?backlog=all&dob=accepted`]) {
        const resp = await page.goto(`${base}${path}`);
        await page.waitForSelector('h1');
        const h1 = await page.locator('h1').first().innerText();
        const errorText = await page.getByText(/Application error|Internal Server Error|could not be loaded/i).count();
        results.routes.push({ path, width, status: resp && resp.status(), h1, errorText });
        log(`admin GET ${path} @${width} -> ${resp && resp.status()} h1="${h1}" errorText=${errorText}`);
      }
      await page.goto(`${base}${PAGE}`); await page.waitForSelector('h1');
      await page.screenshot({ path: join(out, `compat-discrepancies-${width}-full.png`), fullPage: true }); log(`shot compat-discrepancies-${width}-full`);
      results[`main${width}`] = (await page.locator('main').innerText()).slice(0, 1500);
    }
  } finally {
    results.consoleErrors = s.errors; results.abortedOffHost = s.aborted;
    log(`console errors ${s.errors.length}${s.errors.length ? `: ${s.errors.slice(0, 3).join(' | ')}` : ''}; aborted off-host requests ${s.aborted}`);
    writeFileSync(join(out, 'ui-compat-results.json'), JSON.stringify(results, null, 2));
    await s.browser.close();
  }
}

async function capture() {
  const s = await open();
  const { page } = s;
  const settled = async (row) => {
    for (let i = 0; i < 80; i++) {
      if (await row.getByRole('alert').count() > 0) return `ERROR ${await row.getByRole('alert').innerText()}`;
      if (await row.getByRole('status').count() > 0) return `status: ${await row.getByRole('status').innerText()}`;
      if (await row.count() === 0) return 'row left the list after refresh';
      await new Promise((r) => setTimeout(r, 250));
    }
    return 'TIMEOUT';
  };
  const fits = async (row, width, label) => {
    const block = row.locator('div[style*="sticky"]').first();
    await block.scrollIntoViewIfNeeded();
    const box = await block.boundingBox();
    const ok = box !== null && box.x >= -0.5 && box.x + box.width <= width + 0.5;
    log(`fit ${label} @${width}px: block x=${box && box.x.toFixed(1)} w=${box && box.width.toFixed(1)} -> ${ok ? 'PASS' : 'FAIL'}`);
    return ok;
  };
  const shotView = async (name) => { await page.screenshot({ path: join(out, `${name}.png`) }); log(`shot ${name}`); };
  const shotFull = async (name) => { await page.screenshot({ path: join(out, `${name}.png`), fullPage: true }); log(`shot ${name}`); };
  const openHistories = () => page.evaluate(() => { const d = [...document.querySelectorAll('main details')]; d.forEach((x) => { x.open = true; }); return d.length; });
  const results = { fits: [] };
  try {
    await signIn(page);
    await page.goto(`${base}${PAGE}`); await page.waitForSelector('h1');
    await shotFull('01-open-1440-full');
    const dobRow = () => page.locator('tbody').filter({ has: page.getByRole('button', { name: 'Accept: keep the stored date' }) }).first();
    const dobPlayer = ((await dobRow().innerText()).match(/player (\d+)/) || [])[1];
    log(`dob row player ${dobPlayer}`);

    // 1. Acceptance with a required reason: a whitespace-only reason passes the browser's minlength but the server
    // trims it and refuses; nothing is recorded.
    const d0 = page.locator('tbody', { hasText: `player ${dobPlayer}` }).filter({ has: page.getByRole('button', { name: 'Accept: keep the stored date' }) });
    await d0.locator('textarea[name="reason"]').fill('            ');
    await d0.getByRole('button', { name: 'Accept: keep the stored date' }).click();
    results.whitespaceReason = await settled(d0);
    log(`whitespace-only reason: ${results.whitespaceReason}`);
    await shotView('02-whitespace-reason-refused-1440-view');

    // 2. Accept both kinds through the UI (desktop).
    await page.goto(`${base}${PAGE}`); await page.waitForSelector('h1');
    const d = page.locator('tbody', { hasText: `player ${dobPlayer}` }).filter({ has: page.getByRole('button', { name: 'Accept: keep the stored date' }) });
    await d.locator('textarea[name="reason"]').fill('Club records support the stored date (stream Q UI fixture, synthetic admin).');
    await d.getByRole('button', { name: 'Accept: keep the stored date' }).click();
    results.acceptDob = await settled(d); log(`accept dob ${dobPlayer}: ${results.acceptDob}`);
    await page.goto(`${base}${PAGE}`); await page.waitForSelector('h1');
    const b = page.locator('tbody').filter({ has: page.getByRole('button', { name: 'Accept discrepancy' }) }).first();
    const backlogText = (await b.innerText()).split('\n')[0];
    await b.locator('textarea[name="reason"]').fill('DraftGuru counts games AFLDB does not record (stream Q UI fixture, synthetic admin).');
    await b.getByRole('button', { name: 'Accept discrepancy' }).click();
    results.acceptBacklog = await settled(b); log(`accept backlog "${backlogText}": ${results.acceptBacklog}`);

    // 3. Decision history and the reopen form, both widths.
    const ACCEPTED = `${PAGE}?backlog=accepted&dob=accepted`;
    for (const [width, height] of [[1440, 1000], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await page.goto(`${base}${ACCEPTED}`); await page.waitForSelector('h1');
      results[`histories${width}`] = await openHistories();
      const acc = page.locator('tbody', { hasText: `player ${dobPlayer}` }).filter({ has: page.getByRole('button', { name: 'Reopen this acceptance' }) });
      results.fits.push(await fits(acc, width, 'accepted birth-date decision + history + reopen'));
      await acc.locator('summary', { hasText: 'Decision history' }).first().scrollIntoViewIfNeeded();
      await shotView(`03-accepted-history-${width}-view`);
      if (width === 1440) await shotFull('03-accepted-history-1440-full');
    }

    // 4. Audited reopen (desktop), then the history shows accepted -> reopened and the open row names its origin.
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`${base}${ACCEPTED}`); await page.waitForSelector('h1');
    const r = page.locator('tbody', { hasText: `player ${dobPlayer}` }).filter({ has: page.getByRole('button', { name: 'Reopen this acceptance' }) });
    await r.locator('textarea[name="reason"]').fill('A second look is needed at the register entry (stream Q UI fixture, synthetic admin).');
    await r.getByRole('button', { name: 'Reopen this acceptance' }).click();
    results.reopen = await settled(r); log(`reopen dob ${dobPlayer}: ${results.reopen}`);
    for (const [width, height] of [[1440, 1000], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await page.goto(`${base}${PAGE}?dob=accepted`); await page.waitForSelector('h1');
      await openHistories();
      const acceptedRow = page.locator('tbody', { hasText: `player ${dobPlayer}` });
      results[`reopenedMarker${width}`] = await acceptedRow.filter({ hasText: 'Reopened' }).count();
      const hist = acceptedRow.locator('details').first();
      results[`history${width}`] = (await hist.count()) ? (await hist.innerText()).slice(0, 600) : null;
      if (await hist.count()) await hist.scrollIntoViewIfNeeded();
      await shotView(`04-after-reopen-history-${width}-view`);
      await page.goto(`${base}${PAGE}`); await page.waitForSelector('h1');
      const reopenedOpen = page.locator('tbody', { hasText: `player ${dobPlayer}` }).filter({ hasText: 'reopened from issue' });
      results[`reopenedOpen${width}`] = await reopenedOpen.count();
      if (await reopenedOpen.count()) results.fits.push(await fits(reopenedOpen, width, 'reopened open row'));
      await shotView(`05-reopened-open-${width}-view`);
    }
    log(`reopened marker 1440=${results.reopenedMarker1440} 390=${results.reopenedMarker390}; open row naming origin 1440=${results.reopenedOpen1440} 390=${results.reopenedOpen390}`);
    results.dobPlayer = dobPlayer; results.backlog = backlogText;
  } finally {
    results.consoleErrors = s.errors; results.abortedOffHost = s.aborted;
    log(`console errors ${s.errors.length}${s.errors.length ? `: ${s.errors.slice(0, 3).join(' | ')}` : ''}; aborted off-host requests ${s.aborted}`);
    writeFileSync(join(out, 'ui-capture-results.json'), JSON.stringify(results, null, 2));
    await s.browser.close();
  }
}

({ seed, compat, capture }[mode] ?? (() => { throw new Error(`unknown mode ${mode}`); }))().catch((e) => {
  log(`FAILED ${e && e.stack ? e.stack.split('\n').slice(0, 3).join(' / ') : e}`); process.exit(1);
});
