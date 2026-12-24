// Stream A (cycle 23 Dec 2026 b; reused in c24 with the port range 3825-3839), AFLDB-ISSUE-406: keyboard-focus walk over public (and admin) routes of an isolated
// loopback build. Method follows the ISSUE-406 probes of earlier runs (o-probe.cjs: 6x4 elementFromPoint grid on the
// focused box, centre check), plus the focus-ring edges (4 px past the box, the global :focus-visible ring) and the
// clip of the focused control by its own horizontally scrolling table region (the G-2 / sideways-table mechanism).
//
// usage: node a-probe.cjs <repo-with-playwright> <baseURL> <out.json> <label> --engine chromium|firefox|webkit
//        [--widths 390,1440] [--height 800] [--steps 60] [--routes /,/players,...] [--dirs fwd,rev]
//        [--admin-dir <dir with email,password,totp>] [--shots <dir>] [--consent declined|none] [--theme light|dark]
//        [--focus-walk 1]   (WebKit: step by element.focus() in tab order, Safari's default Tab skips links)
// The base URL must be loopback (127.0.0.1 / localhost): an isolated build, a tunnel to one, never DEV or production.
'use strict';
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const argv = process.argv.slice(2); const [repo, base, outFile, label] = argv;
const flag = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const u = new URL(base);
if (!['127.0.0.1', 'localhost'].includes(u.hostname) || !/^38(2[5-9]|3\d)$/.test(u.port)) { console.error('REFUSE: loopback port 3825-3839 only'); process.exit(4); }
const rq = createRequire(path.join(repo, 'package.json'));
const engine = flag('--engine', 'chromium'); const widths = flag('--widths', '390,1440').split(',').map(Number);
const HEIGHT = Number(flag('--height', '800')); const STEPS = Number(flag('--steps', '60'));
const DIRS = flag('--dirs', 'fwd,rev').split(','); const SHOTS = flag('--shots'); const ADMIN = flag('--admin-dir');
const CONSENT = flag('--consent', 'declined'); const THEME = flag('--theme', 'light'); const FOCUSWALK = flag('--focus-walk', '') === '1';
let routes = flag('--routes', '/,/players,/seasons/2026,/clubs/footscray').split(',');

