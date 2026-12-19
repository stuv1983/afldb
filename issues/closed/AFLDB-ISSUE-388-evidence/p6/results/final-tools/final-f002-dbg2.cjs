'use strict';
// ISSUE-388 P6 final: why the focus reveal did not act on the CA premierships "Melbourne Cricket Ground" link (read-only, loopback). usage: node final-f002-dbg2.cjs <kit> <repo> <url> <path> <w>
const path = require('node:path'); const { createRequire } = require('node:module');
const [K, repo, url, p, wS] = process.argv.slice(2); const w = Number(wS);
if (!/^http:\/\/127\.0\.0\.1:389\d$/.test(url)) { console.error('REFUSE url'); process.exit(4); }
const { makeTarget, readEnv, betaCookie, gotoSettled } = require(path.join(K, 'lib-telemetry.cjs')); const rq = createRequire(path.join(repo, 'package.json'));
(async () => {
  const { chromium } = rq('@playwright/test'); const env = readEnv(path.join(repo, '.env')); const target = makeTarget({ base: url, runTag: 'afldb-issue388-p6', tool: 'final-f002-dbg2', build: 'ca-dbg2' });
  const browser = await chromium.launch(); const ctx = await target.newContext(browser, { viewport: { width: w, height: 900 }, deviceScaleFactor: 1, colorScheme: 'light' });
  await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url }, { name: 'afldb_consent', value: 'declined', url }]); const page = await ctx.newPage(); page.setDefaultNavigationTimeout(300000);
  await gotoSettled(page, url + p); await page.waitForTimeout(800);
  const res = await page.evaluate(async () => {
    const fr = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const SEL = '.ds-page[data-ds-page] .ds-table-scroll, .ds-page[data-ds-page] .table-wrap';
    const links = [...document.querySelectorAll('main a')].filter((a) => /Melbourne Cricket Ground/.test(a.textContent) && a.closest('table'));
    const a = links[0]; if (!a) return { error: 'no link' };
    const region = a.closest(SEL); const regionAny = [...document.querySelectorAll('main *')].find((e) => e.contains(a) && /auto|scroll/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth);
    const info = { count: links.length, regionMatches: !!region, regionClass: regionAny ? String(regionAny.className) : null, regionParents: regionAny ? [...(function* () { for (let n = regionAny; n && n !== document.body; n = n.parentElement) yield `${n.tagName}.${String(n.className).split(' ').join('.')}[${n.getAttribute('data-ds-page') || ''}]`; })()].slice(0, 6) : null, hasDsPage: !!document.querySelector('.ds-page[data-ds-page]') };
    regionAny.scrollLeft = 0; if (document.activeElement) document.activeElement.blur(); a.focus(); info.focusVisible = a.matches(':focus-visible'); info.active = document.activeElement === a; info.inDsRoot = !!a.closest('.ds-root');
    await fr(); info.scrollAfter = Math.round(regionAny.scrollLeft); const cell = a.closest('td,th'); info.cellTag = cell && cell.tagName; info.cellSticky = cell && getComputedStyle(cell).position;
    return info;
  });
  console.log(JSON.stringify(res, null, 1)); await browser.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
