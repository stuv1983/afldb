// Stream J (cycle 24 Dec 2026, AFLDB-ISSUE-426, review RJ F4) browser evidence for the READ-ONLY variant that
// claude/c24-426b ships (no accept or reopen forms), on a PRIVATE disposable copy only, loopback 127.0.0.1:3825-3829.
// Same seed as ui-j.cjs; mode `ro` replaces `capture`/`fit`:
//   node ui-ro.cjs ro <outdir> <baseUrl>      anonymous + plain-admin refusal; the section (open and resolved views) in
//                                             light and dark at 1440 and 390: no form or button in it, the notice, the
//                                             "Showing n of N" line, no page-level horizontal overflow
// (ui-j.cjs header follows)
// 127.0.0.1:3825-3829. Synthetic administrators and synthetic fixture players only; real login, real TOTP, real Server
// Actions. Adapted from stream Q's ui-q.cjs (cycle 23 Dec b). Modes:
//   node ui-j.cjs seed <outdir>               (inside `isolated-pg run afldb_v2_j426*_test`) a synthetic super admin, a
//                                             synthetic plain admin, and four fixture players with internal conflicts
//   node ui-j.cjs capture <outdir> <baseUrl>  anonymous + plain-admin refusal; the section in light and dark at 1440
//                                             and 390; whitespace reason refused; accept; history; audited reopen
'use strict';
const { createHmac, randomBytes, scryptSync } = require('node:crypto');
const { readFileSync, writeFileSync, appendFileSync, mkdirSync } = require('node:fs');
const { join } = require('node:path');

const [mode, out, base] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const PAGE = '/admin/player-links/discrepancies';
const SECTION = 'Internal birth-date conflicts (club register)';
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

const FIXTURES = [
  // [slug suffix, stored dob, profile, dates, occurrences, resolved]
  ['alpha', '1950-03-03', 'players/Z/J426_Alpha.html', ['1950-03-03', '1950-04-04'], { '1950-03-03': 1, '1950-04-04': 2 }, false],
  ['bravo', null, 'players/Z/J426_Bravo.html', ['1951-01-01', '1951-02-02', '1951-03-03'], { '1951-01-01': 1, '1951-02-02': 1, '1951-03-03': 1 }, false],
  ['charlie', '1952-05-05', 'players/Z/J426_Charlie.html', ['1952-05-05', '1952-06-06'], null, false],   // version-1 row
  ['delta', '1953-07-07', 'players/Z/J426_Delta.html', ['1953-07-07', '1953-08-08'], { '1953-07-07': 3, '1953-08-08': 1 }, true],
];

async function seed() {
  const postgres = require('postgres');
  const db = process.env.AFLDB_OWNER_DATABASE_URL;
  const name = new URL(db).pathname.slice(1);
  if (!/^afldb_v2_j426[a-z0-9_]*_test$/.test(name) || new URL(db).hostname !== '127.0.0.1') throw new Error('refusing: not a J disposable copy');
  const owner = postgres(db, { max: 1, onnotice: () => {} });
  const who = {};
  for (const role of ['super_admin', 'admin']) {
    const email = `j-${name}-${role.replace('_', '-')}@example.invalid`;
    const password = randomBytes(18).toString('base64url');
    const secret = b32(randomBytes(20));
    const [u] = await owner`INSERT INTO auth_users (email, role, password_hash, totp_secret)
                            VALUES (${email}, ${role}, ${hash(password)}, ${secret}) RETURNING id`;
    who[role] = { id: u.id, email, password, secret };
  }
  writeFileSync(join(out, 'admin.json'), JSON.stringify(who), { mode: 0o600 });
  for (const [suffix, dob, profile, dates, occurrences, resolved] of FIXTURES) {
    const display = `J426 Fixture ${suffix[0].toUpperCase()}${suffix.slice(1)}`;
    const [p] = await owner`
      INSERT INTO players (display_name, sort_name, search_name, slug, given_name, surname, dob, dob_confidence, dob_disputed)
      VALUES (${display}, ${`Fixture ${suffix}, J426`}, ${display.toLowerCase()}, ${`j426-fixture-${suffix}`}, 'J426',
              ${`Fixture ${suffix}`}, ${dob}, ${dob ? 'sourced' : 'unknown'}::value_confidence, ${!resolved})
      RETURNING id`;
    await owner`INSERT INTO external_identities (source_id, external_id, player_id, status, match_method)
                VALUES ((SELECT id FROM sources WHERE key = 'afltables'), ${profile}, ${p.id}, 'unique', 'afltables_profile_url')`;
    const details = occurrences === null ? { dates } : {
      version: 2, source: 'afltables_club_lists_fixture_j426', evidence_type: 'club_player_register', external_id: profile,
      dates, occurrences, existing_at_detection: dob };
    const desc = `J426 synthetic fixture: the club register asserts ${dates.length} dates of birth; no date has been applied.`;
    await owner`
      INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details, resolved_at, resolution)
      VALUES ('player', ${p.id}, 'dob_internal_conflict', 'warning', ${desc}, ${JSON.stringify(details)}::text::jsonb,
              ${resolved ? new Date() : null}, ${resolved ? 'cleared by hand before the ledger (J426 fixture)' : null})`;
    log(`seeded fixture ${suffix} player ${p.id}`);
  }
  console.log(`seeded synthetic admins ${who.super_admin.id} (super_admin), ${who.admin.id} (admin) and ${FIXTURES.length} fixtures in ${name}`);
  await owner.end({ timeout: 5 });
}