function LIB() {
  const R = (n) => Math.round(n * 10) / 10;
  const nm = (e) => (e ? `${e.tagName.toLowerCase()}${e.classList && e.classList[0] ? `.${e.classList[0]}` : ''}` : 'nothing');
  const RING = 4;
  // the page chrome (or pinned cell) an element sits in: the nearest fixed/sticky ancestor
  const chromeOf = (h) => {
    for (let n = h; n && n !== document.documentElement; n = n.parentElement) {
      const p = getComputedStyle(n).position;
      if (p === 'fixed' || p === 'sticky') return { el: n, name: `${nm(n)}(${p})`, cell: n.matches('td,th') };
    }
    return null;
  };
  // the chrome the focused element itself sits in: a fixed ancestor, or a sticky one stuck on the block axis. A cell pinned
  // only sideways (`left: 0`, the /players name column) moves with the page, so its links are counted as content
  // (review RA-03, amendment A4; earlier probe versions dropped them from the summary)
  const ownChromeOf = (a) => {
    for (let n = a; n && n !== document.documentElement; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.position === 'fixed') return { el: n, name: `${nm(n)}(fixed)` };
      if (s.position === 'sticky' && (s.top !== 'auto' || s.bottom !== 'auto')) return { el: n, name: `${nm(n)}(sticky)` };
    }
    return null;
  };
  // the z-index of the nearest positioned ancestor with one (0 for ordinary in-flow content): an element painted above a
  // bar is not covered by it, although elementFromPoint at its (non-hit-testable) focus ring returns the bar
  const zOf = (el) => {
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
      const s = getComputedStyle(n); const z = parseInt(s.zIndex, 10);
      if (s.position !== 'static' && !Number.isNaN(z)) return z;
    }
    return 0;
  };
  const scrollRegionOf = (a) => {
    for (let n = a.parentElement; n && n !== document.body; n = n.parentElement) {
      const s = getComputedStyle(n);
      if ((s.overflowX === 'auto' || s.overflowX === 'scroll') && n.scrollWidth > n.clientWidth + 1) return n;
    }
    return null;
  };
  const state = () => {
    const a = document.activeElement;
    if (!a || a === document.body || a === document.documentElement) return { none: true };
    const rects = a.getClientRects(); const r = rects.length ? rects[0] : a.getBoundingClientRect();
    if (!r.width || !r.height) return { none: true, hidden: true };
    const cell = a.closest('th,td');
    const mine = (h) => h && (a === h || a.contains(h) || h.contains(a) || (cell && h.closest('th,td') === cell));
    const region = scrollRegionOf(a);
    const rv = region ? region.getBoundingClientRect() : null;
    const clipBox = rv ? { left: rv.left + region.clientLeft, right: rv.left + region.clientLeft + region.clientWidth } : null;
    let vis = 0; let off = 0; let chrome = 0; let pin = 0; let clip = 0; let other = 0; const by = {};
    const N = 6; const M = 4;
    for (let i = 0; i < N; i += 1) for (let j = 0; j < M; j += 1) {
      const x = r.left + ((i + 0.5) / N) * r.width; const y = r.top + ((j + 0.5) / M) * r.height;
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) { off += 1; continue; }
      if (clipBox && (x < clipBox.left || x > clipBox.right)) { clip += 1; continue; }
      const h = document.elementFromPoint(x, y);
      if (mine(h)) { vis += 1; continue; }
      const c = chromeOf(h);
      if (c && c.cell && region && region.contains(c.el)) { pin += 1; by.pin = (by.pin || 0) + 1; continue; }
      if (c) { chrome += 1; by[c.name] = (by[c.name] || 0) + 1; continue; }
      other += 1; by[nm(h)] = (by[nm(h)] || 0) + 1;
    }
    // focus-ring edge probes (1 px inside the ring's outer edge), at 3 x positions, inside the viewport only
    let ringChrome = 0; const ringBy = {};
    for (const fx of [0.25, 0.5, 0.75]) {
      const x = r.left + fx * r.width;
      for (const y of [r.top - RING + 1, r.bottom + RING - 1]) {
        if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
        const h = document.elementFromPoint(x, y); if (!h || mine(h)) continue;
        const c = chromeOf(h); if (!c || (c.cell && region && region.contains(c.el))) continue;
        if (c.el.contains(a)) continue;
        if (zOf(a) > zOf(c.el)) continue;
        ringChrome += 1; ringBy[c.name] = (ringBy[c.name] || 0) + 1;
      }
    }
    const cx = r.left + r.width / 2; const cy = r.top + r.height / 2;
    const inView = cx >= 0 && cy >= 0 && cx < innerWidth && cy < innerHeight && !(clipBox && (cx < clipBox.left || cx > clipBox.right));
    const ch = inView ? document.elementFromPoint(cx, cy) : null;
    const centre = !inView ? 'offscreen' : (mine(ch) ? 'visible' : `covered:${nm(ch)}`);
    const tot = N * M; const own = ownChromeOf(a);
    return {
      tag: a.tagName.toLowerCase(), text: (a.innerText || a.getAttribute('aria-label') || a.id || '').trim().replace(/\s+/g, ' ').slice(0, 40),
      top: R(r.top), bottom: R(r.bottom), left: R(r.left), right: R(r.right), y: R(scrollY),
      vis: R(vis / tot * 100) / 100, chrome, pin, clip, off, other, ringChrome, by, ringBy, centre,
      inChrome: own ? own.name : '', inSideCell: !!(chromeOf(a) && !own), inRegion: !!region, regionName: region ? nm(region) : '', inCell: !!cell,
    };
  };
  const frames = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(res, 80))));
  return { state, frames };
}
const LIBSRC = `window.__a = (${LIB.toString()})(); 0`;

function totp(secret) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, '');
  const bytes = []; let bits = 0; let value = 0;
  for (const c of clean) { value = (value << 5) | A.indexOf(c); bits += 5; if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 0xff); bits -= 8; } }
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const d = crypto.createHmac('sha1', Buffer.from(bytes)).update(msg).digest(); const o = d[d.length - 1] & 0x0f;
  return String((d.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, '0');
}

