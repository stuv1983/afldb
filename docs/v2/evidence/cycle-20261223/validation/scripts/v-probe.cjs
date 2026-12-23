// Stream V (cycle 23 Dec 2026): copy of stream O's o-probe.cjs with the port range set to V's (3670-3679) and a
// generic 'walk' mode (forward and reverse Tab walk on --routes, signed out, or signed in with --admin-dir). Origin: Stream O (cycle 23 Dec 2026; copied from Stream F's f-probe.cjs, port range changed) keyboard-focus probe for ISSUE-407, ISSUE-420 (B3-001/B3-002) and ISSUE-406 admin.
// Loopback builds on streamanator ONLY (ports 3630-3639), private cluster DB. Adapted from the ISSUE-406 W-A11Y probe
// (docs/v2/evidence/issue-404-406-20261220/validation/tools/val-probe.cjs): same coverage grid, plus an explicit
// elementFromPoint at the focus-rect centre, and listbox/menu state per step.
// usage: node f-probe.cjs <repo-with-playwright> <port> <out.json> <label> --mode search|menus|trail|admin
//        [--widths 390,1440] [--engine chromium|firefox] [--steps 30] [--shots dir] [--term "Marcus Bontempelli"]
//        [--admin-dir <dir holding email, password, totp 0600 files>]
'use strict';
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto'); const { createRequire } = require('node:module');
const argv = process.argv.slice(2); const [repo, port, outFile, label] = argv;
const flag = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
if (!/^367\d$/.test(String(port))) { console.error('REFUSE port (stream V range 3670-3679)'); process.exit(4); }
const url = `http://127.0.0.1:${port}`;
const rq = createRequire(path.join(repo, 'package.json'));
const widths = flag('--widths', '390,1440').split(',').map(Number);
const STEPS = Number(flag('--steps', '30')); const MODE = flag('--mode', 'search'); const SHOTS = flag('--shots');
const SHOTK = (flag('--shot-steps', '') || '').split(',').filter(Boolean).map(Number);
const SHOTT = (flag('--shot-texts', '') || '').split(',').filter(Boolean);
const TOGGLES = (flag('--toggles', '') || '').split(',').filter(Boolean);
const KEYMOD = flag('--key-mod', ''); const FOCUSWALK = flag('--focus-walk', '') === '1'; // WebKit (Safari default skips links on Tab): step by element.focus() in document order instead // WebKit: 'Alt' makes Tab include links (Safari's Option+Tab)
const engine = flag('--engine', 'chromium'); const TERM = flag('--term', 'Marcus Bontempelli'); const TYPE = flag('--type', 'Bontemp');