// One sign-in per administrator per run: the login refuses a TOTP code that was already used (replay protection), so the
// super admin's session is signed in once and its cookies reused for every theme and viewport.
let superState = null;
async function open(scheme = 'light', width = 1440, height = 1000) {
  if (!/^http:\/\/127\.0\.0\.1:382[5-9]$/.test(base)) throw new Error('refusing: base must be loopback 3825-3829');
  const { chromium } = require('@playwright/test');
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, ...(superState ? { storageState: superState } : {}) });
  const state = { aborted: 0, errors: [], browser, context };
  await context.route((url) => !['127.0.0.1', 'localhost'].includes(new URL(url).hostname), (r) => { state.aborted += 1; return r.abort(); });
  state.page = await context.newPage();
  state.page.on('console', (m) => { if (m.type() === 'error') state.errors.push(m.text()); });
  return state;
}
async function signIn(page, role) {
  if (role === 'super_admin' && superState) return;
  const who = JSON.parse(readFileSync(join(out, 'admin.json'), 'utf8'))[role];
  await page.goto(`${base}/admin/login`);
  const decline = page.getByRole('button', { name: 'Decline' });
  if (await decline.count() > 0) await decline.click();
  await page.locator('input[name="email"]').fill(who.email);
  await page.locator('input[name="password"]').fill(who.password);
  await page.locator('input[name="totp"]').fill(totp(who.secret));
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(/\/admin(?!\/login)/, { timeout: 20_000 });
  if (role === 'super_admin') superState = await page.context().storageState();
}

