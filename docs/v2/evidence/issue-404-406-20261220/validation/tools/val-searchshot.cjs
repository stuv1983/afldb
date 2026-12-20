// W-VAL: what covers focused result links on /search?q= during Tab. usage: node val-searchshot.cjs <repo> <port> <engine> <width> <out.png>
'use strict';
const path = require('node:path'); const { createRequire } = require('node:module');
const [repo, port, engine, width, outPng] = process.argv.slice(2);
if (!/^389\d$/.test(port)) process.exit(4);
const pw = createRequire(path.join(repo, 'package.json'))('@playwright/test');
(async () => {
  const b = await pw[engine].launch(); const ctx = await b.newContext({ viewport: { width: Number(width), height: 800 } });
  await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: `http://127.0.0.1:${port}` }]);
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/search?q=Marcus+Bontempelli`, { waitUntil: 'load' }); await page.waitForTimeout(1500);
  for (let k = 0; k < 30; k += 1) {
    await page.keyboard.press('Tab'); await page.waitForTimeout(150);
    const info = await page.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const chain = []; for (let n = h; n && n !== document.body && chain.length < 6; n = n.parentElement) chain.push(`${n.tagName.toLowerCase()}${n.id ? '#' + n.id : ''}${n.className && typeof n.className === 'string' ? '.' + n.className.split(' ')[0] : ''}[role=${n.getAttribute('role') || ''}]`);
      const exp = document.querySelector('[aria-expanded="true"], [role="listbox"]');
      return { text: (a.innerText || a.getAttribute('aria-label') || a.tagName).trim().slice(0, 30), covered: h && !(a === h || a.contains(h) || h.contains(a)), chain, listbox: exp ? `${exp.tagName.toLowerCase()}[role=${exp.getAttribute('role')}] visible=${exp.getClientRects().length > 0}` : null }; });
    if (info.covered) { console.log(engine, width, 'k', k, JSON.stringify(info)); await page.screenshot({ path: outPng }); break; }
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
