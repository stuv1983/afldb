// Stream O copy (port range 3660-3669 only changed) of the ISSUE-406 W-A11Y keyboard-focus / anchor / appearance probe. READ-ONLY page loads on a loopback build (ports 3890-3899), no logging /search path.
// usage: node a11y-probe.cjs <repo-with-playwright> <env-file> <port> <out.json> <label> [--widths 360,390] [--schemes light] [--routes a,b] [--steps 40] [--shots dir] [--mode tab|anchors|pointer|shots|pinned]
'use strict';
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto'); const { createRequire } = require('node:module');
const argv = process.argv.slice(2); const [repo, envFile, port, outFile, label] = argv; const flag = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
if (!/^366\d$/.test(String(port))) { console.error('REFUSE port (stream O 3660-3669)'); process.exit(4); }
const url = `http://127.0.0.1:${port}`;
const rq = createRequire(path.join(repo, 'package.json'));
const widths = flag('--widths', '360,390,430,768,1024,1440').split(',').map(Number);
const schemes = flag('--schemes', 'light').split(',');
const STEPS = Number(flag('--steps', '40')); const MODE = flag('--mode', 'tab'); const SHOTS = flag('--shots'); const PAR = Number(flag('--par', '3'));
const engine = flag('--engine', 'chromium'); const KEYMOD = flag('--key-mod', ''); const FOCUSWALK = flag('--focus-walk', '') === '1'; // WebKit (Safari default skips links on Tab): step by element.focus() in document order instead // WebKit: 'Alt' makes Tab include links (Safari's Option+Tab)
const env = {}; for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) { const t = line.trim(); if (!t || t[0] === '#' || !t.includes('=')) continue; const i = t.indexOf('='); let v = t.slice(i + 1).trim(); if (/^["'].*["']$/.test(v)) v = v.slice(1, -1); env[t.slice(0, i).trim()] = v; }
const beta = (() => { const claim = { v: 1, kind: 'beta', sub: 'probe', exp: Math.floor(Date.now() / 1000) + 6 * 3600, epoch: Number(env.AFLDB_BETA_EPOCH || 1) }; const p = Buffer.from(JSON.stringify(claim)); return `${p.toString('base64url')}.${crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(p).digest('base64url')}`; })();

const ROUTES = [
  { name: 'home', path: '/' }, { name: 'players', path: '/players' }, { name: 'player', path: '/players/bailey-banfield-938' },
  { name: 'clubs', path: '/clubs' }, { name: 'club', path: '/clubs/western-bulldogs' }, { name: 'season', path: '/seasons/2019' },
  { name: 'match', path: '@match' }, { name: 'search', path: '/search' }, { name: 'matchsearch', path: '/match-search' },
  { name: 'draft', path: '/draft' }, { name: 'records', path: '/records' }, { name: 'recordcat', path: '/records/first-kick-goal' }, { name: 'hof', path: '/hall-of-fame' },
  { name: 'grid', path: '/grid-solver' }, { name: 'aflw', path: '/aflw' }, { name: 'aflwseason', path: '/aflw/seasons/2017' }, { name: 'notfound', path: '/no-such-page-406' },
];
const EXTRA = [{ name: 'coaches', path: '/coaches' }, { name: 'cxl', path: '/clubs/western-bulldogs' }, { name: 'searchq', path: '/search?q=Marcus+Bontempelli' }, { name: 'searchq2', path: "/search?q=paddy+o'brien" }];
const only = flag('--routes'); const routes = only ? [...ROUTES, ...EXTRA].filter((r) => only.split(',').includes(r.name)) : ROUTES;

// In-page library (stringified into the page).
function LIB() {
  const R = (n) => Math.round(n * 10) / 10;
  const isChrome = (e) => { if (/^(TD|TH)$/.test(e.tagName)) return false; const s = getComputedStyle(e); if (s.position !== 'fixed' && s.position !== 'sticky') return false; if (s.visibility === 'hidden' || s.display === 'none') return false; const r = e.getBoundingClientRect(); return r.width >= innerWidth * 0.5 && r.height > 8 && r.height <= innerHeight * 0.4 && r.bottom > 0 && r.top < innerHeight; };
  const chromes = () => { const out = []; for (const e of document.querySelectorAll('body *')) { if (isChrome(e)) { const r = e.getBoundingClientRect(); if (!out.some((o) => o.el.contains(e))) out.push({ el: e, name: `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}`, r }); } } return out.map((o) => ({ name: o.name, top: R(o.r.top), bottom: R(o.r.bottom), pos: getComputedStyle(o.el).position })); };
  const overlap = (a, b) => { const w = Math.min(a.right, innerWidth, b.right || innerWidth) - Math.max(a.left, 0); const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); return w > 0 && h > 0 ? (w * h) / (a.width * a.height) : 0; };
  const state = () => {
    const a = document.activeElement; if (!a || a === document.body || a === document.documentElement) return { none: true };
    const rects = a.getClientRects(); const r = rects.length ? rects[0] : a.getBoundingClientRect(); if (!r.width || !r.height) return { none: true, hidden: true };
    const cell = a.closest('th,td'); let vis = 0; let off = 0; let cov = 0; const by = {}; const N = 6; const M = 4;
    for (let i = 0; i < N; i += 1) for (let j = 0; j < M; j += 1) {
      const x = r.left + ((i + 0.5) / N) * r.width; const y = r.top + ((j + 0.5) / M) * r.height;
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) { off += 1; continue; }
      const h = document.elementFromPoint(x, y);
      if (h && (a === h || a.contains(h) || h.contains(a) || (cell && h.closest('th,td') === cell))) { vis += 1; continue; }
      cov += 1; let n = h; let name = h ? `${h.tagName.toLowerCase()}.${String(h.className).split(' ')[0]}` : 'nothing';
      for (; n && n !== document.documentElement; n = n.parentElement) { const p = getComputedStyle(n).position; if (p === 'fixed' || p === 'sticky') { name = `${n.tagName.toLowerCase()}.${String(n.className).split(' ')[0]}(${p})`; break; } }
      by[name] = (by[name] || 0) + 1;
    }
    const tot = N * M; const topBy = Object.entries(by).sort((p, q) => q[1] - p[1])[0];
    return { tag: a.tagName.toLowerCase(), text: (a.innerText || a.getAttribute('aria-label') || a.id || '').trim().slice(0, 28), top: R(r.top), bottom: R(r.bottom), left: R(r.left), visFrac: R(vis / tot * 100) / 100, covFrac: R(cov / tot * 100) / 100, offFrac: R(off / tot * 100) / 100, by: topBy ? topBy[0] : '', y: R(scrollY) };
  };
  const frames = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(res, 40))));
  return { state, chromes, frames, R };
}
const LIBSRC = `window.__a = (${LIB.toString()})(); 0`;

