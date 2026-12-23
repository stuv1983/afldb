// Probe the responsive-nav "wide table" failure: with and without the consent cookie, which element intercepts the
// Goals sort link at 320x568, Chromium desktop and Pixel 7 emulation. Usage: node widetable.cjs <appdir> <port>
const { createRequire } = require('module');
const req = createRequire(process.argv[2] + '/');
const { chromium, devices } = req('@playwright/test');
const base = `http://127.0.0.1:${process.argv[3]}`;
(async () => {
  const browser = await chromium.launch();
  for (const [label, dev] of [['desktop', devices['Desktop Chrome']], ['mobile', devices['Pixel 7']]]) {
    for (const consent of [false, true]) {
      const ctx = await browser.newContext({ ...dev });
      if (consent) await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]);
      const page = await ctx.newPage();
      await page.setViewportSize({ width: 320, height: 568 });
      await page.goto(base + '/players', { waitUntil: 'networkidle' });
      await page.evaluate(() => { const w = document.querySelector('.table-wrap'); w.scrollLeft = w.scrollWidth; });
      const goals = page.getByRole('link', { name: 'Goals', exact: true });
      await goals.scrollIntoViewIfNeeded();
      const info = await goals.evaluate((el) => {
        const r = el.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
        const top = document.elementFromPoint(x, y);
        const banner = document.querySelector('.consent-banner');
        const br = banner ? banner.getBoundingClientRect() : null;
        return { rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
          vw: innerWidth, vh: innerHeight, topIsSelf: el === top || el.contains(top),
          top: top ? `${top.tagName}.${top.className}` : null,
          banner: br ? [Math.round(br.top), Math.round(br.bottom)] : null };
      });
      let clicked = 'ok';
      try { await goals.click({ timeout: 3000 }); await page.waitForURL(/sort=goals/, { timeout: 3000 }); } catch (e) { clicked = e.message.split('\n')[0]; }
      console.log(JSON.stringify({ label, consent, ...info, clicked }));
      await ctx.close();
    }
  }
  await browser.close();
})();