async function capture() {
  const results = { fits: [], themes: {} };
  const errors = []; let aborted = 0;
  const done = async (s) => { errors.push(...s.errors); aborted += s.aborted; await s.browser.close(); };
  const settled = async (row) => {
    for (let i = 0; i < 80; i++) {
      if (await row.getByRole('alert').count() > 0) return `ERROR ${await row.getByRole('alert').innerText()}`;
      if (await row.getByRole('status').count() > 0) return `status: ${await row.getByRole('status').innerText()}`;
      if (await row.count() === 0) return 'row left the list after refresh';
      await new Promise((r) => setTimeout(r, 250));
    }
    return 'TIMEOUT';
  };
  const sectionOf = (page) => page.locator('section', { has: page.getByRole('heading', { name: SECTION }) });
  const rowOf = (page, suffix) => sectionOf(page).locator('tbody', { hasText: `J426 Fixture ${suffix}` });
  const fits = async (page, row, width, label) => {
    const box = await row.boundingBox();
    const ok = box !== null && box.x >= -0.5 && box.x + box.width <= width + 0.5;
    log(`fit ${label} @${width}px: x=${box && box.x.toFixed(1)} w=${box && box.width.toFixed(1)} -> ${ok ? 'PASS' : 'FAIL'}`);
    results.fits.push({ label, width, ok });
    return ok;
  };
  const IDOB = (f) => `${PAGE}?idob=${f}`;
  try {
    // 0. Permissions: anonymous -> /admin/login; a plain admin (no data.dataEditor / data.playerLinks) -> /admin.
    {
      const s = await open();
      const anon = await s.page.request.get(`${base}${PAGE}`, { maxRedirects: 0 });
      results.anonymous = { status: anon.status(), location: anon.headers().location ?? null };
      log(`anonymous GET ${PAGE} -> ${anon.status()} ${anon.headers().location ?? ''}`);
      await signIn(s.page, 'admin');
      const resp = await s.page.goto(`${base}${PAGE}`);
      results.plainAdmin = { finalPath: new URL(s.page.url()).pathname, status: resp && resp.status(),
        sectionVisible: await s.page.getByRole('heading', { name: SECTION }).count() };
      log(`plain admin GET ${PAGE} -> landed ${results.plainAdmin.finalPath}, internal section visible ${results.plainAdmin.sectionVisible}`);
      await done(s);
    }
    // 1. The open section, light and dark, desktop and mobile (no change made).
    for (const scheme of ['light', 'dark']) {
      for (const [width, height] of [[1440, 1000], [390, 844]]) {
        const s = await open(scheme, width, height);
        await signIn(s.page, 'super_admin');
        await s.page.goto(`${base}${IDOB('open')}`); await s.page.waitForSelector('h1');
        const sec = sectionOf(s.page);
        await sec.scrollIntoViewIfNeeded();
        const theme = await s.page.evaluate(() => document.documentElement.dataset.theme ?? null);
        results.themes[`${scheme}-${width}`] = theme;
        await s.page.screenshot({ path: join(out, `01-open-${scheme}-${width}-full.png`), fullPage: true });
        await rowOf(s.page, 'Alpha').scrollIntoViewIfNeeded();
        await s.page.screenshot({ path: join(out, `01-open-${scheme}-${width}-view.png`) });
        log(`shot 01-open-${scheme}-${width} (html data-theme=${theme})`);
        for (const f of ['Alpha', 'Bravo', 'Charlie']) await fits(s.page, rowOf(s.page, f), width, `open ${f} ${scheme}`);
        results[`text-${scheme}-${width}`] = (await sec.innerText()).slice(0, 2500);
        results[`forms-${scheme}-${width}`] = await sec.getByRole('button', { name: 'Accept: keep the stored date' }).count();
        await s.page.goto(`${base}${IDOB('resolved')}`); await s.page.waitForSelector('h1');
        await rowOf(s.page, 'Delta').scrollIntoViewIfNeeded();
        await s.page.screenshot({ path: join(out, `02-resolved-unledgered-${scheme}-${width}-view.png`) });
        log(`shot 02-resolved-unledgered-${scheme}-${width}`);
        await done(s);
      }
    }
    // 2. Whitespace-only reason (desktop, light): refused by the server; nothing recorded.
    const s = await open('light', 1440, 1000);
    const { page } = s;
    await signIn(page, 'super_admin');
    await page.goto(`${base}${IDOB('open')}`); await page.waitForSelector('h1');
    let a = rowOf(page, 'Alpha');
    await a.locator('textarea[name="reason"]').fill('            ');
    await a.getByRole('button', { name: 'Accept: keep the stored date' }).click();
    results.whitespaceReason = await settled(a); log(`whitespace-only reason: ${results.whitespaceReason}`);
    await a.scrollIntoViewIfNeeded(); await page.screenshot({ path: join(out, '03-whitespace-reason-refused-light-1440-view.png') });
    // 3. Accept Alpha (dated) and Bravo (unknown date) with a reason.
    for (const f of ['Alpha', 'Bravo']) {
      await page.goto(`${base}${IDOB('open')}`); await page.waitForSelector('h1');
      a = rowOf(page, f);
      await a.locator('textarea[name="reason"]').fill(`Register rows reviewed; the stored value stands (J426 UI fixture ${f}, synthetic admin).`);
      await a.getByRole('button', { name: 'Accept: keep the stored date' }).click();
      results[`accept${f}`] = await settled(a); log(`accept ${f}: ${results[`accept${f}`]}`);
    }
    // The version-1 row offers no form.
    await page.goto(`${base}${IDOB('open')}`); await page.waitForSelector('h1');
    results.v1Forms = await rowOf(page, 'Charlie').getByRole('button').count();
    log(`version-1 row buttons: ${results.v1Forms}`);
    await done(s);
    // 4. Accepted rows with history and the reopen form, both themes and widths.
    for (const scheme of ['light', 'dark']) {
      for (const [width, height] of [[1440, 1000], [390, 844]]) {
        const t = await open(scheme, width, height);
        await signIn(t.page, 'super_admin');
        await t.page.goto(`${base}${IDOB('resolved')}`); await t.page.waitForSelector('h1');
        await t.page.evaluate(() => { document.querySelectorAll('main details').forEach((x) => { x.open = true; }); });
        const r = rowOf(t.page, 'Alpha');
        results[`reopenForm-${scheme}-${width}`] = await r.getByRole('button', { name: 'Reopen this acceptance' }).count();
        await fits(t.page, r, width, `accepted Alpha ${scheme}`);
        await r.scrollIntoViewIfNeeded();
        await t.page.screenshot({ path: join(out, `04-accepted-history-${scheme}-${width}-view.png`) });
        log(`shot 04-accepted-history-${scheme}-${width}`);
        await done(t);
      }
    }
    // 5. Audited reopen of Alpha, then the open row names its origin and the history shows accepted -> reopened.
    {
      const t = await open('light', 1440, 1000);
      await signIn(t.page, 'super_admin');
      await t.page.goto(`${base}${IDOB('resolved')}`); await t.page.waitForSelector('h1');
      const r = rowOf(t.page, 'Alpha');
      await r.locator('textarea[name="reason"]').fill('A further register entry needs a second look (J426 UI fixture, synthetic admin).');
      await r.getByRole('button', { name: 'Reopen this acceptance' }).click();
      results.reopen = await settled(r); log(`reopen Alpha: ${results.reopen}`);
      await done(t);
    }
    for (const scheme of ['light', 'dark']) {
      for (const [width, height] of [[1440, 1000], [390, 844]]) {
        const t = await open(scheme, width, height);
        await signIn(t.page, 'super_admin');
        await t.page.goto(`${base}${IDOB('open')}`); await t.page.waitForSelector('h1');
        await t.page.evaluate(() => { document.querySelectorAll('main details').forEach((x) => { x.open = true; }); });
        const r = rowOf(t.page, 'Alpha');
        results[`reopenedOpen-${scheme}-${width}`] = await r.filter({ hasText: 'reopened from issue' }).count();
        await fits(t.page, r, width, `reopened Alpha ${scheme}`);
        await r.scrollIntoViewIfNeeded();
        await t.page.screenshot({ path: join(out, `05-reopened-open-${scheme}-${width}-view.png`) });
        results[`historyAfterReopen-${scheme}-${width}`] = (await r.innerText()).slice(0, 1200);
        log(`shot 05-reopened-open-${scheme}-${width}`);
        await done(t);
      }
    }
  } finally {
    results.consoleErrors = errors; results.abortedOffHost = aborted;
    log(`console errors ${errors.length}${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}; aborted off-host requests ${aborted}`);
    writeFileSync(join(out, 'ui-capture-results.json'), JSON.stringify(results, null, 2));
  }
}

