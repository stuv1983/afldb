'use strict';
// S6a R5 ad hoc fix probe (worker, brief 114, 16 Dec 2026; outside the kit, GET-only through the kit's lib-telemetry context).
// Measures the Footy Record /privacy cookie table (S6A-01): Purpose cells wrap, region scrollWidth/clientWidth, the pinned cookie name at 0/mid/max, page overflow.
// Usage: node s6ar5-adhoc-privacy-probe.cjs <kit-dir> <repo-with-playwright> <base-url> <out.json> <build-label>   AFLDB_P5_TELEMETRY_DIR required.
const fs = require('node:fs'); const path = require('node:path'); const { createRequire } = require('node:module');
const [kit, repo, url, outFile, label] = process.argv.slice(2);
const { makeTarget, readEnv, betaCookie, gotoSettled } = require(path.join(kit, 'lib-telemetry.cjs'));
const rq = createRequire(path.join(repo, 'package.json'));
const { chromium } = rq('@playwright/test');
const env = readEnv(path.join(repo, '.env'));
const target = makeTarget({ cls: 'loopback', base: url, build: 'fr', tool: 's6ar5-privacy-probe', telemetryDir: process.env.AFLDB_P5_TELEMETRY_DIR });
const WIDTHS = [360, 390, 760, 761, 834, 1440]; const SCHEMES = ['light', 'dark'];
const vpFor = (w) => (w === 390 ? { width: 390, height: 844 } : { width: w, height: w <= 480 ? 780 : 900 });
const R2 = (n) => (n === null || n === undefined ? n : Math.round(n * 100) / 100);

