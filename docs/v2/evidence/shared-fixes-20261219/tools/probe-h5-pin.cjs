// deploy | Measures players pinned column focus and hover geometry per width
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// Shared-fixes run, S5b(b) worker H5, ISSUE-396 /players pin (check 4), on the Classic loopback build (kit context; /search?q= and /api/search/* aborted and
// recorded; nothing is typed). Chromium only. For each width 360, 390, 430, 834 (pinned) and 1023, 1024, 1440 (1023 is the last pinned width, 1024 and up must not
// pin), light and dark: pin geometry and opacity at scroll 0 and at maximum horizontal scroll, hit-testing, hover on a pinned cell, Tab and Shift+Tab through the
// header links at maximum scroll (focused link left edge against the pin's right edge, focus ring, hit-test), site header above the pin, page overflow, the
// closed `<details>` opened and the table re-measured. PNG frames to <out>/frames.
// Usage: node probe-h5-pin.cjs <repo> <base-url 127.0.0.1:389x> <out-dir>
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { kitContext } = require('./lib-telemetry.cjs');

const [repo, base, out] = process.argv.slice(2);
if (!repo || !base || !out) { console.error('usage: node probe-h5-pin.cjs <repo> <base-url> <out-dir>'); process.exit(4); }
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const frames = path.join(out, 'frames');

