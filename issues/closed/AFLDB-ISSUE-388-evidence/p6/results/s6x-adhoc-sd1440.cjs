'use strict';
// s6x (brief 106 task 4): Stats Desk table regions at 1440 x 900. MEASURES and reports; chooses no fix and grades nothing.
// For every route instance: every [data-ds-scroll] region with scrollWidth and clientWidth (all listed, overflowing or not). For each OVERFLOWING region:
//   (i)  column headers; focusable (tabindex, role, aria-label); keyboard (focus, End, ArrowRight x n) and pointer (wheel, shift+wheel) reach scrollLeft = scrollWidth - clientWidth;
//        the last column's header and a body cell wholly inside the region's client box at the maximum;
//   (ii) the identity cell (th[scope=row], else the first cell) and its head cell: wholly inside the client box, text not clipped, hit-testable (elementFromPoint at its centre
//        returns it or a descendant), at scrollLeft start, mid and max, for the first body row and a middle body row;
//   (iii) the compare tray (aside[data-ds-compare-tray]): present, rect against the region (overlap area, 5 x 5 hit-test grid over the region's visible part), and a second load
//        with two stored ids (localStorage afldb-compare) for the open state: rect, overlap, focus order (Tab, Shift+Tab, Escape), a click on the tray title.
// Frames: viewport shots at start, mid, max per overflowing region per scheme, plus a tray-open frame.
// Through the kit's lib-telemetry (run-tag header, ledger, loopback only), beta cookie, consent declined, stored theme by init script. No secret, cookie or HTML body is written.
// Usage: node s6x-sd1440.cjs <repo-with-playwright> <base-url> <out-dir> [--build sd] [--shots dir] [--schemes light,dark] [--only name,name]
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const K = process.env.AFLDB_KIT_DIR || '/mnt/ssd/afldb-i388-p6-kit';
const { makeTarget, readEnv, betaCookie, gotoSettled, isLoggingSearch } = require(path.join(K, 'lib-telemetry.cjs'));

