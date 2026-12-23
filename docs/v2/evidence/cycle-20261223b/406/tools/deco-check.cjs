// Stream A, A4: computed text-decoration of link-buttons inside a paragraph (RA-01), and the computed faint colour (RA-08).
// usage: node deco-check.cjs <repo> <baseURL> <route> <width> [light|dark]   Loopback ports 3750-3759 only.
'use strict';
const path = require('node:path'); const { createRequire } = require('node:module');
const [repo, base, route, width, theme = 'light'] = process.argv.slice(2);
const u = new URL(base); if (!['127.0.0.1', 'localhost'].includes(u.hostname) || !/^375\d$/.test(u.port)) { console.error('REFUSE'); process.exit(4); }
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: Number(width), height: 800 }, colorScheme: theme });
  await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]);
  await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* none */ } }, theme);
  const p = await ctx.newPage(); await p.goto(`${base}${route}`, { waitUntil: 'load' });
  const r = await p.evaluate(() => ({
    buttons: [...document.querySelectorAll('main p a.btn')].map((e) => ({ text: e.textContent.trim().slice(0, 40), line: getComputedStyle(e).textDecorationLine })),
    faint: getComputedStyle(document.documentElement).getPropertyValue('--text-faint').trim(),
    paragraphLinks: [...document.querySelectorAll('main p a:not(.btn)')].slice(0, 3).map((e) => getComputedStyle(e).textDecorationLine),
  }));
  console.log(JSON.stringify({ route, width: Number(width), theme, ...r }));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