(async () => {
  const { chromium, firefox, webkit } = rq('@playwright/test'); const eng = { chromium, firefox, webkit }[engine];
  const browser = await eng.launch(); const out = { label, engine, reduced: flag('--reduced') === '1', version: browser.version(), url, mode: MODE, at: new Date().toISOString(), rows: [], errors: [] };
  const mkCtx = async (w, scheme, extra = {}) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, colorScheme: scheme, deviceScaleFactor: 1, ...(flag('--reduced') === '1' ? { reducedMotion: 'reduce' } : {}), ...extra });
    await ctx.addCookies([{ name: 'afldb_beta', value: beta, url }, { name: 'afldb_consent', value: 'declined', url }]);
    if (flag('--nojs') === '1') await ctx.route(/\/_next\/static\/chunks\/.*\.js/, (r) => r.abort());
    await ctx.addInitScript((s) => { try { localStorage.setItem('afldb-theme', s); } catch { /* none */ } }, scheme);
    // Stream O: --inject-css <file> is a CONTROL experiment only (e.g. remove the root scroll-padding to prove the probe sees cover).
    if (flag('--inject-css')) { const css = fs.readFileSync(flag('--inject-css'), 'utf8'); await ctx.addInitScript({ content: `document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.setAttribute('data-o-inject', ''); s.textContent = ${JSON.stringify(css)}; document.head.appendChild(s); });` }); }
    return ctx;
  };
  const goto = async (page, p) => { const resp = await page.goto(url + p, { waitUntil: 'load' }); await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => { out.idleTimeouts = (out.idleTimeouts || 0) + 1; }); await page.evaluate(LIBSRC); await page.evaluate(() => document.fonts.ready.then(() => true)); await page.waitForTimeout(700); return resp; };
  // discover a match page from the 2019 season page
  const disc = await (async () => { const ctx = await mkCtx(1024, 'light'); const page = await ctx.newPage(); await page.goto(url + '/seasons/2019', { waitUntil: 'networkidle' }); const m = await page.evaluate(() => { const a = [...document.querySelectorAll('a[href^="/matches/"]')][0]; return a ? a.getAttribute('href') : null; }); await ctx.close(); return m; })();
  for (const r of routes) if (r.path === '@match') r.path = disc || '/matches/1';
  out.match = disc;
  const jobs = []; for (const scheme of schemes) for (const w of widths) for (const r of routes) jobs.push({ scheme, w, r });
  const t0 = Date.now();
  const work = async () => {
    for (let j = jobs.shift(); j; j = jobs.shift()) {
      let ctx; try {
        ctx = await mkCtx(j.w, j.scheme, MODE === 'pointer' ? { hasTouch: true, isMobile: j.w <= 768 } : {}); const page = await ctx.newPage(); page.setDefaultNavigationTimeout(120000);
        const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));
        const resp = await goto(page, j.r.path); const row = { route: j.r.name, path: j.r.path, w: j.w, scheme: j.scheme, status: resp ? resp.status() : 0 };
        row.docH = await page.evaluate(() => document.documentElement.scrollHeight); row.chromes0 = await page.evaluate(() => window.__a.chromes());
        if (MODE === 'tab') {
          const pass = async (key, name) => {
            await page.evaluate(() => { window.scrollTo(0, 0); if (document.activeElement) document.activeElement.blur(); });
            const rec = { steps: 0, full: 0, partial: 0, offscreen: 0, moves: 0, bad: [] }; let prevY = 0; let first = null; const seen = new Set();
            for (let k = 0; k < STEPS; k += 1) {
              if (key === 'Shift+Tab' && k === 0) { await page.evaluate(() => { const t = [...document.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]')].filter((x) => !x.disabled && x.tabIndex >= 0 && x.getClientRects().length && !x.closest('[hidden]')); const l = t[t.length - 1]; if (l) l.focus(); }); } else if (FOCUSWALK) await page.evaluate((rev) => { const t = [...document.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]')].filter((x) => !x.disabled && x.tabIndex >= 0 && x.getClientRects().length && !x.closest('[hidden]') && getComputedStyle(x).visibility !== 'hidden'); if (!t.length) return; const i = t.indexOf(document.activeElement); const n = rev ? (i <= 0 ? t.length - 1 : i - 1) : (i + 1) % t.length; t[n].focus(); }, key === 'Shift+Tab'); else await page.keyboard.press(KEYMOD ? `${KEYMOD}+${key}` : key);
              await page.evaluate(() => window.__a.frames()); const s = await page.evaluate(() => window.__a.state());
              if (s.none) { if (k === 0) continue; break; }
              const id = `${s.tag}|${s.text}|${s.left}`; if (first === null) first = id; else if (id === first && k > 2) break; seen.add(id);
              rec.steps += 1; if (Math.abs(s.y - prevY) > 0.5) rec.moves += 1; prevY = s.y;
              const full = s.visFrac === 0 && s.offFrac < 1; const part = !full && s.covFrac > 0; const offs = s.offFrac > 0;
              if (full) rec.full += 1; else if (part) rec.partial += 1; if (offs) rec.offscreen += 1; if (/header|tab-bar|tabs|more/i.test(s.by) && (full || part)) rec.chrome = (rec.chrome || 0) + 1; if (/^(td|th)\b/i.test(s.by) && (full || part)) rec.pin = (rec.pin || 0) + 1;
              if ((full || part || offs) && rec.bad.length < 4) rec.bad.push({ k, tag: s.tag, text: s.text, top: s.top, bottom: s.bottom, vis: s.visFrac, cov: s.covFrac, off: s.offFrac, by: s.by });
            }
            row[name] = rec;
          };
          await pass('Tab', 'fwd'); await goto(page, j.r.path); await pass('Shift+Tab', 'rev');
        } else if (MODE === 'anchors') {
          const info = await page.evaluate(() => { const hs = [...document.querySelectorAll('main a[href^="#"], a.skip-link')].map((a) => a.getAttribute('href')).filter((h) => h && h.length > 1); return [...new Set(hs)].slice(0, 4); });
          row.anchors = [];
          const ids = await page.evaluate(() => { const a = [...document.querySelectorAll('.anchor[id], details.table-details[id]')].slice(0, 3).map((e) => `${e.id}|${e.className || e.tagName}`); const p = [...document.querySelectorAll('main [id]')].filter((e) => !e.matches('.anchor, details.table-details') && /^H[1-6]$/.test(e.tagName)).slice(0, 1).map((e) => `${e.id}|plain-${e.tagName}`); return [...a, ...p]; });
          row.hashes = [];
          for (const it of ids) { const [id, kind] = it.split('|'); await page.goto(`${url}${j.r.path}#${encodeURIComponent(id)}`, { waitUntil: 'networkidle' }); await page.waitForTimeout(600); row.hashes.push(await page.evaluate(([id, kind]) => { const t = document.getElementById(id); const r = t ? t.getBoundingClientRect() : null; return { h: '#' + id, kind, targetTop: r ? Math.round(r.top * 10) / 10 : null, y: Math.round(scrollY * 10) / 10 }; }, [id, kind])); }
          for (const h of info) {
            await goto(page, j.r.path);
            if (h === '#main') { await page.evaluate(() => { document.querySelector('a.skip-link, a[href="#main"]').focus(); }); await page.keyboard.press('Enter'); } else { await page.evaluate((h) => { const a = [...document.querySelectorAll('a')].find((x) => x.getAttribute('href') === h); a && a.click(); }, h); }
            await page.waitForTimeout(500);
            row.anchors.push(await page.evaluate((h) => { const t = document.getElementById(decodeURIComponent(h.slice(1))); const r = t ? t.getBoundingClientRect() : null; const ae = document.activeElement; return { h, targetTop: r ? Math.round(r.top * 10) / 10 : null, y: Math.round(scrollY * 10) / 10, activeIsTarget: !!t && (ae === t), activeTag: ae ? ae.tagName.toLowerCase() : '' }; }, h));
          }
        } else if (MODE === 'pointer') {
          // wheel + touch scroll deltas, click on a button must not move the page
          row.reduced = await page.evaluate(() => ({ sb: getComputedStyle(document.documentElement).scrollBehavior, sp: getComputedStyle(document.documentElement).scrollPaddingTop + '/' + getComputedStyle(document.documentElement).scrollPaddingBottom }));
          await page.mouse.move(j.w / 2, 400); await page.mouse.wheel(0, 300); await page.waitForTimeout(250); row.wheelY = await page.evaluate(() => Math.round(scrollY));
          const cdp = await ctx.newCDPSession(page); await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(150);
          const tx = Math.round(j.w / 2); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: tx, y: 600 }] });
          for (let y = 590; y >= 300; y -= 10) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: tx, y }] }); await page.waitForTimeout(8); }
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(900); row.touchY = await page.evaluate(() => Math.round(scrollY));
          await page.evaluate(() => window.scrollTo(0, 200)); await page.waitForTimeout(100);
          const btn = await page.evaluate(() => { const b = [...document.querySelectorAll('main button, main summary')].find((x) => { const r = x.getBoundingClientRect(); return r.top > 120 && r.bottom < innerHeight - 80 && r.width > 10; }); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
          if (btn) { const before = await page.evaluate(() => Math.round(scrollY * 10) / 10); await page.mouse.click(btn.x, btn.y); await page.waitForTimeout(300); row.clickDelta = (await page.evaluate(() => Math.round(scrollY * 10) / 10)) - before; } else row.clickDelta = null;
        } else if (MODE === 'nested') {
          const walk = async (label, n) => { const rec = { label, steps: 0, full: 0, partial: 0, winMoved: 0, bad: [] }; const y0 = await page.evaluate(() => Math.round(scrollY * 10) / 10); for (let k = 0; k < n; k += 1) { await page.keyboard.press('Tab'); await page.evaluate(() => window.__a.frames()); const s = await page.evaluate(() => window.__a.state()); if (s.none) break; rec.steps += 1; const full = s.visFrac === 0 && s.offFrac < 1; const part = !full && s.covFrac > 0; if (full) rec.full += 1; else if (part) rec.partial += 1; if (Math.abs(s.y - y0) > 0.5) rec.winMoved += 1; if ((full || part) && rec.bad.length < 3) rec.bad.push({ k, text: s.text, by: s.by, top: s.top, bottom: s.bottom }); } return rec; };
          row.nested = [];
          const exp = await page.evaluate(() => { const b = document.querySelector('.table-expand-toggle'); if (!b) return false; b.scrollIntoView({ block: 'center' }); b.focus(); return true; });
          if (exp) { await page.keyboard.press('Enter'); await page.waitForTimeout(400); row.nested.push(await walk('expanded-table', 20)); await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
          await goto(page, j.r.path);
          const more = await page.evaluate(() => { const b = [...document.querySelectorAll('nav button, [role=navigation] button, button')].find((x) => /more/i.test(x.innerText || x.getAttribute('aria-label') || '') && x.hasAttribute('aria-expanded') && x.getClientRects().length); if (!b) return false; b.focus(); return true; });
          if (more) { await page.keyboard.press('Enter'); await page.waitForTimeout(400); row.nested.push(await walk('nav-sheet', 14)); }
          row.hasExpand = exp; row.hasMore = more;
        } else if (MODE === 'pinned') {
          const regs = await page.evaluate(() => { const rs = [...document.querySelectorAll('main *')].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowX) && e.clientWidth >= 40 && e.querySelector('table') && e.getClientRects().length && e.scrollWidth - e.clientWidth > 2); rs.forEach((e, i) => { e.dataset.pr = String(i); }); return rs.length; });
          row.regions = [];
          for (let i = 0; i < Math.min(regs, 3); i += 1) {
            const info = await page.evaluate((i) => { const e = document.querySelector(`[data-pr="${i}"]`); const f = [...e.querySelectorAll('a[href],button,input,select,summary')].filter((x) => x.tabIndex >= 0 && x.getClientRects().length); const t = e.querySelector('table'); const pins = [...t.querySelectorAll('tbody tr:first-child > *')].filter((c) => getComputedStyle(c).position === 'sticky').length; e.scrollLeft = 0; e.scrollIntoView({ block: 'center' }); if (f[0]) f[0].focus({ preventScroll: true }); return { n: f.length, over: e.scrollWidth - e.clientWidth, pins }; }, i);
            const rec = { i, ...info, steps: 0, full: 0, partial: 0, xMoves: 0, yMoves: 0, bad: [] }; let px = 0; let py = await page.evaluate(() => scrollY);
            for (let k = 0; k < 70 && k < info.n + 2; k += 1) {
              await page.keyboard.press('Tab'); await page.evaluate(() => window.__a.frames());
              const s = await page.evaluate((i) => { const st = window.__a.state(); const e = document.querySelector(`[data-pr="${i}"]`); st.inRegion = !st.none && e.contains(document.activeElement); st.sx = e.scrollLeft; return st; }, i);
              if (s.none || !s.inRegion) break; rec.steps += 1; if (Math.abs(s.sx - px) > 0.5) rec.xMoves += 1; px = s.sx; if (Math.abs(s.y - py) > 0.5) rec.yMoves += 1; py = s.y;
              const full = s.visFrac === 0 && s.offFrac < 1; const part = !full && s.covFrac > 0.0; if (full) rec.full += 1; else if (part) rec.partial += 1; if ((full || part) && rec.bad.length < 3) rec.bad.push({ k, text: s.text, by: s.by, vis: s.visFrac });
            }
            row.regions.push(rec);
          }
        } else if (MODE === 'frames') {
          const ref = flag('--ref') ? JSON.parse(fs.readFileSync(flag('--ref'), 'utf8')).rows : null; row.frames = [];
          for (const key of ['Tab', 'Shift+Tab']) {
            if (key === 'Shift+Tab') await goto(page, j.r.path);
            await page.evaluate(() => { window.scrollTo(0, 0); if (document.activeElement) document.activeElement.blur(); });
            const refRow = ref && ref.find((q) => q.route === j.r.name && q.w === j.w && q.scheme === j.scheme); const refK = refRow && (refRow.frames.find((f) => f.key === key) || {}).k;
            let hitK = -1;
            for (let k = 0; k < 45; k += 1) {
              if (key === 'Shift+Tab' && k === 0) { await page.evaluate(() => { const t = [...document.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]')].filter((x) => !x.disabled && x.tabIndex >= 0 && x.getClientRects().length && !x.closest('[hidden]')); const l = t[t.length - 1]; if (l) l.focus(); }); } else await page.keyboard.press(key);
              await page.evaluate(() => window.__a.frames()); const s = await page.evaluate(() => window.__a.state()); if (s.none) continue;
              const bad = (s.visFrac === 0 && s.offFrac < 1) || s.covFrac > 0.2; const want = refK != null ? k === refK : (bad && /header|tab/.test(s.by));
              if (want) { hitK = k; if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); fs.writeFileSync(path.join(SHOTS, `${label}-${j.r.name}-${j.w}-${key === 'Tab' ? 'fwd' : 'rev'}.png`), await page.screenshot({ animations: 'disabled' })); } row.frames.push({ key, k, text: s.text, top: s.top, bottom: s.bottom, vis: s.visFrac, cov: s.covFrac, by: s.by }); break; }
            }
            if (hitK < 0) row.frames.push({ key, k: null });
          }
        } else if (MODE === 'shots') {
          if (flag('--mask') === '1') await page.addStyleTag({ content: 'input::placeholder,textarea::placeholder{color:transparent !important} *{caret-color:transparent !important}' });
          await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(250);
          const buf = await page.screenshot({ fullPage: false, animations: 'disabled' }); row.sha = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
          if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); fs.writeFileSync(path.join(SHOTS, `${label}-${j.r.name}-${j.w}-${j.scheme}.png`), buf); }
        }
        row.errs = errs.length; out.rows.push(row);
        if (out.rows.length % 20 === 0) console.log(`${Math.round((Date.now() - t0) / 1000)}s rows ${out.rows.length} left ${jobs.length}`);
      } catch (e) { out.errors.push({ route: j.r.name, w: j.w, scheme: j.scheme, error: String(e).slice(0, 160) }); }
      finally { if (ctx) await ctx.close().catch(() => {}); }
    }
  };
  await Promise.all(Array.from({ length: PAR }, work)); await browser.close();
  fs.writeFileSync(outFile, JSON.stringify(out)); console.log(`done rows ${out.rows.length} errors ${out.errors.length} in ${Math.round((Date.now() - t0) / 1000)}s`);
})().catch((e) => { console.error(e); process.exit(1); });
