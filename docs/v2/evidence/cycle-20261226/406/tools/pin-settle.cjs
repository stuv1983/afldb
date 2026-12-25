// A linked name under a pinned table cell, read at once and again after the page's own reveal: every Tab and Shift+Tab stop in a
// table row with a pinned cell, <wait> ms after the key, and any covered one again after 1.2 s. 390 px.
// Stops at the page's end: headless Firefox has no toolbar to take focus, and re-enters the page without :focus-visible, which no
// person tabbing would get (likely, not proven: a headed run was not made).
// usage: node pin-settle.cjs <repo> <baseURL> <routes,comma> <wait ms> [--engine firefox]
'use strict';
const { argv, flag, guardBase, requireFrom } = require('./lib.cjs'); const [repo, b, routes, wait] = argv; const base = guardBase(b); const W = Number(wait);
const read = () => { const e = document.activeElement; const c = e && e.closest('td,th'); if (!c || getComputedStyle(c).position === 'sticky') return null; const l = e.getBoundingClientRect().left; const R = [...c.parentElement.children].filter((x) => x !== c && getComputedStyle(x).position === 'sticky').map((x) => x.getBoundingClientRect().right); return R.length ? { t: e.innerText.slice(0, 20), over: l < Math.max(...R) - 1 } : null; };
(async () => {
  const br = await requireFrom(repo)('@playwright/test')[flag('--engine', 'firefox')].launch();
  for (const r of routes.split(',')) for (const key of ['Tab', 'Shift+Tab']) {
    const ctx = await br.newContext({ viewport: { width: 390, height: 800 } }); await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]); const p = await ctx.newPage(); await p.goto(base + r, { waitUntil: 'load' }); await p.waitForTimeout(1200);
    if (key !== 'Tab') await p.evaluate(() => { const f = [...document.querySelectorAll('td a[href], th a[href]')].filter((e) => e.getClientRects().length); f[Math.min(f.length - 1, 70)].focus(); });
    let stops = 0; let first = 0; let still = 0; for (let i = 0; i < 70; i++) { await p.keyboard.press(key); if (W) await p.waitForTimeout(W); if (await p.evaluate(() => document.activeElement === document.body)) break; const v = await p.evaluate(read); if (!v) continue; stops++; if (v.over) { first++; await p.waitForTimeout(1200); const z = await p.evaluate(read); if (z && z.over) { still++; console.log('  STILL', r, key, z.t); } } }
    console.log(`${base.slice(-4)} ${r} ${key} wait ${W}: stops ${stops} covered at once ${first} after 1.2 s ${still}`); await ctx.close();
  }
  await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
