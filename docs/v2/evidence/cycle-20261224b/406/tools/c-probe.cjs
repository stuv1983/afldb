// Stream A (cycle 24 Dec 2026, c24), AFLDB-ISSUE-406: measured colour, focus-indicator, scroll-region, reflow and
// text-spacing probe for an isolated loopback build. Reads COMPUTED styles in the browser and composites every
// background in the paint stack under the text (document.elementsFromPoint) with its alpha, plus the element's own
// colour alpha and its ancestors' opacity, so the ratio is the one actually painted (not the stylesheet token).
//
// usage: node c-probe.cjs <repo-with-playwright> <baseURL> <out.json> <label> --engine chromium|firefox|webkit
//        [--widths 390,1440] [--themes light,dark] [--routes /,/players,...] [--admin-dir <dir>] [--consent declined]
//        [--reflow 1] [--spacing 1] [--focus 1] [--hover 1]
// The base URL must be loopback port 3825-3839 (stream A's isolated builds only; never DEV or production).
'use strict';
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const argv = process.argv.slice(2); const [repo, base, outFile, label] = argv;
const flag = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const u = new URL(base);
if (!['127.0.0.1', 'localhost'].includes(u.hostname) || !/^38(2[5-9]|3\d)$/.test(u.port)) { console.error('REFUSE: loopback port 3825-3839 only'); process.exit(4); }
const rq = createRequire(path.join(repo, 'package.json'));
const engine = flag('--engine', 'chromium'); const widths = flag('--widths', '390,1440').split(',').map(Number);
const THEMES = flag('--themes', 'light,dark').split(','); const ADMIN = flag('--admin-dir'); const CONSENT = flag('--consent', 'declined');
const DO_REFLOW = flag('--reflow', '1') === '1'; const DO_SPACING = flag('--spacing', '1') === '1';
const DO_FOCUS = flag('--focus', '1') === '1'; const DO_HOVER = flag('--hover', '1') === '1'; const DO_ROWS = flag('--rows', '1') === '1';
let routes = flag('--routes', '/,/players').split(',');

