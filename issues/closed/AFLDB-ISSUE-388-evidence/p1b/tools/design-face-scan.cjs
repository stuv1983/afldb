'use strict';
// Every (first font family, weight, style) that visible text asks for, inside the design wrapper and outside it
// (consent banner, body), per route; plus the font files each route loads. Loopback only, beta cookie, anonymous,
// consent unanswered. Usage: node design-face-scan.cjs <repo> <url> <build-repo> <out.json> <route> ...
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const [repo, url, br, out, ...routes] = process.argv.slice(2);
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
const env = Object.fromEntries(fs.readFileSync(path.join(br, '.env'), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && l[0] !== '#' && l.includes('='))
  .map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')]; }));
(async () => {
  const browser = await chromium.launch();
  const res = {};
  for (const width of [1440, 390]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    const claim = Buffer.from(JSON.stringify({ v: 1, kind: 'beta', sub: 'probe', exp: Math.floor(Date.now() / 1000) + 3600, epoch: Number(env.AFLDB_BETA_EPOCH || 1) }));
    await ctx.addCookies([{ name: 'afldb_beta', value: `${claim.toString('base64url')}.${crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(claim).digest().toString('base64url')}`, url }]);
    await ctx.route('**/*', (r) => { const h = new URL(r.request().url()).hostname; return h === '127.0.0.1' || h === 'localhost' ? r.continue() : r.abort(); });
    const page = await ctx.newPage();
    for (const route of routes) {
      const files = new Set();
      const onReq = (r) => { if (r.resourceType() === 'font') files.add(path.basename(new URL(r.url()).pathname)); };
      page.on('request', onReq);
      await page.goto(url + route, { waitUntil: 'networkidle' });
      const r = await page.evaluate(async () => {
        await document.fonts.ready;
        const inside = {}; const outside = {};
        for (const el of document.querySelectorAll('body *')) {
          if (!['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE'].includes(el.tagName) === false) continue;
          if (![...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) continue;
          const cs = getComputedStyle(el);
          const fam = cs.fontFamily.split(',')[0].trim().replace(/["']/g, '');
          const k = `${fam}|${cs.fontWeight}|${cs.fontStyle}`;
          const bucket = el.closest('.site-design') ? inside : outside;
          bucket[k] = (bucket[k] || 0) + 1;
        }
        const loaded = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family}|${f.weight}|${f.style}`);
        return { design: document.querySelector('.site-design')?.getAttribute('data-site-design') ?? null, inside, outside, loaded: [...new Set(loaded)].sort() };
      });
      page.off('request', onReq);
      res[`${width}|${route}`] = { ...r, fontFiles: [...files].sort() };
    }
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(out, JSON.stringify(res, null, 1));
  const agg = { inside: {}, outside: {} };
  for (const v of Object.values(res)) for (const b of ['inside', 'outside']) for (const [k, n] of Object.entries(v[b])) agg[b][k] = (agg[b][k] || 0) + n;
  console.log(JSON.stringify({ designs: [...new Set(Object.values(res).map((v) => v.design))], ...agg }, null, 1));
})().catch((e) => { console.error('FAILED', e && e.stack); process.exit(1); });
