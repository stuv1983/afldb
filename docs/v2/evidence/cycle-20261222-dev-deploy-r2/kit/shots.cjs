// Cycle 22 Dec 2026 r2 DEV deploy: ISSUE-410 visual evidence on the live DEV service (Classic), loopback 3100, beta claim minted as
// career.cjs does (secret read from the workspace .env, never printed). Public profile pages only. 1280x800 and 390x844, full page.
// usage: node shots.cjs <repo-with-node_modules> <env-file> <outdir>
'use strict';
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto'); const { createRequire } = require('node:module');
const [repo, envFile, outDir] = process.argv.slice(2);
const env = {}; for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) { const t = line.trim(); if (!t || t[0] === '#' || !t.includes('=')) continue; const i = t.indexOf('='); let v = t.slice(i + 1).trim(); if (/^["'].*["']$/.test(v)) v = v.slice(1, -1); env[t.slice(0, i).trim()] = v; }
const p = Buffer.from(JSON.stringify({ v: 1, kind: 'beta', sub: 'c1222-dev-shots', exp: Math.floor(Date.now() / 1000) + 3600, epoch: Number(env.AFLDB_BETA_EPOCH || 1) }));
const beta = `${p.toString('base64url')}.${crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(p).digest('base64url')}`;
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
const PAGES = ['/players/jordan-dawson-7826', '/players/scott-pendlebury-11724', '/players/travis-boak-12808', '/players/kevin-bartlett-8193', '/players/fred-rodriguez-13364', '/aflw/players/Alexandra_Anderson'];
const VIEWS = [['desktop', 1280, 800], ['mobile', 390, 844]];
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const [label, width, height] of VIEWS) {
      const ctx = await browser.newContext({ viewport: { width, height } });
      await ctx.addCookies([{ name: 'afldb_beta', value: beta, domain: '127.0.0.1', path: '/' }, { name: 'afldb_consent', value: 'declined', domain: '127.0.0.1', path: '/' }]);
      const page = await ctx.newPage();
      for (const u of PAGES) {
        const res = await page.goto(`http://127.0.0.1:3100${u}`, { waitUntil: 'networkidle' });
        const design = await page.getAttribute('[data-site-design]', 'data-site-design').catch(() => null);
        const years = await page.textContent('[data-career-years]').catch(() => null);
        const status = await page.textContent('[data-career-status]').catch(() => null);
        const file = `${label}-${u.split('/').pop()}.png`;
        await page.screenshot({ path: path.join(outDir, file), fullPage: false });
        console.log(JSON.stringify({ view: label, url: u, http: res && res.status(), build: res && res.headers()['x-afldb-build'], design, years, status, file }));
      }
      await ctx.close();
    }
  } finally { await browser.close(); }
})().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
