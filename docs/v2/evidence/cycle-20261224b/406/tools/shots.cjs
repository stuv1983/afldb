// Stream A (cycle 24 Dec 2026, c24): before/after screenshots for every visual change of ISSUE-406 amendments C1-C4g and D.
// One isolated build per run (loopback 3825-3839 only). Each shot is a named state; the same names on the base and fix builds give
// the before/after pairs. Synthetic admin only (credentials read from a 0600 directory, never printed).
// usage: node shots.cjs <repo-with-playwright> <baseURL> <outDir> <prefix> --engine chromium|firefox|webkit --design <d>
//        [--admin-dir <dir>] [--only name,name] [--state-out <file>] [--state-in <file>]
//        --state-out writes the signed-in synthetic admin session (0600) for a WebKit run on the workstation through the
//        tunnel (--state-in); the file stays outside the repository and is deleted after the run.
'use strict';
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const [repo, base, outDir, prefix] = process.argv.slice(2);
const flag = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const engine = flag('--engine', 'chromium'); const design = flag('--design', 'classic'); const ADMIN = flag('--admin-dir');
const ONLY = flag('--only', '') ? new Set(flag('--only').split(',')) : null;
if (!/^http:\/\/127\.0\.0\.1:38(2[5-9]|3\d)$/.test(base)) { console.error('refusing: base must be http://127.0.0.1:3825-3839'); process.exit(2); }
const rq = createRequire(path.join(repo, 'package.json'));
fs.mkdirSync(outDir, { recursive: true });

function totp(secret) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = 0; let value = 0; const bytes = [];
  for (const c of secret.replace(/=+$/, '').toUpperCase()) { value = (value << 5) | A.indexOf(c); bits += 5; if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 0xff); bits -= 8; } }
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const d = crypto.createHmac('sha1', Buffer.from(bytes)).update(msg).digest(); const o = d[d.length - 1] & 0x0f;
  return String((d.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, '0');
}

// name, route, viewport, theme, consent ('declined' | 'none'), action, clip selector (optional), admin
const SHOTS = [
  // C1: the end of the page under the unanswered banner (footer links reachable above it)
  ['c1-end-1440x800', '/', [1440, 800], 'light', 'none', 'end'],
  ['c1-end-390x600', '/', [390, 600], 'light', 'none', 'end'],
  ['c1-end-320x568', '/', [320, 568], 'light', 'none', 'end'],
  ['c1-end-320x568-dark', '/players', [320, 568], 'dark', 'none', 'end'],
  // C2 (Classic home try-chips): the last chip focused at 390
  ['c2-chips-last-390', '/', [390, 800], 'light', 'declined', 'chip-last'],
  // C4/D: fields, placeholders and their edges
  ['fields-players-390', '/players', [390, 800], 'light', 'declined', 'filters', '.filter-grid, form'],
  ['fields-players-390-dark', '/players', [390, 800], 'dark', 'declined', 'filters', '.filter-grid, form'],
  ['fields-players-1440', '/players', [1440, 800], 'light', 'declined', 'filters'],
  ['fields-players-1440-dark', '/players', [1440, 800], 'dark', 'declined', 'filters'],
  ['fields-search-390', '/search?q=Marcus%20Bontempelli', [390, 800], 'light', 'declined', 'top'],
  ['fields-search-390-dark', '/search?q=Marcus%20Bontempelli', [390, 800], 'dark', 'declined', 'top'],
  ['login-390', '/admin/login', [390, 800], 'light', 'declined', 'top'],
  ['login-390-dark', '/admin/login', [390, 800], 'dark', 'declined', 'top'],
  ['login-320-dark', '/admin/login', [320, 568], 'dark', 'declined', 'top'],
  // C4a-c / D1a: results and badges, a row under the pointer
  ['rows-player-1440', '@player', [1440, 800], 'light', 'declined', 'hover-result'],
  ['rows-player-390', '@player', [390, 800], 'light', 'declined', 'hover-result'],
  ['rows-player-1440-dark', '@player', [1440, 800], 'dark', 'declined', 'hover-result'],
  // C4g (admin, synthetic super admin)
  ['admin-player-links-390', '/admin/player-links', [390, 800], 'light', 'declined', 'top', null, true],
  ['admin-player-links-390-dark', '/admin/player-links', [390, 800], 'dark', 'declined', 'top', null, true],
  ['admin-audit-1440', '/admin/audit', [1440, 800], 'light', 'declined', 'filters', null, true],
  ['admin-audit-320-dark', '/admin/audit', [320, 568], 'dark', 'declined', 'filters', null, true],
  ['admin-settings-preview-390', '/admin/settings', [390, 800], 'light', 'declined', 'readonly', null, true],
  ['admin-settings-preview-1440-dark', '/admin/settings', [1440, 800], 'dark', 'declined', 'readonly', null, true],
  // C5: the table wrapper focused from the keyboard (the 7th field is the wrapper's selector here)
  ['admin-recent-focus-390', '/admin', [390, 800], 'light', 'declined', 'focus-region', 'details:has(td) .table-wrap:not(:has(a))', true],
  ['admin-audit-focus-320-dark', '/admin/audit', [320, 568], 'dark', 'declined', 'focus-region', 'section.section > .table-wrap', true],
];