function LIB() {
  const cv = document.createElement('canvas'); cv.width = 1; cv.height = 1;
  const cx = cv.getContext('2d', { willReadFrequently: true }); const cache = new Map();
  // any CSS colour string -> [r,g,b,a] in sRGB 0-255 / 0-1, through the canvas (handles color(srgb ..), color-mix results)
  const parse = (s) => {
    if (!s || s === 'transparent') return [0, 0, 0, 0];
    if (cache.has(s)) return cache.get(s);
    const m = /^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(s);
    let v;
    if (m) { let a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]); v = [+m[1], +m[2], +m[3], a]; }
    else {
      cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = s; cx.fillRect(0, 0, 1, 1);
      const d = cx.getImageData(0, 0, 1, 1).data; v = [d[0], d[1], d[2], d[3] / 255];
    }
    cache.set(s, v); return v;
  };
  const over = (top, bot) => { // source-over, bot opaque
    const a = top[3]; return [top[0] * a + bot[0] * (1 - a), top[1] * a + bot[1] * (1 - a), top[2] * a + bot[2] * (1 - a), 1];
  };
  const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const hex = (c) => `#${c.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`;
  const R2 = (n) => Math.round(n * 100) / 100;
  const nm = (e) => (e ? `${e.tagName.toLowerCase()}${e.classList && e.classList.length ? `.${[...e.classList].slice(0, 2).join('.')}` : ''}` : '-');
  const path3 = (e) => { const p = []; for (let n = e; n && n !== document.body && p.length < 3; n = n.parentElement) p.unshift(nm(n)); return p.join('>'); };
  const canvasBg = () => {
    const h = parse(getComputedStyle(document.documentElement).backgroundColor);
    if (h[3] > 0) return over(h, [255, 255, 255, 1]);
    const b = parse(getComputedStyle(document.body).backgroundColor);
    return b[3] > 0 ? over(b, [255, 255, 255, 1]) : [255, 255, 255, 1];
  };
  const opacityOf = (el) => { let o = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity); return o; };
  // composite the backgrounds painted below point (x,y), starting at element `from` (inclusive) in the hit-test stack;
  // an element not hit-testable (pointer-events:none) is found by walking its ancestors instead
  const bgAt = (x, y, from, skipSelf) => {
    let stack = document.elementsFromPoint(x, y);
    let i = stack.indexOf(from);
    let flagImg = null;
    let list;
    if (i < 0) { list = []; for (let n = from; n; n = n.parentElement) list.push(n); }
    else list = stack.slice(i);
    // hit testing skips table rows and row groups (Chromium returns td, then table), so the ancestors between two
    // consecutive stack entries are put back: a hovered `tr` paints the row background under its cells
    { const seq = []; let prev = null; for (const s of list) { if (prev && s.contains(prev)) for (let a = prev.parentElement; a && a !== s; a = a.parentElement) seq.push(a); seq.push(s); prev = s; } list = seq; }
    if (skipSelf) list = list.slice(1);
    const layers = [];
    for (const n of list) {
      const s = getComputedStyle(n);
      if (s.backgroundImage && s.backgroundImage !== 'none') { flagImg = nm(n); }
      const c = parse(s.backgroundColor);
      if (c[3] > 0) { layers.push(c); if (c[3] >= 1 && !flagImg) break; if (c[3] >= 1) break; }
    }
    let acc = canvasBg();
    for (let k = layers.length - 1; k >= 0; k -= 1) acc = over(layers[k], acc);
    return { bg: acc, img: flagImg };
  };
  const visible = (el) => {
    const s = getComputedStyle(el);
    if (s.visibility !== 'visible' || s.display === 'none') return false;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false;
    if (s.clip === 'rect(0px, 0px, 0px, 0px)' || s.clipPath === 'inset(50%)') return false;
    return opacityOf(el) > 0.05;
  };
  const tokens = () => {
    const out = {}; const roots = [document.documentElement, document.querySelector('.ds-root'), document.body].filter(Boolean);
    for (const r of roots) {
      const s = getComputedStyle(r);
      for (const n of ['--text', '--text-muted', '--text-faint', '--accent', '--focus', '--bg', '--bg-subtle', '--bg-raised', '--bg-hover', '--border', '--border-strong']) {
        const v = s.getPropertyValue(n).trim(); if (v) out[`${nm(r)}${n}`] = v;
      }
      for (let k = 0; k < s.length; k += 1) {
        const n = s[k]; if (!n.startsWith('--ds-')) continue;
        if (/(ink|text|muted|faint|fg|meta|note|accent|focus|rule|paper|bg|link)/.test(n)) out[`${nm(r)}${n}`] = s.getPropertyValue(n).trim();
      }
    }
    return out;
  };
  const tokenNames = () => {
    const t = tokens(); const m = new Map();
    for (const [k, v] of Object.entries(t)) { const h = hex(parse(v)); if (!m.has(h)) m.set(h, []); m.get(h).push(k.split('--').slice(1).join('--')); }
    return m;
  };
  const category = (el) => {
    if (el.closest('th,thead')) return 'table-header';
    if (el.closest('a[href]')) return 'link';
    if (el.closest('button,[role=button],summary,select,input,textarea')) return 'control';
    if (el.closest('caption,figcaption,small,.note,.notes,.footnote,.stat-note,.muted,.faint,.meta,.caption,[class*=note],[class*=meta],[class*=caption],[class*=hint]')) return 'note/meta';
    if (el.closest('label,dt,.eyebrow,.kicker,[class*=label],[class*=eyebrow],[class*=kicker]')) return 'secondary-label';
    if (el.closest('td')) return 'table-cell';
    if (el.closest('header,nav,footer,.site-header,.site-footer,.tab-bar')) return 'chrome';
    return 'body';
  };
  const disabledOf = (el) => !!el.closest(':disabled,[aria-disabled=true],.is-disabled,[disabled]');
  // 1) text
  const text = (rootSel, catPrefix) => {
    const tn = tokenNames(); const groups = new Map();
    const rootEl = rootSel ? document.querySelector(rootSel) : document.body; if (!rootEl) return { textNodes: 0, groups: [] };
    const w = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, { acceptNode: (t) => (t.nodeValue.trim().length ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
    let n; let count = 0;
    while ((n = w.nextNode())) {
      const el = n.parentElement; if (!el || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION)$/.test(el.tagName)) continue;
      if (!visible(el)) continue;
      const rg = document.createRange(); rg.selectNodeContents(n); const rects = [...rg.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
      if (!rects.length) continue;
      const r = rects[0];
      const x = Math.min(Math.max(r.left + Math.min(r.width / 2, 6), 0), innerWidth - 1); const y = Math.min(Math.max(r.top + r.height / 2, 0), innerHeight - 1);
      if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) {
        // off-screen: scroll it in briefly would perturb layout; composite through ancestors instead
      }
      const s = getComputedStyle(el); const fg0 = parse(s.color); const op = opacityOf(el);
      const inView = r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth;
      const b = inView ? bgAt(x, y, el, false) : (() => { const L = []; for (let q = el; q; q = q.parentElement) L.push(q); let img = null; const lay = []; for (const q of L) { const qs = getComputedStyle(q); if (qs.backgroundImage !== 'none') img = nm(q); const c = parse(qs.backgroundColor); if (c[3] > 0) { lay.push(c); if (c[3] >= 1) break; } } let acc = canvasBg(); for (let k = lay.length - 1; k >= 0; k -= 1) acc = over(lay[k], acc); return { bg: acc, img }; })();
      const fg = over([fg0[0], fg0[1], fg0[2], fg0[3] * op], b.bg);
      const size = parseFloat(s.fontSize); const wt = parseInt(s.fontWeight, 10) || 400;
      const large = size >= 24 || (size >= 18.66 && wt >= 700);
      const req = large ? 3 : 4.5; const rt = ratio(fg, b.bg);
      const cat = `${catPrefix || ''}${category(el)}`; const dis = disabledOf(el);
      const key = `${cat}|${hex(fg)}|${hex(b.bg)}|${large ? 'L' : 'N'}|${b.img ? 'img' : ''}|${dis ? 'dis' : ''}`;
      count += 1;
      const g = groups.get(key) || { cat, fg: hex(fg), fgRaw: s.color, bg: hex(b.bg), large, req, ratio: R2(rt), img: b.img, disabled: dis, alpha: R2(fg0[3] * op), n: 0, sample: [], sizes: new Set(), tokens: [...(tn.get(hex(fg0)) || [])] };
      g.n += 1; g.sizes.add(Math.round(size * 10) / 10);
      if (g.sample.length < 3) g.sample.push({ path: path3(el), text: n.nodeValue.trim().slice(0, 40) });
      groups.set(key, g);
    }
    return { textNodes: count, groups: [...groups.values()].map((g) => ({ ...g, sizes: [...g.sizes].sort((a, b) => a - b) })) };
  };
  // 2) form fields: placeholder, boundary (1.4.11), disabled
  const fields = () => {
    const out = [];
    for (const el of document.querySelectorAll('input:not([type=hidden]),textarea,select')) {
      if (!visible(el)) continue;
      const s = getComputedStyle(el); const r = el.getBoundingClientRect();
      const outside = (() => { const p = el.parentElement; return p ? bgAt(Math.max(r.left - 2, 0), r.top + r.height / 2, p, false).bg : canvasBg(); })();
      const own = (() => { const c = parse(s.backgroundColor); return c[3] > 0 ? over(c, outside) : outside; })();
      const bc = parse(s.borderTopColor); const bw = parseFloat(s.borderTopWidth) + parseFloat(s.borderBottomWidth) + parseFloat(s.borderLeftWidth);
      const border = bw > 0 && bc[3] > 0 ? over(bc, outside) : null;
      let ph = null;
      if (el.placeholder) {
        let pc = null; try { pc = getComputedStyle(el, '::placeholder').color; } catch { pc = null; }
        const same = !pc || pc === s.color;
        const pcol = pc ? parse(pc) : null;
        ph = pcol ? { color: pc, effective: hex(over(pcol, own)), ratio: R2(ratio(over(pcol, own), own)), sameAsText: same } : { unreadable: true };
      }
      out.push({
        path: path3(el), type: el.type || el.tagName.toLowerCase(), disabled: el.disabled,
        ownBg: hex(own), outsideBg: hex(outside), border: border ? hex(border) : null,
        boundaryVsOutside: border ? R2(ratio(border, outside)) : null, fillVsOutside: R2(ratio(own, outside)),
        textRatio: R2(ratio(over(parse(s.color), own), own)), placeholder: ph,
      });
    }
    return out;
  };
  // 3) horizontally scrolling regions (2.1.1): focusable itself or through descendants; name/role
  const scrollers = () => {
    const out = [];
    for (const el of document.querySelectorAll('body *')) {
      const s = getComputedStyle(el);
      if (!(s.overflowX === 'auto' || s.overflowX === 'scroll')) continue;
      if (el.scrollWidth <= el.clientWidth + 1 || !visible(el)) continue;
      const foc = el.querySelectorAll('a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])').length;
      out.push({ path: path3(el), sw: el.scrollWidth, cw: el.clientWidth, h: Math.round(el.getBoundingClientRect().height), tabindex: el.getAttribute('tabindex'), role: el.getAttribute('role'), label: el.getAttribute('aria-label') || el.getAttribute('aria-labelledby'), focusableInside: foc });
    }
    return out;
  };
  // 4) reflow (1.4.10): page-level horizontal scroll and the widest offenders outside scroll regions
  const reflow = () => {
    const de = document.documentElement; const vw = de.clientWidth;
    const off = [];
    if (de.scrollWidth > vw + 1) {
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect(); if (r.right <= vw + 1 || !r.width) continue;
        let inScroller = false; for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const ps = getComputedStyle(p); if (ps.overflowX !== 'visible' && ps.overflowX !== 'clip' || ps.overflow === 'hidden') { inScroller = true; break; } }
        if (!inScroller && getComputedStyle(el).position !== 'fixed') off.push({ path: path3(el), right: Math.round(r.right) });
        if (off.length > 12) break;
      }
    }
    return { vw, scrollWidth: de.scrollWidth, hScroll: de.scrollWidth > vw + 1, offenders: off };
  };
  // 5) text spacing (1.4.12): elements clipping text after the WCAG spacing override that did not clip before
  const clipSet = () => {
    const m = new Map();
    for (const el of document.querySelectorAll('body *')) {
      const s = getComputedStyle(el);
      const clipsX = s.overflowX === 'hidden' || s.overflowX === 'clip'; const clipsY = s.overflowY === 'hidden' || s.overflowY === 'clip';
      if (!clipsX && !clipsY) continue; if (!el.textContent.trim() || !visible(el)) continue;
      if (el.closest('.sr-only,.visually-hidden')) continue;
      const cx2 = clipsX && el.scrollWidth > el.clientWidth + 1; const cy = clipsY && el.scrollHeight > el.clientHeight + 1;
      if (cx2 || cy) m.set(el, { path: path3(el), x: cx2, y: cy, ellipsis: s.textOverflow === 'ellipsis', text: el.textContent.trim().slice(0, 40) });
    }
    return m;
  };
  const spacing = () => {
    const before = clipSet();
    const st = document.createElement('style'); st.id = '__a-spacing';
    st.textContent = '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }';
    document.head.appendChild(st);
    const after = clipSet(); st.remove();
    const newly = []; for (const [el, v] of after) if (!before.has(el)) newly.push(v);
    return { clipsBefore: before.size, clipsAfter: after.size, newClips: newly.slice(0, 40), newCount: newly.length };
  };
  // 6) focus indicator of the currently focused element: outline / box-shadow / border change, measured contrast
  const ring = (baseStyle) => {
    const a = document.activeElement; if (!a || a === document.body) return null;
    const s = getComputedStyle(a); const r = a.getBoundingClientRect();
    const fv = (() => { try { return a.matches(':focus-visible'); } catch { return null; } })();
    const ow = parseFloat(s.outlineWidth) || 0; const os = s.outlineStyle; const oo = parseFloat(s.outlineOffset) || 0;
    const oc = parse(s.outlineColor);
    // the colour just outside the outline (adjacent background) and the element's own fill
    const ex = Math.max(Math.min(r.left + r.width / 2, innerWidth - 1), 0);
    const yOut = r.top - Math.max(oo, 0) - ow - 1;
    const outsideP = a.parentElement || a;
    const outside = (yOut >= 0 && yOut < innerHeight) ? bgAt(ex, yOut, document.elementsFromPoint(ex, yOut)[0] || outsideP, false).bg : bgAt(ex, Math.max(r.top + 1, 0), outsideP, false).bg;
    const ownC = parse(s.backgroundColor); const own = ownC[3] > 0 ? over(ownC, outside) : outside;
    const res = { path: path3(a), tag: a.tagName.toLowerCase(), focusVisible: fv, outline: os !== 'none' && ow > 0 ? { width: ow, style: os, offset: oo, color: hex(over(oc, outside)), alpha: oc[3] } : null, boxShadow: s.boxShadow !== 'none' ? s.boxShadow.slice(0, 120) : null, outsideBg: hex(outside), ownBg: hex(own), w: Math.round(r.width), h: Math.round(r.height) };
    if (res.outline) {
      const ring = over(oc, outside);
      // an outline with offset >= 0 sits on the outside background; with a negative offset it is drawn over the element
      res.outline.vsAdjacent = R2(ratio(ring, oo >= 0 ? outside : own));
      res.outline.vsOwn = R2(ratio(ring, own));
    }
    if (baseStyle) {
      res.changed = ['outlineStyle', 'boxShadow', 'backgroundColor', 'borderTopColor', 'color', 'textDecorationLine'].filter((k) => baseStyle[k] !== s[k]);
      if (!res.outline && res.changed.includes('borderTopColor')) res.borderChange = R2(ratio(over(parse(s.borderTopColor), outside), over(parse(baseStyle.borderTopColor), outside)));
      if (!res.outline && res.changed.includes('backgroundColor')) res.bgChange = R2(ratio(own, over(parse(baseStyle.backgroundColor), outside)));
    }
    return res;
  };
  const focusables = () => [...document.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"]),summary')].filter((e) => e.getClientRects().length && e.tabIndex >= 0 && visible(e));
  const sig = (e) => `${e.tagName}|${[...e.classList].sort().join('.')}|${e.closest('header,nav,footer,main,aside') ? e.closest('header,nav,footer,main,aside').tagName : ''}|${e.closest('th') ? 'th' : e.closest('td') ? 'td' : ''}`;
  const styleSnap = (e) => { const s = getComputedStyle(e); return { outlineStyle: s.outlineStyle, boxShadow: s.boxShadow, backgroundColor: s.backgroundColor, borderTopColor: s.borderTopColor, color: s.color, textDecorationLine: s.textDecorationLine }; };
  // :visited declarations (the computed :visited colour is hidden from script for privacy, so read the rules)
  const visitedRules = () => {
    const out = [];
    for (const sh of document.styleSheets) { let rs; try { rs = sh.cssRules; } catch { continue; } const walk = (L) => { for (const r of L) { if (r.cssRules && !r.selectorText) walk(r.cssRules); else if (r.selectorText && r.selectorText.includes(':visited')) out.push(`${r.selectorText.slice(0, 120)} { ${r.style.cssText.slice(0, 120)} }`); } }; walk(rs); }
    return out;
  };
  window.__c = { text, fields, scrollers, reflow, spacing, ring, focusables, sig, styleSnap, visitedRules, parse, ratio, hex, over, bgAt, path3, tokens };
}
const LIBSRC = `(${LIB.toString()})()`;

