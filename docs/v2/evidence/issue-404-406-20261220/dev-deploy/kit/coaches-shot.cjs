// ISSUE-404 S8 (closes S6-01): Classic /coaches recapture on the DEV service after the repair (loopback 3100, beta claim).
// Same frames as data-repair/02-coach-ui-evidence: 1440 light, 390 light, 390 dark; the top of the page and the Josh Carr row.
// usage: node coaches-shot.cjs <repo-with-playwright> <env-file> <out-dir>
'use strict';
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto'); const { createRequire } = require('node:module');
const [repo, envFile, outDir] = process.argv.slice(2);
const base = 'http://127.0.0.1:3100';
const env = {}; for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) { const t = line.trim(); if (!t || t[0] === '#' || !t.includes('=')) continue; const i = t.indexOf('='); let v = t.slice(i + 1).trim(); if (/^["'].*["']$/.test(v)) v = v.slice(1, -1); env[t.slice(0, i).trim()] = v; }
const p = Buffer.from(JSON.stringify({ v: 1, kind: 'beta', sub: 'i404-coaches-shot', exp: Math.floor(Date.now() / 1000) + 3600, epoch: Number(env.AFLDB_BETA_EPOCH || 1) }));
const beta = `${p.toString('base64url')}.${crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(p).digest('base64url')}`;
(async () => {
  const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
  const browser = await chromium.launch(); fs.mkdirSync(outDir, { recursive: true });
  const facts = { at: new Date().toISOString(), browser: browser.version(), frames: [] };
  for (const [w, scheme] of [[1440, 'light'], [390, 'light'], [390, 'dark']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, colorScheme: scheme, deviceScaleFactor: 1 });
    await ctx.addCookies([{ name: 'afldb_beta', value: beta, url: base }, { name: 'afldb_consent', value: 'declined', url: base }]);
    await ctx.addInitScript((s) => { try { localStorage.setItem('afldb-theme', s); } catch { /* none */ } }, scheme);
    const page = await ctx.newPage(); page.setDefaultNavigationTimeout(120000);
    const resp = await page.goto(base + '/coaches', { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready.then(() => true)); await page.waitForTimeout(500);
    const info = await page.evaluate(() => {
      const row = (re) => { const tr = [...document.querySelectorAll('tbody tr')].find((x) => re.test(x.innerText)); return tr ? [...tr.children].map((c) => c.innerText.trim()) : null; };
      const theme = document.documentElement.getAttribute('data-theme') || document.documentElement.className;
      return { design: document.documentElement.getAttribute('data-site-design') || document.body.getAttribute('data-site-design') || '', theme, sentence: (document.body.innerText.match(/[0-9,]+ people have coached a VFL\/AFL match\.[^\n]*/) || [''])[0], adamson: row(/Jim Adamson/), carr: row(/Josh Carr/), fraser: row(/Josh Fraser/) };
    });
    const top = path.join(outDir, `after-deploy-classic-${w}-${scheme}-top.png`); await page.screenshot({ path: top, animations: 'disabled' });
    await page.evaluate(() => { const tr = [...document.querySelectorAll('tbody tr')].find((x) => /Josh Carr/.test(x.innerText)); if (tr) tr.scrollIntoView({ block: 'center' }); });
    await page.waitForTimeout(300);
    const carr = path.join(outDir, `after-deploy-classic-${w}-${scheme}-carr-row.png`); await page.screenshot({ path: carr, animations: 'disabled' });
    const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
    facts.frames.push({ w, scheme, status: resp.status(), worker: resp.headers()['x-afldb-worker'], build: resp.headers()['x-afldb-build'], cache: resp.headers()['x-nextjs-cache'], ...info, png: { [path.basename(top)]: sha(top), [path.basename(carr)]: sha(carr) } });
    console.log(`${w} ${scheme} ${resp.status()} worker ${resp.headers()['x-afldb-worker']} cache ${resp.headers()['x-nextjs-cache']} adamson=${JSON.stringify(info.adamson)} carr=${JSON.stringify(info.carr)} fraser=${JSON.stringify(info.fraser)} :: ${info.sentence}`);
    await ctx.close();
  }
  await browser.close(); fs.writeFileSync(path.join(outDir, 'after-deploy-classic-facts.json'), JSON.stringify(facts, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
