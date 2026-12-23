const { createRequire } = require('node:module'); const rq = createRequire('/mnt/ssd/afldb-cycle-20261223b/A/fix/src/package.json');
(async () => { const { chromium } = rq('@playwright/test'); const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
  await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: 'http://127.0.0.1:3751' }]); const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:3751/draft'); await p.waitForTimeout(700); await p.mouse.move(1,1);
  for (let k = 0; k <= 7; k++) { await p.keyboard.press('Tab'); await p.waitForTimeout(150); }
  await p.waitForTimeout(300);
  console.log(JSON.stringify(await p.evaluate(() => { const a = document.activeElement.getBoundingClientRect(); const bar = document.querySelector('nav.tab-bar'); const r = bar.getBoundingClientRect(); const cs = getComputedStyle(bar);
    const hits = [744, 745, 746, 746.5, 747, 748].map(y => { const h = document.elementFromPoint(195, y); return y + ':' + (h ? h.tagName + '.' + h.className + (bar.contains(h) ? '(bar)' : '') : '-'); });
    return { box: [a.top, a.bottom], bar: [r.top, r.bottom], borderTop: cs.borderTopWidth, boxShadow: cs.boxShadow, y: scrollY, hits, outline: getComputedStyle(document.activeElement).outlineWidth + ' ' + getComputedStyle(document.activeElement).outlineOffset }; })));
  await b.close(); })();
