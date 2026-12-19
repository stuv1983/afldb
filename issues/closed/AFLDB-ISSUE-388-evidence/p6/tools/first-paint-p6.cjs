// deploy | ISSUE-388 P6 S4v-GAP-01 ad hoc first-paint capture: AFLW routes, nav closed, no interaction
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P6 S4v-GAP-01 (16 Dec 2026): the counted capture (site-design-capture-p6.ts navSwap) clicks the closed nav toggle before the rest shot, so no frame shows the FIRST PAINT of an
// AFLW route at narrow widths. This ad hoc tool loads each instance with the kit's tagging, waits for load and hydration, performs NO click, NO key press and NO scroll, reads the DOM state of the
// site header/nav and takes a VIEWPORT screenshot. It is evidence only: it asserts nothing about the product beyond the recorded state, and it never edits anything.
// Usage: node first-paint-p6.cjs <repo-with-playwright> <base-url> <out-dir> --design <fr|sd|ca> [--widths 360,390,760] [--routes name,name]
//        AFLDB_P5_TELEMETRY_DIR is required (the kit pacer / ledger directory); the P6 instances come from ../instances.json (or beside the tools).
// Output: <out-dir>/first-paint-<d>.json and <out-dir>/images/<d>-<route-name>__<W>x<H>__<scheme>__first-paint.png. No secret, cookie, DSN or HTML body is written.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { makeTarget, readEnv, betaCookie, gotoSettled, isLoggingSearch } = require('./lib-telemetry.cjs');

const argv = process.argv.slice(2);
const [repo, url, outDir] = argv;
const flag = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const design = flag('--design');
const DESIGNS = { fr: 'footy-record', sd: 'stats-desk', ca: 'club-archive' };
if (!repo || !url || !outDir || !DESIGNS[design]) { console.error('usage: node first-paint-p6.cjs <repo> <base-url> <out-dir> --design fr|sd|ca [--widths a,b] [--routes name,name]'); process.exit(2); }

// the ten AFLW routes, one instance each (names from instances.json p6_routes)
const ROUTE_NAMES = ['aflw-home', 'aflw-clubs', 'aflw-club-mel', 'aflw-seasons', 'aflw-season-2017', 'aflw-match-2017-gf', 'aflw-players', 'aflw-player-long-career', 'aflw-ms-default', 'aflw-venues'];
const VIEWPORTS = { 360: { width: 360, height: 780 }, 390: { width: 390, height: 844 }, 760: { width: 760, height: 1112 } };
const SCHEMES = ['light', 'dark'];
const wantW = (flag('--widths') || '360,390,760').split(',').map((s) => Number(s.trim())).filter((n) => VIEWPORTS[n]);
const wantR = flag('--routes') ? flag('--routes').split(',').map((s) => s.trim()) : ROUTE_NAMES;

const instFile = [path.join(__dirname, '..', 'instances.json'), path.join(__dirname, 'instances.json'), process.env.AFLDB_P6_INSTANCES_FILE].filter(Boolean).find((f) => fs.existsSync(f));
if (!instFile) { console.error('REFUSE: instances.json not found'); process.exit(2); }
const inst = JSON.parse(fs.readFileSync(instFile, 'utf8')).p6_routes;
const routes = wantR.map((n) => { const e = inst.find((x) => x.name === n); if (!e) throw new Error(`no instance ${n}`); if (isLoggingSearch(e.path)) throw new Error(`REFUSE: logging URL ${e.path}`); if (e.path.includes('q=')) throw new Error(`REFUSE: query in ${e.path}`); return { name: e.name, path: e.path, expect: e.expect }; });

const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
const env = readEnv(path.join(repo, '.env'));
const target = makeTarget({ cls: 'loopback', base: url, build: design, tool: 'first-paint-p6', telemetryDir: process.env.AFLDB_P5_TELEMETRY_DIR });
const imgDir = path.join(outDir, 'images');

// ---- in page: read only, no event, no scroll --------------------------------------------------------------------------------------------------
function readState() {
  const rects = (el) => el.getClientRects().length > 0;
  const chk = (el) => (typeof el.checkVisibility === 'function' ? el.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true }) : rects(el));
  const insideNav = (el) => el.hasAttribute('data-ds-toggle') || el.closest('header, nav, [data-ds-nav], [data-ds-panel]') !== null;
  const hydratedKey = (el) => Object.keys(el).some((k) => k.startsWith('__reactProps$') || k.startsWith('__reactFiber$'));
  const expanded = Array.from(document.querySelectorAll('[aria-expanded]')).map((el) => ({
    tag: el.tagName.toLowerCase(), toggle: el.getAttribute('data-ds-toggle'), role: el.getAttribute('role'), inNav: insideNav(el), expanded: el.getAttribute('aria-expanded'),
    controls: el.getAttribute('aria-controls'), rendered: rects(el), cls: String(el.className).slice(0, 60) }));
  const panels = Array.from(document.querySelectorAll('[data-ds-panel]')).map((el) => {
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    return { panel: el.getAttribute('data-ds-panel'), id: el.id, hiddenAttr: el.hasAttribute('hidden'), display: cs.display, rendered: rects(el), checkVisibility: chk(el), w: Math.round(r.width), h: Math.round(r.height) };
  });
  const toggles = Array.from(document.querySelectorAll('button[data-ds-toggle]'));
  const root = document.querySelector('[data-site-design]');
  const de = document.documentElement; const bd = document.body;
  return {
    siteDesign: root ? root.getAttribute('data-site-design') : null,
    pageId: (document.querySelector('[data-ds-page]') || { getAttribute: () => null }).getAttribute('data-ds-page'),
    theme: de.dataset.theme ?? null,
    title: document.title.slice(0, 80),
    h1: (document.querySelector('h1') || { textContent: '' }).textContent.trim().slice(0, 80),
    hydrated: toggles.length > 0 ? toggles.every(hydratedKey) : null, toggleCount: toggles.length,
    expanded, panels,
    activeTag: document.activeElement ? document.activeElement.tagName.toLowerCase() : null,
    scroll: { x: Math.round(window.scrollX), y: Math.round(window.scrollY) },
    overflow: { htmlSW: de.scrollWidth, htmlCW: de.clientWidth, bodySW: bd.scrollWidth, bodyCW: bd.clientWidth, innerWidth: window.innerWidth },
  };
}

