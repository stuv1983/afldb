const { createRequire } = require('node:module'); const rq = createRequire('D:/dev/afldb-c24-406/package.json');
(async () => { const { webkit, chromium } = rq('@playwright/test');
  for (const [name, eng] of [['webkit', webkit], ['chromium', chromium]]) {
    const b = await eng.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 800 }, colorScheme: 'light' });
    await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: 'http://127.0.0.1:3816' }]);
    const p = await ctx.newPage(); await p.goto('http://127.0.0.1:3816/players'); await p.waitForTimeout(500);
    const btn = p.locator('button.ds-fr-more-button').first(); await btn.focus(); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Tab'); await p.waitForTimeout(300);
    const info = await btn.evaluate((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); const st = document.elementsFromPoint(r.left - 4, r.top + r.height / 2).slice(0, 5).map((x) => x.tagName + '.' + ([...x.classList][0] || '') + ':' + getComputedStyle(x).backgroundColor); return { r: [r.left, r.top, r.width, r.height].map(Math.round), outline: cs.outline, fv: e.matches(':focus-visible'), stack: st }; });
    console.log(name, JSON.stringify(info));
    const r = info.r; await p.screenshot({ path: `C:/Users/stuar/AppData/Local/Temp/claude/s/039378592302/scratchpad/shots/wk-more-${name}.png`, clip: { x: Math.max(0, r[0] - 200), y: Math.max(0, r[1] - 30), width: 400, height: 100 } });
    await b.close(); }
})();