(async () => {
  const pw = rq('@playwright/test'); const browser = await pw[engine].launch();
  const done = []; const errors = [];
  let storage;
  const needAdmin = SHOTS.some((s) => s[7] && (!ONLY || ONLY.has(s[0])));
  if (needAdmin && flag('--state-in')) storage = JSON.parse(fs.readFileSync(flag('--state-in'), 'utf8'));
  else if (needAdmin && ADMIN) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 800 } });
    await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]);
    const p = await ctx.newPage(); await p.goto(`${base}/admin/login`);
    await p.fill('input[name=email]', fs.readFileSync(path.join(ADMIN, 'email'), 'utf8').trim());
    await p.fill('input[name=password]', fs.readFileSync(path.join(ADMIN, 'password'), 'utf8').trim());
    await p.fill('input[name=totp]', totp(fs.readFileSync(path.join(ADMIN, 'totp'), 'utf8').trim()));
    await p.click('button[type=submit]');
    await p.waitForURL((x) => !x.pathname.startsWith('/admin/login'), { timeout: 20000 }).catch(() => undefined);
    if (p.url().includes('/admin/login')) errors.push('admin sign-in failed'); else storage = await ctx.storageState();
    if (storage && flag('--state-out')) fs.writeFileSync(flag('--state-out'), JSON.stringify(storage), { mode: 0o600 });
    await ctx.close();
  }
  let player;
  for (const [name, route0, [w, h], theme, consent, action, clip, admin] of SHOTS) {
    if (ONLY && !ONLY.has(name)) continue;
    if (admin && !storage) { errors.push(`${name}: no admin session`); continue; }
    if (design !== 'classic' && (name.startsWith('c2-') || name.startsWith('login-') || name.startsWith('admin-'))) continue; // Classic-rendered or Classic-only
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme, deviceScaleFactor: 1, ...(admin ? { storageState: storage } : {}) });
    try {
      if (consent === 'declined') await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]);
      await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* none */ } }, theme);
      const p = await ctx.newPage();
      let route = route0;
      if (route === '@player') {
        if (!player) { await p.goto(`${base}/players`); player = await p.locator('main a[href^="/players/"]:not([href^="/players/compare"])').first().getAttribute('href'); }
        route = player;
      }
      await p.goto(`${base}${route}`, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => p.goto(`${base}${route}`));
      await p.waitForTimeout(400);
      const file = path.join(outDir, `${prefix}-${engine}-${name}.png`);
      if (action === 'end') {
        await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(400);
        await p.screenshot({ path: file });
      } else if (action === 'chip-last') {
        const chips = p.locator('.try-chips a, .try-chips button');
        const n = await chips.count();
        if (!n) { errors.push(`${name}: no .try-chips`); continue; }
        await chips.nth(0).focus(); for (let i = 1; i < n; i++) await p.keyboard.press('Tab');
        await p.waitForTimeout(300); await p.screenshot({ path: file });
      } else if (action === 'filters') {
        const f = p.locator('details.filter-details, .filter-grid, .audit-filters').first();
        if (await f.count()) {
          const tag = await f.evaluate((e) => e.tagName);
          if (tag === 'DETAILS') await f.evaluate((e) => { e.open = true; });
          await f.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
          const box = await f.boundingBox();
          await p.screenshot({ path: file, clip: { x: 0, y: Math.max(0, box.y - 40), width: w, height: Math.min(h, box.height + 80) } });
        } else await p.screenshot({ path: file });
      } else if (action === 'readonly') {
        const f = p.locator('input[readonly]').first();
        if (await f.count()) {
          await f.scrollIntoViewIfNeeded(); await p.waitForTimeout(300); const box = await f.boundingBox();
          await p.screenshot({ path: file, clip: { x: 0, y: Math.max(0, box.y - 120), width: w, height: Math.min(h, box.height + 200) } });
        } else { errors.push(`${name}: no read-only input`); await p.screenshot({ path: file }); }
      } else if (action === 'focus-region') {
        // keyboard modality first (Tab), then focus the wrapper; before C5 it has no tabindex and stays unfocused
        const f = p.locator(clip).first();
        if (await f.count()) {
          await p.keyboard.press('Tab'); await f.scrollIntoViewIfNeeded(); await f.focus().catch(() => {});
          await p.waitForTimeout(300); const box = await f.boundingBox();
          const focused = await f.evaluate((e) => e === document.activeElement);
          if (!focused) errors.push(`${name}: wrapper not focusable (expected before C5)`);
          // the actor column carries the synthetic admin's address: masked (the repository is public)
          await p.screenshot({ path: file, clip: { x: 0, y: Math.max(0, box.y - 60), width: w, height: Math.min(h, box.height + 120) }, mask: [p.locator('td:has-text("@")')] });
        } else { errors.push(`${name}: no wrapper`); await p.screenshot({ path: file }); }
      } else if (action === 'hover-result') {
        const r = p.locator('tbody tr:has(.result-W, .result-L, .result-D, [data-outcome]), tbody tr:has(.badge)').first();
        if (await r.count()) {
          await r.scrollIntoViewIfNeeded(); const b = await r.boundingBox();
          await p.mouse.move(b.x + Math.min(b.width, w) - 8, b.y + b.height / 2); await p.waitForTimeout(250);
          await p.screenshot({ path: file, clip: { x: 0, y: Math.max(0, b.y - 160), width: w, height: Math.min(h, 360) } });
        } else { errors.push(`${name}: no result row`); await p.screenshot({ path: file }); }
      } else {
        await p.screenshot({ path: file });
      }
      done.push(path.basename(file));
    } catch (e) { errors.push(`${name}: ${String(e).slice(0, 160)}`); } finally { await ctx.close(); }
  }
  await browser.close();
  console.log(`${prefix} ${engine} ${design}: shots ${done.length} errors ${errors.length}${errors.length ? '\n  ' + errors.join('\n  ') : ''}`);
})();
