// deploy | Final head Classic players pin keyboard focus and pointer probe
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// Shared-fixes run, S6 worker H6 (20 Dec 2026): ISSUE-396 F-501/F-502 acceptance on the Classic loopback build at the final head (ba5e4aec).
// Adapted from probe-h5-pin.cjs. Chromium only, kit context (/search?q= and /api/search/* never requested; the kit aborts them and they are counted).
// Widths 360, 390, 430, 834, 1023 (last pinned), 1024 (control: no pin, review D-001) and 1440, light and dark.
// Keyboard (all with real key presses; every step measured after two animation frames plus 100 ms, and re-read 400 ms later for drift;
// no pointer press happens on the page of a keyboard run, and the pointer run waits 1.3 s before its keyboard steps, review 16 item 3):
//   S1 Tab from the top of the page to the first header link, then forward through all seven sort links;
//   S2 at maximum horizontal scroll, Shift+Tab back through the header links;
//   S3 H5 case: focus Games, scroll to maximum, Shift+Tab onto Span;
//   S4 Tab from the last header link into four body player links and Shift+Tab back out, at maximum scroll;
//   S5 the same S3 case with every closed <details> opened (expanded state).
// Pass rules: pinned widths: the focused element's left edge is never left of the pin's right edge (and its ring is not under the pin) except in the pin
// column itself; every focused sort link has a visible ring (computed outline solid and >= 2px). Unpinned widths (1024, 1440): the focused link is never
// clipped on either edge, and at 1440 (no overflow) scrollLeft never changes.
// Pointer (fresh page, navigation prevented by a capture click handler): click a sort link at maximum scroll, a link half clipped at the right edge, a link
// partly under the pin, and a body player link; the wrap's scrollLeft must not change (checked at two frames+100 ms, +600 ms and +1.3 s). Then wait 1.3 s
// and Shift+Tab six times (keyboard after pointer still reveals).
// Usage: node probe-h6-pin.cjs <repo> <base-url 127.0.0.1:389x> <out-dir>
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { kitContext } = require('./lib-telemetry.cjs');

const [repo, base, out] = process.argv.slice(2);
if (!repo || !base || !out) { console.error('usage: node probe-h6-pin.cjs <repo> <base-url> <out-dir>'); process.exit(4); }
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const frames = path.join(out, 'frames');
const SORT = '.players-pin thead th a';

const settle = (page) => page.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(res, 100)))));
const setScroll = (v) => { const w = document.querySelector('.players-pin'); w.scrollLeft = v === 'max' ? w.scrollWidth : v; };
const place = (page) => page.evaluate(() => { const w = document.querySelector('.players-pin'); window.scrollTo(0, Math.max(0, w.getBoundingClientRect().top + window.scrollY - 260)); });
async function shot(page, name) { await place(page); await page.screenshot({ path: path.join(frames, `${name}.png`) }); }

