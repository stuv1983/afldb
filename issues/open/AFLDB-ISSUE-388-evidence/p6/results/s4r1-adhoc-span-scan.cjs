'use strict';
// S4v R1 ad hoc span scan (worker, brief 76; outside the kit, GET-only): fine scroll scan of the Seasons / Span cell of aflw-venues / aflw-players.
// For each overflowing region and each scrollLeft step: rows whose cell is wholly inside the window beside the pin, rows with ink under the pin, rows with ink outside the own cell box.
// Usage: node s4r1-span-scan.cjs <kit-dir> <repo> <base-url> <out.json>   AFLDB_P5_TELEMETRY_DIR required.
const fs = require('node:fs'); const path = require('node:path'); const { createRequire } = require('node:module');
const [kit, repo, url, outFile] = process.argv.slice(2);
const { makeTarget, readEnv, betaCookie, gotoSettled } = require(path.join(kit, 'lib-telemetry.cjs'));
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test'); const env = readEnv(path.join(repo, '.env'));
const target = makeTarget({ cls: 'loopback', base: url, build: 'sd', tool: 's4r1-span-scan', telemetryDir: process.env.AFLDB_P5_TELEMETRY_DIR });
const WIDTHS = [360, 390, 760, 761, 834, 1440]; const vpFor = (w) => (w === 390 ? { width: 390, height: 844 } : { width: w, height: w <= 480 ? 780 : 900 });
const ROUTES = [['/aflw/venues', 'seasons'], ['/aflw/players', 'span'], ['/aflw/players?club=mel&games_min=50', 'span']];
const scan = (el, [col, step]) => {
  const rows = Array.from(el.querySelectorAll('tbody tr')); const max = Math.max(0, el.scrollWidth - el.clientWidth); const out = [];
  const tds = rows.map((tr) => tr.querySelector(`td[data-ds-col="${col}"]`)).filter(Boolean);
  const xs = []; for (let x = 0; x <= max; x += step) xs.push(x); if (xs[xs.length - 1] !== max) xs.push(max);
  let bestWholeOffsets = 0, firstWhole = null, lastWhole = null, inkOutsideTotal = 0, underPinOffsets = 0, widest = 0, pinRight = 0, rl = 0, rr = 0;
  for (const x of xs) {
    el.scrollLeft = x; const box = el.getBoundingClientRect(); rl = box.left + el.clientLeft; rr = rl + el.clientWidth; pinRight = rl;
    const r0 = rows[0]; for (const c of Array.from(r0.cells)) { if (getComputedStyle(c).position === 'sticky') pinRight = Math.max(pinRight, c.getBoundingClientRect().right); else break; }
    let whole = 0, under = 0, outside = 0;
    for (const td of tds) { const c = td.getBoundingClientRect(); widest = Math.max(widest, c.width);
      const rng = document.createRange(); rng.selectNodeContents(td); const rs = Array.from(rng.getClientRects()).filter((q) => q.width > 0); const il = Math.min(...rs.map((q) => q.left)), ir = Math.max(...rs.map((q) => q.right));
      if (rs.length && (il < c.left - 0.5 || ir > c.right + 0.5)) outside++;
      if (c.left >= pinRight - 0.5 && c.right <= rr + 0.5) whole++;
      if (rs.length && il < pinRight - 0.5 && ir > rl) under++; }
    inkOutsideTotal += outside; if (under) underPinOffsets++; if (whole === tds.length) { bestWholeOffsets++; if (firstWhole === null) firstWhole = x; lastWhole = x; }
  }
  el.scrollLeft = 0;
  return { rows: tds.length, max, offsetsScanned: xs.length, offsetsAllRowsWhole: bestWholeOffsets, firstWholeOffset: firstWhole, lastWholeOffset: lastWhole, inkOutsideOwnCellTotal: inkOutsideTotal, offsetsWithAnyInkUnderPin: underPinOffsets, widestCellPx: Math.round(widest * 10) / 10, pinRightPx: Math.round(pinRight * 10) / 10, windowPx: Math.round((rr - pinRight) * 10) / 10 };
};
(async () => {
  const browser = await chromium.launch(); const J = { startedAt: new Date().toISOString(), regions: [], notes: [] };
  for (const scheme of ['light', 'dark']) for (const w of WIDTHS) for (const [route, col] of ROUTES) {
    const ctx = await target.newContext(browser, { viewport: vpFor(w), deviceScaleFactor: 1 });
    await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url }, { name: 'afldb_consent', value: 'declined', url }]);
    await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* none */ } }, scheme);
    const page = await ctx.newPage();
    try {
      await gotoSettled(page, url + route); await page.waitForTimeout(300);
      for (const h of await page.locator('[data-ds-scroll]').elementHandles()) {
        if (!(await h.evaluate((el, c) => !!el.querySelector(`td[data-ds-col="${c}"]`), col))) continue;
        const g = await h.evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }));
        const rec = { route, col, width: w, scheme, scrollWidth: g.sw, clientWidth: g.cw, overflows: g.sw > g.cw + 0.5 };
        Object.assign(rec, await h.evaluate(scan, [col, 4])); J.regions.push(rec);
      }
    } catch (e) { J.notes.push(`${route} ${w} ${scheme}: ${String(e.message).slice(0, 160)}`); }
    await ctx.close();
  }
  await browser.close(); fs.writeFileSync(outFile, JSON.stringify(J, null, 1)); console.log(`regions ${J.regions.length} notes ${J.notes.length}`); for (const n of J.notes.slice(0, 10)) console.log('NOTE', n);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
