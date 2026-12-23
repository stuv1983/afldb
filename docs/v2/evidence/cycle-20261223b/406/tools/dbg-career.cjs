// Stream A debug: the profile Career region step under the unanswered banner at 390 (A4 residual check).
'use strict';
const path = require('node:path'); const { createRequire } = require('node:module');
const [repo, base, steps] = process.argv.slice(2);
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
  const p = await ctx.newPage(); await p.goto(`${base}/players/scott-pendlebury-11797`, { waitUntil: 'load' }); await p.waitForTimeout(700); await p.mouse.move(1, 1);
  for (let k = 0; k < Number(steps); k += 1) {
    await p.keyboard.press('Tab'); await p.waitForTimeout(150);
    const s = await p.evaluate(() => {
      const a = document.activeElement; const r = a.getBoundingClientRect();
      const anc = []; for (let n = a; n && n !== document.body; n = n.parentElement) { const c = getComputedStyle(n); if (c.position !== 'static') anc.push(`${n.tagName.toLowerCase()}.${n.className}:${c.position}/${c.top}/${c.bottom}`); }
      const banner = document.querySelector('.consent-banner'); const br = banner ? banner.getBoundingClientRect() : null;
      return { tag: a.tagName, cls: a.className, text: (a.innerText || '').slice(0, 30), top: Math.round(r.top), bottom: Math.round(r.bottom), y: scrollY, anc, banner: br && [Math.round(br.top), Math.round(br.bottom)], vh: innerHeight };
    });
    console.log(k, JSON.stringify(s));
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