const wrapInfo = () => {
  const w = document.querySelector('.players-pin'); const th = w.querySelector('thead th:first-child');
  return { client: w.clientWidth, scrollWidth: w.scrollWidth, scrollLeft: Math.round(w.scrollLeft * 10) / 10, max: w.scrollWidth - w.clientWidth, pinned: getComputedStyle(th).position === 'sticky', pinWidth: Math.round(th.getBoundingClientRect().width * 10) / 10, pageOverflow: document.documentElement.scrollWidth > innerWidth + 1, theme: document.documentElement.dataset.theme || null, details: [...document.querySelectorAll('main#main details')].map((d) => d.open) };
};
const focusInfo = () => {
  const r1 = (n) => Math.round(n * 10) / 10;
  const el = document.activeElement; const wrap = document.querySelector('.players-pin');
  if (!el || el === document.body || !wrap.contains(el)) return { active: null, outside: !!el && el !== document.body, tag: el ? el.tagName : null, text: el ? (el.textContent || '').trim().slice(0, 14) : null, scrollLeft: r1(wrap.scrollLeft) };
  const wr = wrap.getBoundingClientRect(); const th = wrap.querySelector('thead th:first-child'); const pin = th.getBoundingClientRect(); const pinned = getComputedStyle(th).position === 'sticky';
  const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); const hdr = document.querySelector('.site-header'); const hb = hdr ? hdr.getBoundingClientRect().bottom : 0;
  const innerLeft = wr.left + wrap.clientLeft; const innerRight = innerLeft + wrap.clientWidth;
  const ow = Number.parseFloat(cs.outlineWidth) || 0; const off = Number.parseFloat(cs.outlineOffset) || 0; const ring = ow + Math.max(off, 0);
  const cx = Math.min(Math.max(r.left + r.width / 2, 0), innerWidth - 1); const cy = Math.min(Math.max(r.top + r.height / 2, 0), innerHeight - 1); const h = document.elementFromPoint(cx, cy);
  const inPinColumn = !!el.closest('th:first-child, td:first-child'); const isSort = !!el.closest('thead th');
  return {
    active: (el.textContent || '').trim().slice(0, 14), tag: el.tagName, isSort, inPinColumn, focusVisible: el.matches(':focus-visible'), scrollLeft: r1(wrap.scrollLeft), pinned,
    left: r1(r.left), right: r1(r.right), pinRight: pinned ? r1(pin.right) : null, innerLeft: r1(innerLeft), innerRight: r1(innerRight),
    leftMinusPinRight: pinned ? r1(r.left - pin.right) : null, ringLeftMinusPinRight: pinned ? r1(r.left - ring - pin.right) : null,
    underPin: pinned && !inPinColumn && r.left < pin.right - 0.5 && r.right > pin.left + 0.5,
    clippedLeft: r.left < innerLeft - 0.5, clippedRight: r.right > innerRight + 0.5, hitOwn: !!h && el.contains(h), belowSiteHeader: r.top >= hb - 0.5,
    outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor} off ${cs.outlineOffset}`, outlineStyle: cs.outlineStyle, outlineWidth: ow, ring: r1(ring),
  };
};

const fails = []; const warns = [];
function judge(tag, step, f, pinned, wide) {
  const where = `${tag} ${step} "${f.active || f.text}"`;
  if (!f.active) { fails.push(`${where}: focus not inside the table (outside=${!!f.outside})`); return; }
  if (pinned && !f.inPinColumn) {
    if (f.leftMinusPinRight < 0) fails.push(`${where}: left edge ${-f.leftMinusPinRight}px under the pin`);
    else if (f.ringLeftMinusPinRight < -0.5) fails.push(`${where}: ring ${-f.ringLeftMinusPinRight}px under the pin`);
  }
  if (!pinned && !wide && (f.clippedLeft || f.clippedRight)) fails.push(`${where}: link clipped at an edge (unpinned control)`);
  if (f.isSort && (f.outlineStyle === 'none' || f.outlineWidth < 2)) fails.push(`${where}: no visible focus ring (${f.outline})`);
  if (pinned && !f.inPinColumn && (f.clippedRight)) warns.push(`${where}: partly clipped at the right edge (F-503 class)`);
  if (!f.hitOwn) warns.push(`${where}: centre hit-test is not the link`);
  if (!f.belowSiteHeader) warns.push(`${where}: top is under the sticky site header (F-509 class)`);
}

async function key(page, k) { await page.keyboard.press(k); await settle(page); const f = await page.evaluate(focusInfo); await sleep(400); f.driftScrollLeft = await page.evaluate(() => Math.round(document.querySelector('.players-pin').scrollLeft * 10) / 10); f.drift = f.active ? Math.abs(f.driftScrollLeft - f.scrollLeft) > 0.5 : false; return f; }

async function keyboardRun(browser, width, theme, entry, aborted) {
  const tag = `${width}-${theme}`;
  const ctx = await kitContext(browser, repo, base, { viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce' });
  await ctx.route(/\/api\/(search|suggest)|autocomplete/, (route) => { aborted.push(route.request().url().replace(/\?.*$/, '?<redacted>')); return route.abort('blockedbyclient'); });
  if (theme === 'dark') await ctx.addInitScript(() => { try { localStorage.setItem('afldb-theme', 'dark'); } catch { /* ignore */ } });
  const page = await ctx.newPage();
  await page.goto(`${base}/players`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready); await sleep(700);
  entry.wrap0 = await page.evaluate(wrapInfo);
  const pinned = entry.wrap0.pinned; const wide = entry.wrap0.max <= 1;
  await shot(page, `h6-${tag}-scroll0`);
  // S1: Tab from the top to the first sort link, then forward
  let tabs = 0; let f;
  for (; tabs < 90; tabs += 1) { await page.keyboard.press('Tab'); await settle(page); f = await page.evaluate(focusInfo); if (f.active && f.isSort) break; }
  entry.tabsToTable = tabs + 1; const s1 = [{ dir: 'Tab', ...f }];
  for (let i = 0; i < 6; i += 1) s1.push({ dir: 'Tab', ...(await key(page, 'Tab')) });
  entry.S1 = s1; s1.forEach((s, i) => judge(tag, `S1.${i}`, s, pinned, wide)); await shot(page, `h6-${tag}-S1-last`);
  // S2: Shift+Tab back at max scroll
  await page.evaluate(setScroll, 'max'); await settle(page); await sleep(300); entry.atMax = await page.evaluate(wrapInfo); await shot(page, `h6-${tag}-maxscroll`);
  const s2 = [];
  for (let i = 0; i < 6; i += 1) s2.push({ dir: 'Shift+Tab', ...(await key(page, 'Shift+Tab')) });
  entry.S2 = s2; s2.forEach((s, i) => judge(tag, `S2.${i}`, s, pinned, wide)); await shot(page, `h6-${tag}-S2-first`);
  // S3: Games -> Span at max scroll (H5 case)
  await page.locator(SORT, { hasText: 'Games' }).focus(); await page.evaluate(setScroll, 'max'); await settle(page); await sleep(300);
  const before3 = await page.evaluate(focusInfo);
  entry.S3 = { before: before3, ...(await key(page, 'Shift+Tab')) }; judge(tag, 'S3', entry.S3, pinned, wide); await shot(page, `h6-${tag}-S3-span`);
  // S4: into the body and back, at max scroll
  await page.locator(SORT, { hasText: 'Brownlow' }).focus(); await page.evaluate(setScroll, 'max'); await settle(page); await sleep(300);
  const s4 = [];
  for (let i = 0; i < 4; i += 1) s4.push({ dir: 'Tab', ...(await key(page, 'Tab')) });
  for (let i = 0; i < 6; i += 1) s4.push({ dir: 'Shift+Tab', ...(await key(page, 'Shift+Tab')) });
  entry.S4 = s4; s4.forEach((s, i) => judge(tag, `S4.${i}`, s, pinned, wide)); await shot(page, `h6-${tag}-S4`);
  // S5: expanded <details>, S3 again
  const opened = await page.evaluate(() => { let n = 0; for (const d of document.querySelectorAll('main#main details:not([open])')) { d.open = true; n += 1; } return n; });
  await sleep(300); await page.locator(SORT, { hasText: 'Games' }).focus(); await page.evaluate(setScroll, 'max'); await settle(page); await sleep(300);
  entry.S5 = { openedClosedDetails: opened, wrap: await page.evaluate(wrapInfo), ...(await key(page, 'Shift+Tab')) }; judge(tag, 'S5', entry.S5, pinned, wide); await shot(page, `h6-${tag}-S5-expanded`);
  // 1440: nothing may scroll
  if (wide) { const moved = [...s1, ...s2, ...s4].filter((s) => s.scrollLeft !== 0); if (moved.length) fails.push(`${tag}: scrollLeft changed at a width with no overflow (${moved.length} steps)`); }
  const drifted = [...s1, ...s2, ...s4, entry.S3, entry.S5].filter((s) => s.drift); if (drifted.length) warns.push(`${tag}: ${drifted.length} steps drifted after 400 ms`);
  await ctx.close();
}

async function pointerRun(browser, width, theme, entry, aborted) {
  const tag = `${width}-${theme}`;
  const ctx = await kitContext(browser, repo, base, { viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce' });
  await ctx.route(/\/api\/(search|suggest)|autocomplete/, (route) => { aborted.push(route.request().url().replace(/\?.*$/, '?<redacted>')); return route.abort('blockedbyclient'); });
  if (theme === 'dark') await ctx.addInitScript(() => { try { localStorage.setItem('afldb-theme', 'dark'); } catch { /* ignore */ } });
  const page = await ctx.newPage();
  await page.goto(`${base}/players`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready); await sleep(700);
  await page.evaluate(() => document.addEventListener('click', (e) => { if (e.target instanceof Element && e.target.closest('a')) e.preventDefault(); }, true));
  const w0 = await page.evaluate(wrapInfo); const url0 = page.url(); const clicks = [];
  const hitPoint = (loc, frac) => loc.evaluate((el, fr) => { const r = el.getBoundingClientRect(); const w = document.querySelector('.players-pin').getBoundingClientRect(); const l = Math.max(r.left, w.left); const rr = Math.min(r.right, w.right); const x = l + (rr - l) * fr; const y = r.top + r.height / 2; const h = document.elementFromPoint(x, y); return { x, y, own: !!h && el.contains(h) }; }, frac);
  async function click(name, loc, prep, frac) {
    await place(page);
    if (prep) await page.evaluate(prep, await loc.evaluate((el) => { const r = el.getBoundingClientRect(); const w = document.querySelector('.players-pin').getBoundingClientRect(); return { l: r.left, r: r.right, wl: w.left, wr: w.right, pin: document.querySelector('.players-pin thead th:first-child').getBoundingClientRect().right }; }));
    await sleep(1300); const pt = await hitPoint(loc, frac);
    const rec = { name, point: { x: Math.round(pt.x), y: Math.round(pt.y) }, ownHit: pt.own, before: await page.evaluate(() => document.querySelector('.players-pin').scrollLeft) };
    if (!pt.own) { rec.skipped = 'visible part not hit-testable as the link'; clicks.push(rec); return; }
    await page.mouse.click(pt.x, pt.y); await settle(page); rec.after1 = await page.evaluate(() => document.querySelector('.players-pin').scrollLeft);
    await sleep(600); rec.after2 = await page.evaluate(() => document.querySelector('.players-pin').scrollLeft); await sleep(700); rec.after3 = await page.evaluate(() => document.querySelector('.players-pin').scrollLeft);
    rec.focused = await page.evaluate(() => { const a = document.activeElement; return a ? (a.textContent || '').trim().slice(0, 14) : null; }); rec.urlUnchanged = page.url() === url0;
    rec.changed = [rec.after1, rec.after2, rec.after3].some((v) => Math.abs(v - rec.before) > 0.5);
    if (rec.changed) fails.push(`${tag} pointer "${name}": scrollLeft changed from the click (${rec.before} -> ${rec.after1}/${rec.after2}/${rec.after3})`);
    if (!rec.urlUnchanged) warns.push(`${tag} pointer "${name}": URL changed (navigation not prevented)`);
    clicks.push(rec);
  }
  const unpinnedWide = w0.max <= 1;
  if (!unpinnedWide) {
    await click('sort Brownlow at max scroll', page.locator(SORT, { hasText: 'Brownlow' }), () => { const w = document.querySelector('.players-pin'); w.scrollLeft = w.scrollWidth; }, 0.5);
    await click('sort Goals half clipped at the right edge', page.locator(SORT, { hasText: 'Goals' }), (g) => { const w = document.querySelector('.players-pin'); w.scrollLeft += g.l + (g.r - g.l) * 0.5 - g.wr; }, 0.25);
    await click('sort Span partly under the pin', page.locator(SORT, { hasText: 'Span' }), (g) => { const w = document.querySelector('.players-pin'); w.scrollLeft += g.l - (g.pin - 20); }, 0.85);
  }
  await click('body player link', page.locator('.players-pin tbody tr:nth-child(2) td:first-child a'), unpinnedWide ? null : () => { const w = document.querySelector('.players-pin'); w.scrollLeft = w.scrollWidth; }, 0.4);
  await shot(page, `h6-${tag}-pointer`);
  // keyboard after the pointer (1.3 s later): click Brownlow at max scroll, wait, then Shift+Tab six times
  const after = [];
  if (!unpinnedWide) {
    await click('sort Brownlow at max scroll (before keyboard)', page.locator(SORT, { hasText: 'Brownlow' }), () => { const w = document.querySelector('.players-pin'); w.scrollLeft = w.scrollWidth; }, 0.5);
    await sleep(1300);
    for (let i = 0; i < 6; i += 1) after.push({ dir: 'Shift+Tab', ...(await key(page, 'Shift+Tab')) });
    after.forEach((s, i) => judge(tag, `afterPointer.${i}`, s, w0.pinned, false));
  }
  entry.pointer = { wrap: w0, clicks, keyboardAfterPointer: after }; await shot(page, `h6-${tag}-pointer-keyboard`);
  await ctx.close();
}

(async () => {
  fs.mkdirSync(frames, { recursive: true });
  const browser = await chromium.launch(); const results = []; const lines = []; const aborted = [];
  const say = (l) => { lines.push(l); console.log(l); };
  const combos = [];
  for (const w of [360, 390, 430, 834, 1023, 1024, 1440]) for (const t of ['light', 'dark']) combos.push([w, t]);
  for (const [width, theme] of combos) {
    const entry = { width, theme }; const before = fails.length;
    await keyboardRun(browser, width, theme, entry, aborted);
    await pointerRun(browser, width, theme, entry, aborted);
    results.push(entry);
    const w = entry.wrap0; const s3 = entry.S3; const p = entry.pointer.clicks;
    say(`pin ${width}-${theme}: theme ${entry.atMax.theme}; wrap client ${w.client} scroll ${w.scrollWidth} max ${w.max}; pinned ${w.pinned}; page overflows ${w.pageOverflow}; Tabs to table ${entry.tabsToTable}`);
    say(`   S1 fwd: ${entry.S1.map((f) => `${f.active}(${f.leftMinusPinRight}/sl${f.scrollLeft}/${f.outlineWidth}px${f.underPin ? '/UNDER-PIN' : ''}${f.clippedRight ? '/clipR' : ''}${f.clippedLeft ? '/clipL' : ''})`).join(' ')}`);
    say(`   S2 back at max: ${entry.S2.map((f) => `${f.active}(${f.leftMinusPinRight}/sl${f.scrollLeft}/${f.outlineWidth}px${f.underPin ? '/UNDER-PIN' : ''}${f.clippedRight ? '/clipR' : ''}${f.clippedLeft ? '/clipL' : ''})`).join(' ')}`);
    say(`   S3 Games->Span at max: scrollLeft ${s3.before.scrollLeft} -> ${s3.scrollLeft}; "${s3.active}" left-pinRight ${s3.leftMinusPinRight} ring-left-pinRight ${s3.ringLeftMinusPinRight} underPin ${s3.underPin} focusVisible ${s3.focusVisible} outline ${s3.outline}`);
    say(`   S4 body+back: ${entry.S4.map((f) => `${f.dir[0]}:${f.active}(${f.leftMinusPinRight}/sl${f.scrollLeft}${f.underPin ? '/UNDER-PIN' : ''})`).join(' ')}`);
    say(`   S5 expanded(${entry.S5.openedClosedDetails} opened, details ${JSON.stringify(entry.S5.wrap.details)}): "${entry.S5.active}" left-pinRight ${entry.S5.leftMinusPinRight} underPin ${entry.S5.underPin} scrollLeft ${entry.S5.scrollLeft}`);
    say(`   pointer: ${p.map((c) => c.skipped ? `${c.name}: SKIPPED(${c.skipped})` : `${c.name}: ${c.before}->${c.after1}/${c.after2}/${c.after3} ${c.changed ? 'CHANGED' : 'unchanged'}`).join(' | ')}`);
    say(`   keyboard after pointer (+1.3 s): ${entry.pointer.keyboardAfterPointer.map((f) => `${f.active}(${f.leftMinusPinRight}${f.underPin ? '/UNDER-PIN' : ''})`).join(' ')}`);
    say(`   => ${fails.length === before ? 'PASS' : `FAIL (${fails.length - before})`}`);
  }
  await browser.close();
  const verdict = { fails: fails.length, warns: warns.length };
  say(`VERDICT: ${fails.length} fails, ${warns.length} warnings; aborted api search/suggest requests ${aborted.length}`);
  for (const f of fails) say(`FAIL ${f}`);
  for (const w of warns) say(`warn ${w}`);
  fs.writeFileSync(path.join(out, 'pin-h6.json'), JSON.stringify({ at: new Date().toISOString(), base, aborted, verdict, fails, warns, results }, null, 1));
  fs.writeFileSync(path.join(out, 'pin-h6.txt'), `${lines.join('\n')}\n`);
  console.log(`DONE pin-h6; fails ${fails.length}`);
})().catch((e) => { console.error('FAILED', e && e.stack ? e.stack.split('\n').slice(0, 6).join(' | ') : e); process.exit(1); });
