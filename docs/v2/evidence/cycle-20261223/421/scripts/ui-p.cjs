// Stream P (ISSUE-419/421) UI evidence on a private disposable copy (afldb_v2_p421ui_test) and a production-mode build
// on 127.0.0.1:3640. Synthetic administrator only; real login form, real TOTP, real Server Actions.
//   node ui-p.cjs seed <outdir>               synthetic super admin (inside `isolated-pg run afldb_v2_p421ui_test`)
//   node ui-p.cjs capture <outdir> <baseUrl>  accept (DOB + backlog), history, reopen; 1440 and 390 px; R2-L1 check
'use strict';
const { createHmac, randomBytes, scryptSync } = require('node:crypto');
const { readFileSync, writeFileSync, appendFileSync, mkdirSync } = require('node:fs');
const { join } = require('node:path');

const [mode, out, base] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const PAGE = '/admin/player-links/discrepancies';
const log = (line) => { appendFileSync(join(out, 'ui-capture.log'), `${new Date().toISOString()} ${mode} ${line}\n`); console.log(line); };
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
  if (new URL(db).pathname.slice(1) !== 'afldb_v2_p421ui_test') throw new Error('refusing: not the p421ui disposable copy');
  const owner = postgres(db, { max: 1, onnotice: () => {} });
  const email = 'p421-ui-super@example.invalid';
  const password = randomBytes(18).toString('base64url');
  const secret = b32(randomBytes(20));
  const [u] = await owner`INSERT INTO auth_users (email, role, password_hash, totp_secret)
                          VALUES (${email}, 'super_admin', ${hash(password)}, ${secret}) RETURNING id`;
  writeFileSync(join(out, 'admin.json'), JSON.stringify({ id: u.id, email, password, secret }), { mode: 0o600 });
  console.log(`seeded synthetic admin ${u.id}`);
  await owner.end({ timeout: 5 });
}