// Layout check without changing anything: every decision block of the internal section (the sticky cell that holds the
// status, the forms and the history) inside the viewport, and no page-level horizontal overflow; the table itself
// scrolls inside its own .table-wrap, as the ISSUE-419 section does.
async function fit() {
  const results = [];
  let errors = [];
  for (const scheme of ['light', 'dark']) {
    for (const [width, height] of [[1440, 1000], [390, 844]]) {
      const s = await open(scheme, width, height);
      await signIn(s.page, 'super_admin');
      for (const f of ['open', 'resolved']) {
        await s.page.goto(`${base}${PAGE}?idob=${f}`); await s.page.waitForSelector('h1');
        const r = await s.page.evaluate(() => {
          const sec = document.querySelector('section[aria-labelledby="idob-heading"]');
          const blocks = [...sec.querySelectorAll('div[style*="sticky"]')].map((b) => { const x = b.getBoundingClientRect(); return [x.left, x.right]; });
          const wrap = sec.querySelector('.table-wrap');
          return { blocks, vw: window.innerWidth, docScroll: document.documentElement.scrollWidth,
            wrapScrollable: wrap ? wrap.scrollWidth > wrap.clientWidth : null };
        });
        const ok = r.blocks.length > 0 && r.blocks.every(([l, rt]) => l >= -0.5 && rt <= r.vw + 0.5) && r.docScroll <= r.vw + 0.5;
        results.push({ scheme, width, filter: f, blocks: r.blocks.length, docScrollWidth: r.docScroll, viewport: r.vw, tableScrollsInside: r.wrapScrollable, pass: ok });
        log(`fit ${scheme} @${width} idob=${f}: ${r.blocks.length} decision blocks within [0,${r.vw}] ${ok ? 'PASS' : 'FAIL'}; page scrollWidth ${r.docScroll}; table scrolls inside its wrap: ${r.wrapScrollable}`);
      }
      errors = errors.concat(s.errors);
      await s.browser.close();
    }
  }
  log(`console errors ${errors.length}`);
  writeFileSync(join(out, 'ui-fit-results.json'), JSON.stringify({ results, consoleErrors: errors }, null, 2));
}

