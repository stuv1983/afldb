// Finds one real address for every page.tsx route pattern by following links from the home page (and /admin when signed in), so no
// probe guesses an address. GET links only, isolated build only.
// usage: node crawl.cjs <repo> <baseURL> <out.json> [--admin-dir <dir>] [--patterns route-patterns.txt] [--max 400]
'use strict';
const fs = require('node:fs'); const path = require('node:path');
const { argv, flag, guardBase, requireFrom, adminState, writeJson } = require('./lib.cjs');
const [repo, b, out] = argv; const base = guardBase(b); const ADMIN = flag('--admin-dir');
const pats = fs.readFileSync(flag('--patterns', path.join(__dirname, 'route-patterns.txt')), 'utf8').split(/\r?\n/).map((s) => s || '/').filter((s, i, a) => a.indexOf(s) === i && !s.includes('...missing'));
const score = (p) => p.split('/').reduce((n, s) => n * 2 + (s.startsWith('[') ? 0 : 1), 1);
const rx = pats.map((p) => ({ p, re: new RegExp(`^${p.replace(/\[[^\]]+\]/g, '[^/]+')}/?$`) })).sort((a, z) => score(z.p) - score(a.p));
const match = (pathname) => rx.filter((r) => r.re.test(pathname)).sort((a, z) => a.p.split('[').length - z.p.split('[').length)[0]?.p;
(async () => {
  const { chromium } = requireFrom(repo)('@playwright/test'); const browser = await chromium.launch();
  const st = ADMIN ? await adminState(browser, base, ADMIN) : undefined;
  const ctx = await browser.newContext({ storageState: st, viewport: { width: 1440, height: 900 } });
  if (!st) await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]);
  await ctx.route('**/api/health-event', (r) => r.abort());
  const page = await ctx.newPage(); const found = {}; const all = {}; const bad = [];
  const queue = [...pats.filter((p) => !p.includes('[') && (ADMIN || !p.startsWith('/admin'))), '/search?q=Marcus%20Bontempelli', '/players?q=smith', ...flag('--seeds', '').split(',').filter(Boolean)]; const seen = new Set(queue); let n = 0;
  const visits = {};
  while (queue.length && n < Number(flag('--max', '400'))) {
    const r = queue.shift(); const pat = match(r.split('?')[0]); if ((visits[pat] = (visits[pat] || 0) + 1) > 4) continue; n += 1;
    let s = 0; try { const resp = await page.goto(base + r, { waitUntil: 'domcontentloaded', timeout: 60000 }); s = resp ? resp.status() : 0; } catch (e) { bad.push({ r, e: String(e).slice(0, 120) }); continue; }
    if (s === 200 && new URL(page.url()).pathname === r.split('?')[0]) { found[pat] ??= r; (all[pat] ??= []).push(r); } else bad.push({ r, s, to: page.url().replace(base, '') });
    const links = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.href));
    for (const l of links) { let u; try { u = new URL(l); } catch { continue; } if (u.origin !== base || /^\/api\/|\.(csv|xml|json|png)$|logout|sign-?out/.test(u.pathname)) continue; if (seen.has(u.pathname)) continue; seen.add(u.pathname); const q = match(u.pathname); if (q && (visits[q] || 0) < 4) queue.push(u.pathname); }
  }
  await browser.close(); const missing = pats.filter((p) => !found[p] && (ADMIN || !p.startsWith('/admin')));
  writeJson(out, { base, at: new Date().toISOString(), found, all, missing, bad });
  console.log(`crawl: ${n} pages, ${Object.keys(found).length} of ${pats.length} patterns; missing: ${missing.join(' ')}`);
  for (const x of bad.slice(0, 40)) console.log('  not 200/redirected', JSON.stringify(x));
})().catch((e) => { console.error(e); process.exit(1); });
