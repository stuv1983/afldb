// deploy | Stats Desk final head shared focus reveal hook probe
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// Shared-fixes run, S6 worker H6 (20 Dec 2026), review 16 item 1: the Stats Desk loopback build at the final head is the live stand-in for the shared design hook
// (`usePinnedFocusReveal(DESIGN_FOCUS_SCOPE)`, the one Footy Record and Club Archive also run). Chromium only, kit context (never /search?q= or /api/search/*).
// At 390 and 1440, light and dark:
//   (a) keyboard focus moves to a control that sits under the fixed bottom tab bar (`.ds-sd-tabs`): precondition (hit-test at its centre is the bar), then Tab; after
//       the reveal the control's bottom is above the bar's top and it is the hit-test target. At 1440 the bar is expected absent (recorded, not a failure).
//   (b) a link clipped inside a `.ds-table-scroll` region (under the region's pinned cell): precondition (its left edge is under the pin), then Shift+Tab onto it;
//       after the reveal its left edge is right of the pin's right edge. Regions are discovered on a list of Stats Desk routes (first usable pair per route, up to
//       two routes); a viewport where no region overflows records "not applicable" with the measured numbers.
//   (c) the focused sort link (or any header link) shows a ring: computed outline solid and >= 2px (F-601 accepts 2px).
// Timing: every key press is measured after two animation frames plus 100 ms; no pointer press is ever issued. Frames to <out>/frames.
// Usage: node probe-h6-sd.cjs <repo> <base-url 127.0.0.1:389x> <out-dir>
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { kitContext } = require('./lib-telemetry.cjs');

const [repo, base, out] = process.argv.slice(2);
if (!repo || !base || !out) { console.error('usage: node probe-h6-sd.cjs <repo> <base-url> <out-dir>'); process.exit(4); }
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const frames = path.join(out, 'frames');
const ROUTES = ['/players', '/seasons/1964', '/clubs/fitzroy', '/seasons', '/records', '/brownlow'];
const REGION = '.ds-page[data-ds-page] .ds-table-scroll, .ds-page[data-ds-page] .table-wrap';
const settle = (page) => page.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(res, 100)))));
async function shot(page, name) { await page.screenshot({ path: path.join(frames, `${name}.png`) }); }