function LIB() {
  const R2 = (n) => Math.round(n * 100) / 100;
  const regs = () => Array.from(document.querySelectorAll('[data-ds-scroll]'));
  const rc = (r) => ({ l: R2(r.left), t: R2(r.top), r: R2(r.right), b: R2(r.bottom), w: R2(r.width), h: R2(r.height) });
  const clientBox = (el) => { const r = el.getBoundingClientRect(); const l = r.left + el.clientLeft; const t = r.top + el.clientTop; return { l, t, r: l + el.clientWidth, b: t + el.clientHeight }; };
  const txt = (e) => (e && e.textContent ? e.textContent : '').replace(/\s+/g, ' ').trim();
  const desc = (e) => (e ? e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.split(' ')[0] : '') : null);
  const inBox = (r, cb) => r.left >= cb.l - 0.5 && r.right <= cb.r + 0.5 && r.top >= cb.t - 0.5 && r.bottom <= cb.b + 0.5;
  const cellInfo = (cell, cb) => { if (!cell) return null; const r = cell.getBoundingClientRect(); const x = (r.left + r.right) / 2; const y = (r.top + r.bottom) / 2;
    const inVp = x >= 0 && x <= innerWidth && y >= 0 && y <= innerHeight; const hit = inVp ? document.elementFromPoint(x, y) : null;
    return { text: txt(cell).slice(0, 40), rect: rc(r), leftInRegion: R2(r.left - cb.l), whole: inBox(r, cb), textClipped: cell.scrollWidth > cell.clientWidth + 1, sticky: getComputedStyle(cell).position === 'sticky', inViewport: inVp, hit: inVp ? !!(hit && cell.contains(hit)) : null, hitBy: inVp ? desc(hit) : null }; };
  const V = {};
  V.tag = () => { regs().forEach((el, i) => el.setAttribute('data-s6x-i', String(i))); return regs().length; };
  V.theme = () => document.documentElement.dataset.theme ?? null;
  V.docOver = () => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, over: document.documentElement.scrollWidth > innerWidth });
  V.list = () => regs().map((el, i) => { const r = el.getBoundingClientRect(); const table = el.querySelector('table'); const block = el.closest('[data-ds-table]'); const cs = getComputedStyle(el);
    const heads = table ? Array.from(table.querySelectorAll('thead th')).map(txt) : [];
    return { i, label: el.getAttribute('aria-label'), role: el.getAttribute('role'), tabindex: el.getAttribute('tabindex'), table: block ? block.getAttribute('data-ds-table') : null, sw: el.scrollWidth, cw: el.clientWidth, over: el.scrollWidth > el.clientWidth,
      range: el.scrollWidth - el.clientWidth, overflowX: cs.overflowX, rect: rc(r), cols: heads.length, heads, rows: table ? table.querySelectorAll('tbody tr').length : 0 }; });
  V.sl = (i) => regs()[i].scrollLeft;
  V.setSl = (i, x) => { const el = regs()[i]; el.scrollTo({ left: x, behavior: 'instant' }); return el.scrollLeft; };
  V.focusState = (i) => { const el = regs()[i]; return { active: document.activeElement === el, focusVisible: el.matches(':focus-visible') }; };
  V.revealRegion = (i) => { const r = regs()[i].getBoundingClientRect(); window.scrollTo(0, window.scrollY + r.top - 100); return true; };
  V.revealRow = (i, which) => { const rows = Array.from(regs()[i].querySelectorAll('tbody tr')); const row = which === 'first' ? rows[0] : rows[Math.floor(rows.length / 2)]; if (!row) return false; const r = row.getBoundingClientRect(); window.scrollTo(0, window.scrollY + r.top - innerHeight / 2); return true; };
  V.state = (i, which) => { const el = regs()[i]; const table = el.querySelector('table'); const cb = clientBox(el); const rows = Array.from(table.querySelectorAll('tbody tr'));
    const row = which === 'first' ? rows[0] : rows[Math.floor(rows.length / 2)]; if (!row) return { noRow: true, sl: el.scrollLeft };
    const idCell = row.querySelector(':scope > th[scope="row"]') || row.firstElementChild; const idx = Array.from(row.children).indexOf(idCell);
    const headRow = table.querySelector('thead tr'); const headId = headRow ? headRow.children[idx] : null; const lastHead = headRow ? headRow.lastElementChild : null; const lastCell = row.lastElementChild;
    const lh = lastHead ? lastHead.getBoundingClientRect() : null; const lc = lastCell ? lastCell.getBoundingClientRect() : null;
    return { which, sl: el.scrollLeft, row: Array.from(rows).indexOf(row), idIndex: idx, id: cellInfo(idCell, cb), idHead: cellInfo(headId, cb),
      lastHead: lastHead ? { text: txt(lastHead).slice(0, 30), rect: rc(lh), whole: inBox(lh, cb) } : null, lastCell: lastCell ? { text: txt(lastCell).slice(0, 30), rect: rc(lc), whole: inBox(lc, cb) } : null }; };
  V.tray = () => { const t = document.querySelector('[data-ds-compare-tray]'); if (!t) return { present: false }; const r = t.getBoundingClientRect(); const cs = getComputedStyle(t);
    return { present: true, count: t.getAttribute('data-ds-compare-count'), rect: rc(r), page: { x: R2(r.left + scrollX), y: R2(r.top + scrollY) }, position: cs.position, display: cs.display, gridArea: cs.gridArea, text: txt(t).slice(0, 90),
      focusables: Array.from(t.querySelectorAll('a[href], button, [tabindex]')).map((e) => ({ tag: e.tagName.toLowerCase(), tabindex: e.getAttribute('tabindex'), text: txt(e).slice(0, 40) })) }; };
  V.trayVsRegion = (i) => { const el = regs()[i]; const t = document.querySelector('[data-ds-compare-tray]'); const rr = el.getBoundingClientRect(); if (!t) return { tray: false };
    const tr = t.getBoundingClientRect(); const ox = Math.max(0, Math.min(rr.right, tr.right) - Math.max(rr.left, tr.left)); const oy = Math.max(0, Math.min(rr.bottom, tr.bottom) - Math.max(rr.top, tr.top));
    const vis = { l: Math.max(rr.left, 0), r: Math.min(rr.right, innerWidth), t: Math.max(rr.top, 0), b: Math.min(rr.bottom, innerHeight) }; const counts = { tray: 0, region: 0, other: 0 }; const others = {}; let n = 0;
    if (vis.r > vis.l && vis.b > vis.t) for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) { const x = vis.l + ((a + 0.5) / 5) * (vis.r - vis.l); const y = vis.t + ((b + 0.5) / 5) * (vis.b - vis.t); const e = document.elementFromPoint(x, y); n += 1;
      if (e && t.contains(e)) counts.tray += 1; else if (e && el.contains(e)) counts.region += 1; else { counts.other += 1; const d = desc(e); others[d] = (others[d] || 0) + 1; } }
    return { tray: true, trayRect: rc(tr), regionRect: rc(rr), overlapW: R2(ox), overlapH: R2(oy), overlapArea: R2(ox * oy), gapToRegion: R2(tr.left - rr.right), hitGrid: { points: n, ...counts, others } }; };
  V.activeDesc = () => { const a = document.activeElement; const t = document.querySelector('[data-ds-compare-tray]'); return { desc: desc(a), text: txt(a).slice(0, 30), inTray: !!(t && a && t.contains(a)), isBody: a === document.body }; };
  return V;
}

