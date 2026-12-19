'use strict';
// ISSUE-388 P6 final: when does the focus-reveal listener attach after gotoSettled on a large CA page? (CDP document listener count; read-only, loopback)
// usage: node final-f002-hyd.cjs <kit> <repo> <url> <path> <w> <n>
const path = require('node:path'); const { createRequire } = require('node:module');
const [K, repo, url, p, wS, nS] = process.argv.slice(2); const w = Number(wS);
if (!/^http:\/\/127\.0\.0\.1:389\d$/.test(url)) { console.error('REFUSE url'); process.exit(4); }
const { makeTarget, readEnv, betaCookie, gotoSettled } = require(path.join(K, 'lib-telemetry.cjs')); const rq = createRequire(path.join(repo, 'package.json'));
(async () => {
  const { chromium } = rq('@playwright/test'); const env = readEnv(path.join(repo, '.env')); const target = makeTarget({ base: url, runTag: 'afldb-issue388-p6', tool: 'final-f002-hyd', build: 'ca-hyd' });
  const browser = await chromium.launch();
  for (let i = 0; i < Number(nS); i += 1) {
    const ctx = await target.newContext(browser, { viewport: { width: w, height: 900 }, deviceScaleFactor: 1, colorScheme: 'light' });
    await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url }, { name: 'afldb_consent', value: 'declined', url }]); const page = await ctx.newPage(); page.setDefaultNavigationTimeout(300000);
    await gotoSettled(page, url + p); const t0 = Date.now(); const cdp = await ctx.newCDPSession(page); const { result } = await cdp.send('Runtime.evaluate', { expression: 'document' });
    const count = async () => { const { listeners } = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId }); return listeners.filter((l) => l.type === 'focusin').length; };
    const first = await count(); let attachedAt = first >= 3 ? 0 : null; while (attachedAt === null && Date.now() - t0 < 10000) { await page.waitForTimeout(50); if ((await count()) >= 3) attachedAt = Date.now() - t0; }
    console.log(`run ${i + 1}: focusin document listeners right after gotoSettled ${first} (3 = reveal attached); attached after ${attachedAt === null ? 'never (10 s)' : attachedAt + ' ms'}`); await ctx.close();
  }
  console.log('logging', target.report().logging); await browser.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
