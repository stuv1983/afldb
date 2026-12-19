// deploy | ISSUE-388 P6 RA-01 measurement of scroll-cue shades, text cut, edge columns and focus reach
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P6 RA-01 (owner 19 Dec 2026): generalised from c1-probe.cjs. READ-ONLY: page loads only (never a logging /search path), run tag afldb-issue388-p6,
// loopback build only. With --inject <css> the candidate cue is added after load (as region-audit.cjs does); nothing else is changed in the page except a style
// that makes table text transparent while a shade is measured (removed straight after).
// usage: node ra01-probe.cjs <kit-dir> <repo> <base-url> <out.json> <label> --design fr|ca --mode shade|focus [--pages pages.json] [--widths 390,1024] [--schemes light]
//                            [--inject file.css] [--shots dir] [--par 3] [--max-regions 40]
// mode shade: pages.json = [{path, w, scheme}]. EVERY overflow/fit table region of each page (the region-audit definition: an auto/scroll box in <main> that holds a table)
//   is measured: window, hidden px (`over`), text cut at scroll 0 (`tcut`, head and body cells, as the audit), the shade the region's own background paints in the 14 px
//   strip at each edge (right at scroll 0 `r0`, left at scroll 0 `l0`, right at max `rMax`, left at max `lMax`; text transparent; max change over the strip, mean RGB, 0-255),
//   and the edge columns: first cell readable at scroll 0 (`f0bad`), pinned cell readable at max (`fMaxBad`), last cell readable at max (`lMaxBad`); each "bad" counts
//   rows whose cell ink lies outside the window or whose centre point hits another element (elementFromPoint), over the rows that are in the viewport (`chk`).
// mode focus: every public route instance of the design (the region-audit route filter), every focusable in every overflowing region is focused from scroll 0 and from
//   max scroll with .focus() (the browser scrolls it into view); a failure = its centre outside the region's visible box or elementFromPoint at the centre not the element
//   or a descendant. Plus a real keyboard Tab pass (up to 30 presses from the region) on each overflowing region.
const fs = require('node:fs'); const path = require('node:path'); const { createRequire } = require('node:module');
const argv = process.argv.slice(2); const [K, repo, url, out, label] = argv; const flag = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const design = flag('--design'); const mode = flag('--mode'); const FULL = { fr: 'footy-record', ca: 'club-archive', sd: 'stats-desk' }[design];
if (!label || !FULL || !['shade', 'focus'].includes(mode)) { console.error('usage: ra01-probe.cjs <kit> <repo> <url> <out.json> <label> --design fr|ca --mode shade|focus'); process.exit(2); }
if (!/^http:\/\/127\.0\.0\.1:389\d$/.test(url)) { console.error('REFUSE url (loopback 3890-3899 only)'); process.exit(4); }
const { makeTarget, readEnv, betaCookie, gotoSettled, isLoggingSearch } = require(path.join(K, 'lib-telemetry.cjs')); const { pick } = require(path.join(K, 'routes.cjs'));
const rq = createRequire(path.join(repo, 'package.json')); const sharp = rq('sharp');
const inject = flag('--inject') ? fs.readFileSync(flag('--inject'), 'utf8') : null; const SHOTS = flag('--shots'); if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true }); const PAR = Number(flag('--par', '3')); const MAXR = Number(flag('--max-regions', '40'));
const widths = flag('--widths', '390,1024').split(',').map(Number); const schemes = flag('--schemes', 'light').split(',');
function LIB() {
  const R = (n) => Math.round(n * 10) / 10;
  const regs = () => [...document.querySelectorAll('main *')].filter((e) => { const s = getComputedStyle(e); return /auto|scroll/.test(s.overflowX) && e.clientWidth >= 40 && e.querySelector('table') && e.getClientRects().length; });
  const ink = (c) => { const g = document.createRange(); let l = Infinity; let r = -Infinity; const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.data.trim() || n.parentElement.closest('.visually-hidden,[hidden]')) continue; g.selectNodeContents(n); for (const b of g.getClientRects()) if (b.width > 0) { l = Math.min(l, b.left); r = Math.max(r, b.right); } } return l === Infinity ? null : [l, r]; };
  const kindOf = (e) => { const b = e.closest('[data-ds-table]'); return (b && b.getAttribute('data-ds-table')) || String(e.className).split(' ')[0] || e.tagName; };
  const labelOf = (e) => { const t = e.querySelector('table'); return (e.getAttribute('aria-label') || (t.caption && t.caption.innerText) || '').replace(/\s+/g, ' ').slice(0, 60); };
  const tcutOf = (e) => { e.scrollLeft = 0; const t = e.querySelector('table'); const b = e.getBoundingClientRect(); const Rr = b.left + e.clientLeft + e.clientWidth; let tc = 0; for (const r of t.rows) for (const c of r.cells) { if (c.getBoundingClientRect().right <= Rr + 0.6) continue; const q = ink(c); if (q) tc = Math.max(tc, q[1] - Rr); } return R(Math.max(0, tc)); };
  // edge columns at scroll position pos ('0' | 'max'): rows in the viewport only
  const edge = (e, pos) => { e.scrollIntoView({ block: 'start' }); window.scrollBy(0, -120); e.scrollLeft = pos === 'max' ? e.scrollWidth : 0; const t = e.querySelector('table'); const b = e.getBoundingClientRect(); const L = b.left + e.clientLeft; const Rr = L + e.clientWidth; const rows = [...t.rows].filter((r) => r.cells.length > 1 && r.getClientRects().length); const n = { first: 0, pin: 0, last: 0, firstCov: 0, pinCov: 0, lastCov: 0 }; let chk = 0; const bad = []; const vh = innerHeight;
    // `out` = the cell's ink lies outside the window (clipped); `Cov` = the ink is inside the window but elementFromPoint at its centre hits another cell (a pinned cell over it)
    for (const r of rows) { const rb = r.getBoundingClientRect(); if (rb.top < 0 || rb.bottom > vh) continue; chk += 1; const cells = [...r.cells];
      const test = (c, key, nm, at) => { const q = ink(c); if (!q) return; const clipped = at === 'end' ? q[1] > Rr + 0.6 : q[0] < L - 0.6 || false; if (clipped) { n[key] += 1; if (bad.length < 4) bad.push(`${nm} out "${c.innerText.trim().slice(0, 20)}"`); return; } const px = at === 'end' ? Math.min(q[1], Rr) - 2 : Math.max(q[0], L) + 2; const h = document.elementFromPoint(px, rb.top + rb.height / 2); if (!h || !c.contains(h)) { n[`${key}Cov`] += 1; if (bad.length < 4) bad.push(`${nm} cov "${c.innerText.trim().slice(0, 20)}"`); } };
      if (pos === '0') test(cells[0], 'first', 'first', 'start'); else { for (const c of cells.filter((x) => getComputedStyle(x).position === 'sticky')) test(c, 'pin', 'pin', 'start'); test(cells[cells.length - 1], 'last', 'last', 'end'); } }
    e.scrollLeft = 0; return { chk, ...n, bad }; };
  const focusables = (e) => [...e.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]')].filter((x) => x !== e && !x.disabled && x.tabIndex >= 0 && x.getClientRects().length && !x.closest('[hidden],.visually-hidden'));
  // is the focused element x reachable: centre inside the region's box (and the viewport) and the point hits x or a descendant
  const reach = (e, x) => { const b = e.getBoundingClientRect(); const L = b.left + e.clientLeft; const Rr = L + e.clientWidth; const xb = x.getClientRects()[0] || x.getBoundingClientRect(); const cell = x.closest('th,td'); const cx = xb.left + xb.width / 2; const cy = xb.top + xb.height / 2; const why = [];
    if (cx < L || cx > Rr) why.push(`outside ${R(cx < L ? L - cx : cx - Rr)}px`); if (cy < 0 || cy > innerHeight) why.push('offscreen'); else { const h = document.elementFromPoint(Math.min(Math.max(cx, 0), innerWidth - 1), cy); if (!h || !(x === h || x.contains(h) || (cell && h.closest('th,td') === cell))) why.push(`covered by ${h ? `${h.tagName}${h.closest('th,td') ? `(${h.closest('th,td').tagName}${getComputedStyle(h.closest('th,td')).position === 'sticky' ? ' sticky' : ''})` : ''}` : 'nothing'}`); }
    return why.length ? why.join('; ') : ''; };
  return { regs, ink, kindOf, labelOf, tcutOf, edge, focusables, reach, R };
}
const HIDE_TEXT = '[data-ra] table, [data-ra] table * { color: transparent !important; text-decoration-color: transparent !important; }';
async function shade(page, side, pos) {
  // The strip is 14 px wide and runs down the region from its top to at most 220 px (inside the viewport); the value is the largest change over the whole strip, so a head row or a
  // group-heading row with an opaque background (c1-probe measured one row at 60 px) cannot hide a shade that the body rows show. Text is transparent while it is measured.
  const b = await page.evaluate((pos) => { const e = document.querySelector('[data-ra]'); e.scrollIntoView({ block: 'start' }); window.scrollBy(0, -120); e.scrollLeft = pos === 'max' ? e.scrollWidth : pos === 'mid' ? Math.round((e.scrollWidth - e.clientWidth) / 2) : 0; const r = e.getBoundingClientRect(); return { x: r.left + e.clientLeft, y: r.top + e.clientTop, w: e.clientWidth, h: e.clientHeight, vh: innerHeight }; }, pos);
  const W = 14; const y = Math.round(Math.max(0, b.y)); const h = Math.floor(Math.min(b.y + b.h, b.vh, y + 220) - y); if (h < 4) return null;
  const clip = { x: Math.round(side === 'right' ? b.x + b.w - W : b.x), y, width: W, height: h };
  const grab = async () => sharp(await page.screenshot({ clip })).removeAlpha().raw().toBuffer();
  const a = await grab(); await page.evaluate(() => document.querySelector('[data-ra]').style.setProperty('background-image', 'none', 'important')); const c = await grab(); await page.evaluate(() => document.querySelector('[data-ra]').style.removeProperty('background-image'));
  let m = 0; let rowsOn = 0; for (let y = 0; y < h; y += 1) { let on = false; for (let x = 0; x < W; x += 1) { const i = (y * W + x) * 3; const d = Math.round((Math.abs(a[i] - c[i]) + Math.abs(a[i + 1] - c[i + 1]) + Math.abs(a[i + 2] - c[i + 2])) / 3); m = Math.max(m, d); if (Math.max(Math.abs(a[i] - c[i]), Math.abs(a[i + 1] - c[i + 1]), Math.abs(a[i + 2] - c[i + 2])) >= 24) on = true; } if (on) rowsOn += 1; }
  return { m, share: Math.round((100 * rowsOn) / h) };
}
(async () => {
  const { chromium } = rq('@playwright/test'); const env = readEnv(path.join(repo, '.env'));
  const target = makeTarget({ base: url, runTag: 'afldb-issue388-p6', tool: 'ra01-probe', build: `${design}-${label}` }); const browser = await chromium.launch(); const t0 = Date.now();
  const res = { label, design: FULL, url, mode, inject: !!inject, at: new Date().toISOString(), rows: [], errors: [] };
  let jobs;
  if (mode === 'shade') jobs = JSON.parse(fs.readFileSync(flag('--pages'), 'utf8')).filter((j) => !isLoggingSearch(j.path));
  else { const seen = new Set(); const routes = pick('all-nolog').filter((r) => !r.redirect && !isLoggingSearch(r.path) && !/^\/(admin|beta|api)(\/|$)/.test(r.path)).filter((r) => { if (seen.has(r.path)) return false; seen.add(r.path); return true; }); const only = flag('--routes'); const rs2 = only ? routes.filter((r) => only.split(',').includes(r.path)) : routes; jobs = []; for (const s of schemes) for (const w of widths) for (const r of rs2) jobs.push({ path: r.path, w, scheme: s }); }
  const total = jobs.length;
  const work = async () => {
    let ctx = null; let cur = null; let page = null;
    for (let j = jobs.shift(); j; j = jobs.shift()) {
      try {
        if (cur !== j.scheme) { if (ctx) await ctx.close(); ctx = await target.newContext(browser, { viewport: { width: j.w, height: 900 }, deviceScaleFactor: 1, colorScheme: j.scheme }); await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 6 * 3600), url }, { name: 'afldb_consent', value: 'declined', url }]); await ctx.addInitScript((s) => { try { localStorage.setItem('afldb-theme', s); } catch { /* none */ } }, j.scheme); page = await ctx.newPage(); page.setDefaultNavigationTimeout(300000); cur = j.scheme; }
        await page.setViewportSize({ width: j.w, height: 900 }); const resp = await gotoSettled(page, url + j.path);
        await page.evaluate(`window.__ra = (${LIB.toString()})(); 0`); if (inject) await page.addStyleTag({ content: inject });
        await page.evaluate(() => { document.querySelectorAll('main details').forEach((d) => { d.open = true; }); return document.fonts.ready.then(() => true); }); await page.waitForTimeout(150);
        let shotN = 0; const n = await page.evaluate(() => { const rs = window.__ra.regs(); rs.forEach((e, i) => { e.dataset.raI = String(i); }); return rs.length; });
        const design = await page.evaluate(() => document.querySelector('[data-site-design]')?.getAttribute('data-site-design') || 'classic');
        if (design !== FULL) res.errors.push({ path: j.path, w: j.w, design });
        for (let i = 0; i < Math.min(n, MAXR); i += 1) {
          const info = await page.evaluate((i) => { document.querySelectorAll('[data-ra]').forEach((e) => e.removeAttribute('data-ra')); const e = document.querySelector(`[data-ra-i="${i}"]`); e.setAttribute('data-ra', '1'); const L = window.__ra; const t = e.querySelector('table'); const body = [...t.querySelectorAll('tbody tr')]; const last = body[body.length - 1]; const lc = last && last.lastElementChild; const cs = (c) => (c ? getComputedStyle(c) : null); const sticky = body[0] ? [...body[0].cells].filter((c) => getComputedStyle(c).position === 'sticky').length : 0;
            return { i, kind: L.kindOf(e), label: L.labelOf(e), cls: String(e.className).slice(0, 40), win: e.clientWidth, over: e.scrollWidth - e.clientWidth, pad: lc ? parseFloat(cs(lc).paddingRight) : 0, rows: body.length, pins: sticky, tab: e.tabIndex, own: getComputedStyle(e).backgroundColor, ownImg: getComputedStyle(e).backgroundImage !== 'none', striped: body.length > 2 && getComputedStyle(body[1].cells[0]).backgroundColor !== getComputedStyle(body[0].cells[0]).backgroundColor, cellBg: body[0] ? getComputedStyle(body[0].cells[body[0].cells.length - 1]).backgroundColor : '' }; }, i);
          if (mode === 'shade') {
            const rec = { path: j.path, w: j.w, scheme: j.scheme, status: resp ? resp.status() : 0, ...info };
            rec.tcut = await page.evaluate(() => window.__ra.tcutOf(document.querySelector('[data-ra]')));
            rec.e0 = await page.evaluate(() => window.__ra.edge(document.querySelector('[data-ra]'), '0')); rec.eMax = await page.evaluate(() => window.__ra.edge(document.querySelector('[data-ra]'), 'max'));
            await page.addStyleTag({ content: HIDE_TEXT }).then((h) => h.evaluate((s) => { s.id = 'ra-hide'; }));
            for (const [k, side, pos] of [['r0', 'right', 'start'], ['l0', 'left', 'start'], ['rMax', 'right', 'max'], ['lMax', 'left', 'max'], ['rMid', 'right', 'mid'], ['lMid', 'left', 'mid']]) { const v = await shade(page, side, pos); rec[k] = v ? v.m : null; rec[`${k}p`] = v ? v.share : null; }
            await page.evaluate(() => { document.getElementById('ra-hide')?.remove(); document.querySelector('[data-ra]').scrollLeft = 0; });
            if (SHOTS && shotN < 8 && ((info.over >= 2 && (rec.r0 < 40 || rec.l0 > 0 || rec.tcut > 0.5 || info.over <= 40)) || shotN < 2)) {
              shotN += 1; rec.shots = [];
              for (const pos of ['start', 'max']) {
                const clip = await page.evaluate((pos) => { const e = document.querySelector('[data-ra]'); e.scrollLeft = pos === 'max' ? e.scrollWidth : 0; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); const x = Math.max(0, r.left - 6); const y = Math.max(0, r.top - 6); return { x, y, width: Math.min(innerWidth - x, r.width + 12), height: Math.min(r.height + 12, 300, innerHeight - y) }; }, pos);
                const name = `${j.path.replace(/[^a-z0-9]+/gi, '_').slice(0, 60)}__${i}__${j.w}__${j.scheme}__${pos}.png`; await page.screenshot({ path: path.join(SHOTS, name), clip }); rec.shots.push(name);
              }
              await page.evaluate(() => { document.querySelector('[data-ra]').scrollLeft = 0; });
            }
            res.rows.push(rec);
          } else if (info.over >= 2) {
            const f = await page.evaluate(async () => { const e = document.querySelector('[data-ra]'); const L = window.__ra; let all = L.focusables(e); const n = all.length; if (all.length > 80) { const step = all.length / 80; all = Array.from({ length: 80 }, (_, k) => all[Math.floor(k * step)]); } const bad = []; const cnt = { 0: 0, max: 0 }; let tested = 0;
              for (const start of ['0', 'max']) for (const x of all) { e.scrollLeft = start === 'max' ? e.scrollWidth : 0; if (document.activeElement) document.activeElement.blur(); x.focus(); tested += 1; const w = L.reach(e, x); if (w) { cnt[start] += 1; if (bad.length < 6) bad.push({ start, tag: x.tagName, text: (x.innerText || x.getAttribute('aria-label') || '').trim().slice(0, 24), why: w }); } }
              e.scrollLeft = 0; return { n, tested, fails: cnt[0] + cnt.max, fails0: cnt[0], failsMax: cnt.max, bad }; });
            const rec = { path: j.path, w: j.w, scheme: j.scheme, ...info, focusables: f.n, tested: f.tested, fails: f.fails, fails0: f.fails0, failsMax: f.failsMax, bad: f.bad };
            // keyboard passes: Tab forward from scroll 0, Shift+Tab backward from max scroll (starting on the last focusable)
            const lim = Math.min(f.n + 1, 30); const keys = async (name, setup, key) => { await page.evaluate(setup); const tab = { pressed: 0, inRegion: 0, fails: 0, bad: [] }; for (let k = 0; k < lim; k += 1) { await page.keyboard.press(key); tab.pressed += 1; const r = await page.evaluate(() => { const e = document.querySelector('[data-ra]'); const a = document.activeElement; if (!a || a === e || !e.contains(a)) return { inside: false }; return { inside: true, why: window.__ra.reach(e, a), tag: a.tagName, text: (a.innerText || a.getAttribute('aria-label') || '').trim().slice(0, 24) }; }); if (!r.inside) { if (k > 0) break; continue; } tab.inRegion += 1; if (r.why) { tab.fails += 1; if (tab.bad.length < 4) tab.bad.push({ tag: r.tag, text: r.text, why: r.why }); } } rec[name] = tab; };
            await keys('tab', () => { const e = document.querySelector('[data-ra]'); e.scrollLeft = 0; e.scrollIntoView({ block: 'start' }); e.focus({ preventScroll: true }); }, 'Tab');
            await keys('stab', () => { const e = document.querySelector('[data-ra]'); const fs = window.__ra.focusables(e); e.scrollLeft = e.scrollWidth; e.scrollIntoView({ block: 'start' }); e.scrollLeft = e.scrollWidth; if (fs.length) fs[fs.length - 1].focus(); }, 'Shift+Tab');
            res.rows.push(rec);
          }
        }
        if (res.rows.length % 20 === 0) console.log(`${Math.round((Date.now() - t0) / 1000)}s jobs left ${jobs.length}/${total} rows ${res.rows.length}`);
      } catch (e) { res.errors.push({ path: j.path, w: j.w, scheme: j.scheme, error: String(e).slice(0, 200) }); console.error('ERR', j.path, String(e).slice(0, 160)); try { if (ctx) await ctx.close(); } catch { /* none */ } ctx = null; cur = null; }
    }
    if (ctx) await ctx.close();
  };
  await Promise.all(Array.from({ length: PAR }, work)); await browser.close();
  res.report = target.report(); res.seconds = Math.round((Date.now() - t0) / 1000);
  fs.writeFileSync(out, JSON.stringify(res), { mode: 0o600 });
  console.log('DONE', design, mode, label, 'rows', res.rows.length, 'errors', res.errors.length, 'logging', res.report.logging, 'refused', (res.report.refused || []).length, `${res.seconds}s`);
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