const R = { tool: 'first-paint-p6', design: DESIGNS[design], label: design, startedAt: new Date().toISOString(), widths: wantW, schemes: SCHEMES, routes, frames: [], images: [] };
const sleep = (page, ms) => page.waitForTimeout(ms);

async function frame(browser, rt, W, scheme) {
  const vp = VIEWPORTS[W];
  const ctx = await target.newContext(browser, { viewport: vp, deviceScaleFactor: 1 });
  await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url }, { name: 'afldb_consent', value: 'declined', url }]);
  await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* storage unavailable */ } }, scheme);
  const page = await ctx.newPage();
  const f = { route: rt.name, path: rt.path, width: vp.width, height: vp.height, scheme, status: null, image: null, errors: [] };
  try {
    const resp = await gotoSettled(page, url + rt.path); f.status = resp ? resp.status() : null;
    await page.evaluate(() => document.fonts.ready.then(() => true));
    // hydration wait: every nav toggle carries React's internal props key (set by hydrateRoot); no interaction. Bounded.
    await page.waitForFunction(() => { const t = Array.from(document.querySelectorAll('button[data-ds-toggle]')); return t.length > 0 && t.every((el) => Object.keys(el).some((k) => k.startsWith('__reactProps$') || k.startsWith('__reactFiber$'))); }, null, { timeout: 15000 }).catch(() => { f.errors.push('hydration-wait-timeout'); });
    await sleep(page, 700);
    const st = await page.evaluate(readState);
    Object.assign(f, st);
    const navEls = st.expanded.filter((e) => e.inNav);
    f.navExpandedCount = navEls.length; f.navExpandedAllFalse = navEls.length > 0 && navEls.every((e) => e.expanded === 'false');
    f.anyExpandedTrue = st.expanded.some((e) => e.expanded === 'true');
    f.panelsAllClosed = st.panels.length > 0 && st.panels.every((p) => p.hiddenAttr && !p.rendered && !p.checkVisibility);
    f.overflowOk = st.overflow.htmlSW <= st.overflow.htmlCW + 0.5 && st.overflow.bodySW <= st.overflow.bodyCW + 0.5;
    f.themeOk = st.theme === scheme; f.noScrollNoFocus = st.scroll.x === 0 && st.scroll.y === 0;
    const name = `${design}-${rt.name}__${vp.width}x${vp.height}__${scheme}__first-paint.png`;
    fs.mkdirSync(imgDir, { recursive: true });
    fs.writeFileSync(path.join(imgDir, name), await page.screenshot({ fullPage: false }));
    f.image = name; R.images.push(name);
    f.pass = f.status === rt.expect && f.themeOk && f.hydrated === true && f.navExpandedAllFalse && !f.anyExpandedTrue && f.panelsAllClosed && f.overflowOk && f.noScrollNoFocus && f.errors.length === 0;
  } catch (e) { f.errors.push(String(e.message).split('\n')[0].slice(0, 200)); f.pass = false; } finally { await ctx.close(); }
  return f;
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  let fatal = null;
  try {
    for (const rt of routes) for (const W of wantW) for (const scheme of SCHEMES) {
      const f = await frame(browser, rt, W, scheme); R.frames.push(f);
      console.log(`${f.pass ? 'PASS' : 'FAIL'} ${design} ${rt.name} ${f.width}x${f.height} ${scheme} status=${f.status} hydrated=${f.hydrated} navFalse=${f.navExpandedAllFalse}(${f.navExpandedCount}) panelsClosed=${f.panelsAllClosed} overflowOk=${f.overflowOk} ${f.errors.join(';')}`);
    }
  } catch (e) { fatal = String(e.message).slice(0, 300); console.error('FATAL ' + fatal); }
  await browser.close();
  R.finishedAt = new Date().toISOString(); R.telemetry = target.report(); R.fatal = fatal;
  R.summary = { frames: R.frames.length, pass: R.frames.filter((f) => f.pass).length, fail: R.frames.filter((f) => !f.pass).length, navAllClosed: R.frames.every((f) => f.navExpandedAllFalse && f.panelsAllClosed), overflowFailures: R.frames.filter((f) => !f.overflowOk).length, loggingLoads: R.telemetry.logging, autocomplete: R.telemetry.autocomplete };
  fs.writeFileSync(path.join(outDir, `first-paint-${design}.json`), JSON.stringify(R, null, 1));
  console.log(`SUMMARY ${design} ${JSON.stringify(R.summary)}`);
  process.exit(R.summary.fail === 0 && !fatal ? 0 : 1);
})();
