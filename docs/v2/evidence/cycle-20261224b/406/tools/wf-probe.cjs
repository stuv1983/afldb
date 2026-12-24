// Stream 406 (cycle 24 Dec 2026 (b)), AFLDB-ISSUE-406: the checks the colour and focus-walk probes do not make, for one
// isolated loopback build: zoom and reflow, the sticky header while scrolled, sideways tables from the keyboard, the consent
// banner end to end, and the admin navigation at 390 px. Written for Playwright Firefox on Windows; runs with any engine.
// Zoom: the CSS viewport and device pixel ratio a 1280 px wide window has at 200 % (640 px, ratio 2) and 400 % (320 px,
// ratio 4). That is the layout page zoom produces; the browser's own zoom command is not driven.
// usage: node wf-probe.cjs <repo> <baseURL> <out.json> <shotsDir> <prefix> [--engine firefox] [--admin-dir <dir>] [--parts zoom,sticky,tables,consent,admin]
'use strict';
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const [repo, base, outFile, shots, prefix] = process.argv.slice(2);
const flag = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
if (!/^http:\/\/127\.0\.0\.1:38(2[5-9]|3\d)$/.test(base)) { console.error('refusing: base must be http://127.0.0.1:3825-3839'); process.exit(2); }
const engine = flag('--engine', 'firefox'); const ADMIN = flag('--admin-dir');
const PARTS = new Set(flag('--parts', 'zoom,sticky,tables,consent' + (ADMIN ? ',admin' : '')).split(','));
fs.mkdirSync(shots, { recursive: true });
const pw = createRequire(path.join(repo, 'package.json'))('@playwright/test');
function totp(secret) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = 0; let value = 0; const bytes = [];
  for (const c of secret.toUpperCase().replace(/[^A-Z2-7]/g, '')) { value = (value << 5) | A.indexOf(c); bits += 5; if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 0xff); bits -= 8; } }
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const d = crypto.createHmac('sha1', Buffer.from(bytes)).update(msg).digest(); const o = d[d.length - 1] & 0x0f;
  return String((d.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, '0');
}
const slug = (r) => r.replace(/\?.*$/, '').replace(/\W+/g, '-').replace(/^-|-$/g, '') || 'home';
(async () => {
  const browser = await pw[engine].launch();
  const out = { engine, version: browser.version(), platform: process.platform, base, at: new Date().toISOString(), zoom: [], sticky: [], tables: [], consent: [], admin: [], errors: [] };
  const open = async (w, h, { theme = 'light', consent = 'declined', dpr = 1, storageState } = {}) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, colorScheme: theme, storageState });
    if (consent === 'declined') await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]);
    await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* none */ } }, theme);
    return { ctx, p: await ctx.newPage() };
  };
  const go = async (p, r) => { const resp = await p.goto(base + r, { waitUntil: 'load', timeout: 60000 }); await p.waitForTimeout(600); return resp.status(); };
  const snap = (p, name) => p.screenshot({ path: path.join(shots, `${prefix}-${name}.png`), mask: [p.locator('.admin-nav-who'), p.locator('main p:has-text("Signed in as")'), p.locator('main td:has-text("@")')] });
  const ringOf = (p) => p.evaluate(() => { const a = document.activeElement; const s = getComputedStyle(a); const r = a.getBoundingClientRect(); return { el: `${a.tagName.toLowerCase()}.${a.classList[0] || ''}`, text: (a.innerText || a.getAttribute('aria-label') || '').trim().slice(0, 40), fv: a.matches(':focus-visible'), outline: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`, top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) }; });
  // data-dependent routes
  const { ctx: c0, p: p0 } = await open(1440, 900);
  const find = async (from, sel) => { await go(p0, from); return p0.locator(sel).first().getAttribute('href'); };
  const player = await find('/players', 'main a[href^="/players/"]:not([href^="/players/compare"])');
  const match = await find('/seasons/2025', 'main a[href^="/matches/"]');
  const record = await find('/records', 'main a[href^="/records/"]');
  await c0.close();
  const ROUTES = ['/', '/players', player, '/seasons/2026', '/seasons/2026/fixtures', '/clubs/footscray', match, '/draft', record, '/search?q=Marcus%20Bontempelli', '/coaches', '/admin/login'];
  out.routes = ROUTES;
  const guard = async (what, fn) => { try { await fn(); } catch (e) { out.errors.push(`${what}: ${String(e).slice(0, 200)}`); } };

  if (PARTS.has('zoom')) for (const [pct, w, h, dpr] of [[200, 640, 400, 2], [400, 320, 256, 4]]) for (const r of ROUTES) await guard(`zoom ${pct} ${r}`, async () => {
    const { ctx, p } = await open(w, h, { dpr });
    const status = await go(p, r);
    const m = await p.evaluate(() => {
      const de = document.documentElement; const W = de.clientWidth;
      const inScroller = (e) => { for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (/auto|scroll|hidden|clip/.test(s.overflowX)) return true; } return false; };
      const over = [...document.querySelectorAll('body *')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.right > W + 1 && getComputedStyle(e).position !== 'fixed' && !inScroller(e); }).slice(0, 4).map((e) => `${e.tagName.toLowerCase()}.${e.classList[0] || ''}`);
      let fixedH = 0; for (const e of document.querySelectorAll('body *')) { const s = getComputedStyle(e); if (s.position !== 'fixed' && s.position !== 'sticky') continue; if (s.position === 'sticky' && e.closest('table')) continue; const b = e.getBoundingClientRect(); if (b.width > W * 0.6 && b.height < innerHeight && b.top < innerHeight && b.bottom > 0 && s.visibility !== 'hidden') fixedH += b.height; }
      return { scrollW: de.scrollWidth, clientW: W, over, chromePx: Math.round(fixedH), innerH: innerHeight, dpr: devicePixelRatio };
    });
    out.zoom.push({ pct, route: r, status, ...m, pageScrollsSideways: m.scrollW > m.clientW + 1 });
    if (['/', '/players', match].includes(r)) await snap(p, `zoom${pct}-${r === match ? 'match' : slug(r)}`);
    await ctx.close();
  });

  if (PARTS.has('sticky')) for (const theme of ['light', 'dark']) for (const w of [390, 1440]) for (const r of ['/players', '/seasons/2026', match]) await guard(`sticky ${theme} ${w} ${r}`, async () => {
    const { ctx, p } = await open(w, 800, { theme });
    await go(p, r); await p.evaluate(() => window.scrollTo(0, 700)); await p.waitForTimeout(300);
    const m = await p.evaluate(() => {
      const x = innerWidth / 2; const bars = [];
      for (const y of [4, innerHeight - 4]) { for (let n = document.elementFromPoint(x, y); n; n = n.parentElement) { const s = getComputedStyle(n); if (s.position === 'fixed' || (s.position === 'sticky' && s.top !== 'auto')) { const b = n.getBoundingClientRect(); bars.push({ el: `${n.tagName.toLowerCase()}.${n.classList[0] || ''}`, pos: s.position, top: Math.round(b.top), bottom: Math.round(b.bottom), bg: s.backgroundColor }); break; } } }
      return { y: scrollY, bars };
    });
    out.sticky.push({ theme, width: w, route: r, ...m });
    if (r === '/players' || w === 390) await snap(p, `sticky-${w}-${theme}-${r === match ? 'match' : slug(r)}`);
    await ctx.close();
  });

  if (PARTS.has('tables')) for (const r of [player, '/seasons/2026', match, record, '/players']) await guard(`tables ${r}`, async () => {
    const { ctx, p } = await open(390, 800);
    await go(p, r);
    // a season's tables sit in collapsed round panels: open the first, and leave the closed ones out
    await p.evaluate(() => { const d = document.querySelector('main details:not([open])'); if (d && !document.querySelector('main details[open] table')) d.open = true; });
    const n = await p.evaluate(() => { let k = 0; for (const e of document.querySelectorAll('main *')) { const s = getComputedStyle(e); if (!e.closest('details:not([open])') && /auto|scroll/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 1 && e.querySelector('table')) { e.dataset.wfRegion = String(k); k += 1; } } return k; });
    let hit = null; let steps = 0;
    await p.mouse.move(1, 1);
    while (n && steps < 150 && !hit) { await p.keyboard.press('Tab'); steps += 1; hit = await p.evaluate(() => { const a = document.activeElement; const e = a.closest('[data-wf-region]'); return e ? { region: e.dataset.wfRegion, self: e === a, name: e.getAttribute('aria-label') || '', before: e.scrollLeft, max: e.scrollWidth - e.clientWidth } : null; }); }
    if (n && !hit) { // the first table is further than 150 stops: start from the control before it
      await p.evaluate(() => { const g = document.querySelector('[data-wf-region="0"]'); const all = [...document.querySelectorAll('a[href],button:not([disabled]),input,select,summary')].filter((e) => e.getClientRects().length && (g.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_PRECEDING)); all[all.length - 1].focus(); });
      await p.keyboard.press('Tab'); steps = -1; hit = await p.evaluate(() => { const a = document.activeElement; const e = a.closest('[data-wf-region]'); return e ? { region: e.dataset.wfRegion, self: e === a, name: e.getAttribute('aria-label') || '', before: e.scrollLeft, max: e.scrollWidth - e.clientWidth } : null; });
    }
    let after = null;
    if (hit) {
      for (let i = 0; i < 6; i += 1) await p.keyboard.press('ArrowRight');
      await p.waitForTimeout(700); after = await p.evaluate((id) => document.querySelector(`[data-wf-region="${id}"]`).scrollLeft, hit.region);
      await snap(p, `table-${r === player ? 'player' : r === match ? 'match' : slug(r)}`);
    }
    out.tables.push({ route: r, regions: n, tabSteps: steps, ...hit, after, scrolled: hit ? after > hit.before : null, focus: hit ? await ringOf(p) : null });
    await ctx.close();
  });

  if (PARTS.has('consent')) for (const [w, h, theme] of [[390, 800, 'light'], [390, 800, 'dark'], [320, 568, 'light'], [1440, 800, 'dark']]) await guard(`consent ${w} ${theme}`, async () => {
    const { ctx, p } = await open(w, h, { theme, consent: 'none' });
    await go(p, '/players'); await p.waitForSelector('.consent-banner', { timeout: 10000 });
    const box = await p.locator('.consent-banner').boundingBox(); await snap(p, `consent-${w}-${theme}`);
    const reached = []; let first = null;
    // backwards from the top of the page: the banner is the last thing in the document (a Tab first would send Shift+Tab out to the browser)
    await p.mouse.move(1, 1); for (let i = 0; i < 60 && reached.length < 3; i += 1) {
      await p.keyboard.press('Shift+Tab'); await p.waitForTimeout(60);
      if (await p.evaluate(() => !!document.activeElement.closest('.consent-banner'))) { first = first ?? i; const s = await ringOf(p); if (!reached.some((x) => x.text === s.text)) reached.push({ ...s, wholly: s.top >= 0 && s.bottom <= h && s.left >= 0 && s.right <= w }); } else if (reached.length) break;
    }
    await p.locator('.consent-banner button:has-text("Decline")').focus(); await p.keyboard.press('Enter');
    await p.waitForSelector('.consent-banner', { state: 'detached', timeout: 10000 }).catch(() => undefined);
    const gone = (await p.locator('.consent-banner').count()) === 0; const cookie = (await ctx.cookies()).find((c) => c.name === 'afldb_consent')?.value ?? null;
    await p.reload(); await p.waitForTimeout(500);
    out.consent.push({ width: w, height: h, theme, bannerPx: Math.round(box.height), share: Math.round(box.height / h * 100), firstStep: first, reached, declinedByKeyboard: gone, cookie, backAfterReload: (await p.locator('.consent-banner').count()) > 0 });
    await ctx.close();
  });

  if (PARTS.has('admin') && ADMIN) await guard('admin', async () => {
    const rd = (f) => fs.readFileSync(path.join(ADMIN, f), 'utf8').trim();
    const { ctx: c1, p: p1 } = await open(390, 800);
    await go(p1, '/admin/login'); await p1.fill('input[name=email]', rd('email')); await p1.fill('input[name=password]', rd('password')); await p1.fill('input[name=totp]', totp(rd('totp')));
    await p1.keyboard.press('Enter'); await p1.waitForURL((x) => !x.pathname.startsWith('/admin/login'), { timeout: 20000 });
    const storageState = await c1.storageState(); await c1.close();
    for (const [w, h, theme] of [[390, 800, 'light'], [390, 800, 'dark'], [320, 568, 'light']]) {
      const { ctx, p } = await open(w, h, { theme, storageState });
      await go(p, '/admin');
      const nav = () => p.evaluate(() => { const n = document.querySelector('.admin-nav'); const t = n.querySelector('.admin-nav-toggle'); const b = n.querySelector('.admin-nav-body'); const links = [...n.querySelectorAll('.admin-nav-group a')].filter((a) => a.getClientRects().length); const r = t.getBoundingClientRect(); return { expanded: t.getAttribute('aria-expanded'), label: t.getAttribute('aria-label') || t.innerText, controls: t.getAttribute('aria-controls'), toggle: [Math.round(r.width), Math.round(r.height)], bodyHidden: b ? b.hidden : null, linksShown: links.length, minLinkH: links.length ? Math.min(...links.map((a) => Math.round(a.getBoundingClientRect().height))) : null, outside: links.filter((a) => { const q = a.getBoundingClientRect(); return q.left < 0 || q.right > innerWidth; }).length, scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth, current: n.querySelector('[aria-current=page]')?.innerText ?? null }; });
      const rec = { width: w, theme, start: await nav() }; await snap(p, `admin-nav-${w}-${theme}-start`);
      // reach the toggle by Tab, press it twice
      let k = 0; for (; k < 60; k += 1) { await p.keyboard.press('Tab'); if (await p.evaluate(() => document.activeElement.classList.contains('admin-nav-toggle'))) break; }
      rec.toggleTabStep = k + 1; rec.toggleFocus = await ringOf(p);
      await p.keyboard.press('Enter'); await p.waitForTimeout(300); rec.afterOne = await nav(); await snap(p, `admin-nav-${w}-${theme}-toggled`);
      await p.keyboard.press('Enter'); await p.waitForTimeout(300); rec.afterTwo = await nav();
      // walk the open menu's links; none may be hidden behind chrome
      const open2 = rec.afterTwo.linksShown ? rec.afterTwo : rec.afterOne; if (!rec.afterTwo.linksShown) { await p.keyboard.press('Enter'); await p.waitForTimeout(300); }
      let seen = 0; let hidden = 0;
      for (let i = 0; i < open2.linksShown; i += 1) { await p.keyboard.press('Tab'); await p.waitForTimeout(60); const s = await p.evaluate(() => { const a = document.activeElement; if (!a.closest('.admin-nav-group')) return null; const b = a.getBoundingClientRect(); const e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return { vis: !!e && (a === e || a.contains(e) || e.contains(a)), fv: a.matches(':focus-visible') }; }); if (s) { seen += 1; if (!s.vis || !s.fv) hidden += 1; } }
      rec.walk = { links: open2.linksShown, focused: seen, notVisibleOrNoRing: hidden };
      if (theme === 'light') await snap(p, `admin-nav-${w}-${theme}-lastlink`);
      await p.keyboard.press('Enter'); await p.waitForTimeout(1500); rec.followed = new URL(p.url()).pathname;
      out.admin.push(rec); await ctx.close();
    }
  });
  await browser.close(); fs.mkdirSync(path.dirname(outFile), { recursive: true }); fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
  const side = out.zoom.filter((z) => z.pageScrollsSideways);
  console.log(`${prefix} ${engine} ${out.version} ${process.platform}: zoom ${out.zoom.length} sideways ${side.length} | sticky ${out.sticky.length} | tables ${out.tables.filter((t) => t.scrolled).length}/${out.tables.filter((t) => t.regions).length} scrolled | consent ${out.consent.filter((c) => c.declinedByKeyboard && !c.backAfterReload && c.reached.length === 3).length}/${out.consent.length} | admin ${out.admin.length} | errors ${out.errors.length}`);
  for (const e of out.errors) console.log('  ' + e);
})().catch((e) => { console.error(e); process.exit(1); });