function LIB() {
  const R = (n) => Math.round(n * 10) / 10;
  const nm = (e) => (e ? `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}` : 'nothing');
  const listboxOf = (e) => (e && e.closest ? e.closest('[role=listbox]') : null);
  const state = () => {
    const a = document.activeElement; if (!a || a === document.body || a === document.documentElement) return { none: true };
    const rects = a.getClientRects(); const r = rects.length ? rects[0] : a.getBoundingClientRect(); if (!r.width || !r.height) return { none: true, hidden: true };
    const cell = a.closest('th,td'); let vis = 0; let off = 0; let cov = 0; let byListbox = 0; const by = {}; const N = 6; const M = 4;
    const mine = (h) => h && (a === h || a.contains(h) || h.contains(a) || (cell && h.closest('th,td') === cell));
    for (let i = 0; i < N; i += 1) for (let j = 0; j < M; j += 1) {
      const x = r.left + ((i + 0.5) / N) * r.width; const y = r.top + ((j + 0.5) / M) * r.height;
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) { off += 1; continue; }
      const h = document.elementFromPoint(x, y);
      if (mine(h)) { vis += 1; continue; }
      cov += 1; if (listboxOf(h)) byListbox += 1;
      let n = h; let name = nm(h);
      for (; n && n !== document.documentElement; n = n.parentElement) { const p = getComputedStyle(n).position; if (p === 'fixed' || p === 'sticky') { name = `${nm(n)}(${p})`; break; } }
      if (listboxOf(h)) name = 'listbox';
      by[name] = (by[name] || 0) + 1;
    }
    // The brief's check: elementFromPoint at the centre of the focus rect.
    const cx = r.left + r.width / 2; const cy = r.top + r.height / 2;
    const inView = cx >= 0 && cy >= 0 && cx < innerWidth && cy < innerHeight;
    const ch = inView ? document.elementFromPoint(cx, cy) : null;
    const centre = !inView ? 'offscreen' : (mine(ch) ? 'visible' : (listboxOf(ch) ? 'listbox' : `covered:${nm(ch)}`));
    const tot = N * M; const topBy = Object.entries(by).sort((p, q) => q[1] - p[1])[0];
    const lbs = [...document.querySelectorAll('[role=listbox]')].filter((l) => l.getClientRects().length);
    return {
      tag: a.tagName.toLowerCase(), role: a.getAttribute('role') || '', text: (a.innerText || a.getAttribute('aria-label') || a.id || a.value || '').trim().slice(0, 30),
      top: R(r.top), bottom: R(r.bottom), left: R(r.left), visFrac: R(vis / tot * 100) / 100, covFrac: R(cov / tot * 100) / 100,
      offFrac: R(off / tot * 100) / 100, byListbox, by: topBy ? topBy[0] : '', centre, y: R(scrollY), listboxOpen: lbs.length,
    };
  };
  const listbox = () => {
    const input = document.querySelector('input[role=combobox]');
    const lbs = [...document.querySelectorAll('[role=listbox]')].filter((l) => l.getClientRects().length);
    return { open: lbs.length, expanded: input ? input.getAttribute('aria-expanded') : null, activedescendant: input ? input.getAttribute('aria-activedescendant') : null, value: input ? input.value : null, focused: document.activeElement === input, options: lbs[0] ? lbs[0].querySelectorAll('[role=option]').length : 0 };
  };
  const frames = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(res, 60))));
  return { state, listbox, frames, R };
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
  const { chromium, firefox, webkit } = rq('@playwright/test'); const eng = { chromium, firefox, webkit }[engine];
  // Scrollbar mode needs real (non-overlay) scrollbars to press: Playwright's headless Chromium passes --hide-scrollbars,
  // and Firefox on GTK defaults to overlay scrollbars.
  const browser = await eng.launch(MODE === 'scrollbar' ? (engine === 'firefox' ? { firefoxUserPrefs: { 'ui.useOverlayScrollbars': 0, 'widget.gtk.overlay-scrollbars.enabled': false } } : { ignoreDefaultArgs: ['--hide-scrollbars'] }) : {});
  const out = { label, engine, version: browser.version(), url, mode: MODE, at: new Date().toISOString(), rows: [], errors: [] };
  let storageState;
  const PREVIEW = flag('--preview');
  if (MODE === 'admin' || PREVIEW || (MODE === 'walk' && flag('--admin-dir'))) {
    const dir = flag('--admin-dir'); const email = fs.readFileSync(path.join(dir, 'email'), 'utf8').trim();
    const password = fs.readFileSync(path.join(dir, 'password'), 'utf8').trim(); const secret = fs.readFileSync(path.join(dir, 'totp'), 'utf8').trim();
    // A TOTP code is accepted once per 30 s step (RFC 6238 replay rule): wait for a step no earlier run has used.
    // Concurrent runs claim a step each with an exclusive create, so no two logins share a code.
    const claims = path.join(dir, 'steps'); fs.mkdirSync(claims, { recursive: true, mode: 0o700 });
    let step = Math.floor(Date.now() / 30000) + 1;
    for (;; step += 1) { try { fs.closeSync(fs.openSync(path.join(claims, String(step)), 'wx', 0o600)); break; } catch (e) { if (e.code !== 'EEXIST') throw e; } }
    const wait = step * 30000 + 1500 - Date.now(); if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }); await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url }]); const page = await ctx.newPage();
    await page.goto(`${url}/admin/login`, { waitUntil: 'load' });
    await page.fill('input[name=email]', email); await page.fill('input[name=password]', password); await page.fill('input[name=totp]', totp(secret));
    await Promise.all([page.waitForURL((u) => !/\/admin\/login/.test(String(u)), { timeout: 30000 }), page.locator('form button[type=submit]').first().click()]);
    out.login = page.url().replace(url, '');
    if (PREVIEW) {
      // AFLDB-ISSUE-388 preview: the signed-in admin starts a Draft Mode preview of PREVIEW (loopback HTTP is allowed).
      await page.goto(`${url}/admin/settings`, { waitUntil: 'load' });
      await page.locator(`[data-preview-start="${PREVIEW}"]`).click();
      await page.waitForTimeout(2500);
      await page.goto(`${url}/`, { waitUntil: 'load' });
      out.preview = await page.evaluate(() => { const r = document.querySelector('.site-design.ds-root, [data-site-design]'); return { banner: !!document.querySelector('.preview-banner'), root: r ? (r.getAttribute('data-site-design') || r.className).slice(0, 60) : null }; });
    }
    storageState = await ctx.storageState(); await ctx.close();
  }
  // As the ISSUE-406 probe: the consent banner is declined up front (it is a fixed bottom bar until answered).
  const consent = [{ name: 'afldb_consent', value: 'declined', url }];
  // --inject-css <file>: an EXPERIMENT only -- adds a candidate stylesheet to every page to test a proposed CSS fix
  // without a rebuild. Results so produced are labelled by the run name; they are not a measurement of shipped code.
  const INJECT = flag('--inject-css') ? fs.readFileSync(flag('--inject-css'), 'utf8') : null;
  const mkCtx = async (w) => { const c = await browser.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: 1, ...(storageState ? { storageState } : {}) }); await c.addCookies(consent);
    if (INJECT) await c.addInitScript({ content: `document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.setAttribute('data-f-inject', ''); s.textContent = ${JSON.stringify(INJECT)}; document.head.appendChild(s); });` });
    return c; };
  const goto = async (page, p) => { const resp = await page.goto(url + p, { waitUntil: 'load' }); await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => { out.idleTimeouts = (out.idleTimeouts || 0) + 1; }); await page.evaluate(LIBSRC); await page.evaluate(() => document.fonts.ready.then(() => true)); await page.waitForTimeout(900); return resp; };
  const settle = (page) => page.evaluate(() => window.__a.frames());
  const shot = async (page, name) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); fs.writeFileSync(path.join(SHOTS, `${label}-${name}.png`), await page.screenshot({ animations: 'disabled' })); };
  const focusables = () => [...document.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]')].filter((x) => !x.disabled && x.tabIndex >= 0 && x.getClientRects().length && !x.closest('[hidden]') && getComputedStyle(x).visibility !== 'hidden');

  // A forward or reverse Tab walk; every step records the coverage verdict.
  const walk = async (page, key, name, p, w) => {
    await page.evaluate(() => { window.scrollTo(0, 0); if (document.activeElement) document.activeElement.blur(); });
    const rec = { steps: 0, full: 0, partial: 0, centreCovered: 0, listboxCovered: 0, listboxOpenSteps: 0, bad: [] };
    if (MODE === 'admin') rec.current = await page.evaluate(() => {
      const a = document.querySelector('.admin-nav a[aria-current="page"]'); const rail = document.querySelector('.admin-nav'); if (!a || !rail) return null;
      const r = a.getBoundingClientRect(); const rr = rail.getBoundingClientRect(); const rcs = getComputedStyle(rail); const clips = rcs.overflowX !== 'visible';
      const padLeft = rr.left + (parseFloat(rcs.borderLeftWidth) || 0);
      return { text: a.innerText.trim().slice(0, 24), linkLeft: Math.round(r.left * 10) / 10, railPadLeft: Math.round(padLeft * 10) / 10, clips, accentClipped: clips && r.left < padLeft - 0.5, shadow: getComputedStyle(a).boxShadow.slice(0, 60), textLeft: Math.round((r.left + parseFloat(getComputedStyle(a).paddingLeft)) * 10) / 10 };
    }); let first = null; let shotDone = false; const textShots = new Set();
    for (let k = 0; k < STEPS; k += 1) {
      if (key === 'Shift+Tab' && k === 0) { await page.evaluate(`(${focusables.toString()})().slice(-1)[0]?.focus()`); } else if (FOCUSWALK) await page.evaluate((rev) => { const t = [...document.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]')].filter((x) => !x.disabled && x.tabIndex >= 0 && x.getClientRects().length && !x.closest('[hidden]') && getComputedStyle(x).visibility !== 'hidden'); if (!t.length) return; const i = t.indexOf(document.activeElement); const n = rev ? (i <= 0 ? t.length - 1 : i - 1) : (i + 1) % t.length; t[n].focus(); }, key === 'Shift+Tab'); else await page.keyboard.press(KEYMOD ? `${KEYMOD}+${key}` : key);
      await settle(page); const s = await page.evaluate(() => window.__a.state());
      if (s.none) { if (k === 0) continue; break; }
      const id = `${s.tag}|${s.text}|${s.left}`; if (first === null) first = id; else if (id === first && k > 2) break;
      rec.steps += 1; if (s.listboxOpen) rec.listboxOpenSteps += 1;
      const full = s.visFrac === 0 && s.offFrac < 1; const part = !full && s.covFrac > 0;
      if (full) rec.full += 1; else if (part) rec.partial += 1;
      if (s.centre !== 'visible' && s.centre !== 'offscreen') rec.centreCovered += 1;
      if (s.byListbox > 0) rec.listboxCovered += 1;
      if (MODE === 'admin' && (s.centre === 'offscreen' || s.covFrac > 0) && await page.evaluate(() => !!(document.activeElement && document.activeElement.closest('.admin-nav')))) {
        if (s.centre === 'offscreen') rec.railOff = (rec.railOff || 0) + 1;
        if (s.covFrac > 0) { rec.railCovered = (rec.railCovered || 0) + 1; if (s.visFrac === 0 && s.offFrac < 1) rec.railFull = (rec.railFull || 0) + 1; }
      }
      if (MODE === 'admin') {
        // Review R2-D1: which sides of the focused rail control's focus ring (outline + offset) are clipped, by the rail's
        // padding box when the rail clips (overflow not visible) or by the viewport, in px. The rail element itself excluded.
        const rg = await page.evaluate(() => {
          const el = document.activeElement; const rail = el && el.closest && el.closest('.admin-nav'); if (!rail || el === rail) return null;
          const cs = getComputedStyle(el); const ow = cs.outlineStyle === 'none' ? 0 : parseFloat(cs.outlineWidth) || 0; const oo = parseFloat(cs.outlineOffset) || 0; const d = ow > 0 ? ow + oo : 0;
          const r = el.getBoundingClientRect(); const ring = { l: r.left - d, r: r.right + d, t: r.top - d, b: r.bottom + d };
          const rr = rail.getBoundingClientRect(); const rcs = getComputedStyle(rail); const clips = rcs.overflowX !== 'visible' || rcs.overflowY !== 'visible';
          let box = { l: 0, r: innerWidth, t: 0, b: innerHeight };
          if (clips) { const bl = parseFloat(rcs.borderLeftWidth) || 0, bt = parseFloat(rcs.borderTopWidth) || 0; box = { l: Math.max(box.l, rr.left + bl), r: Math.min(box.r, rr.left + bl + rail.clientWidth), t: Math.max(box.t, rr.top + bt), b: Math.min(box.b, rr.top + bt + rail.clientHeight) }; }
          const c = { L: Math.max(0, Math.round((box.l - ring.l) * 10) / 10), R: Math.max(0, Math.round((ring.r - box.r) * 10) / 10), T: Math.max(0, Math.round((box.t - ring.t) * 10) / 10), B: Math.max(0, Math.round((ring.b - box.b) * 10) / 10) };
          return { text: (el.innerText || el.getAttribute('aria-label') || '').trim().split('\n')[0].slice(0, 24), ring: d, clips, ...c };
        });
        if (rg) {
          rec.ringSteps = (rec.ringSteps || 0) + 1; if (rg.ring > 0) rec.ringShown = (rec.ringShown || 0) + 1;
          for (const k of ['L', 'R', 'T', 'B']) if (rg[k] > 0) { rec['ring' + k] = (rec['ring' + k] || 0) + 1; rec['ring' + k + 'max'] = Math.max(rec['ring' + k + 'max'] || 0, rg[k]); const key = 'ring' + k + 'Texts'; (rec[key] = rec[key] || []).length < 6 && !rec[key].includes(rg.text) && rec[key].push(rg.text); }
        }
        // Partial clipping of a focused rail control (its border box outside the rail's scrollport or the viewport), in px.
        const g = await page.evaluate(() => {
          const el = document.activeElement; const rail = el && el.closest && el.closest('.admin-nav'); if (!rail) return null;
          const r = el.getBoundingClientRect(); const rr = rail.getBoundingClientRect();
          const top = Math.max(rr.top + rail.clientTop, 0); const bottom = Math.min(rr.top + rail.clientTop + rail.clientHeight, innerHeight);
          return { text: (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 30), elTop: Math.round(r.top), elBottom: Math.round(r.bottom), railTop: Math.round(rr.top), railBottom: Math.round(rr.bottom), clipTop: Math.max(0, Math.round(top - r.top)), clipBottom: Math.max(0, Math.round(r.bottom - bottom)), scrollTop: Math.round(rail.scrollTop), scrollMax: rail.scrollHeight - rail.clientHeight, inner: innerHeight };
        });
        if (g && (g.clipTop > 0 || g.clipBottom > 0)) { rec.railClip = (rec.railClip || 0) + 1; rec.railClipMax = Math.max(rec.railClipMax || 0, g.clipTop, g.clipBottom); (rec.railClipTexts = rec.railClipTexts || []).length < 8 && rec.railClipTexts.push(`${g.text}:${g.clipTop}/${g.clipBottom}px el ${g.elTop}-${g.elBottom} rail ${g.railTop}-${g.railBottom} st ${g.scrollTop}/${g.scrollMax}`); }
        if (g && SHOTT.includes(s.text)) (rec.geo = rec.geo || {})[s.text] = g;
      }
      if (s.centre === 'offscreen') { rec.offCentre = (rec.offCentre || 0) + 1; (rec.offTexts = rec.offTexts || []).length < 12 && rec.offTexts.push(`${s.text}@${s.left},${s.top}`); }
      if ((full || part || s.centre !== 'visible') && rec.bad.length < 6) rec.bad.push({ k, tag: s.tag, text: s.text, top: s.top, vis: s.visFrac, cov: s.covFrac, by: s.by, centre: s.centre });
      if (flag('--geo-bad', '') && (full || part)) {
        const gb = await page.evaluate(() => { const el = document.activeElement; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { tag: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 60), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), scrollY: Math.round(scrollY), docH: document.documentElement.scrollHeight, inner: innerHeight, spt: getComputedStyle(document.documentElement).scrollPaddingTop, overflow: `${cs.overflowX}/${cs.overflowY}`, header: Math.round(document.querySelector('.site-header').getBoundingClientRect().bottom) }; });
        (rec.geoBad = rec.geoBad || []).push({ k, ...gb }); await shot(page, `${p.replace(/[^a-z0-9]+/gi, '_')}-${w}-${name}-badk${k}`);
      }
      if (SHOTK.includes(k)) await shot(page, `${p.replace(/[^a-z0-9]+/gi, '_')}-${w}-${name}-k${k}`);
      if (SHOTT.includes(s.text) && !textShots.has(s.text)) { textShots.add(s.text); await shot(page, `${p.replace(/[^a-z0-9]+/gi, '_')}-${w}-${name}-${s.text.replace(/[^a-z0-9]+/gi, '_')}`); }
      if ((s.byListbox > 0 || full) && !shotDone) { shotDone = true; await shot(page, `${p.replace(/[^a-z0-9]+/gi, '_')}-${w}-${name}-covered`); }
    }
    return rec;
  };

  const t0 = Date.now();
  for (const w of widths) {
    if (MODE === 'search') {
      const p = `/search?q=${encodeURIComponent(TERM)}`;
      let ctx = await mkCtx(w); let page = await ctx.newPage(); page.setDefaultNavigationTimeout(120000);
      const row = { w, path: p };
      try {
        await goto(page, p); row.onLoad = await page.evaluate(() => window.__a.listbox()); await shot(page, `search-${w}-onload`);
        row.fwd = await walk(page, 'Tab', 'fwd', p, w);
        await goto(page, p); row.rev = await walk(page, 'Shift+Tab', 'rev', p, w);
        // Typing scenario: the reader types, the list opens, then Tab moves on.
        await goto(page, p); const input = page.locator('main input[role=combobox], input[role=combobox]').first();
        await input.click(); await input.fill(''); await input.pressSequentially(TYPE, { delay: 40 });
        await page.waitForSelector('[role=listbox]', { state: 'visible', timeout: 6000 }).catch(() => {});
        row.typed = await page.evaluate(() => window.__a.listbox()); await shot(page, `search-${w}-typed-open`);
        await page.keyboard.press('Tab'); await settle(page);
        row.afterTab = { ...(await page.evaluate(() => window.__a.listbox())), focus: await page.evaluate(() => window.__a.state()) }; await shot(page, `search-${w}-typed-tab`);
        // A second Tab leaves the box (the first lands on the box's own Search button).
        await page.keyboard.press('Tab'); await settle(page);
        row.afterTab2 = { ...(await page.evaluate(() => window.__a.listbox())), focus: await page.evaluate(() => window.__a.state()) }; await shot(page, `search-${w}-typed-tab2`);
        // Arrow keys, aria-activedescendant, Escape (closes, keeps the text), Down reopens, Enter chooses.
        await input.focus(); await input.fill(''); await input.pressSequentially(TYPE, { delay: 40 });
        await page.waitForSelector('[role=listbox]', { state: 'visible', timeout: 6000 }).catch(() => {});
        await page.keyboard.press('ArrowDown'); await settle(page); row.down1 = await page.evaluate(() => window.__a.listbox());
        await page.keyboard.press('ArrowDown'); await settle(page); row.down2 = await page.evaluate(() => window.__a.listbox());
        await page.keyboard.press('Escape'); await settle(page); row.escape = await page.evaluate(() => window.__a.listbox());
        await page.keyboard.press('ArrowDown'); await settle(page); row.reopen = await page.evaluate(() => window.__a.listbox());
        const before = page.url();
        await page.keyboard.press('Enter'); await page.waitForURL((u) => String(u) !== before, { timeout: 15000 }).catch(() => {});
        row.enterTo = page.url().replace(url, '');
        // Pointer: a click on the first suggestion still navigates (no blur-before-click loss).
        await goto(page, p); await input.click(); await input.fill(''); await input.pressSequentially(TYPE, { delay: 40 });
        await page.waitForSelector('[role=listbox] [role=option]', { state: 'visible', timeout: 6000 }).catch(() => {});
        const optText = await page.locator('[role=listbox] [role=option]').first().innerText().catch(() => null);
        const before2 = page.url();
        await page.locator('[role=listbox] [role=option]').first().click({ timeout: 5000 }).catch((e) => { row.clickError = String(e).slice(0, 100); });
        await page.waitForURL((u) => String(u) !== before2, { timeout: 15000 }).catch(() => {});
        row.click = { option: optText ? optText.replace(/\s+/g, ' ').slice(0, 60) : null, to: page.url().replace(url, '') };
      } catch (e) { out.errors.push({ w, error: String(e).slice(0, 200) }); }
      out.rows.push(row); await ctx.close();
    } else if (MODE === 'menus') {
      for (const route of (flag('--routes', '/,/players')).split(',')) {
        const ctx = await mkCtx(w); const page = await ctx.newPage(); page.setDefaultNavigationTimeout(120000);
        try {
          await goto(page, route);
          const toggles = await page.evaluate(() => [...document.querySelectorAll('[data-ds-toggle]')].filter((b) => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden').map((b) => b.getAttribute('data-ds-toggle')));
          for (const t of toggles) {
            const row = { w, route, toggle: t };
            const panelState = () => page.evaluate((t) => { const b = document.querySelector(`[data-ds-toggle="${t}"]`); const id = b.getAttribute('aria-controls'); const panel = id ? document.getElementById(id) : null; return { expanded: b.getAttribute('aria-expanded'), panelVisible: !!(panel && !panel.hidden && panel.getClientRects().length), focusInside: !!(panel && panel.contains(document.activeElement)), activeIsToggle: document.activeElement === b }; }, t);
            // Forward: open from the keyboard, Tab until focus leaves toggle + panel.
            await goto(page, route); await page.focus(`[data-ds-toggle="${t}"]`); await page.keyboard.press('Enter'); await settle(page);
            row.opened = await panelState(); await shot(page, `menu-${t}-${w}${route.replace(/\//g, '_')}-open`);
            let k = 0; let left = null;
            for (; k < 60; k += 1) {
              await page.keyboard.press('Tab'); await settle(page);
              const s = await page.evaluate((t) => { const b = document.querySelector(`[data-ds-toggle="${t}"]`); const panel = document.getElementById(b.getAttribute('aria-controls')); const a = document.activeElement; return { outside: !(panel && panel.contains(a)) && a !== b }; }, t);
              if (s.outside) { left = { k, ...(await panelState()), focus: await page.evaluate(() => window.__a.state()) }; break; }
            }
            row.tabOut = left; await shot(page, `menu-${t}-${w}${route.replace(/\//g, '_')}-tabout`);
            // Shift+Tab from inside back to the toggle keeps it open.
            await goto(page, route); await page.focus(`[data-ds-toggle="${t}"]`); await page.keyboard.press('Enter'); await settle(page);
            const st0 = await panelState(); if (!st0.focusInside) { await page.keyboard.press('Tab'); await settle(page); }
            await page.keyboard.press('Shift+Tab'); await settle(page); row.shiftBack = await panelState();
            // Reverse out: Shift+Tab on past the toggle into the page (the path to content behind a fixed panel).
            let rk = 0; row.revOut = null;
            for (; rk < 12; rk += 1) {
              await page.keyboard.press('Shift+Tab'); await settle(page);
              const o = await page.evaluate((t) => { const b = document.querySelector(`[data-ds-toggle="${t}"]`); const panel = document.getElementById(b.getAttribute('aria-controls')); const a = document.activeElement; return !(panel && panel.contains(a)) && a !== b && a !== document.body; }, t);
              if (o) { row.revOut = { k: rk, ...(await panelState()), focus: await page.evaluate(() => window.__a.state()) }; await shot(page, `menu-${t}-${w}${route.replace(/\//g, '_')}-revout`); break; }
            }
            // Escape closes and returns focus to the toggle.
            await page.focus(`[data-ds-toggle="${t}"]`); if ((await panelState()).expanded !== 'true') { await page.keyboard.press('Enter'); await settle(page); }
            await page.keyboard.press('Escape'); await settle(page); row.escape = await panelState();
            // Outside press closes.
            await page.focus(`[data-ds-toggle="${t}"]`); await page.keyboard.press('Enter'); await settle(page);
            const pt = await page.evaluate((t) => { const b = document.querySelector(`[data-ds-toggle="${t}"]`); const panel = document.getElementById(b.getAttribute('aria-controls')); for (const y of [innerHeight * 0.5, innerHeight * 0.3, innerHeight * 0.7, 20]) for (const x of [innerWidth * 0.5, 10, innerWidth - 10]) { const h = document.elementFromPoint(x, y); if (h && !(panel && panel.contains(h)) && !b.contains(h) && !h.closest('a,button,input,select,textarea,summary,label')) return { x, y }; } return null; }, t);
            if (pt) { await page.mouse.click(pt.x, pt.y); await settle(page); row.outsidePress = await panelState(); } else row.outsidePress = 'no-point';
            out.rows.push(row);
          }
          if (toggles.length === 0) out.rows.push({ w, route, toggle: null });
        } catch (e) { out.errors.push({ w, route, error: String(e).slice(0, 200) }); }
        await ctx.close();
      }
    } else if (MODE === 'menuclick') {
      // CAND-M review RF C-1: open a design menu with the pointer, then press a link laid out BELOW the open panel with a
      // human-length press (down, 120ms, up) or a touch tap, and record whether the navigation to that link happened.
      for (const route of (flag('--routes', '/')).split(',')) {
        for (const input of (flag('--inputs', 'mouse,touch')).split(',')) {
          const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: 1, hasTouch: input === 'touch', ...(storageState ? { storageState } : {}) }); await ctx.addCookies(consent);
          const page = await ctx.newPage(); page.setDefaultNavigationTimeout(120000);
          try {
            await goto(page, route);
            const toggles = await page.evaluate(() => [...document.querySelectorAll('[data-ds-toggle]')].filter((b) => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden').map((b) => b.getAttribute('data-ds-toggle')));
            for (const t of toggles) {
              if (TOGGLES.length && !TOGGLES.includes(t)) continue;
              await goto(page, route);
              const tb = await page.locator(`[data-ds-toggle="${t}"]`).boundingBox();
              if (input === 'touch') await page.touchscreen.tap(tb.x + tb.width / 2, tb.y + tb.height / 2); else await page.mouse.click(tb.x + tb.width / 2, tb.y + tb.height / 2);
              await settle(page);
              const target = await page.evaluate((t) => {
                const b = document.querySelector(`[data-ds-toggle="${t}"]`); const panel = document.getElementById(b.getAttribute('aria-controls'));
                if (!panel || !panel.getClientRects().length) return { error: 'panel not open' };
                const pb = panel.getBoundingClientRect();
                for (const a of document.querySelectorAll('a[href^="/"]')) {
                  if (panel.contains(a) || b.contains(a)) continue; const r = a.getBoundingClientRect();
                  if (!r.width || r.top < pb.bottom + 1 || r.bottom > innerHeight - 4) continue;
                  const x = r.left + Math.min(r.width / 2, 40); const y = r.top + r.height / 2;
                  const h = document.elementFromPoint(x, y); if (!(h === a || a.contains(h))) continue;
                  return { href: a.getAttribute('href'), text: (a.innerText || '').trim().slice(0, 30), x, y, panelBottom: Math.round(pb.bottom), panelHeight: Math.round(pb.height) };
                }
                return { error: 'no link below the panel', panelBottom: Math.round(pb.bottom + scrollY) };
              }, t);
              let target2 = target;
              if (target.error === 'no link below the panel') {
                // The open panel reaches the bottom of the viewport: scroll so its bottom edge sits 150px from the top, then look again.
                await page.evaluate((pb) => window.scrollTo(0, Math.max(0, pb - 150)), target.panelBottom); await settle(page);
                target2 = await page.evaluate((t) => {
                  const b = document.querySelector(`[data-ds-toggle="${t}"]`); const panel = document.getElementById(b.getAttribute('aria-controls')); const pb = panel.getBoundingClientRect();
                  for (const a of document.querySelectorAll('a[href^="/"]')) {
                    if (panel.contains(a) || b.contains(a)) continue; const r = a.getBoundingClientRect();
                    if (!r.width || r.top < pb.bottom + 1 || r.bottom > innerHeight - 4) continue;
                    const x = r.left + Math.min(r.width / 2, 40); const y = r.top + r.height / 2;
                    const h = document.elementFromPoint(x, y); if (!(h === a || a.contains(h))) continue;
                    return { href: a.getAttribute('href'), text: (a.innerText || '').trim().slice(0, 30), x, y, panelBottom: Math.round(pb.bottom), panelHeight: Math.round(pb.height), scrolled: Math.round(scrollY) };
                  }
                  return { error: 'no link below the panel after scrolling' };
                }, t);
              }
              const row = { w, route, input, toggle: t, target: target2 };
              if (!target2.error) {
                const target = target2;
                const before = page.url();
                if (input === 'touch') await page.touchscreen.tap(target.x, target.y); else { await page.mouse.move(target.x, target.y); await page.mouse.down(); await page.waitForTimeout(120); await page.mouse.up(); }
                await page.waitForURL((u) => String(u) !== before, { timeout: 8000 }).catch(() => {});
                const now = page.url().replace(url, '');
                row.landed = now; row.navigated = now !== before.replace(url, ''); row.toTarget = now.split('?')[0] === target.href.split('?')[0];
                await shot(page, `menuclick-${t}-${w}-${input}${route.replace(/\//g, '_')}`);
              }
              out.rows.push(row);
            }
            if (toggles.length === 0) out.rows.push({ w, route, input, toggle: null });
          } catch (e) { out.errors.push({ w, route, input, error: String(e).slice(0, 200) }); }
          await ctx.close();
        }
      }
    } else if (MODE === 'scrollbar') {
      // CAND-M review RF A-1: with the suggestions list overflowing its 20rem cap, press and drag its own scrollbar, then
      // check the list is still open with focus in the field; finally click an option and check it navigates.
      const ctx = await mkCtx(w); const page = await ctx.newPage(); page.setDefaultNavigationTimeout(120000);
      try {
        await goto(page, '/search'); const input = page.locator('main input[role=combobox], input[role=combobox]').first();
        await input.click(); await input.pressSequentially(flag('--sb-term', 'Smith'), { delay: 40 });
        await page.waitForSelector('[role=listbox]', { state: 'visible', timeout: 8000 }).catch(() => {}); await page.waitForTimeout(600);
        const geo = await page.evaluate(() => { const l = document.querySelector('[role=listbox]'); if (!l) return null; const r = l.getBoundingClientRect(); return { options: l.querySelectorAll('[role=option]').length, scrollH: l.scrollHeight, clientH: l.clientHeight, scrollbarW: l.offsetWidth - l.clientWidth - 2, right: r.right, top: r.top, bottom: r.bottom }; });
        const row = { w, geo };
        if (geo && geo.scrollH > geo.clientH && geo.scrollbarW <= 0) row.noScrollbar = 'overlay scrollbar of 0px: no scrollbar to press in this engine';
        if (geo && geo.scrollH > geo.clientH && geo.scrollbarW > 0) {
          const bw = Math.max(geo.scrollbarW, 0); const x = geo.right - 1 - Math.max(bw / 2, 3); const y = geo.top + 30;
          row.pressAt = { x: Math.round(x), y: Math.round(y), scrollbarW: geo.scrollbarW };
          const hit = await page.evaluate(([x, y]) => { const h = document.elementFromPoint(x, y); return h ? `${h.tagName.toLowerCase()}${h.getAttribute('role') ? `[role=${h.getAttribute('role')}]` : ''}` : null; }, [x, y]);
          row.pressTarget = hit;
          await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y + 60, { steps: 6 }); await page.waitForTimeout(150); await page.mouse.up(); await settle(page);
          row.after = await page.evaluate(() => { const l = document.querySelector('[role=listbox]'); const i = document.querySelector('input[role=combobox]'); return { open: !!(l && l.getClientRects().length), scrollTop: l ? Math.round(l.scrollTop) : null, focusInField: document.activeElement === i, expanded: i && i.getAttribute('aria-expanded') }; });
          await shot(page, `scrollbar-${w}-after-drag`);
        }
        // Surrogate for engines without a pressable scrollbar (headless Firefox draws 0px overlay scrollbars): a real mouse
        // press on the list's own 1px left border, whose event target is the <ul> itself, as a scrollbar press's is.
        if (geo) {
          const ex = await page.evaluate(() => { const l = document.querySelector('[role=listbox]'); if (!l) return { target: 'list closed' }; const r = l.getBoundingClientRect(); const tag = (h) => (h ? `${h.tagName.toLowerCase()}${h.getAttribute('role') ? `[role=${h.getAttribute('role')}]` : ''}` : null);
            const cands = []; for (const y of [r.top + 30, r.top + 60]) for (const x of [Math.floor(r.left), r.left, r.left + 0.25, r.left + 0.5, Math.floor(r.right) - 1, r.right - 0.5]) cands.push([x, y]);
            for (const x of [r.left + 40, r.left + 120]) for (const y of [Math.floor(r.top), r.top + 0.5, Math.floor(r.bottom) - 1, r.bottom - 0.5]) cands.push([x, y]);
            for (const [x, y] of cands) { const h = document.elementFromPoint(x, y); if (h === l) return { x, y, target: tag(h), borderLeft: getComputedStyle(l).borderLeftWidth }; }
            return { target: tag(document.elementFromPoint(r.left + 0.5, r.top + 30)), borderLeft: getComputedStyle(l).borderLeftWidth, note: 'no point hits the ul itself' }; });
          row.edge = { target: ex.target, borderLeft: ex.borderLeft, at: ex.x === undefined ? null : [Math.round(ex.x * 100) / 100, Math.round(ex.y * 100) / 100], note: ex.note };
          if (ex.target === 'ul[role=listbox]') {
            await page.mouse.move(ex.x, ex.y); await page.mouse.down(); await page.waitForTimeout(120); await page.mouse.up(); await settle(page);
            row.edge.after = await page.evaluate(() => { const l = document.querySelector('[role=listbox]'); const i = document.querySelector('input[role=combobox]'); return { open: !!(l && l.getClientRects().length), focusInField: document.activeElement === i, expanded: i && i.getAttribute('aria-expanded') }; });
            await shot(page, `scrollbar-${w}-after-edge-press`);
          }
          if (!(await page.locator('[role=listbox]').count())) { const inp = page.locator('input[role=combobox]').first(); await inp.click(); await inp.press('End'); await inp.press('Backspace'); await inp.type(flag('--sb-term', 'Smith').slice(-1)); await page.waitForTimeout(800); row.reopened = true; }
        }
        const before = page.url(); const opt = page.locator('[role=listbox] [role=option]').first();
        if (await opt.count()) { row.option = ((await opt.innerText()) || '').replace(/\s+/g, ' ').slice(0, 50); await opt.click({ timeout: 5000 }).catch((e) => { row.clickError = String(e).slice(0, 100); }); await page.waitForURL((u) => String(u) !== before, { timeout: 10000 }).catch(() => {}); row.clickTo = page.url().replace(url, ''); }
        out.rows.push(row);
      } catch (e) { out.errors.push({ w, error: String(e).slice(0, 200) }); }
      await ctx.close();
    } else if (MODE === 'trail') {
      for (const route of (flag('--routes', '/grid-solver,/grid-solver/no-such-page-420,/players/compare,/search')).split(',')) {
        const ctx = await mkCtx(w); const page = await ctx.newPage();
        try {
          const resp = await goto(page, route);
          const trail = await page.evaluate(() => { const n = document.querySelector('[data-ds-trail]'); return n ? n.innerText.replace(/\s+/g, ' ').trim() : null; });
          const grid = await page.evaluate(() => [...document.querySelectorAll('a[href^="/grid-solver"]')].filter((a) => a.getClientRects().length).map((a) => a.closest('[data-ds-trail]') ? 'trail' : (a.closest('header') ? 'header' : 'other')));
          out.rows.push({ w, route, status: resp ? resp.status() : 0, trail, gridLinks: grid });
          await shot(page, `trail-${w}${route.replace(/\//g, '_')}`);
        } catch (e) { out.errors.push({ w, route, error: String(e).slice(0, 200) }); }
        await ctx.close();
      }
    } else if (MODE === 'walk') {
      for (const route of (flag('--routes', '/')).split(',')) {
        const ctx = await mkCtx(w); const page = await ctx.newPage(); page.setDefaultNavigationTimeout(120000);
        try {
          const resp = await goto(page, route); const row = { w, route, status: resp ? resp.status() : 0 };
          row.fwd = await walk(page, 'Tab', 'fwd', route, w);
          await goto(page, route); row.rev = await walk(page, 'Shift+Tab', 'rev', route, w);
          out.rows.push(row);
        } catch (e) { out.errors.push({ w, route, error: String(e).slice(0, 200) }); }
        await ctx.close();
      }
    } else if (MODE === 'public') {
      // Byte comparison of a public page between builds: a fresh, signed-out context; full-page capture.
      for (const route of (flag('--routes', '/players')).split(',')) {
        const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: 1 }); await ctx.addCookies(consent);
        const page = await ctx.newPage(); page.setDefaultNavigationTimeout(120000);
        try {
          const resp = await goto(page, route); await settle(page); await page.evaluate(() => document.fonts.ready);
          const buf = await page.screenshot({ fullPage: true, animations: 'disabled', caret: 'hide' });
          const name = `public-${w}${route.replace(/[^a-z0-9]+/gi, '_')}`;
          if (SHOTS) fs.writeFileSync(path.join(SHOTS, `${label}-${name}.png`), buf);
          out.rows.push({ w, route, status: resp ? resp.status() : 0, sha256: require('crypto').createHash('sha256').update(buf).digest('hex'), bytes: buf.length,
            adminNavRules: await page.evaluate(() => [...document.styleSheets].flatMap((sh) => { try { return [...sh.cssRules]; } catch { return []; } }).flatMap((r) => (r.cssRules ? [...r.cssRules] : [r])).filter((r) => r.selectorText && /admin-nav/.test(r.selectorText) && r.style && r.style.maxHeight).map((r) => r.selectorText)),
            adminNavInDom: await page.evaluate(() => document.querySelectorAll('.admin-nav').length) });
        } catch (e) { out.errors.push({ w, route, error: String(e).slice(0, 200) }); }
        await ctx.close();
      }
    } else if (MODE === 'admin') {
      for (const route of (flag('--routes', '/admin,/admin/settings,/admin/player-links,/admin/audit,/admin/data-editor,/admin/fixtures,/admin/nl-search,/admin/admins')).split(',')) {
        const ctx = await mkCtx(w); const page = await ctx.newPage(); page.setDefaultNavigationTimeout(120000);
        try {
          const resp = await goto(page, route); const row = { w, route, status: resp ? resp.status() : 0, at: page.url().replace(url, '') };
          row.chrome = await page.evaluate(() => [...document.querySelectorAll('.site-header, .admin-nav, .mobile-tab-bar, [class*=tab-bar]')].map((e) => ({ n: `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}`, pos: getComputedStyle(e).position, top: Math.round(e.getBoundingClientRect().top), h: Math.round(e.getBoundingClientRect().height) })));
          row.fwd = await walk(page, 'Tab', 'fwd', route, w);
          await goto(page, route); row.rev = await walk(page, 'Shift+Tab', 'rev', route, w);
          const rail = () => page.evaluate(() => { const n = document.querySelector('.admin-nav'); if (!n) return null; const cs = getComputedStyle(n); const r = n.getBoundingClientRect(); return { position: cs.position, maxHeight: cs.maxHeight, overflowY: cs.overflowY, top: Math.round(r.top), h: Math.round(r.height), scrollH: n.scrollHeight, collapsed: n.classList.contains('collapsed') }; });
          await goto(page, route); row.rail = await rail();
          // Review R2-D1: where the rail's first control and first link sit (x, y) unstuck (scroll 0) and stuck (scrolled 400px).
          row.railPos = await page.evaluate(async () => {
            const rail = document.querySelector('.admin-nav'); if (!rail) return null;
            const pos = () => { const t = rail.querySelector('button, a'); const l = rail.querySelector('.admin-nav-group a'); const rr = rail.getBoundingClientRect();
              const f = (e) => (e ? [Math.round(e.getBoundingClientRect().left * 10) / 10, Math.round(e.getBoundingClientRect().top * 10) / 10] : null);
              return { railBox: [Math.round(rr.left * 10) / 10, Math.round(rr.top * 10) / 10, Math.round(rr.right * 10) / 10], first: f(t), firstLink: f(l), firstLinkText: l ? l.getBoundingClientRect().left + parseFloat(getComputedStyle(l).paddingLeft) : null }; };
            window.scrollTo(0, 0); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); const top = pos();
            window.scrollTo(0, 400); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); const stuck = { ...pos(), scrollY: Math.round(scrollY) };
            window.scrollTo(0, 0); return { top, stuck };
          });
          if (flag('--collapse-check') && route === (flag('--routes', '/admin').split(',')[0])) {
            await page.locator('.admin-nav-toggle').click(); await settle(page); row.railCollapsed = await rail(); await shot(page, `${route.replace(/[^a-z0-9]+/gi, '_')}-${w}-collapsed`);
            await page.locator('.admin-nav-toggle').click(); await settle(page); row.railReopened = await rail();
          }
          out.rows.push(row);
        } catch (e) { out.errors.push({ w, route, error: String(e).slice(0, 200) }); }
        await ctx.close();
      }
    }
  }
  await browser.close();
  fs.writeFileSync(outFile, JSON.stringify(out, null, 1)); console.log(`done ${label} rows ${out.rows.length} errors ${out.errors.length} in ${Math.round((Date.now() - t0) / 1000)}s`);
})().catch((e) => { console.error(e); process.exit(1); });