async function ro() {
  const results = { views: [], themes: {} };
  const errors = []; let aborted = 0;
  const done = async (s) => { errors.push(...s.errors); aborted += s.aborted; await s.browser.close(); };
  try {
    {
      const s = await open();
      const anon = await s.page.request.get(`${base}${PAGE}`, { maxRedirects: 0 });
      results.anonymous = { status: anon.status(), location: anon.headers().location ?? null };
      log(`anonymous GET ${PAGE} -> ${anon.status()} ${anon.headers().location ?? ''}`);
      await signIn(s.page, 'admin');
      const resp = await s.page.goto(`${base}${PAGE}`);
      results.plainAdmin = { finalPath: new URL(s.page.url()).pathname, status: resp && resp.status(),
        sectionVisible: await s.page.getByRole('heading', { name: SECTION }).count() };
      log(`plain admin GET ${PAGE} -> landed ${results.plainAdmin.finalPath}, internal section visible ${results.plainAdmin.sectionVisible}`);
      await done(s);
    }
    for (const scheme of ['light', 'dark']) {
      for (const [width, height] of [[1440, 1000], [390, 844]]) {
        const s = await open(scheme, width, height);
        await signIn(s.page, 'super_admin');
        for (const [n, f, focus] of [['11', 'open', 'J426 Fixture Alpha'], ['12', 'resolved', 'J426 Fixture Delta']]) {
          await s.page.goto(`${base}${PAGE}?idob=${f}`); await s.page.waitForSelector('h1');
          const sec = s.page.locator('section[aria-labelledby="idob-heading"]');
          await sec.scrollIntoViewIfNeeded();
          const theme = await s.page.evaluate(() => document.documentElement.dataset.theme ?? null);
          results.themes[`${scheme}-${width}`] = theme;
          const m = await s.page.evaluate(() => {
            const el = document.querySelector('section[aria-labelledby="idob-heading"]');
            const r = el.getBoundingClientRect();
            const wrap = el.querySelector('.table-wrap');
            return { left: r.left, right: r.right, vw: window.innerWidth, docScroll: document.documentElement.scrollWidth,
              forms: el.querySelectorAll('form').length, buttons: el.querySelectorAll('button').length,
              textareas: el.querySelectorAll('textarea').length, notice: (el.querySelector('p.notice') || {}).textContent || null,
              filterLine: [...el.querySelectorAll('p')].map((p) => p.textContent).find((t) => t.startsWith('Show:')) || null,
              rows: el.querySelectorAll('tbody').length, tableScrollsInside: wrap ? wrap.scrollWidth > wrap.clientWidth : null };
          });
          await s.page.screenshot({ path: join(out, `${n}-ro-${f}-${scheme}-${width}-full.png`), fullPage: true });
          const row = sec.locator('tbody', { hasText: focus });
          if (await row.count() > 0) await row.first().scrollIntoViewIfNeeded();
          await s.page.screenshot({ path: join(out, `${n}-ro-${f}-${scheme}-${width}-view.png`) });
          const pass = m.forms === 0 && m.buttons === 0 && m.textareas === 0 && !!m.notice && m.rows > 0
            && m.left >= -0.5 && m.right <= m.vw + 0.5 && m.docScroll <= m.vw + 0.5 && /Showing \d+ of \d+/.test(m.filterLine || '');
          results.views.push({ scheme, width, filter: f, ...m, pass });
          log(`ro ${f} ${scheme} @${width}: forms ${m.forms} buttons ${m.buttons} textareas ${m.textareas} rows ${m.rows}; section [${m.left.toFixed(1)},${m.right.toFixed(1)}] in ${m.vw}; page scrollWidth ${m.docScroll}; "${(m.filterLine || '').trim()}" -> ${pass ? 'PASS' : 'FAIL'} (html data-theme=${theme})`);
          if (f === 'open') results[`text-${scheme}-${width}`] = (await sec.innerText()).slice(0, 2500);
        }
        await done(s);
      }
    }
  } finally {
    results.consoleErrors = errors; results.abortedOffHost = aborted;
    results.pass = results.views.length === 8 && results.views.every((v) => v.pass);
    log(`views ${results.views.filter((v) => v.pass).length}/${results.views.length} PASS; console errors ${errors.length}${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}; aborted off-host requests ${aborted}`);
    writeFileSync(join(out, 'ui-ro-results.json'), JSON.stringify(results, null, 2));
  }
}

({ seed, ro }[mode] ?? (() => { throw new Error(`unknown mode ${mode}`); }))().catch((e) => {
  log(`FAILED ${e && e.stack ? e.stack.split('\n').slice(0, 3).join(' / ') : e}`); process.exit(1);
});