const regionInfo = (sel) => [...document.querySelectorAll(sel)].map((reg, i) => {
  reg.setAttribute('data-h6-region', String(i));
  const cells = [...reg.querySelectorAll('th,td')]; const sticky = cells.filter((c) => getComputedStyle(c).position === 'sticky');
  const stickySet = new Set(sticky);
  const links = [...reg.querySelectorAll('a[href],button')].filter((a) => { const c = a.closest('td,th'); return c && !stickySet.has(c) && a.getClientRects().length > 0; });
  return { i, page: (reg.closest('[data-ds-page]') || {}).dataset ? reg.closest('[data-ds-page]').dataset.dsPage : null, scrollWidth: reg.scrollWidth, clientWidth: reg.clientWidth, overflow: reg.scrollWidth > reg.clientWidth + 1, sticky: sticky.length, links: links.length, scrollLeft: reg.scrollLeft };
});
// Real tab order, recorded by pressing Tab (crawl); every visited element gets data-h6-i=<n>. Marks A (a link in a non-sticky cell of a row that has a pinned cell, inside
// region i) and S (the element visited right after A) from that order, so Shift+Tab from S really lands on A.
const crawlMark = () => { const a = document.activeElement; if (!a || a === document.body || a === document.documentElement) return { stop: "body" }; if (a.hasAttribute("data-h6-i")) return { stop: "cycle" }; const n = (window.__h6n = (window.__h6n || 0) + 1); a.setAttribute("data-h6-i", String(n)); return { n }; };
const markPair = (i) => {
  document.querySelectorAll("[data-h6-a],[data-h6-s]").forEach((e) => { e.removeAttribute("data-h6-a"); e.removeAttribute("data-h6-s"); });
  const reg = document.querySelector(`[data-h6-region="${i}"]`); const N = window.__h6n || 0;
  for (let k = 1; k < N; k += 1) {
    const a = document.querySelector(`[data-h6-i="${k}"]`); const s = document.querySelector(`[data-h6-i="${k + 1}"]`);
    if (!a || !s || !reg.contains(a) || !a.matches("a[href],button")) continue;
    const cell = a.closest("td,th"); const row = a.closest("tr"); if (!cell || !row || getComputedStyle(cell).position === "sticky" || a.getClientRects().length === 0) continue;
    if (![...row.children].some((c) => getComputedStyle(c).position === "sticky")) continue;
    a.setAttribute("data-h6-a", "1"); s.setAttribute("data-h6-s", "1");
    return { a: (a.textContent || "").trim().slice(0, 20), aClass: a.className || null, inHead: !!a.closest("thead"), s: (s.textContent || "").trim().slice(0, 20), sTag: s.tagName, sInRegion: reg.contains(s), order: k };
  }
  return null;
};
const aState = () => {
  const r1 = (n) => Math.round(n * 10) / 10; const a = document.querySelector('[data-h6-a]'); const reg = a.closest('[data-h6-region]');
  const row = a.closest('tr'); const cell = a.closest('td,th'); const rr = reg.getBoundingClientRect(); const innerLeft = rr.left + reg.clientLeft;
  const pins = [...row.children].filter((c) => c !== cell && getComputedStyle(c).position === 'sticky').map((c) => c.getBoundingClientRect());
  const box = a.getBoundingClientRect(); const pinRight = Math.max(innerLeft, ...pins.map((p) => p.right)); const cs = getComputedStyle(a);
  const cx = Math.min(Math.max(box.left + box.width / 2, 0), innerWidth - 1); const cy = Math.min(Math.max(box.top + box.height / 2, 0), innerHeight - 1); const hit = document.elementFromPoint(cx, cy);
  return { active: (document.activeElement ? document.activeElement.tagName + ":" + (document.activeElement.textContent || "").trim().slice(0, 20) + ":" + (document.activeElement.getAttribute("data-h6-i") || "-") : null), text: (a.textContent || '').trim().slice(0, 20), focused: document.activeElement === a, focusVisible: a.matches(':focus-visible'), scrollLeft: r1(reg.scrollLeft), max: reg.scrollWidth - reg.clientWidth, left: r1(box.left), right: r1(box.right), pinRight: r1(pinRight), leftMinusPinRight: r1(box.left - pinRight), underPin: box.left < pinRight - 0.5, innerRight: r1(innerLeft + reg.clientWidth), hitOwn: !!hit && a.contains(hit), outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor} off ${cs.outlineOffset}`, outlineStyle: cs.outlineStyle, outlineWidth: Number.parseFloat(cs.outlineWidth) || 0, sortControl: a.classList.contains('sort-control'), inHead: !!a.closest('thead') };
};
const barInfo = () => { const b = document.querySelector('.ds-sd-tabs'); if (!b) return { present: false }; const cs = getComputedStyle(b); const r = b.getBoundingClientRect(); return { present: true, display: cs.display, position: cs.position, top: Math.round(r.top), bottom: Math.round(r.bottom), height: Math.round(r.height), shown: cs.display !== 'none' && r.height > 0 }; };
// Marks target T (a compact link or button in main, not under a fixed or sticky ancestor, that the page can scroll to sit under the bar) and P (the element tabbed just before it).
const markBarTarget = () => {
  document.querySelectorAll("[data-h6-t],[data-h6-p]").forEach((e) => { e.removeAttribute("data-h6-t"); e.removeAttribute("data-h6-p"); });
  const fixedOrSticky = (e) => { for (let n = e; n; n = n.parentElement) { const p = getComputedStyle(n).position; if (p === "fixed" || p === "sticky") return true; } return false; };
  const docH = document.documentElement.scrollHeight; const bar = document.querySelector(".ds-sd-tabs"); const barH = bar ? bar.getBoundingClientRect().height : 56; const N = window.__h6n || 0;
  for (let k = N - 1; k >= 2; k -= 1) {
    const t = document.querySelector(`[data-h6-i="${k}"]`); const p = document.querySelector(`[data-h6-i="${k - 1}"]`);
    if (!t || !p || !t.matches("a[href],button") || !t.closest("main") || fixedOrSticky(t) || fixedOrSticky(p)) continue;
    const tb = t.getBoundingClientRect(); if (tb.height > 80 || tb.height === 0) continue;
    const y = tb.top + window.scrollY + tb.height / 2; const want = y - (innerHeight - barH / 2);
    if (want < 0 || want > docH - innerHeight) continue; // the page cannot put it under the bar
    t.setAttribute("data-h6-t", "1"); p.setAttribute("data-h6-p", "1"); return { t: (t.textContent || "").trim().slice(0, 24), p: (p.textContent || "").trim().slice(0, 24), pTag: p.tagName, order: k, scrollY: Math.round(want) };
  }
  return null;
};
const tState = () => {
  const r1 = (n) => Math.round(n * 10) / 10; const t = document.querySelector('[data-h6-t]'); const bar = document.querySelector('.ds-sd-tabs'); const b = t.getBoundingClientRect(); const br = bar ? bar.getBoundingClientRect() : null;
  const cx = Math.min(Math.max(b.left + b.width / 2, 0), innerWidth - 1); const cy = Math.min(Math.max(b.top + b.height / 2, 0), innerHeight - 1); const hit = document.elementFromPoint(cx, cy);
  return { active: (document.activeElement ? document.activeElement.tagName + ":" + (document.activeElement.textContent || "").trim().slice(0, 20) + ":" + (document.activeElement.getAttribute("data-h6-i") || "-") : null), text: (t.textContent || '').trim().slice(0, 24), focused: document.activeElement === t, focusVisible: t.matches(':focus-visible'), scrollY: Math.round(scrollY), top: r1(b.top), bottom: r1(b.bottom), barTop: br ? r1(br.top) : null, clearance: br ? r1(br.top - b.bottom) : null, underBar: !!hit && !!bar && bar.contains(hit), hitOwn: !!hit && t.contains(hit), outline: `${getComputedStyle(t).outlineStyle} ${getComputedStyle(t).outlineWidth}` };
};

(async () => {
  fs.mkdirSync(frames, { recursive: true });
  const browser = await chromium.launch(); const results = []; const lines = []; const fails = []; const warns = []; const aborted = [];
  const say = (l) => { lines.push(l); console.log(l); };
  for (const width of [390, 1440]) for (const theme of ['light', 'dark']) {
    const tag = `${width}-${theme}`; const entry = { width, theme, discovery: [], caseA: null, caseB: [], ringExtra: null };
    const ctx = await kitContext(browser, repo, base, { viewport: { width, height: width < 800 ? 844 : 900 }, colorScheme: theme, reducedMotion: 'reduce' });
    await ctx.route(/\/api\/(search|suggest)|autocomplete/, (route) => { aborted.push(route.request().url().replace(/\?.*$/, '?<redacted>')); return route.abort('blockedbyclient'); });
    if (theme === 'dark') await ctx.addInitScript(() => { try { localStorage.setItem('afldb-theme', 'dark'); } catch { /* ignore */ } });
    const page = await ctx.newPage(); let casesB = 0;
    for (const route of ROUTES) {
      await page.goto(`${base}${route}`, { waitUntil: 'load', timeout: 60000 });
      await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {}); await page.evaluate(() => document.fonts.ready); await sleep(600);
      const regs = await page.evaluate(regionInfo, REGION); const bar = await page.evaluate(barInfo);
      entry.discovery.push({ route, bar, regions: regs });
      const needA = !entry.caseA && bar.present && bar.shown; const needB = casesB < 2 && regs.some((r) => r.overflow && r.sticky > 0 && r.links > 0);
      if (needA || needB) {
        await page.evaluate(() => { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); window.scrollTo(0, 0); }); let crawled = 0;
        for (; crawled < 700; crawled += 1) { await page.keyboard.press("Tab"); const m = await page.evaluate(crawlMark); if (m.stop) break; }
        entry.discovery[entry.discovery.length - 1].crawled = crawled;
      }
      // (a) once per viewport/theme: the first route that offers a target
      if (!entry.caseA && bar.present && bar.shown) {
        const t = await page.evaluate(markBarTarget);
        if (t) {
          await page.keyboard.press('Tab'); await settle(page);                                  // keyboard modality, then script focus on P
          await page.evaluate(() => document.querySelector('[data-h6-p]').focus({ preventScroll: true })); await settle(page);
          await page.evaluate((y) => window.scrollTo(0, y), t.scrollY); await settle(page); await sleep(200);
          const pre = await page.evaluate(tState);
          await page.keyboard.press('Tab'); await settle(page); const post = await page.evaluate(tState); await sleep(400); const later = await page.evaluate(tState);
          await shot(page, `h6-sd-${tag}-A-bar`);
          const pass = pre.underBar && post.focused && post.focusVisible && post.clearance >= 0 && post.hitOwn;
          entry.caseA = { route, target: t, pre, post, later, drift: Math.abs(later.scrollY - post.scrollY) > 0.5, pass };
          if (!pass) fails.push(`${tag} (a) ${route}: pre.underBar ${pre.underBar}, post focused ${post.focused} focusVisible ${post.focusVisible} clearance ${post.clearance} hitOwn ${post.hitOwn}`);
        }
      }
      // (b)+(c): the first overflow region with a usable pair, up to two routes
      if (casesB < 2) {
        for (const reg of regs.filter((r) => r.overflow && r.sticky > 0 && r.links > 0)) {
          const pair = await page.evaluate(markPair, reg.i); if (!pair) continue;
          await page.keyboard.press('Tab'); await settle(page);
          await page.evaluate((i) => document.querySelector(`[data-h6-region="${i}"]`).scrollIntoView({ block: 'center' }), reg.i); await settle(page);
          await page.evaluate(() => document.querySelector('[data-h6-s]').focus()); await settle(page);
          await page.evaluate((i) => { const r = document.querySelector(`[data-h6-region="${i}"]`); r.scrollLeft = r.scrollWidth; }, reg.i); await settle(page); await sleep(250);
          const pre = await page.evaluate(aState);
          if (!pre.underPin) { entry.caseB.push({ route, region: reg, pair, skipped: 'A not under the pin at maximum scroll', pre }); continue; }
          await page.keyboard.press('Shift+Tab'); await settle(page); const post = await page.evaluate(aState); await sleep(400); const later = await page.evaluate(aState);
          await shot(page, `h6-sd-${tag}-B-${route.replace(/\W+/g, '_')}`);
          const revealed = post.focused && post.leftMinusPinRight >= 0 && post.left >= post.pinRight - 0.5 && post.right <= post.innerRight + 0.5;
          const ring = post.outlineStyle !== 'none' && post.outlineWidth >= 2;
          entry.caseB.push({ route, region: reg, pair, pre, post, later, drift: Math.abs(later.scrollLeft - post.scrollLeft) > 0.5, revealed, ring });
          if (!revealed) fails.push(`${tag} (b) ${route} "${post.text}": not revealed (focused ${post.focused}, left-pinRight ${post.leftMinusPinRight}, right ${post.right} vs innerRight ${post.innerRight})`);
          if (!ring) fails.push(`${tag} (c) ${route} "${post.text}": no ring (${post.outline})`);
          casesB += 1; break;
        }
      }
    }
    // (c) extra: a header sort link focused by Tab from the top of /players, ring read
    await page.goto(`${base}/players`, { waitUntil: 'load', timeout: 60000 }); await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {}); await sleep(600);
    let ex = null;
    for (let i = 0; i < 120 && !ex; i += 1) {
      await page.keyboard.press('Tab'); await settle(page);
      ex = await page.evaluate(() => { const a = document.activeElement; if (!a || !a.closest('thead')) return null; const cs = getComputedStyle(a); return { text: (a.textContent || '').trim().slice(0, 16), sortControl: a.classList.contains('sort-control'), focusVisible: a.matches(':focus-visible'), outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor} off ${cs.outlineOffset}`, outlineStyle: cs.outlineStyle, outlineWidth: Number.parseFloat(cs.outlineWidth) || 0 }; });
      if (ex) ex.tabs = i + 1;
    }
    entry.ringExtra = ex; if (!ex || ex.outlineStyle === 'none' || ex.outlineWidth < 2) fails.push(`${tag} (c) /players header link by Tab: ${ex ? ex.outline : 'none reached'}`);
    await shot(page, `h6-sd-${tag}-C-ring`);
    await ctx.close(); results.push(entry);
    const a = entry.caseA; const bs = entry.caseB;
    say(`sd ${tag}: routes ${entry.discovery.map((d) => `${d.route}[bar ${d.bar.present ? (d.bar.shown ? 'shown' : 'hidden') : 'absent'}; regions ${d.regions.map((r) => `${r.page}:${r.overflow ? 'ovf' : 'fit'}/pin${r.sticky}/links${r.links}`).join(',') || 'none'}]`).join(' ')}`);
    say(`   (a) ${a ? `${a.route} target "${a.target.t}" pre: underBar ${a.pre.underBar} bottom ${a.pre.bottom} barTop ${a.pre.barTop}; after Tab: focused ${a.post.focused} fv ${a.post.focusVisible} bottom ${a.post.bottom} barTop ${a.post.barTop} clearance ${a.post.clearance} hitOwn ${a.post.hitOwn} scrollY ${a.pre.scrollY}->${a.post.scrollY} => ${a.pass ? 'PASS' : 'FAIL'}` : 'not applicable (bar not shown at this width or no target)'}`);
    for (const b of bs) say(`   (b) ${b.route}: ${b.skipped ? `SKIPPED ${b.skipped} (pre left-pinRight ${b.pre.leftMinusPinRight})` : `A "${b.post.text}" (${b.pair.inHead ? 'header' : 'body'}, class ${b.pair.aClass || '-'}) pre: left-pinRight ${b.pre.leftMinusPinRight} underPin ${b.pre.underPin} scrollLeft ${b.pre.scrollLeft}; after Shift+Tab: focused ${b.post.focused} fv ${b.post.focusVisible} left-pinRight ${b.post.leftMinusPinRight} scrollLeft ${b.post.scrollLeft} right ${b.post.right}/${b.post.innerRight} hitOwn ${b.post.hitOwn}; ring ${b.post.outline} => ${b.revealed && b.ring ? 'PASS' : 'FAIL'}`}`);
    if (!bs.some((b) => !b.skipped)) say('   (b) not applicable: no overflowing region with a pinned cell and a link in an unpinned cell at this width');
    say(`   (c) /players header link by Tab: ${entry.ringExtra ? `"${entry.ringExtra.text}" sortControl ${entry.ringExtra.sortControl} fv ${entry.ringExtra.focusVisible} outline ${entry.ringExtra.outline} (Tabs ${entry.ringExtra.tabs})` : 'none reached'}`);
  }
  await browser.close();
  say(`VERDICT: ${fails.length} fails, ${warns.length} warnings; aborted api search/suggest requests ${aborted.length}`);
  for (const f of fails) say(`FAIL ${f}`);
  fs.writeFileSync(path.join(out, 'sd-h6.json'), JSON.stringify({ at: new Date().toISOString(), base, aborted, fails, results }, null, 1));
  fs.writeFileSync(path.join(out, 'sd-h6.txt'), `${lines.join('\n')}\n`);
  console.log(`DONE sd-h6; fails ${fails.length}`);
})().catch((e) => { console.error('FAILED', e && e.stack ? e.stack.split('\n').slice(0, 6).join(' | ') : e); process.exit(1); });
