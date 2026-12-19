'use strict';
// ISSUE-388 P1b-F5 diagnostic: in a Stats Desk preview on /seasons/1964, record the Plex Mono faces and their
// load state on first render, the first th width, and what loads after one preset/layout change. Loopback only.
// After the F5 fix (fc5aa9ad) it also reports the `AFLDB Stats Mono` faces, which replace Plex Mono in Stats Desk.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const cfg = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const { chromium } = createRequire(path.join(cfg.repo, 'package.json'))('@playwright/test');
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function totp(secret, counter) {
  const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, '');
  const bytes = []; let bits = 0; let value = 0;
  for (const ch of clean) { value = (value << 5) | B32.indexOf(ch); bits += 5; if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 0xff); bits -= 8; } }
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(counter));
  const d = crypto.createHmac('sha1', Buffer.from(bytes)).update(msg).digest();
  const o = d[d.length - 1] & 0x0f;
  return String((d.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, '0');
}
(async () => {
  const BASE = cfg.base;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'x-afldb-run-tag': cfg.runTag } });
  let blocked = 0;
  await ctx.route('**/*', (r) => { const h = new URL(r.request().url()).hostname; if (h === '127.0.0.1' || h === 'localhost') return r.continue(); blocked += 1; return r.abort(); });
  await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: BASE }]);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/admin/login`, { waitUntil: 'load' });
  await page.fill('input[name=email]', fs.readFileSync(cfg.admin.emailFile, 'utf8').trim());
  await page.fill('input[name=password]', fs.readFileSync(cfg.admin.passwordFile, 'utf8').trim());
  await page.fill('input[name=totp]', totp(fs.readFileSync(cfg.admin.totpFile, 'utf8').trim(), Math.floor(Date.now() / 30000)));
  await Promise.all([page.waitForURL((u) => new URL(u).pathname === '/admin', { timeout: 60000 }), page.click('button[type=submit]')]);
  await page.goto(`${BASE}/admin/settings`, { waitUntil: 'load' });
  await Promise.all([page.waitForURL((u) => new URL(u).pathname === '/', { timeout: 60000 }), page.locator('[data-preview-start="stats-desk"]').click()]);
  for (const order of [['classic/classic']]) {
    await page.goto(`${BASE}/seasons/1964`, { waitUntil: 'networkidle' });
    const out = await page.evaluate(async (combos) => {
      const frames = () => new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(() => d())));
      const faces = () => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family}|${f.weight}|${f.style}|${f.unicodeRange.slice(0, 12)}`).sort();
      const th = document.querySelector('main th');
      const rec = [];
      await document.fonts.ready; await frames();
      const f0 = faces(); const plex = [...document.fonts].filter((f) => /Plex Mono|AFLDB Stats Mono/.test(f.family)).map((f) => f.family + '|' + f.weight + '|' + f.status + '|' + f.unicodeRange.slice(0, 10)); const thcs = getComputedStyle(th); rec.push({ plex, thFamily: thcs.fontFamily, thWeight: thcs.fontWeight, check600: document.fonts.check('600 12px "IBM Plex Mono"'), check600Stats: document.fonts.check('600 12px "AFLDB Stats Mono"'), sheets: [...document.styleSheets].map((sh) => { let ff = 0, ff600 = 0; try { for (const r of sh.cssRules) { if (r.type === 5) { ff++; if (/600/.test(r.style.fontWeight) && /Plex Mono/.test(r.style.fontFamily)) ff600++; } } } catch (e) { ff = 'x'; } return { media: sh.media.mediaText, disabled: sh.disabled, node: sh.ownerNode && sh.ownerNode.tagName, prec: sh.ownerNode && sh.ownerNode.getAttribute('data-precedence'), ff, ff600 }; }), semibold: [...document.querySelectorAll('.ds-root *')].filter((e) => /ds-plex-mono-600|IBM Plex Mono|AFLDB Stats Mono/.test(getComputedStyle(e).fontFamily) && getComputedStyle(e).fontWeight === '600').length, timing: performance.getEntriesByType('resource').filter((r) => /.woff2|.css/.test(r.name)).map((r) => r.name.split('/').pop().slice(0, 12) + '@' + Math.round(r.startTime)) });
      rec.push({ step: 'initial', theme: document.documentElement.dataset.siteTheme, layout: document.documentElement.dataset.siteLayout, w: getComputedStyle(th).width, thText: th.textContent.slice(0, 30), faces: f0.length });
      let prev = f0;
      for (const c of combos) {
        const [t, l] = c.split('/');
        document.documentElement.dataset.siteTheme = t; document.documentElement.dataset.siteLayout = l;
        await frames(); await document.fonts.ready; await frames();
        await new Promise((d) => setTimeout(d, 1500)); await document.fonts.ready; await frames();
        const f = faces();
        rec.push({ step: c, w: getComputedStyle(th).width, newFaces: f.filter((x) => !prev.includes(x)) });
        prev = f;
      }
      const table = th.closest('table');
      rec.push({ tableLayout: getComputedStyle(table).tableLayout, tableWidth: getComputedStyle(table).width, cols: table.rows[0].cells.length });
      return rec;
    }, order);
    console.log(JSON.stringify(out));
  }
  console.log('blocked', blocked);
  await browser.close();
})().catch((e) => { console.error('FAILED', e.message.slice(0, 400)); process.exit(1); });
