'use strict';
// ISSUE-388 P6 C1 (18 Dec 2026): screenshots of tables that FIT, before and after C1 (no edge shade expected). Read-only page loads, run tag, no /search.
// usage: node c1-fitshots.cjs <kit> <repo> <url> <out> <label>
const fs = require('node:fs'); const path = require('node:path'); const { createRequire } = require('node:module');
const [K, repo, url, out, label] = process.argv.slice(2);
const { makeTarget, readEnv, betaCookie, gotoSettled } = require(path.join(K, 'lib-telemetry.cjs'));
const rq = createRequire(path.join(repo, 'package.json')); fs.mkdirSync(out, { recursive: true });
const CASES = [['sf-fits', '/seasons/2026', 'matches-semi-final', 1440], ['sf-fits', '/seasons/2026', 'matches-semi-final', 1100], ['season-leaders-fits', '/records/most-goals-in-a-season', 'season', 834], ['periods-4866-fits', '/matches/4866', 'periods', 1440]];
(async () => {
  const { chromium } = rq('@playwright/test'); const env = readEnv(path.join(repo, '.env'));
  const target = makeTarget({ base: url, runTag: 'afldb-issue388-p6', tool: 'c1-fitshots', build: label }); const browser = await chromium.launch(); const res = [];
  for (const scheme of ['light', 'dark']) {
    const ctx = await target.newContext(browser, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: scheme });
    await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url }, { name: 'afldb_consent', value: 'declined', url }]);
    await ctx.addInitScript((s) => { try { localStorage.setItem('afldb-theme', s); } catch { /* none */ } }, scheme);
    const page = await ctx.newPage(); page.setDefaultNavigationTimeout(300000);
    for (const [id, p, t, w] of CASES) {
      await page.setViewportSize({ width: w, height: 900 }); await gotoSettled(page, url + p); await page.evaluate(() => document.fonts.ready.then(() => true)); await page.waitForTimeout(250);
      const m = await page.evaluate((t) => { const b = document.querySelector(`[data-ds-table="${t}"]`); const isReg = (e) => /auto|scroll/.test(getComputedStyle(e).overflowX) && e.querySelector('table'); const e = b && (isReg(b) ? b : [...b.querySelectorAll('*')].find(isReg)); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { over: e.scrollWidth - e.clientWidth, clip: { x: Math.max(0, r.left - 4), y: Math.max(0, r.top - 4), width: Math.min(r.width + 8, innerWidth - Math.max(0, r.left - 4)), height: Math.min(r.height + 8, 320, innerHeight - Math.max(0, r.top - 4)) }, size: [r.width, r.height] }; }, t);
      if (m && (m.clip.width < 1 || m.clip.height < 1)) { res.push({ id, w, scheme, over: m.over, note: `region not visible ${m.size}` }); continue; }
      if (!m) { res.push({ id, w, scheme, note: 'no region' }); continue; }
      const f = `${id}-${w}-${scheme}-${label}.png`; await page.screenshot({ path: path.join(out, f), clip: m.clip }); res.push({ id, w, scheme, over: m.over, shot: f });
    }
    await ctx.close();
  }
  await browser.close(); fs.writeFileSync(path.join(out, `fitshots-${label}.json`), JSON.stringify({ res, report: target.report() }, null, 1)); console.log(JSON.stringify(res), 'logging', target.report().logging);
})().catch((e) => { console.error(e); process.exit(1); });