// in the page: the cookie region (before any scroll)
const geometry = (el) => {
  const R2 = (n) => (n === null || n === undefined ? n : Math.round(n * 100) / 100);
  const table = el.querySelector('table'); const rows = Array.from(el.querySelectorAll('tbody tr'));
  const box = el.getBoundingClientRect(); const rl = box.left + el.clientLeft; const rr = rl + el.clientWidth;
  const cells = [];
  for (const tr of rows) {
    const out = { row: tr.getAttribute('data-ds-row') };
    for (const col of ['purpose', 'lasts', 'consent']) {
      const td = tr.querySelector(`td[data-ds-col="${col}"]`); if (!td) continue;
      const cs = getComputedStyle(td); const r = td.getBoundingClientRect();
      const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight); const bdX = parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
      const minW = parseFloat(cs.minWidth) || 0; const border = cs.boxSizing === 'border-box';
      const floor = border ? minW : minW + padX + bdX;
      const rng = document.createRange(); rng.selectNodeContents(td); const rects = Array.from(rng.getClientRects()).filter((x) => x.width > 0);
      const lines = rects.length ? new Set(rects.map((x) => Math.round(x.top))).size : 0;
      // natural one-line width of the text in this cell's font
      const probe = document.createElement('span'); probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;left:-9999px;top:0';
      probe.style.font = cs.font; probe.style.letterSpacing = cs.letterSpacing; probe.textContent = (td.textContent || '').trim(); document.body.appendChild(probe);
      const oneLine = probe.getBoundingClientRect().width; probe.remove();
      const contentW = r.width - padX - bdX;
      out[col] = { w: R2(r.width), h: R2(r.height), left: R2(r.left), right: R2(r.right), minWidthCss: cs.minWidth, floor: R2(floor), widerThanFloor: r.width > floor + 0.5,
        whiteSpace: cs.whiteSpace, lines, lineHeight: cs.lineHeight, oneLineWidth: R2(oneLine), contentW: R2(contentW), shouldWrap: oneLine > contentW + 0.5, textLen: (td.textContent || '').trim().length };
    }
    cells.push(out);
  }
  const tcs = getComputedStyle(table);
  return { regionLeft: R2(rl), regionRight: R2(rr), clientWidth: el.clientWidth, scrollWidth: el.scrollWidth, fits: el.scrollWidth <= el.clientWidth + 0.5,
    tableW: R2(table.getBoundingClientRect().width), tableMinWidth: tcs.minWidth, tableWidthCss: tcs.width, rows: cells.length, cells,
    pageScrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth };
};
// in the page: the pinned cookie name read at the current scroll offset
const pinRead = (el) => {
  window.scrollTo({ top: Math.max(0, window.scrollY + el.getBoundingClientRect().top - 20), behavior: 'instant' });
  const R2 = (n) => (n === null || n === undefined ? n : Math.round(n * 100) / 100);
  const box = el.getBoundingClientRect(); const rl = box.left + el.clientLeft; const rr = rl + el.clientWidth;
  const rows = Array.from(el.querySelectorAll('tbody tr')); const out = [];
  for (const tr of rows) {
    const td = tr.querySelector('td[data-ds-pin]'); if (!td) { out.push({ found: false }); continue; }
    const cs = getComputedStyle(td); const r = td.getBoundingClientRect();
    const rng = document.createRange(); rng.selectNodeContents(td); const rects = Array.from(rng.getClientRects()).filter((x) => x.width > 0);
    const inkL = rects.length ? Math.min(...rects.map((x) => x.left)) : null; const inkR = rects.length ? Math.max(...rects.map((x) => x.right)) : null;
    const onScreen = r.top >= 0 && r.bottom <= window.innerHeight; const hit = onScreen ? document.elementFromPoint((Math.max(r.left, rl) + Math.min(r.right, rr)) / 2, r.top + Math.min(r.height / 2, 10)) : null;
    const lineTops = new Set(rects.map((x) => Math.round(x.top))); const txt = (td.textContent || '').trim();
    // R4 (brief 114): word-level split test. Every maximal non-space run in the cell's text nodes is ranged; a word whose client rects sit on more than one line top was broken inside the word.
    const words = []; const tw = document.createTreeWalker(td, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) { const re = /\S+/g; let m; while ((m = re.exec(n.data))) { const wr = document.createRange(); wr.setStart(n, m.index); wr.setEnd(n, m.index + m[0].length); const tops = new Set(Array.from(wr.getClientRects()).filter((x) => x.width > 0).map((x) => Math.round(x.top))); words.push({ word: m[0], lines: tops.size }); } }
    const splitWords = words.filter((x) => x.lines > 1).map((x) => x.word); const oneIdentifier = words.length === 1;
    out.push({ found: true, w: R2(r.width), h: R2(r.height), minWidthCss: cs.minWidth, maxWidthCss: cs.maxWidth, lines: lineTops.size, brokenMidWord: lineTops.size > 1 && !/\s/.test(txt), words: words.length, splitWords, oneIdentifier, oneIdentifierOnOneLine: oneIdentifier ? lineTops.size === 1 : null, wordsWholeOnOneLine: splitWords.length === 0, spaceWrapOnly: splitWords.length === 0, text: (td.textContent || '').trim(), sticky: cs.position === 'sticky', left: R2(r.left), right: R2(r.right), leftEqualsRegion: Math.abs(r.left - rl) <= 0.5,
      wholly: r.left >= rl - 0.5 && r.right <= rr + 0.5, onScreen, hitInside: onScreen ? (hit !== null && td.contains(hit)) : null, nameVisible: inkL !== null && inkL >= rl - 0.5 && inkR <= rr + 0.5, window: R2(rr - r.right) });
  }
  const head = el.querySelector('thead th[data-ds-pin]'); const hcs = head ? getComputedStyle(head) : null;
  return { scrollLeft: el.scrollLeft, headSticky: !!hcs && hcs.position === 'sticky', rows: out };
};
(async () => {
  const browser = await chromium.launch(); const J = { label, startedAt: new Date().toISOString(), url, records: [], notes: [] };
  for (const scheme of SCHEMES) for (const w of WIDTHS) {
    const ctx = await target.newContext(browser, { viewport: vpFor(w), deviceScaleFactor: 1 });
    await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url }, { name: 'afldb_consent', value: 'declined', url }]);
    await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* none */ } }, scheme);
    const page = await ctx.newPage();
    try {
      const resp = await gotoSettled(page, url + '/privacy'); await page.waitForTimeout(300);
      if (process.env.AFLDB_INJECT_CSS_FILE) { await page.addStyleTag({ content: fs.readFileSync(process.env.AFLDB_INJECT_CSS_FILE, 'utf8') }); await page.waitForTimeout(150); }
      const theme = await page.evaluate(() => document.documentElement.dataset.theme);
      const design = await page.evaluate(() => (document.querySelector('[data-site-design]') || { getAttribute: () => null }).getAttribute('data-site-design'));
      const handle = await page.locator('.ds-p6-cookies [data-ds-scroll]').first().elementHandle();
      if (!handle) { J.notes.push(`${w} ${scheme}: no cookie region`); await ctx.close(); continue; }
      const g = await handle.evaluate(geometry); const max = Math.max(0, g.scrollWidth - g.clientWidth);
      const stops = g.fits ? [['start', 0]] : [['start', 0], ['mid', Math.round(max / 2)], ['max', max]];
      const rec = { width: w, scheme, theme, design, status: resp && resp.status(), ...g, stops: [] };
      for (const [stop, x] of stops) {
        await handle.evaluate((el, s) => { el.scrollLeft = s; }, x); await page.waitForTimeout(150);
        const p = await handle.evaluate(pinRead); rec.stops.push({ stop, ...p });
      }
      J.records.push(rec);
    } catch (e) { J.notes.push(`${w} ${scheme}: ${String(e.message).slice(0, 200)}`); }
    await ctx.close();
  }
  await browser.close(); J.finishedAt = new Date().toISOString(); fs.writeFileSync(outFile, JSON.stringify(J, null, 1));
  console.log(`${label}: records ${J.records.length}, notes ${J.notes.length}`); for (const n of J.notes.slice(0, 10)) console.log('NOTE', n);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
