'use strict';
// ISSUE-388 P6 final (19 Dec 2026): geometry of the CA premierships controls that the focus probe flagged (read-only page loads, loopback only).
// usage: node final-f002-dbg.cjs <kit> <repo> <url> <out.json> <path> <w> [scheme]
const fs = require('node:fs'); const path = require('node:path'); const { createRequire } = require('node:module');
const [K, repo, url, out, p, wS, scheme = 'light'] = process.argv.slice(2); const w = Number(wS);
if (!/^http:\/\/127\.0\.0\.1:389\d$/.test(url)) { console.error('REFUSE url'); process.exit(4); }
const { makeTarget, readEnv, betaCookie, gotoSettled } = require(path.join(K, 'lib-telemetry.cjs')); const rq = createRequire(path.join(repo, 'package.json'));
(async () => {
  const { chromium } = rq('@playwright/test'); const env = readEnv(path.join(repo, '.env')); const target = makeTarget({ base: url, runTag: 'afldb-issue388-p6', tool: 'final-f002-dbg', build: 'ca-dbg' });
  const browser = await chromium.launch(); const ctx = await target.newContext(browser, { viewport: { width: w, height: 900 }, deviceScaleFactor: 1, colorScheme: scheme });
  await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url }, { name: 'afldb_consent', value: 'declined', url }]); const page = await ctx.newPage(); page.setDefaultNavigationTimeout(300000);
  await gotoSettled(page, url + p); await page.waitForTimeout(500);
  const res = await page.evaluate(async () => {
    const fr = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const regs = [...document.querySelectorAll('main *')].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowX) && e.clientWidth >= 40 && e.querySelector('table') && e.getClientRects().length);
    const out = [];
    for (const e of regs) {
      const kind = (e.closest('[data-ds-table]') || {}).getAttribute ? e.closest('[data-ds-table]').getAttribute('data-ds-table') : '';
      if (e.scrollWidth - e.clientWidth < 2) continue; if (!/premier/.test(kind || '')) continue;
      const fs = [...e.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]')].filter((x) => x !== e && x.getClientRects().length);
      for (const x of fs) for (const start of ['0', 'max']) {
        e.scrollLeft = start === 'max' ? e.scrollWidth : 0; if (document.activeElement) document.activeElement.blur(); const before = e.scrollLeft; x.focus(); const fv = x.matches(':focus-visible'); await fr();
        const vb = e.getBoundingClientRect(); const L = vb.left + e.clientLeft; const R = L + e.clientWidth; const xb = x.getClientRects()[0]; const cell = x.closest('th,td');
        const pins = [...cell.parentElement.children].filter((c) => c !== cell && getComputedStyle(c).position === 'sticky').map((c) => { const r = c.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)]; });
        const cx = xb.left + xb.width / 2; const cy = xb.top + xb.height / 2; const h = document.elementFromPoint(Math.min(Math.max(cx, 0), innerWidth - 1), cy);
        out.push({ kind, text: (x.innerText || '').trim().slice(0, 30), start, scrollBefore: Math.round(before), scrollAfter: Math.round(e.scrollLeft), maxScroll: Math.round(e.scrollWidth - e.clientWidth), window: [Math.round(L), Math.round(R)], control: [Math.round(xb.left), Math.round(xb.right), Math.round(xb.top), Math.round(xb.bottom)], controlW: Math.round(xb.width), cellSticky: getComputedStyle(cell).position, pins, centreX: Math.round(cx), hit: h ? `${h.tagName}.${String(h.className).split(' ')[0]}${h.closest('th,td') ? '/' + h.closest('th,td').tagName + (getComputedStyle(h.closest('th,td')).position === 'sticky' ? '(sticky)' : '') : ''}` : null, scrollY: Math.round(scrollY), focusVisible: fv });
      }
    }
    return out;
  });
  fs.writeFileSync(out, JSON.stringify(res, null, 1), { mode: 0o600 }); for (const r of res) console.log(JSON.stringify(r)); console.log('logging', target.report().logging);
  await browser.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