const argv = process.argv.slice(2);
const [repo, url, outDir] = argv;
const flag = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const build = flag('--build') || 'sd'; const shotsDir = flag('--shots') || path.join(outDir || '.', 'shots'); const SCHEMES = (flag('--schemes') || 'light,dark').split(',');
const ONLY = flag('--only') ? flag('--only').split(',') : null;
const EXTRA = (flag('--extra') || '').split(';').filter(Boolean).map((x) => { const k = x.indexOf('='); return { name: x.slice(0, k), path: x.slice(k + 1), expect: 200, group: 'p5' }; }); // name=path;name=path (S6x: P5 instances that have rows)
const TRAY_ALL = argv.includes('--tray-all'); // run the stored-ids tray pass on every page with a tray, measuring every region, not only overflowing ones
if (!repo || !url || !outDir) { console.error('usage: node s6x-sd1440.cjs <repo> <base-url> <out-dir> [--build sd] [--shots dir] [--schemes light,dark] [--only a,b]'); process.exit(2); }
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
const env = readEnv(path.join(repo, '.env'));
const target = makeTarget({ cls: 'loopback', base: url, build, tool: 's6x-sd1440', telemetryDir: process.env.AFLDB_P5_TELEMETRY_DIR });
const inst = JSON.parse(fs.readFileSync(path.join(K, 'instances.json'), 'utf8'));
const ROUTES = [...inst.p6_routes.filter((r) => !r.noCapture && (r.expect === 200 || r.expect === 404)).map((r) => ({ name: r.name, path: r.path, expect: r.expect, group: 'p6' })),
  { name: 'p5-players', path: '/players', expect: 200, group: 'p5' }, { name: 'p5-match-search', path: '/match-search', expect: 200, group: 'p5' }, ...EXTRA].filter((r) => !ONLY || ONLY.includes(r.name));
const skipped = inst.p6_routes.filter((r) => r.noCapture).map((r) => ({ name: r.name, path: r.path, expect: r.expect, why: 'redirect instance (noCapture)' }));
const VP = { width: 1440, height: 900 }; const TRAY_IDS = '[2604,10244]';
const J = { build, startedAt: new Date().toISOString(), viewport: VP, routes: [], skipped, notes: [] };
const sleep = (page, ms) => page.waitForTimeout(ms);
const call = (page, name, ...args) => page.evaluate(([n, a]) => window.__s[n](...a), [name, args]);
const safe = (s) => String(s).replace(/[^A-Za-z0-9_.\-]+/g, '-');
let nShots = 0;
const shot = async (page, name) => { fs.mkdirSync(shotsDir, { recursive: true }); const f = `${safe(name)}.png`; fs.writeFileSync(path.join(shotsDir, f), await page.screenshot({ animations: 'disabled', caret: 'hide' })); nShots += 1; return f; };

async function mkCtx(scheme, seed) {
  const ctx = await target.newContext(browser, { viewport: VP, deviceScaleFactor: 1 });
  await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url }, { name: 'afldb_consent', value: 'declined', url }]);
  await ctx.addInitScript(([t, s]) => { try { localStorage.setItem('afldb-theme', t); if (s) localStorage.setItem('afldb-compare', s); } catch { /* storage unavailable */ } }, [scheme, seed || null]);
  return ctx;
}
async function load(route, scheme, seed) {
  if (isLoggingSearch(route.path)) throw new Error('REFUSE logging url');
  const ctx = await mkCtx(scheme, seed); const page = await ctx.newPage(); const resp = await gotoSettled(page, url + route.path); await sleep(page, 900);
  await page.evaluate(`(() => { window.__s = (${LIB.toString()})(); return true; })()`); const n = await call(page, 'tag');
  return { ctx, page, status: resp ? resp.status() : null, n };
}
const rk = (r) => safe(r.name);