function totp(secret) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = 0; let value = 0; const bytes = [];
  const clean = secret.replace(/=+$/, '').toUpperCase();
  for (const c of clean) { value = (value << 5) | A.indexOf(c); bits += 5; if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 0xff); bits -= 8; } }
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const d = crypto.createHmac('sha1', Buffer.from(bytes)).update(msg).digest(); const o = d[d.length - 1] & 0x0f;
  return String((d.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, '0');
}

(async () => {
  const pw = rq('@playwright/test'); const eng = pw[engine];
  const browser = await eng.launch();
  const out = { label, engine, version: browser.version(), probe: 'c24-c1', base, at: new Date().toISOString(), consent: CONSENT, pages: [], errors: [] };
  const ctxOpts = (w, theme) => ({ viewport: { width: w, height: w <= 320 ? 568 : 800 }, colorScheme: theme, deviceScaleFactor: 1 });
  let storage;
  if (ADMIN) {
    const ctx = await browser.newContext(ctxOpts(1440, 'light'));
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
  {
    const ctx = await browser.newContext(ctxOpts(1440, 'light')); const p = await ctx.newPage();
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
  for (const theme of THEMES) for (const w of widths) {
    const ctx = await browser.newContext({ ...ctxOpts(w, theme), storageState: storage });
    if (CONSENT === 'declined' && !storage) await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]);
    await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* none */ } }, theme);
    await ctx.route('**/api/health-event', (r) => r.abort());
    const page = await ctx.newPage();
    for (const route of routes) {
      const pg = { route, width: w, theme };
      try {
        const resp = await page.goto(`${base}${route}`, { waitUntil: 'load', timeout: 60000 });
        pg.status = resp ? resp.status() : 0;
        await page.waitForTimeout(600); await page.evaluate(LIBSRC);
        pg.design = await page.evaluate(() => document.querySelector('[data-site-design]')?.getAttribute('data-site-design') ?? 'classic');
        pg.htmlTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
        await page.mouse.move(1, 1);
        // text: measure in viewport-sized slices so elementsFromPoint sees the real paint stack
        const H = await page.evaluate(() => document.documentElement.scrollHeight);
        const merged = new Map(); let textNodes = 0;
        for (let y = 0, k = 0; y < H && k < 12; y += 700, k += 1) {
          await page.evaluate((yy) => window.scrollTo(0, yy), y); await page.waitForTimeout(80);
          const t = await page.evaluate(() => window.__c.text());
          textNodes = Math.max(textNodes, t.textNodes);
          for (const g of t.groups) { const key = `${g.cat}|${g.fg}|${g.bg}|${g.large}|${g.img}|${g.disabled}`; const m = merged.get(key); if (m) { m.n = Math.max(m.n, g.n); } else merged.set(key, g); }
        }
        await page.evaluate(() => window.scrollTo(0, 0));
        pg.text = [...merged.values()]; pg.textNodes = textNodes;
        pg.fields = await page.evaluate(() => window.__c.fields());
        pg.scrollers = await page.evaluate(() => window.__c.scrollers());
        pg.visitedRules = await page.evaluate(() => window.__c.visitedRules());
        if (DO_REFLOW) pg.reflow = await page.evaluate(() => window.__c.reflow());
        if (DO_SPACING) pg.spacing = await page.evaluate(() => window.__c.spacing());
        if (DO_HOVER) {
          // hover: one link per distinct signature (max 25); computed colour and decoration before/after
          const n = await page.evaluate(() => { const seen = new Set(); const L = []; for (const a of document.querySelectorAll('a[href]')) { const r = a.getBoundingClientRect(); if (!r.width || !window.__c || getComputedStyle(a).visibility !== 'visible') continue; const s = window.__c.sig(a); if (seen.has(s)) continue; seen.add(s); a.setAttribute('data-c-hover', String(L.length)); L.push(s); if (L.length >= 25) break; } return L.length; });
          pg.hover = [];
          for (let i = 0; i < n; i += 1) {
            const loc = page.locator(`[data-c-hover="${i}"]`);
            try {
              await loc.scrollIntoViewIfNeeded({ timeout: 2000 });
              const before = await loc.evaluate((a) => { const s = getComputedStyle(a); return { c: s.color, d: s.textDecorationLine }; });
              await loc.hover({ timeout: 2000 }); await page.waitForTimeout(220);
              const after = await loc.evaluate((a) => { const c = window.__c; const s = getComputedStyle(a); const r = a.getBoundingClientRect(); const b = c.bgAt(Math.min(r.left + 3, innerWidth - 1), Math.min(Math.max(r.top + r.height / 2, 0), innerHeight - 1), a, false); const fg = c.over(c.parse(s.color), b.bg); return { path: c.path3(a), c: s.color, d: s.textDecorationLine, fg: c.hex(fg), bg: c.hex(b.bg), img: b.img, ratio: Math.round(c.ratio(fg, b.bg) * 100) / 100, size: parseFloat(s.fontSize), wt: parseInt(s.fontWeight, 10) }; });
              pg.hover.push({ ...after, before });
              await page.mouse.move(1, 1);
            } catch (e) { pg.hover.push({ i, error: String(e).slice(0, 120) }); }
          }
        }
        if (DO_ROWS) {
          // pointer hover on table rows (`tbody tr:hover` paints --bg-hover): the text of up to 3 rows in each of 4 tables
          const n = await page.evaluate(() => { let k = 0; const tables = [...document.querySelectorAll('table')].filter((t) => t.getClientRects().length).slice(0, 4); for (const t of tables) for (const r of [...t.querySelectorAll('tbody tr')].slice(0, 3)) { r.setAttribute('data-c-row', String(k)); k += 1; } return k; });
          const rowGroups = new Map();
          for (let i = 0; i < n; i += 1) {
            const loc = page.locator(`[data-c-row="${i}"]`);
            try {
              await loc.scrollIntoViewIfNeeded({ timeout: 2000 });
              const box = await loc.boundingBox(); if (!box) continue;
              // hover the row away from any link: its right-hand end (a numeric cell), falling back to its middle
              await page.mouse.move(Math.min(box.x + box.width - 6, page.viewportSize().width - 2), box.y + box.height / 2); await page.waitForTimeout(150);
              const t = await page.evaluate((sel) => window.__c.text(sel, 'row-hover:'), `[data-c-row="${i}"]`);
              for (const g of t.groups) { const key = `${g.cat}|${g.fg}|${g.bg}|${g.large}`; if (!rowGroups.has(key)) rowGroups.set(key, g); }
            } catch (e) { pg.rowErrors = (pg.rowErrors || 0) + 1; pg.rowError = String(e).slice(0, 160); }
          }
          await page.mouse.move(1, 1);
          pg.text = (pg.text || []).concat([...rowGroups.values()]);
        }
        if (DO_FOCUS) {
          // focus: one control per signature (max 40), reached by Tab so :focus-visible applies as for a keyboard user
          await page.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); window.scrollTo(0, 0); });
          pg.focus = []; const seen = new Set();
          let lastSig = '';
          for (let k = 0; k < 160 && pg.focus.length < 40; k += 1) {
            const snap = await page.evaluate(() => { const a = document.activeElement; return null; });
            await page.keyboard.press('Tab'); await page.waitForTimeout(30);
            const info = await page.evaluate(() => { const a = document.activeElement; if (!a || a === document.body) return null; return { sig: window.__c.sig(a), p: window.__c.path3(a) }; });
            if (!info) continue; if (info.p + info.sig === lastSig) break; lastSig = info.p + info.sig;
            if (seen.has(info.sig)) continue; seen.add(info.sig);
            // the same element unfocused: style snapshot by blurring briefly, then refocus by keyboard order (focus() with focusVisible)
            const r = await page.evaluate(() => {
              const c = window.__c; const a = document.activeElement; const focused = c.styleSnap(a);
              a.blur(); const baseS = c.styleSnap(a);
              try { a.focus({ focusVisible: true, preventScroll: true }); } catch { a.focus(); }
              const res = c.ring(baseS); if (res) res.focusedSnap = focused; return res;
            });
            if (r) pg.focus.push(r);
          }
        }
      } catch (e) { out.errors.push({ ...pg, error: String(e).slice(0, 300) }); }
      out.pages.push(pg);
    }
    await ctx.close();
  }
  await browser.close();
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
  const fails = out.pages.flatMap((p) => (p.text || []).filter((g) => g.ratio < g.req && !g.disabled && !g.img));
  console.log(`${label} ${engine} ${out.version}: pages ${out.pages.length} text-groups-below-required ${fails.length} errors ${out.errors.length}`);
})().catch((e) => { console.error(e); process.exit(1); });
