// deploy | ISSUE-388 P6 F-002 validation of the pinned-cell focus reveal candidate (focus, regress, click, frames)
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P6 F-002 (brief 153, 19 Dec 2026). READ-ONLY: page loads only (never a logging /search path), run tag afldb-issue388-p6, loopback build only.
// usage: node f002-probe.cjs <kit> <repo> <url> <out.json> <label> --design fr|ca|sd --mode focus|regress|click|frames [--init-js file.js] [--widths 390,834,1024] [--routes a,b] [--par 3] [--cases cases.json] [--shots dir]
// focus   as ra01-probe.cjs focus mode (every focusable of every overflowing region: .focus() from scroll 0 and from max, a Tab pass from scroll 0, a Shift+Tab pass from max; a failure = centre outside
//         the region's visible box, or elementFromPoint at the centre is neither the element nor inside its own cell) but every check waits two animation frames first (the candidate acts in the
//         next frame), and console errors / page errors are counted.
// regress for each focusable already fully visible and clear of the sticky cells of its own row (box inside the window), at scroll 0, mid and max: focus it and report any scrollLeft change.
// click   up to --per links per page in overflowing regions, real mouse down / up at the link centre: scroll position must not move before mouseup and the click must navigate.
// frames  --cases [{path,w,scheme,kind}] : press Tab from the region until the first failing focus, screenshot it (label = before | injected).
const fs = require('node:fs'); const path = require('node:path'); const { createRequire } = require('node:module');
const argv = process.argv.slice(2); const [K, repo, url, out, label] = argv; const flag = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const design = flag('--design'); const mode = flag('--mode'); const FULL = { fr: 'footy-record', ca: 'club-archive', sd: 'stats-desk' }[design];
if (!label || !FULL || !['focus', 'regress', 'click', 'frames', 'framesat'].includes(mode)) { console.error('usage: f002-probe.cjs <kit> <repo> <url> <out.json> <label> --design fr|ca|sd --mode focus|regress|click|frames'); process.exit(2); }
if (!/^http:\/\/127\.0\.0\.1:389\d$/.test(url)) { console.error('REFUSE url (loopback 3890-3899 only)'); process.exit(4); }
const { makeTarget, readEnv, betaCookie, gotoSettled, isLoggingSearch } = require(path.join(K, 'lib-telemetry.cjs')); const { pick } = require(path.join(K, 'routes.cjs'));
const rq = createRequire(path.join(repo, 'package.json'));
const initJs = flag('--init-js'); const PAR = Number(flag('--par', '3')); const widths = flag('--widths', '390,834,1024').split(',').map(Number); const PER = Number(flag('--per', '4')); const SHOTS = flag('--shots'); const MAXR = Number(flag('--max-regions', '40')); const SAMP = Number(flag('--sample', '80')); const LIM = Number(flag('--lim', '30'));
function LIB() {
  const R = (n) => Math.round(n * 10) / 10;
  const regs = () => [...document.querySelectorAll('main *')].filter((e) => { const s = getComputedStyle(e); return /auto|scroll/.test(s.overflowX) && e.clientWidth >= 40 && e.querySelector('table') && e.getClientRects().length; });
  const kindOf = (e) => { const b = e.closest('[data-ds-table]'); return (b && b.getAttribute('data-ds-table')) || String(e.className).split(' ')[0] || e.tagName; };
  const focusables = (e) => [...e.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]')].filter((x) => x !== e && !x.disabled && x.tabIndex >= 0 && x.getClientRects().length && !x.closest('[hidden],.visually-hidden'));
  const reach = (e, x) => { const b = e.getBoundingClientRect(); const L = b.left + e.clientLeft; const Rr = L + e.clientWidth; const xb = x.getClientRects()[0] || x.getBoundingClientRect(); const cell = x.closest('th,td'); const cx = xb.left + xb.width / 2; const cy = xb.top + xb.height / 2; const why = [];
    if (cx < L || cx > Rr) why.push(`outside ${R(cx < L ? L - cx : cx - Rr)}px`); if (cy < 0 || cy > innerHeight) why.push('offscreen'); else { const h = document.elementFromPoint(Math.min(Math.max(cx, 0), innerWidth - 1), cy); if (!h || !(x === h || x.contains(h) || (cell && h.closest('th,td') === cell))) { const fx = h && (() => { for (let n = h; n && n !== document.documentElement; n = n.parentElement) if (getComputedStyle(n).position === 'fixed') return n; return null; })(); if (fx) why.push(`covered by FIXED ${fx.tagName}.${String(fx.className).split(' ')[0]}`); else why.push(`covered by ${h ? `${h.tagName}${h.closest('th,td') ? `(${h.closest('th,td').tagName}${getComputedStyle(h.closest('th,td')).position === 'sticky' ? ' sticky' : ''})` : ''}` : 'nothing'}`); } }
    return why.length ? why.join('; ') : ''; };
  const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  // left edge that the sticky cells of x's own row cover (the candidate's arithmetic), and the window's right edge
  const clear = (e, x) => { const cell = x.closest('td,th'); if (!cell) return null; const view = e.getBoundingClientRect(); const start = view.left + e.clientLeft; let left = start; const box = x.getBoundingClientRect(); for (const c of [...cell.parentElement.children]) { if (c === cell || getComputedStyle(c).position !== 'sticky') continue; const r = c.getBoundingClientRect(); if (r.left <= box.left + 1 && r.right > left) left = r.right; } return { box, left, right: start + e.clientWidth, sticky: getComputedStyle(cell).position === 'sticky' }; };
  return { regs, kindOf, focusables, reach, frames, clear, R };
}
(async () => {
  const { chromium } = rq('@playwright/test'); const env = readEnv(path.join(repo, '.env'));
  const target = makeTarget({ base: url, runTag: 'afldb-issue388-p6', tool: 'f002-probe', build: `${design}-${label}` }); const browser = await chromium.launch(); const t0 = Date.now();
  const res = { label, design: FULL, url, mode, inject: !!initJs, at: new Date().toISOString(), rows: [], errors: [], console: [] };
  const newPage = async (scheme, w, withInit = !!initJs) => { const ctx = await target.newContext(browser, { viewport: { width: w, height: 900 }, deviceScaleFactor: 1, colorScheme: scheme }); await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 6 * 3600), url }, { name: 'afldb_consent', value: 'declined', url }]); await ctx.addInitScript((s) => { try { localStorage.setItem('afldb-theme', s); } catch { /* none */ } }, scheme); if (withInit) await ctx.addInitScript({ path: path.resolve(initJs) }); const page = await ctx.newPage(); page.setDefaultNavigationTimeout(300000); page.on('pageerror', (e) => res.console.push({ kind: 'pageerror', msg: String(e).slice(0, 160), url: page.url() })); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) res.console.push({ kind: 'console', msg: m.text().slice(0, 160), url: page.url() }); }); return { ctx, page }; };
  const load = async (page, p, w) => { await page.setViewportSize({ width: w, height: 900 }); const resp = await gotoSettled(page, url + p); await page.evaluate(`window.__f = (${LIB.toString()})(); 0`); await page.evaluate(() => { document.querySelectorAll('main details').forEach((d) => { d.open = true; }); return document.fonts.ready.then(() => true); }); await page.waitForTimeout(Number(process.env.F002_SETTLE_MS || 150)); return resp; };
  const tag = async (page) => page.evaluate(() => { const rs = window.__f.regs(); rs.forEach((e, i) => { e.dataset.fI = String(i); }); return rs.length; });
  const select = async (page, i) => page.evaluate((i) => { document.querySelectorAll('[data-f]').forEach((e) => e.removeAttribute('data-f')); const e = document.querySelector(`[data-f-i="${i}"]`); e.setAttribute('data-f', '1'); const t = e.querySelector('table'); const body = [...t.querySelectorAll('tbody tr')]; const pins = body[0] ? [...body[0].cells].filter((c) => getComputedStyle(c).position === 'sticky').length : 0; return { i, kind: window.__f.kindOf(e), cls: String(e.className).slice(0, 40), over: e.scrollWidth - e.clientWidth, win: e.clientWidth, pins, n: window.__f.focusables(e).length }; }, i);
  const frames2 = (page) => page.evaluate(() => window.__f.frames());
  const routesFor = () => { const seen = new Set(); const rs = pick('all-nolog').filter((r) => !r.redirect && !isLoggingSearch(r.path) && !/^\/(admin|beta|api)(\/|$)/.test(r.path)).filter((r) => { if (seen.has(r.path)) return false; seen.add(r.path); return true; }); const only = flag('--routes'); return only ? rs.filter((r) => only.split(',').includes(r.path)) : rs; };

  if (mode === 'focus' || mode === 'regress') {
    const jobs = flag('--pages') ? JSON.parse(fs.readFileSync(flag('--pages'), 'utf8')) : []; if (!flag('--pages')) for (const w of widths) for (const r of routesFor()) jobs.push({ path: r.path, w });
    const work = async () => {
      let cur = null; let ctx = null; let page = null;
      for (let j = jobs.shift(); j; j = jobs.shift()) {
        try {
          if (!ctx) ({ ctx, page } = await newPage('light', j.w));
          await load(page, j.path, j.w); const n = await tag(page);
          for (let i = 0; i < Math.min(n, MAXR); i += 1) {
            const info = await select(page, i); if (info.over < 2) continue;
            if (mode === 'focus') {
              const f = await page.evaluate(async (SAMP) => { const e = document.querySelector('[data-f]'); const L = window.__f; let all = L.focusables(e); const n = all.length; if (all.length > SAMP) { const step = all.length / SAMP; all = Array.from({ length: SAMP }, (_, k) => all[Math.floor(k * step)]); } const bad = []; const cnt = { 0: 0, max: 0 }; let tested = 0;
                for (const start of ['0', 'max']) for (const x of all) { e.scrollLeft = start === 'max' ? e.scrollWidth : 0; if (document.activeElement) document.activeElement.blur(); x.focus(); await L.frames(); tested += 1; const w = L.reach(e, x); if (w) { cnt[start] += 1; if (/FIXED/.test(w)) cnt.fx = (cnt.fx || 0) + 1; if (bad.length < 6) bad.push({ start, tag: x.tagName, text: (x.innerText || x.getAttribute('aria-label') || '').trim().slice(0, 24), why: w }); } }
                e.scrollLeft = 0; return { n, tested, fails0: cnt[0], failsMax: cnt.max, fixed: cnt.fx || 0, bad }; }, SAMP);
              const rec = { path: j.path, w: j.w, ...info, focusables: f.n, tested: f.tested, fails: f.fails0 + f.failsMax, fails0: f.fails0, failsMax: f.failsMax, fixed: f.fixed, bad: f.bad };
              const lim = Math.min(f.n + 1, LIM);
              const keys = async (name, setup, key) => { await page.evaluate(setup); await frames2(page); const tab = { pressed: 0, inRegion: 0, fails: 0, bad: [] }; for (let k = 0; k < lim; k += 1) { await page.keyboard.press(key); tab.pressed += 1; await frames2(page); const r = await page.evaluate(() => { const e = document.querySelector('[data-f]'); const a = document.activeElement; if (!a || a === e || !e.contains(a)) return { inside: false }; return { inside: true, why: window.__f.reach(e, a), tag: a.tagName, text: (a.innerText || a.getAttribute('aria-label') || '').trim().slice(0, 24) }; }); if (!r.inside) { if (k > 0) break; continue; } tab.inRegion += 1; if (r.why) { tab.fails += 1; if (/FIXED/.test(r.why)) tab.fixed = (tab.fixed || 0) + 1; if (tab.bad.length < 4) tab.bad.push({ tag: r.tag, text: r.text, why: r.why }); } } rec[name] = tab; };
              await keys('tab', () => { const e = document.querySelector('[data-f]'); e.scrollLeft = 0; e.scrollIntoView({ block: 'start' }); e.focus({ preventScroll: true }); }, 'Tab');
              await keys('stab', () => { const e = document.querySelector('[data-f]'); const fs = window.__f.focusables(e); e.scrollLeft = e.scrollWidth; e.scrollIntoView({ block: 'start' }); e.scrollLeft = e.scrollWidth; if (fs.length) fs[fs.length - 1].focus(); }, 'Shift+Tab');
              res.rows.push(rec);
            } else {
              const g = await page.evaluate(async (SAMP) => { const e = document.querySelector('[data-f]'); const L = window.__f; let all = L.focusables(e); const n = all.length; if (all.length > SAMP) { const step = all.length / SAMP; all = Array.from({ length: SAMP }, (_, k) => all[Math.floor(k * step)]); }
                const out = { n, clearTested: 0, moved: 0, gapTested: 0, gapMoved: 0, examples: [] };
                for (const pos of ['0', 'mid', 'max']) for (const x of all) { e.scrollLeft = pos === 'max' ? e.scrollWidth : pos === 'mid' ? Math.round((e.scrollWidth - e.clientWidth) / 2) : 0; e.scrollIntoView({ block: 'center' }); const c = L.clear(e, x); if (!c || c.sticky) continue; const b = c.box; if (b.width === 0 || b.top < 0 || b.bottom > innerHeight) continue;
                  const inside = b.left >= c.left && b.right <= c.right; if (!inside) continue; const gapOk = b.left >= c.left + 4 && b.right <= c.right - 4; const before = e.scrollLeft; if (document.activeElement) document.activeElement.blur(); x.focus({ preventScroll: true }); await L.frames(); const d = e.scrollLeft - before;
                  if (gapOk) { out.clearTested += 1; if (Math.abs(d) > 0.5) { out.moved += 1; if (out.examples.length < 4) out.examples.push({ pos, text: (x.innerText || x.getAttribute('aria-label') || '').trim().slice(0, 20), d: L.R(d) }); } } else { out.gapTested += 1; if (Math.abs(d) > 0.5) out.gapMoved += 1; } }
                e.scrollLeft = 0; return out; }, SAMP);
              res.rows.push({ path: j.path, w: j.w, ...info, ...g });
            }
          }
          if (res.rows.length % 25 === 0) console.log(`${Math.round((Date.now() - t0) / 1000)}s jobs left ${jobs.length} rows ${res.rows.length}`);
        } catch (e) { res.errors.push({ path: j.path, w: j.w, error: String(e).slice(0, 200) }); console.error('ERR', j.path, String(e).slice(0, 160)); try { if (ctx) await ctx.close(); } catch { /* none */ } ctx = null; page = null; }
      }
      if (ctx) await ctx.close();
    };
    await Promise.all(Array.from({ length: PAR }, work));
  } else if (mode === 'click') {
    const pages = [['/seasons/1911', 390], ['/clubs/footscray', 390], ['/advanced-search', 390], ['/aflw/seasons/2017', 390], ['/records/family', 390], ['/awards/rising-star/2013', 390], ['/players/jack-dyer-6244/matches', 834], ['/seasons', 390]];
    const { ctx, page } = await newPage('light', 390);
    for (const [p, w] of pages) {
      await load(page, p, w); const n = await tag(page); const cands = [];
      for (let i = 0; i < n; i += 1) { const info = await select(page, i); if (info.over < 2) continue; const links = await page.evaluate(() => { const e = document.querySelector('[data-f]'); return window.__f.focusables(e).filter((x) => x.tagName === 'A' && /^\//.test(x.getAttribute('href') || '') && !/^\/(search|admin|beta|api)/.test(x.getAttribute('href')) && true).map((x) => x.getAttribute('href')); }); const step = Math.max(1, Math.floor(links.length / 6)); for (let q = 0; q < links.length && q < 6 * step; q += step) cands.push({ i, href: links[q] }); if (cands.length >= PER * 4) break; }
      let done = 0; for (const c of cands) {
        if (done >= PER) break; const rec = { path: p, w, ...c };
        try {
          await load(page, p, w); await tag(page); await select(page, c.i);
          const pos = await page.evaluate((href) => { const e = document.querySelector('[data-f]'); const x = [...window.__f.focusables(e)].find((a) => a.getAttribute('href') === href); if (!x) return null; e.scrollIntoView({ block: 'center' }); for (const s of [0, 0.25, 0.5, 0.75, 1]) { e.scrollLeft = s * (e.scrollWidth - e.clientWidth); const g = window.__f.clear(e, x); const b = g.box; if (b.left >= g.left + 4 && b.right <= g.right - 4) { const mid = { x: b.left + b.width / 2, y: b.top + b.height / 2 }; const h = document.elementFromPoint(mid.x, mid.y); if (h && (x === h || x.contains(h))) return { ...mid, sl: e.scrollLeft, sy: scrollY, frac: s }; } } return null; }, c.href);
          if (pos) done += 1; if (!pos) { rec.skipped = 'link not cleanly visible at scroll 0 / mid / max'; res.rows.push(rec); continue; }
          await page.mouse.move(pos.x, pos.y); await page.mouse.down(); await frames2(page);
          const mid = await page.evaluate(() => { const e = document.querySelector('[data-f]'); return { sl: e.scrollLeft, sy: scrollY }; });
          rec.movedBeforeUp = Math.abs(mid.sl - pos.sl) > 0.5 || Math.abs(mid.sy - pos.sy) > 0.5;
          const nav = page.waitForURL((u) => u.pathname + u.search !== p, { timeout: 30000 }).then(() => true, () => false); await page.mouse.up(); rec.navigated = await nav; rec.finalUrl = new URL(page.url()).pathname + new URL(page.url()).search; rec.hrefMatches = rec.finalUrl === c.href || decodeURIComponent(rec.finalUrl) === decodeURIComponent(c.href) || rec.finalUrl.startsWith(c.href.split('#')[0].split('?')[0]);
        } catch (e) { rec.error = String(e).slice(0, 160); }
        res.rows.push(rec);
      }
    }
    await ctx.close();
  } else if (mode === 'framesat') {
    // cases [{path,w,scheme,kind,press: <n>|'firstfail', viewport?: bool}] : Tab from the region `press` times (or until the first press whose control is covered), then shoot.
    const cases = JSON.parse(fs.readFileSync(flag('--cases'), 'utf8')); fs.mkdirSync(SHOTS, { recursive: true });
    for (const c of cases) {
      const { ctx, page } = await newPage(c.scheme, c.w, !!initJs); await load(page, c.path, c.w); const n = await tag(page); let idx = -1;
      for (let i = 0; i < n; i += 1) { const info = await select(page, i); if (info.kind === c.kind && info.over >= 2) { idx = i; break; } }
      const rec = { path: c.path, w: c.w, scheme: c.scheme, kind: c.kind, want: c.press, viewport: !!c.viewport, found: idx >= 0, trail: [] }; if (idx < 0) { res.rows.push(rec); await ctx.close(); continue; }
      await select(page, idx); await page.evaluate(() => { const e = document.querySelector('[data-f]'); e.scrollLeft = 0; e.scrollIntoView({ block: 'start' }); window.scrollBy(0, -100); e.focus({ preventScroll: true }); }); await frames2(page);
      const stop = c.press === 'firstfail' ? 40 : Number(c.press); let k = 0;
      for (k = 1; k <= stop; k += 1) {
        if (flag('--suppress-fix')) await page.evaluate(() => document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
        await page.keyboard.press('Tab'); await frames2(page);
        const r = await page.evaluate(() => { const e = document.querySelector('[data-f]'); const a = document.activeElement; if (!a || a === e || !e.contains(a)) return { inside: false }; const b = a.getBoundingClientRect(); const bar = document.querySelector('nav.ds-sd-tabs,.ds-sd-tabs'); const bb = bar ? bar.getBoundingClientRect() : null; return { inside: true, why: window.__f.reach(e, a), text: (a.innerText || a.getAttribute('aria-label') || '').trim().slice(0, 30), sl: Math.round(e.scrollLeft), sy: Math.round(scrollY), top: Math.round(b.top), bottom: Math.round(b.bottom), barTop: bb ? Math.round(bb.top) : null, vh: innerHeight }; });
        rec.trail.push({ k, ...r }); if (!r.inside) break; if (c.press === 'firstfail' && r.why) break;
      }
      const last = rec.trail[rec.trail.length - 1] || {}; rec.pressed = k > stop ? stop : k; rec.text = last.text; rec.reach = last.why; rec.scrollLeft = last.sl; rec.scrollY = last.sy; rec.controlTop = last.top; rec.controlBottom = last.bottom; rec.barTop = last.barTop; rec.innerHeight = last.vh;
      const f = `${design}__${label}__${c.path.replace(/[^a-z0-9]+/gi, '_').slice(0, 50)}__${c.kind}__${c.w}__${c.scheme}__tab${rec.pressed}${c.viewport ? '__viewport' : ''}.png`;
      if (c.viewport) { await page.screenshot({ path: path.join(SHOTS, f) }); }
      else { const clip = await page.evaluate(async () => { const e = document.querySelector('[data-f]'); const act = document.activeElement; window.scrollBy(0, act.getBoundingClientRect().top - innerHeight / 2); await window.__f.frames(); const b = e.getBoundingClientRect(); const r = act.getBoundingClientRect(); const x = Math.max(0, b.left - 8); const y = Math.max(0, r.top - 150); return { x, y, width: Math.min(innerWidth - x, b.width + 16), height: Math.min(300, innerHeight - y) }; }); await page.screenshot({ path: path.join(SHOTS, f), clip }); }
      rec.shot = f; res.rows.push(rec); await ctx.close();
    }
  } else { // frames
    const cases = JSON.parse(fs.readFileSync(flag('--cases'), 'utf8')); fs.mkdirSync(SHOTS, { recursive: true });
    for (const c of cases) {
      let firstFail = null;
      for (const inj of [false, true]) {
        if (inj && !initJs) continue; const { ctx, page } = await newPage(c.scheme, c.w, inj); await load(page, c.path, c.w); const n = await tag(page); let idx = -1; for (let i = 0; i < n; i += 1) { const info = await select(page, i); if (info.kind === c.kind && info.over >= 2) { idx = i; break; } }
        const rec = { path: c.path, w: c.w, scheme: c.scheme, kind: c.kind, injected: inj, found: idx >= 0 }; if (idx < 0) { res.rows.push(rec); await ctx.close(); continue; }
        await select(page, idx); await page.evaluate(() => { const e = document.querySelector('[data-f]'); e.scrollLeft = 0; e.scrollIntoView({ block: 'start' }); window.scrollBy(0, -100); e.focus({ preventScroll: true }); }); await frames2(page);
        const limit = inj ? firstFail : 30; let k = 0; let shotDone = false;
        for (k = 1; k <= 40 && (limit === null || k <= limit); k += 1) { await page.keyboard.press('Tab'); await frames2(page); const r = await page.evaluate(() => { const e = document.querySelector('[data-f]'); const a = document.activeElement; if (!a || a === e || !e.contains(a)) return { inside: false }; return { inside: true, why: window.__f.reach(e, a), text: (a.innerText || a.getAttribute('aria-label') || '').trim().slice(0, 30), sl: Math.round(e.scrollLeft) }; }); if (!r.inside) break; if (!inj && r.why && firstFail === null) { firstFail = k; rec.failText = r.text; rec.why = r.why; }
          if (k === (inj ? firstFail : firstFail) && r.inside && firstFail !== null) { rec.pressed = k; rec.text = r.text; rec.reach = r.why; rec.scrollLeft = r.sl; const clip = await page.evaluate(async () => { const e = document.querySelector('[data-f]'); const act = document.activeElement; window.scrollBy(0, act.getBoundingClientRect().top - innerHeight / 2); await window.__f.frames(); const b = e.getBoundingClientRect(); const r = act.getBoundingClientRect(); const x = Math.max(0, b.left - 8); const y = Math.max(0, r.top - 150); return { x, y, width: Math.min(innerWidth - x, b.width + 16), height: Math.min(300, innerHeight - y) }; }); const f = `${design}__${label}__${c.path.replace(/[^a-z0-9]+/gi, '_').slice(0, 50)}__${c.kind}__${c.w}__${c.scheme}__tab${k}__${inj ? 'injected' : 'before'}.png`; await page.screenshot({ path: path.join(SHOTS, f), clip }); rec.shot = f; shotDone = true; break; } }
        if (!shotDone) rec.note = 'no failing Tab found'; res.rows.push(rec); await ctx.close();
      }
    }
  }
  await browser.close(); res.report = target.report(); res.seconds = Math.round((Date.now() - t0) / 1000);
  fs.writeFileSync(out, JSON.stringify(res), { mode: 0o600 });
  console.log('DONE', design, mode, label, 'rows', res.rows.length, 'errors', res.errors.length, 'console', res.console.length, 'logging', res.report.logging, 'refused', (res.report.refused || []).length, `${res.seconds}s`);
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