async function capture() {
  if (!/^http:\/\/127\.0\.0\.1:364[0-9]$/.test(base)) throw new Error('refusing: base must be loopback 3640-3649');
  const { chromium } = require('@playwright/test');
  const who = JSON.parse(readFileSync(join(out, 'admin.json'), 'utf8'));
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  let aborted = 0;
  await context.route((url) => !['127.0.0.1', 'localhost'].includes(new URL(url).hostname), (r) => { aborted += 1; return r.abort(); });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const settled = async (row) => {
    for (let i = 0; i < 80; i++) {
      if (await row.getByRole('alert').count() > 0) return `ERROR ${await row.getByRole('alert').innerText()}`;
      if (await row.getByRole('status').count() > 0) return `status: ${await row.getByRole('status').innerText()}`;
      if (await row.count() === 0) return 'row left the list after refresh';
      await new Promise((r) => setTimeout(r, 250));
    }
    return 'TIMEOUT';
  };
  // R2-L1: the decision block must sit inside the phone viewport (left edge >= 0, right edge <= width).
  const fits = async (row, width, label) => {
    const block = row.locator('div[style*="sticky"]').first();
    await block.scrollIntoViewIfNeeded();
    const box = await block.boundingBox();
    const ok = box !== null && box.x >= -0.5 && box.x + box.width <= width + 0.5;
    log(`R2-L1 ${label} @${width}px: block x=${box && box.x.toFixed(1)} w=${box && box.width.toFixed(1)} right=${box && (box.x + box.width).toFixed(1)} -> ${ok ? 'PASS' : 'FAIL'}`);
    return ok;
  };
  const shotView = async (name) => { await page.screenshot({ path: join(out, `${name}.png`) }); log(`shot ${name}`); };
  const shotFull = async (name) => { await page.screenshot({ path: join(out, `${name}.png`), fullPage: true }); log(`shot ${name}`); };
  const results = { r2l1: [] };
  try {
    await page.goto(`${base}/admin/login`);
    const decline = page.getByRole('button', { name: 'Decline' });
    if (await decline.count() > 0) await decline.click();
    await page.locator('input[name="email"]').fill(who.email);
    await page.locator('input[name="password"]').fill(who.password);
    await page.locator('input[name="totp"]').fill(totp(who.secret));
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL(/\/admin(?!\/login)/, { timeout: 20_000 });

    // 1. Open view, both widths; the open birth-date decision block within the phone viewport.
    await page.goto(`${base}${PAGE}`); await page.waitForSelector('h1');
    await shotFull('01-open-1440-full');
    const dobRow = () => page.locator('tbody').filter({ has: page.getByRole('button', { name: 'Accept: keep the stored date' }) }).first();
    const dobText = await dobRow().innerText();
    const dobPlayer = (dobText.match(/player (\d+)/) || [])[1];
    log(`dob row player ${dobPlayer}`);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${base}${PAGE}`); await page.waitForSelector('h1');
    results.r2l1.push(await fits(dobRow(), 390, 'open birth-date decision'));
    await shotView('02-open-dob-390-view');
    const backlogRow = () => page.locator('tbody').filter({ has: page.getByRole('button', { name: 'Accept discrepancy' }) }).first();
    results.r2l1.push(await fits(backlogRow(), 390, 'open backlog decision'));
    await shotView('03-open-backlog-390-view');

    // 2. Accept both through the UI (desktop).
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`${base}${PAGE}`); await page.waitForSelector('h1');
    const d = page.locator('tbody', { hasText: `player ${dobPlayer}` }).filter({ has: page.getByRole('button', { name: 'Accept: keep the stored date' }) });
    await d.locator('textarea[name="reason"]').fill('Club records support the stored date (ISSUE-421 UI fixture, synthetic admin).');
    await d.getByRole('button', { name: 'Accept: keep the stored date' }).click();
    log(`accept dob ${dobPlayer}: ${await settled(d)}`);
    await page.goto(`${base}${PAGE}`); await page.waitForSelector('h1');
    const b = backlogRow();
    const backlogText = (await b.innerText()).split('\n')[0];
    await b.locator('textarea[name="reason"]').fill('DraftGuru counts games AFLDB does not record (ISSUE-421 UI fixture, synthetic admin).');
    await b.getByRole('button', { name: 'Accept discrepancy' }).click();
    log(`accept backlog "${backlogText}": ${await settled(b)}`);

    // 3. Accepted view: the history and the reopen form; both widths.
    const ACCEPTED = `${PAGE}?backlog=accepted&dob=accepted`;
    await page.goto(`${base}${ACCEPTED}`); await page.waitForSelector('h1');
    for (const s of await page.locator('summary', { hasText: 'Decision history' }).all()) await s.click();
    await shotFull('04-accepted-history-1440-full');
    const reopenRows = page.locator('tbody').filter({ has: page.getByRole('button', { name: 'Reopen this acceptance' }) });
    log(`rows offering a reopen: ${await reopenRows.count()}`);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${base}${ACCEPTED}`); await page.waitForSelector('h1');
    for (const s of await page.locator('summary', { hasText: 'Decision history' }).all()) await s.click();
    const accDob = page.locator('tbody', { hasText: `player ${dobPlayer}` }).filter({ has: page.getByRole('button', { name: 'Reopen this acceptance' }) });
    results.r2l1.push(await fits(accDob, 390, 'accepted birth-date decision + history + reopen'));
    await shotView('05-accepted-dob-390-view');

    // 4. Reopen the birth-date acceptance through the UI (desktop): a reason is required.
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`${base}${ACCEPTED}`); await page.waitForSelector('h1');
    const r = page.locator('tbody', { hasText: `player ${dobPlayer}` }).filter({ has: page.getByRole('button', { name: 'Reopen this acceptance' }) });
    await r.locator('textarea[name="reason"]').fill('A second look is needed at the register entry (ISSUE-421 UI fixture, synthetic admin).');
    await r.getByRole('button', { name: 'Reopen this acceptance' }).click();
    log(`reopen dob ${dobPlayer}: ${await settled(r)}`);
    await page.goto(`${base}${PAGE}?dob=accepted`); await page.waitForSelector('h1');
    for (const s of await page.locator('summary', { hasText: 'Decision history' }).all()) await s.click();
    log(`accepted row marked reopened: ${await page.locator('tbody', { hasText: `player ${dobPlayer}` }).filter({ hasText: 'Reopened' }).count()}`);
    await shotFull('06a-after-reopen-dob-accepted-1440-full');
    await page.goto(`${base}${PAGE}`); await page.waitForSelector('h1');
    for (const s of await page.locator('summary', { hasText: 'Decision history' }).all()) await s.click();
    await shotFull('06b-after-reopen-dob-open-1440-full');
    const reopenedOpen = page.locator('tbody', { hasText: `player ${dobPlayer}` }).filter({ hasText: 'reopened from issue' });
    log(`open row naming its origin: ${await reopenedOpen.count()}`);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${base}${PAGE}`); await page.waitForSelector('h1');
    results.r2l1.push(await fits(page.locator('tbody', { hasText: `player ${dobPlayer}` }).filter({ hasText: 'reopened from issue' }), 390, 'reopened open row'));
    await shotView('07-after-reopen-dob-390-view');
    results.dobPlayer = dobPlayer;
    results.backlog = backlogText;
  } finally {
    log(`console errors ${errors.length}${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}; aborted off-host requests ${aborted}`);
    writeFileSync(join(out, 'ui-results.json'), JSON.stringify(results, null, 2));
    await browser.close();
  }
}

// Review RP MED-2: on a copy of the PRE-REPLAY candidate (ledger reinstated, acceptances not yet replayed) the page must
// show the "not yet applied" banner and label each such acceptance "not yet replayed", never "changed evidence".
async function banner() {
  if (!/^http:\/\/127\.0\.0\.1:364[0-9]$/.test(base)) throw new Error('refusing: base must be loopback 3640-3649');
  const { chromium } = require('@playwright/test');
  const who = JSON.parse(readFileSync(join(out, 'admin.json'), 'utf8'));
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  let aborted = 0;
  await context.route((url) => !['127.0.0.1', 'localhost'].includes(new URL(url).hostname), (r) => { aborted += 1; return r.abort(); });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const results = {};
  try {
    await page.goto(`${base}/admin/login`);
    const decline = page.getByRole('button', { name: 'Decline' });
    if (await decline.count() > 0) await decline.click();
    await page.locator('input[name="email"]').fill(who.email);
    await page.locator('input[name="password"]').fill(who.password);
    await page.locator('input[name="totp"]').fill(totp(who.secret));
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL(/\/admin(?!\/login)/, { timeout: 20_000 });
    for (const [width, height] of [[1440, 1000], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await page.goto(`${base}${PAGE}`); await page.waitForSelector('h1');
      const note = page.locator('p.notice[role="status"]');
      const text = (await note.count()) > 0 ? await note.first().innerText() : '';
      const box = (await note.count()) > 0 ? await note.first().boundingBox() : null;
      results[`banner${width}`] = { present: text.includes('not yet applied'), text, box };
      log(`banner @${width}px present=${text.includes('not yet applied')} box=${box && `${box.x.toFixed(1)},${box.width.toFixed(1)}`}`);
      await page.screenshot({ path: join(out, `10-banner-${width}-view.png`) }); log(`shot 10-banner-${width}-view`);
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`${base}${PAGE}`); await page.waitForSelector('h1');
    // The decision history is a collapsed <details>: open every one so its labels are rendered text.
    results.historiesOpened = await page.evaluate(() => { const d = [...document.querySelectorAll('main details')]; d.forEach((x) => { x.open = true; }); return d.length; });
    const body = await page.locator('main').innerText();
    results.labels = {
      notYetReplayed: (body.match(/not yet replayed on this database/g) || []).length,
      changedEvidence: (body.match(/does not cover the current evidence/g) || []).length,
    };
    log(`labels not-yet-replayed=${results.labels.notYetReplayed} changed-evidence=${results.labels.changedEvidence}`);
    const first = page.locator('main details', { hasText: 'not yet replayed on this database' }).first();
    if (await first.count() > 0) {
      await first.scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(out, '11-awaiting-replay-1440-view.png') }); log('shot 11-awaiting-replay-1440-view');
      await page.setViewportSize({ width: 390, height: 844 });
      await first.scrollIntoViewIfNeeded();
      const box = await first.boundingBox();
      results.label390 = box; log(`label @390px box=${box && `${box.x.toFixed(1)},${box.width.toFixed(1)}`}`);
      await page.screenshot({ path: join(out, '12-awaiting-replay-390-view.png') }); log('shot 12-awaiting-replay-390-view');
    }
  } finally {
    log(`console errors ${errors.length}${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}; aborted off-host requests ${aborted}`);
    writeFileSync(join(out, 'ui-banner-results.json'), JSON.stringify(results, null, 2));
    await browser.close();
  }
}

(mode === 'seed' ? seed() : mode === 'banner' ? banner() : capture()).catch((e) => { log(`FAILED ${e && e.stack ? e.stack.split('\n').slice(0, 3).join(' / ') : e}`); process.exit(1); });