(async () => {
  const pw = rq('@playwright/test'); const eng = pw[engine];
  const browser = await eng.launch();
  const out = { label, engine, version: browser.version(), probe: 'a4-sidecell', base, at: new Date().toISOString(), theme: THEME, consent: CONSENT, rows: [], summary: [], errors: [] };
  const ctxOpts = (w) => ({ viewport: { width: w, height: HEIGHT }, colorScheme: THEME, deviceScaleFactor: 1 });
  let storage;
  if (ADMIN) {
    const ctx = await browser.newContext(ctxOpts(1440));
    if (CONSENT === 'declined') await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]);
    const p = await ctx.newPage();
    await p.goto(`${base}/admin/login`);
    await p.fill('input[name=email]', fs.readFileSync(path.join(ADMIN, 'email'), 'utf8').trim());
    await p.fill('input[name=password]', fs.readFileSync(path.join(ADMIN, 'password'), 'utf8').trim());
    await p.fill('input[name=totp]', totp(fs.readFileSync(path.join(ADMIN, 'totp'), 'utf8').trim()));
    await p.click('button[type=submit]');
    await p.waitForURL((x) => !x.pathname.startsWith('/admin/login'), { timeout: 20000 }).catch(() => undefined);
    out.adminLanded = p.url().replace(base, '');
    if (out.adminLanded.startsWith('/admin/login')) throw new Error('admin sign-in failed');
    storage = await ctx.storageState(); await ctx.close();
  }
  // discover data-dependent routes: '@player', '@match', '@records'
  {
    const ctx = await browser.newContext(ctxOpts(1440)); const p = await ctx.newPage();
    const find = async (from, sel) => { await p.goto(`${base}${from}`); return p.locator(sel).first().getAttribute('href'); };
    const resolved = [];
    for (const r of routes) {
      if (r === '@player') resolved.push(await find('/players', 'main a[href^="/players/"]:not([href^="/players/compare"])'));
      else if (r === '@match') resolved.push(await find('/seasons/2025', 'main a[href^="/matches/"]'));
      else if (r === '@records') resolved.push(await find('/records', 'main a[href^="/records/"]'));
      else resolved.push(r);
    }
    routes = resolved; out.routes = routes; await ctx.close();
  }
  for (const w of widths) {
    const ctx = await browser.newContext({ ...ctxOpts(w), storageState: storage });
    if (CONSENT === 'declined' && !storage) await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]);
    await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* none */ } }, THEME);
    const page = await ctx.newPage();
    for (const route of routes) for (const dir of DIRS) {
      const key = { route, width: w, dir };
      try {
        const resp = await page.goto(`${base}${route}`, { waitUntil: 'load', timeout: 60000 });
        await page.waitForTimeout(700); await page.evaluate(LIBSRC);
        const design = await page.evaluate(() => document.querySelector('[data-site-design]')?.getAttribute('data-site-design') ?? 'classic');
        key.design = design; key.status = resp ? resp.status() : 0;
        await page.mouse.move(1, 1); await page.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); window.scrollTo(0, 0); });
        let focusables = null;
        if (FOCUSWALK) focusables = await page.evaluate(() => [...document.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"]),summary')].filter((e) => e.getClientRects().length).length);
        const seen = new Set(); let counted = 0;
        for (let k = 0; k < STEPS; k += 1) {
          if (FOCUSWALK) {
            await page.evaluate(({ k, dir }) => {
              const all = [...document.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"]),summary')].filter((e) => e.getClientRects().length && e.tabIndex >= 0);
              const el = dir === 'fwd' ? all[k] : all[all.length - 1 - k]; if (el) el.focus({ focusVisible: true });
            }, { k, dir });
          } else {
            await page.keyboard.press(dir === 'fwd' ? 'Tab' : 'Shift+Tab');
          }
          await page.evaluate(() => window.__a.frames());
          const s = await page.evaluate(() => window.__a.state());
          if (s.none) continue;
          const sig = `${s.tag}|${s.text}|${s.left}|${s.top}|${s.y}`;
          if (seen.has(sig) && k > 3) break; seen.add(sig);
          counted += 1;
          const row = { ...key, step: k, ...s };
          row.covered = s.vis === 0 && s.off < 24;
          row.partChrome = s.chrome > 0 || s.ringChrome > 0;
          row.partClip = s.clip > 0;
          out.rows.push(row);
          if (SHOTS && (row.partChrome || row.partClip || row.covered) && !s.inChrome) {
            fs.mkdirSync(SHOTS, { recursive: true });
            await page.screenshot({ path: path.join(SHOTS, `${label}-${route.replace(/\W+/g, '_')}-${w}-${dir}-k${k}.png`) });
          }
        }
        if (focusables !== null) key.focusables = focusables;
        key.steps = counted;
      } catch (e) { out.errors.push({ ...key, error: String(e).slice(0, 300) }); }
      const rs = out.rows.filter((r) => r.route === route && r.width === w && r.dir === dir);
      const content = rs.filter((r) => !r.inChrome);
      out.summary.push({
        ...key, steps: rs.length,
        covered: content.filter((r) => r.covered).length,
        partChrome: content.filter((r) => r.partChrome).length,
        partClip: content.filter((r) => r.partClip && r.inCell).length,
        partClipOther: content.filter((r) => r.partClip && !r.inCell).length,
        centreOff: content.filter((r) => r.centre === 'offscreen').length,
        chromeBy: content.filter((r) => r.partChrome).map((r) => Object.keys({ ...r.by, ...r.ringBy }).filter((n) => /\((fixed|sticky)\)/.test(n)).join('+')),
      });
    }
    await ctx.close();
  }
  await browser.close();
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
  const t = (k) => out.summary.reduce((s, r) => s + r[k], 0);
  console.log(`${label} ${engine} ${out.version}: steps ${t('steps')} covered ${t('covered')} partChrome ${t('partChrome')} partClip ${t('partClip')} centreOff ${t('centreOff')} errors ${out.errors.length}`);
})().catch((e) => { console.error(e); process.exit(1); });