async function keyboardReach(page, i, range) {
  const out = { focused: null, endReached: null, endSl: null, arrowPresses: null, arrowReached: null, firstPressDelta: null };
  await call(page, 'setSl', i, 0); await page.focus(`[data-s6x-i="${i}"]`); out.focused = await call(page, 'focusState', i); await sleep(page, 150);
  await page.keyboard.press('End'); await sleep(page, 500); out.endSl = await call(page, 'sl', i); out.endReached = out.endSl >= range - 1;
  await call(page, 'setSl', i, 0); await sleep(page, 150); let sl = 0; let presses = 0; const MAXP = 80;
  while (presses < MAXP && sl < range - 1) { const before = sl; await page.keyboard.press('ArrowRight'); presses += 1; await sleep(page, 200); sl = await call(page, 'sl', i); if (presses === 1) out.firstPressDelta = Math.round((sl - before) * 100) / 100; }
  await sleep(page, 400); sl = await call(page, 'sl', i); out.arrowPresses = presses; out.arrowSl = sl; out.arrowReached = sl >= range - 1; return out;
}
async function pointerReach(page, i, range) {
  const out = { wheel: null, shiftWheel: null }; await call(page, 'revealRegion', i); await sleep(page, 200);
  const box = await page.locator(`[data-s6x-i="${i}"]`).boundingBox(); if (!box) return { error: 'no bounding box' };
  const mx = box.x + box.width / 2; const my = box.y + Math.min(box.height / 2, 40);
  await call(page, 'setSl', i, 0); await page.mouse.move(mx, my); await page.mouse.wheel(range + 600, 0); await sleep(page, 700); const a = await call(page, 'sl', i); out.wheel = { sl: a, reached: a >= range - 1 };
  await call(page, 'setSl', i, 0); await sleep(page, 150); await page.mouse.move(mx, my); await page.keyboard.down('Shift'); await page.mouse.wheel(0, range + 600); await sleep(page, 700); await page.keyboard.up('Shift'); const b = await call(page, 'sl', i); out.shiftWheel = { sl: b, reached: b >= range - 1 };
  await call(page, 'setSl', i, 0); await page.mouse.move(1, 1); return out;
}
async function regionPass(page, route, scheme, reg) {
  const i = reg.i; const range = reg.range; const o = { i, label: reg.label, table: reg.table, sw: reg.sw, cw: reg.cw, range, cols: reg.cols, heads: reg.heads, rows: reg.rows,
    focusable: { tabindex: reg.tabindex, role: reg.role, ariaLabel: reg.label, nameOk: !!(reg.label && reg.label.trim()) } };
  o.keyboard = await keyboardReach(page, i, range); o.pointer = await pointerReach(page, i, range); await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  o.positions = {};
  for (const [pos, x] of [['start', 0], ['mid', Math.floor(range / 2)], ['max', range]]) {
    await call(page, 'setSl', i, x); await sleep(page, 200); await call(page, 'revealRegion', i); await sleep(page, 200);
    const first = await call(page, 'state', i, 'first'); if (pos === 'start') o.trayVsRegion = await call(page, 'trayVsRegion', i);
    const frame = await shot(page, `sd1440__${rk(route)}__r${i}__${scheme}__${pos}`);
    await call(page, 'revealRow', i, 'mid'); await sleep(page, 200); const midRow = await call(page, 'state', i, 'mid');
    o.positions[pos] = { target: x, first, mid: midRow, frame };
  }
  await call(page, 'setSl', i, 0); return o;
}
async function trayOpen(route, scheme, regions) {
  const { ctx, page, status } = await load(route, scheme, TRAY_IDS);
  try {
    const out = { status, tray: await call(page, 'tray'), regions: [], tab: null };
    for (const reg of regions) { await call(page, 'setSl', reg.i, 0); await call(page, 'revealRegion', reg.i); await sleep(page, 150); out.regions.push({ i: reg.i, vs: await call(page, 'trayVsRegion', reg.i) }); }
    if (regions.length) await call(page, 'revealRegion', regions[0].i); await sleep(page, 200); out.frame = await shot(page, `sd1440__${rk(route)}__${scheme}__tray-open`);
    const t = out.tray; if (t.present && t.focusables.length) {
      const sig = (t) => JSON.stringify([t.page.x, t.page.y, t.rect.w, t.rect.h]); const before = await call(page, 'tray'); await page.locator('[data-ds-compare-tray] h2').first().click({ force: true }).catch(() => {}); await sleep(page, 200); const afterClick = await call(page, 'tray'); out.titleClick = { pageRectBefore: { x: before.page.x, y: before.page.y, w: before.rect.w, h: before.rect.h }, pageRectAfter: { x: afterClick.page.x, y: afterClick.page.y, w: afterClick.rect.w, h: afterClick.rect.h }, changed: sig(before) !== sig(afterClick) };
      await page.focus('[data-ds-compare-tray] a[href], [data-ds-compare-tray] button'); const seq = [await call(page, 'activeDesc')];
      for (let k = 0; k < t.focusables.filter((f) => f.tabindex !== '-1').length + 5; k++) { await page.keyboard.press('Tab'); await sleep(page, 80); seq.push(await call(page, 'activeDesc')); }
      out.tab = { sequence: seq, leavesTrayForward: seq.slice(1).some((s) => !s.inTray) };
      await page.focus('[data-ds-compare-tray] a[href], [data-ds-compare-tray] button'); await page.keyboard.press('Shift+Tab'); await sleep(page, 80); out.shiftTabFromFirst = await call(page, 'activeDesc');
      await page.focus('[data-ds-compare-tray] a[href], [data-ds-compare-tray] button'); const pre = await call(page, 'activeDesc'); await page.keyboard.press('Escape'); await sleep(page, 150); out.escape = { before: pre, after: await call(page, 'activeDesc'), trayRectUnchanged: sig(await call(page, 'tray')) === sig(t) };
    }
    return out;
  } finally { await ctx.close(); }
}

