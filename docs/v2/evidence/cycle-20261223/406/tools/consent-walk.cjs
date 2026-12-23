// Stream O (review RO-01): Tab walk on admin pages with the consent cookie ABSENT (banner up), counting page scrolls.
// usage: node consent-walk.cjs <repo for @playwright/test> <port> <admin-dir> <engine> <WxH> <routes,comma> <steps> <out.json>
// Per step: scrollY before the key press and after the reveal has run (two frames + 150 ms), the focused element, whether
// it sits inside a sticky/fixed ancestor (the desktop admin rail), and whether the consent banner / tab bar covers its
// box. "railJumps" = steps whose focus is inside a sticky/fixed ancestor and whose page scrollY changed.
const fs = require('fs'); const path = require('path'); const crypto = require('crypto');
const [repo, port, dir, engine, wh, routesArg, stepsArg, outFile] = process.argv.slice(2);
if (!/^366\d$/.test(String(port))) { console.error('REFUSE port'); process.exit(4); }
const [W, H] = wh.split('x').map(Number);
const rq = (m) => require(require.resolve(m, { paths: [path.resolve(repo)] }));
const url = `http://127.0.0.1:${port}`;
function totp(secret) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, '');
  const bytes = []; let bits = 0; let value = 0;
  for (const c of clean) { value = (value << 5) | A.indexOf(c); bits += 5; if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 0xff); bits -= 8; } }
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const d = crypto.createHmac('sha1', Buffer.from(bytes)).update(msg).digest(); const o = d[d.length - 1] & 0x0f;
  return String((d.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, '0');
}
const STATE = () => {
  const e = document.activeElement; if (!e || e === document.body) return { none: true };
  const b = e.getBoundingClientRect(); const R = (n) => Math.round(n * 10) / 10;
  let inPinned = false; for (let n = e; n; n = n.parentElement) { const p = getComputedStyle(n).position; if (p === 'sticky' || p === 'fixed') { inPinned = true; break; } }
  let cover = null;
  for (const n of document.querySelectorAll('.consent-banner, .tab-bar')) {
    if (getComputedStyle(n).position !== 'fixed' || !n.getClientRects().length) continue;
    const r = n.getBoundingClientRect(); if (b.bottom > r.top + 0.5 && b.top < r.bottom) cover = n.className.split(' ')[0];
  }
  return { tag: e.tagName.toLowerCase(), text: (e.innerText || e.value || e.getAttribute('aria-label') || '').trim().slice(0, 24),
    top: R(b.top), bottom: R(b.bottom), h: R(b.height), y: Math.round(scrollY), inRail: !!e.closest('.admin-nav'), inPinned, cover,
    banner: !!document.querySelector('.consent-banner') };
};
(async () => {
  const browser = await rq('@playwright/test')[engine].launch();
  const email = fs.readFileSync(path.join(dir, 'email'), 'utf8').trim();
  const password = fs.readFileSync(path.join(dir, 'password'), 'utf8').trim(); const secret = fs.readFileSync(path.join(dir, 'totp'), 'utf8').trim();
  const claims = path.join(dir, 'steps'); fs.mkdirSync(claims, { recursive: true, mode: 0o700 });
  let step = Math.floor(Date.now() / 30000) + 1;
  for (;; step += 1) { try { fs.closeSync(fs.openSync(path.join(claims, String(step)), 'wx', 0o600)); break; } catch (e) { if (e.code !== 'EEXIST') throw e; } }
  const wait = step * 30000 + 1500 - Date.now(); if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); // no consent cookie
  const page = await ctx.newPage();
  await page.goto(`${url}/admin/login`, { waitUntil: 'load' });
  await page.fill('input[name=email]', email); await page.fill('input[name=password]', password); await page.fill('input[name=totp]', totp(secret));
  await Promise.all([page.waitForURL((u) => !/\/admin\/login/.test(String(u)), { timeout: 30000 }), page.locator('form button[type=submit]').first().click()]);
  const out = { engine, version: browser.version(), viewport: wh, consent: 'absent', at: new Date().toISOString(), routes: [] };
  for (const route of routesArg.split(',')) {
    await page.goto(`${url}${route}`, { waitUntil: 'load' }); await page.waitForTimeout(800);
    await page.evaluate(() => { window.scrollTo(0, 0); if (document.activeElement) document.activeElement.blur(); });
    const rec = { route, steps: [], railJumps: 0, railJumpPx: 0, pageScrolls: 0, railCovered: 0, banner: null };
    for (let k = 0; k < Number(stepsArg); k += 1) {
      const y0 = await page.evaluate(() => Math.round(scrollY));
      await page.keyboard.press('Tab');
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 150)))));
      const s = await page.evaluate(STATE); if (s.none) continue;
      s.k = k; s.dy = s.y - y0; rec.banner = s.banner; rec.steps.push(s);
      if (s.dy !== 0) rec.pageScrolls += 1;
      if (s.inPinned && s.dy !== 0) { rec.railJumps += 1; rec.railJumpPx += Math.abs(s.dy); }
      if (s.inRail && s.cover) rec.railCovered += 1;
    }
    out.routes.push(rec);
    console.log(`${engine} ${wh} ${route}: banner ${rec.banner} steps ${rec.steps.length} pageScrolls ${rec.pageScrolls} railJumps ${rec.railJumps} (${rec.railJumpPx}px) railCovered ${rec.railCovered}`);
  }
  fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
