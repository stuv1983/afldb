// Stream 406 (c24b): every visible form field on the staff pages of one isolated build, with its edge and fill against the
// painted background behind it (SC 1.4.11, 3:1), its height (SC 2.5.8, 24 px) and named before/after screenshots.
// Synthetic admin only (credentials from a private directory, never printed). Nothing is submitted except the sign-in.
// usage: node fields-live.cjs <repo> <baseURL> <out.json> <shotsDir> <prefix> --admin-dir <dir> [--engine firefox]
'use strict';
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto'); const { createRequire } = require('node:module');
const [repo, base, outFile, shots, prefix] = process.argv.slice(2);
const flag = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
if (!/^http:\/\/127\.0\.0\.1:38(2[5-9]|3\d)$/.test(base)) { console.error('refusing: base must be http://127.0.0.1:3825-3839'); process.exit(2); }
const ADMIN = flag('--admin-dir'); const engine = flag('--engine', 'firefox'); fs.mkdirSync(shots, { recursive: true });
const rd = (f) => fs.readFileSync(path.join(ADMIN, f), 'utf8').trim();
function totp(secret) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = 0; let value = 0; const bytes = [];
  for (const c of secret.toUpperCase().replace(/[^A-Z2-7]/g, '')) { value = (value << 5) | A.indexOf(c); bits += 5; if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 0xff); bits -= 8; } }
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const d = crypto.createHmac('sha1', Buffer.from(bytes)).update(msg).digest(); const o = d[d.length - 1] & 0x0f;
  return String((d.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, '0');
}
const ROUTES = [['login', '/admin/login'], ['adjudication', '/admin/player-links/afl-api/CD_I9992350001'], ['coaches-create', '/admin/coaches'], ['data-editor', '/admin/data-editor'], ['fixture-new', '/admin/fixtures/2027/new'], ['fixtures', '/admin/fixtures/2027'], ['audit', '/admin/audit'], ['draft', '/admin/draft'], ['season-lists', '/admin/season-lists'], ['settings', '/admin/settings'], ['content', '/admin/content']];
const measure = () => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const g = cv.getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { g.clearRect(0, 0, 1, 1); g.fillStyle = c; g.fillRect(0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (top, under) => top.slice(0, 3).map((v, i) => v * top[3] + under[i] * (1 - top[3]));
  const lum = (c) => { const [r, gg, b] = c.map((x) => { const v = x / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * gg + 0.0722 * b; };
  const ratio = (a, b) => { const x = lum(a); const y = lum(b); return Math.round((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) * 100) / 100; };
  const behind = (e) => { const stack = []; for (let n = e; n; n = n.parentElement) stack.push(rgba(getComputedStyle(n).backgroundColor)); let c = [255, 255, 255]; for (const s of stack.reverse()) c = over(s, c); return c; };
  return [...document.querySelectorAll('input, textarea, select')].filter((e) => !['hidden', 'checkbox', 'radio', 'file', 'range', 'color', 'submit', 'button'].includes(e.type) && e.getClientRects().length).map((e) => { const s = getComputedStyle(e); const bg = behind(e.parentElement); const fill = behind(e); const r = e.getBoundingClientRect(); const edge = over(rgba(s.borderTopColor), bg); return { field: `${e.tagName.toLowerCase()}[${e.getAttribute('type') || ''}] ${e.name || e.id || ''}`, disabled: e.disabled, border: `${s.borderTopWidth} ${s.borderTopStyle}`, edge: ratio(edge, bg), fill: ratio(fill, bg), h: Math.round(r.height * 10) / 10, w: Math.round(r.width) }; });
};
(async () => {
  const b = await createRequire(path.join(repo, 'package.json'))('@playwright/test')[engine].launch(); const out = { engine, version: b.version(), platform: process.platform, at: new Date().toISOString(), pages: [], errors: [] };
  const ctx1 = await b.newContext({ viewport: { width: 1440, height: 900 } }); await ctx1.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]); const p1 = await ctx1.newPage();
  await p1.goto(`${base}/admin/login`); await p1.fill('input[name=email]', rd('email')); await p1.fill('input[name=password]', rd('password')); await p1.fill('input[name=totp]', totp(rd('totp'))); await p1.click('button[type=submit]');
  await p1.waitForURL((x) => !x.pathname.startsWith('/admin/login'), { timeout: 20000 }); const storageState = await ctx1.storageState(); await ctx1.close();
  for (const w of [390, 1440]) for (const theme of ['light', 'dark']) for (const [name, route] of ROUTES) {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, colorScheme: theme, ...(name === 'login' ? {} : { storageState }) });
    try {
      if (name === 'login') await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]);
      await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* none */ } }, theme);
      const p = await ctx.newPage(); const resp = await p.goto(base + route, { waitUntil: 'load', timeout: 60000 }); await p.waitForTimeout(600);
      await p.evaluate(() => { for (const d of document.querySelectorAll('main details')) d.open = true; });
      if (name === 'coaches-create') await p.locator('button:has-text("Create a coach")').click();
      if (name === 'data-editor') { await p.locator('button:has-text("Add new match")').click(); await p.locator('button:has-text("Add new player")').click(); }
      await p.waitForTimeout(300);
      out.pages.push({ name, route, status: resp.status(), width: w, theme, fields: await p.evaluate(measure) });
      const sel = { login: 'form:has(input[name=totp])', adjudication: 'form:has(textarea)', 'coaches-create': 'form:has(input[name=dob])', 'data-editor': 'form:has(input[name=matchDate])', 'fixture-new': 'form:has(input[type=date]), main' }[name];
      if (sel) { const f = p.locator(sel).first(); if (await f.count()) { await f.scrollIntoViewIfNeeded(); const box = await f.boundingBox(); if (box) await p.screenshot({ path: path.join(shots, `${prefix}-${name}-${w}-${theme}.png`), fullPage: true, clip: { x: 0, y: Math.max(0, box.y + await p.evaluate(() => scrollY) - 20), width: w, height: Math.min(700, box.height + 40) } }); } else out.errors.push(`${name}: no form`); }
    } catch (e) { out.errors.push(`${name} ${w} ${theme}: ${String(e).slice(0, 160)}`); } finally { await ctx.close(); }
  }
  await b.close(); fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
  const all = out.pages.flatMap((p) => p.fields.filter((f) => !f.disabled).map((f) => ({ ...f, at: `${p.name}@${p.width} ${p.theme}` })));
  const bad = all.filter((f) => f.edge < 3 && f.fill < 3); const small = all.filter((f) => f.h < 24);
  console.log(`${prefix} ${engine} ${out.version} ${process.platform}: fields ${all.length} on ${out.pages.length} pages; edge and fill below 3:1 ${bad.length}; lower than 24 px ${small.length}; errors ${out.errors.length}`);
  const uniq = (rows, f) => [...new Set(rows.map(f))]; for (const l of uniq(bad, (f) => `  EDGE ${f.at} ${f.field} ${f.border} ${f.edge}`).slice(0, 40)) console.log(l); for (const l of uniq(small, (f) => `  SMALL ${f.at.replace(/@.*/, '')} ${f.field} ${f.h}`)) console.log(l); for (const e of out.errors) console.log('  ERR ' + e);
})().catch((e) => { console.error(String(e).slice(0, 400)); process.exit(1); });