const measure = () => {
  const wrap = document.querySelector('.players-pin'); if (!wrap) return { found: false };
  const r1 = (n) => Math.round(n * 10) / 10; const wr = wrap.getBoundingClientRect(); const table = wrap.querySelector('table');
  const alpha = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (m) { const p = m[1].split(/[ ,\/]+/).filter(Boolean); return p.length > 3 ? Number(p[3]) : 1; } const g = c.match(/\/\s*([\d.]+)\s*\)/); return g ? Number(g[1]) : (c.startsWith('color(') ? 1 : null); };
  const th = table.querySelector('thead th:first-child'); const tds = [...table.querySelectorAll('tbody tr td:first-child')];
  const cell = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.textContent || '').trim().slice(0, 22), left: r1(r.left - wr.left), leftAbs: r1(r.left), right: r1(r.right), width: r1(r.width), position: cs.position, zIndex: cs.zIndex, bg: cs.backgroundColor, bgAlpha: alpha(cs.backgroundColor), boxShadow: cs.boxShadow.slice(0, 60) }; };
  const hit = (el) => { const r = el.getBoundingClientRect(); const l = Math.max(r.left, wr.left); const rr = Math.min(r.right, wr.right); const t = Math.max(r.top, 0); const b = Math.min(r.bottom, innerHeight); if (rr <= l || b <= t) return null; const h = document.elementFromPoint((l + rr) / 2, (t + b) / 2); return !!h && el.contains(h); };
  const header = document.querySelector('.site-header'); const hcs = header ? getComputedStyle(header) : null; const doc = document.documentElement;
  const heads = [...table.querySelectorAll('thead th')].map((h) => h.textContent.trim().slice(0, 12));
  const sample = tds.slice(0, 8);
  return {
    found: true, theme: doc.dataset.theme || null, wrap: { clientWidth: wrap.clientWidth, scrollWidth: wrap.scrollWidth, scrollLeft: Math.round(wrap.scrollLeft), maxScroll: wrap.scrollWidth - wrap.clientWidth, left: r1(wr.left), width: r1(wr.width), borderL: getComputedStyle(wrap).borderLeftWidth },
    page: { scrollWidth: doc.scrollWidth, innerWidth, overflows: doc.scrollWidth > innerWidth + 1 }, heads, rows: tds.length,
    headCell: cell(th), firstCells: sample.map(cell), firstCellHit: sample.map(hit), headHit: hit(th),
    pinLeftDelta: r1(th.getBoundingClientRect().left - wr.left), pinRight: r1(th.getBoundingClientRect().right), pinned: getComputedStyle(th).position === 'sticky',
    siteHeader: header ? { position: hcs.position, zIndex: hcs.zIndex, bottom: r1(header.getBoundingClientRect().bottom) } : null,
    expandToggles: document.querySelectorAll('.table-expand-toggle').length, details: [...document.querySelectorAll('main#main details')].map((d) => ({ open: d.open, summary: ((d.querySelector('summary') || {}).textContent || '').trim().slice(0, 30) })),
  };
};
const focusInfo = () => {
  const el = document.activeElement; if (!el || el === document.body) return { active: null };
  const wrap = document.querySelector('.players-pin'); const wr = wrap.getBoundingClientRect(); const th = wrap.querySelector('thead th:first-child'); const pin = th.getBoundingClientRect();
  const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); const hdr = document.querySelector('.site-header'); const hb = hdr ? hdr.getBoundingClientRect().bottom : 0;
  const cx = Math.min(Math.max(r.left + r.width / 2, 0), innerWidth - 1); const cy = Math.min(Math.max(r.top + r.height / 2, 0), innerHeight - 1); const h = document.elementFromPoint(cx, cy);
  const ow = Number.parseFloat(cs.outlineWidth) || 0; const off = Number.parseFloat(cs.outlineOffset) || 0; const ring = ow + Math.max(off, 0);
  const r1 = (n) => Math.round(n * 10) / 10;
  return {
    active: (el.textContent || '').trim().slice(0, 14), tag: el.tagName, focusVisible: el.matches(':focus-visible'), left: r1(r.left), right: r1(r.right), top: r1(r.top), pinRight: r1(pin.right), wrapRight: r1(wr.right),
    leftMinusPinRight: r1(r.left - pin.right), ringLeftMinusPinRight: r1(r.left - ring - pin.right), insideWrap: r.right <= wr.right + 0.5 && r.left >= wr.left - 0.5, hitOwn: !!h && el.contains(h), inPinColumn: !!el.closest('th:first-child, td:first-child'), underPin: !el.closest('th:first-child, td:first-child') && r.left < pin.right - 0.5 && r.right > pin.left + 0.5,
    belowSiteHeader: r.top >= hb - 0.5, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor} off ${cs.outlineOffset}`, boxShadow: cs.boxShadow.slice(0, 60), scrollMarginInlineStart: cs.scrollMarginInlineStart,
  };
};
const setScroll = (v) => { const w = document.querySelector('.players-pin'); w.scrollLeft = v === 'max' ? w.scrollWidth : v; };

// Put the table 260px below the top so the sticky site header (55-60px) never overlays what is measured; the page-level header-over-focus case is measured on its own (headerAbovePin).
const place = (page) => page.evaluate(() => { const w = document.querySelector('.players-pin'); window.scrollTo(0, Math.max(0, w.getBoundingClientRect().top + window.scrollY - 260)); });
async function shot(page, name) { await page.screenshot({ path: path.join(frames, `${name}.png`) }); }

(async () => {
  fs.mkdirSync(frames, { recursive: true });
  const browser = await chromium.launch(); const results = []; const lines = []; const aborted = [];
  const say = (l) => { lines.push(l); console.log(l); };
  const combos = [[360, 'light'], [360, 'dark'], [390, 'light'], [390, 'dark'], [430, 'light'], [430, 'dark'], [834, 'light'], [834, 'dark'], [1023, 'light'], [1024, 'light'], [1024, 'dark'], [1440, 'light'], [1440, 'dark']];
  for (const [width, theme] of combos) {
    const ctx = await kitContext(browser, repo, base, { viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce' });
    await ctx.route(/\/api\/(search|suggest)|autocomplete/, (route) => { aborted.push(route.request().url().replace(/\?.*$/, '?<redacted>')); return route.abort('blockedbyclient'); });
    if (theme === 'dark') await ctx.addInitScript(() => { try { localStorage.setItem('afldb-theme', 'dark'); } catch { /* ignore */ } });
    const page = await ctx.newPage(); const tag = `${width}-${theme}`; const entry = { width, theme };
    await page.goto(`${base}/players`, { waitUntil: 'load', timeout: 60000 });
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await page.evaluate(() => document.fonts.ready); await sleep(500);
    entry.at0 = await page.evaluate(measure);
    await place(page);
    await shot(page, `pin-${tag}-scroll0`);
    await page.evaluate(setScroll, 'max'); await sleep(250);
    entry.atMax = await page.evaluate(measure); await shot(page, `pin-${tag}-maxscroll`);
    const pinned = entry.atMax.found && entry.atMax.pinned;
    if (pinned) {
      // hover on a pinned first-row cell at max scroll
      const cellBox = await page.locator('.players-pin tbody tr:nth-child(2) td:first-child').boundingBox();
      if (cellBox) { await page.mouse.move(cellBox.x + cellBox.width / 2, cellBox.y + cellBox.height / 2); await sleep(250); }
      entry.hover = await page.evaluate(() => {
        const td = document.querySelector('.players-pin tbody tr:nth-child(2) td:first-child'); const cs = getComputedStyle(td); const other = document.querySelector('.players-pin tbody tr:nth-child(2) td:nth-child(4)');
        const alpha = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean); return p.length > 3 ? Number(p[3]) : 1; };
        return { rowHovered: td.parentElement.matches(':hover'), pinBg: cs.backgroundColor, pinBgAlpha: alpha(cs.backgroundColor), otherCellBg: getComputedStyle(other).backgroundColor, rowBg: getComputedStyle(td.parentElement).backgroundColor, boxShadow: cs.boxShadow.slice(0, 60) };
      });
      await shot(page, `pin-${tag}-hover`); await page.mouse.move(2, 2);
      // Shift+Tab from Games back to Span at maximum scroll
      await page.locator('.players-pin thead th a', { hasText: 'Games' }).focus(); await page.evaluate(setScroll, 'max'); await sleep(200);
      await page.keyboard.press('Shift+Tab'); await sleep(300);
      entry.shiftTabGamesToSpan = await page.evaluate(focusInfo); entry.shiftTabGamesToSpan.scrollLeft = await page.evaluate(() => Math.round(document.querySelector('.players-pin').scrollLeft));
      await shot(page, `pin-${tag}-shifttab-span`);
      // full Tab sequence from the Player header link, then Shift+Tab back
      const seq = []; await page.evaluate(setScroll, 0); await page.locator('.players-pin thead th a').first().focus(); seq.push({ dir: 'start', ...(await page.evaluate(focusInfo)) });
      for (let i = 0; i < 6; i += 1) { await page.keyboard.press('Tab'); await sleep(250); seq.push({ dir: 'Tab', ...(await page.evaluate(focusInfo)) }); }
      await shot(page, `pin-${tag}-tab-last`);
      for (let i = 0; i < 6; i += 1) { await page.keyboard.press('Shift+Tab'); await sleep(250); seq.push({ dir: 'Shift+Tab', ...(await page.evaluate(focusInfo)) }); }
      entry.tabSequence = seq;
      // site header above the pin: scroll the page so the first row sits under the sticky header and hit-test the pin there
      await page.evaluate(setScroll, 'max');
      entry.headerAbovePin = await page.evaluate(() => {
        const td = document.querySelector('.players-pin tbody tr:first-child td:first-child'); const hdr = document.querySelector('.site-header'); if (!td || !hdr) return null;
        window.scrollBy(0, td.getBoundingClientRect().top - 12); const r = td.getBoundingClientRect(); const hb = hdr.getBoundingClientRect().bottom;
        const x = r.left + Math.min(r.width / 2, 20); const y = Math.min(Math.max(r.top + 2, 1), hb - 4); const h = document.elementFromPoint(x, y);
        return { cellTop: Math.round(r.top), headerBottom: Math.round(hb), probeY: Math.round(y), hitIsHeader: !!h && !!h.closest('.site-header'), hitTag: h ? h.tagName : null };
      });
      await shot(page, `pin-${tag}-under-header`);
      await place(page);
      // every closed <details> opened, re-measured at max scroll
      const opened = await page.evaluate(() => { let n = 0; for (const d of document.querySelectorAll('main#main details:not([open])')) { d.open = true; n += 1; } return n; });
      await sleep(300); await page.evaluate(setScroll, 'max'); await sleep(250);
      entry.expanded = { openedClosedDetails: opened, ...(await page.evaluate(measure)) }; await place(page); await shot(page, `pin-${tag}-expanded-maxscroll`);
      const toggle = await page.locator('.table-expand-toggle').count();
      if (toggle > 0) { await page.locator('.table-expand-toggle').first().click(); await sleep(400); entry.expandToggleClicked = await page.evaluate(measure); await shot(page, `pin-${tag}-expand-toggle`); }
    } else { entry.note = 'not pinned at this width (expected at >=1024)'; await place(page); await shot(page, `pin-${tag}-nopin`); }
    results.push(entry);
    const m = entry.atMax; const z = entry.at0;
    say(`pin ${tag}: theme ${m.theme}; wrap client ${m.wrap.clientWidth} scroll ${m.wrap.scrollWidth} max ${m.wrap.maxScroll}; page overflows ${m.page.overflows} (${m.page.scrollWidth}/${m.page.innerWidth}); pinned(sticky) at0 ${z.pinned} atMax ${m.pinned}; th pos ${m.headCell.position} z ${m.headCell.zIndex} bg ${m.headCell.bg} (alpha ${m.headCell.bgAlpha}); td0 bg ${m.firstCells[0].bg} (alpha ${m.firstCells[0].bgAlpha}); pinLeftDelta at0 ${z.pinLeftDelta} atMax ${m.pinLeftDelta} (scrollLeft ${m.wrap.scrollLeft}); pin width ${m.headCell.width}; hit-test th ${m.headHit} cells ${JSON.stringify(m.firstCellHit)}; site header ${JSON.stringify(m.siteHeader)}; expandToggles ${m.expandToggles}; details ${JSON.stringify(m.details)}`);
    if (pinned) {
      say(`   hover: ${JSON.stringify(entry.hover)}`);
      const s = entry.shiftTabGamesToSpan; say(`   Shift+Tab Games->Span at max: active "${s.active}" focusVisible ${s.focusVisible} left-pinRight ${s.leftMinusPinRight} ring-left-pinRight ${s.ringLeftMinusPinRight} insideWrap ${s.insideWrap} hitOwn ${s.hitOwn} underPin ${s.underPin} belowSiteHeader ${s.belowSiteHeader} outline ${s.outline} scrollLeft ${s.scrollLeft}`);
      say(`   tab seq: ${entry.tabSequence.map((f) => `${f.dir[0]}:${f.active}(${f.leftMinusPinRight}/${f.focusVisible ? 'fv' : 'nofv'}/${f.hitOwn ? 'hit' : 'COVERED'}/${f.insideWrap ? 'in' : 'OUT'}${f.underPin ? '/UNDER-PIN' : ''})`).join(' ')}`);
      say(`   header above pin: ${JSON.stringify(entry.headerAbovePin)}; expanded(details opened ${entry.expanded.openedClosedDetails}): pinned ${entry.expanded.pinned} pinLeftDelta ${entry.expanded.pinLeftDelta} overflows ${entry.expanded.page.overflows}${entry.expandToggleClicked ? `; expand toggle clicked: pinned ${entry.expandToggleClicked.pinned}` : ''}`);
    }
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(out, 'pin.json'), JSON.stringify({ at: new Date().toISOString(), base, aborted, results }, null, 1));
  fs.writeFileSync(path.join(out, 'pin.txt'), `${lines.join('\n')}\naborted api search/suggest requests: ${aborted.length}\n`);
  console.log(`DONE pin; aborted api search requests ${aborted.length}`);
})().catch((e) => { console.error('FAILED', e && e.stack ? e.stack.split('\n').slice(0, 6).join(' | ') : e); process.exit(1); });