let browser;
(async () => {
  browser = await chromium.launch(); fs.mkdirSync(outDir, { recursive: true });
  for (const route of ROUTES) for (const scheme of SCHEMES) {
    const item = { name: route.name, path: route.path, group: route.group, expect: route.expect, scheme };
    try {
      const { ctx, page, status, n } = await load(route, scheme, null);
      try {
        item.status = status; item.statusOk = status === route.expect; item.theme = await call(page, 'theme'); item.themeOk = item.theme === scheme; item.doc = await call(page, 'docOver'); item.regionCount = n;
        item.regions = await call(page, 'list'); item.tray = await call(page, 'tray'); item.overflowing = item.regions.filter((r) => r.over).map((r) => r.i); item.passes = [];
        for (const reg of item.regions.filter((r) => r.over)) { try { item.passes.push(await regionPass(page, route, scheme, reg)); } catch (e) { item.passes.push({ i: reg.i, error: String(e.message).split('\n')[0].slice(0, 200) }); } }
      } finally { await ctx.close(); }
      if (item.tray && item.tray.present && (item.overflowing.length || TRAY_ALL)) item.trayOpen = await trayOpen(route, scheme, TRAY_ALL ? item.regions : item.regions.filter((r) => r.over));
    } catch (e) { item.error = String(e && e.message ? e.message : e).split('\n')[0].slice(0, 200); }
    J.routes.push(item);
    console.log(`sd1440 ${route.name} ${scheme} status=${item.status} theme=${item.theme} regions=${item.regionCount} overflow=[${(item.regions || []).filter((r) => r.over).map((r) => `${r.i}:${r.sw}/${r.cw}`).join(' ')}] fit=[${(item.regions || []).filter((r) => !r.over).map((r) => `${r.i}:${r.sw}/${r.cw}`).join(' ')}] tray=${item.tray ? item.tray.present : '-'}${item.error ? ' ERROR ' + item.error : ''}`);
    fs.writeFileSync(path.join(outDir, `sd1440-${build}.json`), JSON.stringify(J, null, 1));
  }
  await browser.close(); J.finishedAt = new Date().toISOString(); J.telemetry = target.report(); J.images = nShots;
  fs.writeFileSync(path.join(outDir, `sd1440-${build}.json`), JSON.stringify(J, null, 1)); const t = J.telemetry;
  console.log(`s6x-sd1440 ${build} done: ${J.routes.length} route-scheme items, ${nShots} images, logging=${t.logging} autocomplete=${t.autocomplete} rscPrefetch=${t.rscPrefetch} beacons=${t.beacons} blocked=${t.blocked.length} refused=${t.refused.length}`);
})().catch((e) => { console.error('FAILED', e && e.stack); process.exit(1); });
