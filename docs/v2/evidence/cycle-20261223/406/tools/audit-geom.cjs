// Stream O: geometry of the focused element on one admin page after N forward Tab presses (Firefox/Chromium, 390x800).
// usage: node audit-geom.cjs <repo for @playwright/test> <port> <admin-dir> <engine> <route> <tabs>
// Prints, per step from 1..tabs, the focused element's tag, height, top, bottom and the page scrollY. Login as o-probe.cjs.
const fs = require('fs'); const path = require('path'); const crypto = require('crypto');
const [repo, port, dir, engine, route, tabsArg] = process.argv.slice(2);
if (!/^366\d$/.test(String(port))) { console.error('REFUSE port'); process.exit(4); }
const rq = (m) => require(require.resolve(m, { paths: [repo] }));
const url = `http://127.0.0.1:${port}`;
function totp(secret) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, '');
  const bytes = []; let bits = 0; let value = 0;
  for (const c of clean) { value = (value << 5) | A.indexOf(c); bits += 5; if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 0xff); bits -= 8; } }
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const d = crypto.createHmac('sha1', Buffer.from(bytes)).update(msg).digest(); const o = d[d.length - 1] & 0x0f;
  return String((d.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, '0');
}
(async () => {
  const eng = rq('@playwright/test')[engine]; const browser = await eng.launch();
  const email = fs.readFileSync(path.join(dir, 'email'), 'utf8').trim();
  const password = fs.readFileSync(path.join(dir, 'password'), 'utf8').trim(); const secret = fs.readFileSync(path.join(dir, 'totp'), 'utf8').trim();
  const claims = path.join(dir, 'steps'); fs.mkdirSync(claims, { recursive: true, mode: 0o700 });
  let step = Math.floor(Date.now() / 30000) + 1;
  for (;; step += 1) { try { fs.closeSync(fs.openSync(path.join(claims, String(step)), 'wx', 0o600)); break; } catch (e) { if (e.code !== 'EEXIST') throw e; } }
  const wait = step * 30000 + 1500 - Date.now(); if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url }]); const page = await ctx.newPage();
  await page.goto(`${url}/admin/login`, { waitUntil: 'load' });
  await page.fill('input[name=email]', email); await page.fill('input[name=password]', password); await page.fill('input[name=totp]', totp(secret));
  await Promise.all([page.waitForURL((u) => !/\/admin\/login/.test(String(u)), { timeout: 30000 }), page.locator('form button[type=submit]').first().click()]);
  await page.goto(`${url}${route}`, { waitUntil: 'load' }); await page.waitForTimeout(800);
  await page.evaluate(() => { window.scrollTo(0, 0); if (document.activeElement) document.activeElement.blur(); });
  for (let k = 0; k < Number(tabsArg); k += 1) {
    await page.keyboard.press('Tab'); await page.waitForTimeout(250);
    const s = await page.evaluate(() => { const e = document.activeElement; const b = e.getBoundingClientRect(); const bar = document.querySelector('.tab-bar'); return { tag: e.tagName.toLowerCase(), cls: String(e.className).slice(0, 30), text: (e.textContent || '').trim().slice(0, 24), h: Math.round(b.height * 10) / 10, top: Math.round(b.top * 10) / 10, bottom: Math.round(b.bottom * 10) / 10, scrollY: Math.round(scrollY), barTop: bar ? Math.round(bar.getBoundingClientRect().top * 10) / 10 : null, vh: innerHeight }; });
    console.log(k, JSON.stringify(s));
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
