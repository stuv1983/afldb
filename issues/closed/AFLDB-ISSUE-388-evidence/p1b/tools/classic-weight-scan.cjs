'use strict';
// Classic pages: how many text elements ask for IBM Plex Sans at weight >= 650 or IBM Plex Mono at weight >= 550 (the
// weights CSS font matching serves from the Stats Desk faces, which share Classic's family names), and which font
// files the page loads. Loopback only, beta cookie, anonymous. Usage:
// node classic-weight-scan.cjs <repo> <url> <build-repo> <route> ...
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const [repo, url, br, ...routes] = process.argv.slice(2);
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
const env = Object.fromEntries(fs.readFileSync(path.join(br, '.env'), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && l[0] !== '#' && l.includes('='))
  .map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')]; }));
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const claim = Buffer.from(JSON.stringify({ v: 1, kind: 'beta', sub: 'probe', exp: Math.floor(Date.now() / 1000) + 3600, epoch: Number(env.AFLDB_BETA_EPOCH || 1) }));
  await ctx.addCookies([{ name: 'afldb_beta', value: `${claim.toString('base64url')}.${crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(claim).digest().toString('base64url')}`, url }]);
  await ctx.route('**/*', (r) => { const h = new URL(r.request().url()).hostname; return h === '127.0.0.1' || h === 'localhost' ? r.continue() : r.abort(); });
  const page = await ctx.newPage();
  for (const route of routes) {
    const files = new Set();
    const onReq = (r) => { if (r.resourceType() === 'font') files.add(path.basename(new URL(r.url()).pathname)); };
    page.on('request', onReq);
    await page.goto(url + route, { waitUntil: 'networkidle' });
    const r = await page.evaluate(() => {
      const hits = {};
      for (const el of document.querySelectorAll('body *')) {
        if (el.closest('.site-design')) continue;
        if (![...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) continue;
        if (!el.getClientRects().length) continue;
        const cs = getComputedStyle(el); const fam = cs.fontFamily.split(',')[0].trim().replace(/["']/g, ''); const w = Number(cs.fontWeight);
        if ((fam === 'IBM Plex Sans' && w >= 650) || (fam === 'IBM Plex Mono' && w >= 550)) {
          const k = `${fam} ${w} <${el.tagName.toLowerCase()}>`; hits[k] = (hits[k] || 0) + 1;
        }
      }
      return { theme: document.documentElement.dataset.siteTheme, layout: document.documentElement.dataset.siteLayout, hits };
    });
    page.off('request', onReq);
    console.log(route, JSON.stringify({ ...r, fontFiles: [...files].sort() }));
  }
  await browser.close();
})().catch((e) => { console.error('FAILED', e && e.stack); process.exit(1); });
