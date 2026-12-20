// W-VAL: Firefox residual: Tab step where a link ends under the fixed Classic tab bar. usage: node val-ffdiag.cjs <repo> <port> <engine> <route> <png-prefix>
'use strict';
const path = require('node:path'); const { createRequire } = require('node:module');
const [repo, port, engine, route, png] = process.argv.slice(2);
if (!/^389\d$/.test(port)) process.exit(4);
const pw = createRequire(path.join(repo, 'package.json'))('@playwright/test');
(async () => {
  const b = await pw[engine].launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
  await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: `http://127.0.0.1:${port}` }]);
  const page = await ctx.newPage(); await page.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: 'load' }); await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {}); await page.waitForTimeout(800);
  console.log(engine, b.version(), await page.evaluate(() => { const cs = getComputedStyle(document.documentElement); const tb = document.querySelector('.tab-bar'); const r = tb && tb.getBoundingClientRect(); return JSON.stringify({ spBottom: cs.scrollPaddingBottom, spTop: cs.scrollPaddingTop, tabBarTop: r && r.top, tabBarH: r && r.height, innerH: innerHeight, vv: window.visualViewport && window.visualViewport.height }); }));
  let hit = 0;
  for (let k = 0; k < 40; k += 1) {
    await page.keyboard.press('Tab'); await page.waitForTimeout(120);
    const s = await page.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); const tb = document.querySelector('.tab-bar'); const t = tb ? tb.getBoundingClientRect().top : 9999; const cell = a.closest('th,td');
      return { text: (a.innerText || a.tagName).trim().slice(0, 24), tag: a.tagName.toLowerCase(), top: Math.round(r.top * 10) / 10, bottom: Math.round(r.bottom * 10) / 10, tabTop: t, y: Math.round(scrollY * 10) / 10, covered: r.bottom > t && r.top < innerHeight, inScroller: !!a.closest('[tabindex], .table-scroll, .table-wrap'), cell: !!cell, ml: getComputedStyle(a).scrollMarginBottom }; });
    if (s.covered) { console.log('k', k, JSON.stringify(s)); if (png && hit === 0) await page.screenshot({ path: `${png}-${engine}.png` }); hit += 1; if (hit >= 3) break; }
  }
  console.log('covered steps found:', hit);
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
