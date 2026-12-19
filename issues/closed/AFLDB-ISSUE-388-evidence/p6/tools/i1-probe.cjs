// deploy | ISSUE-388 P5 I1 investigation probe: placeholder fit ladder and after-siren pin
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P5 I1 (13 Dec 2026, plan PLAN-issue388-p5-amendments.md 15.13b, 15.13c, 15.13d R16-388-01, -02, -04, -05, -09): an INVESTIGATION, never binding evidence.
// It MEASURES and reports numbers; it chooses no fix. Every candidate CSS is injected through the CSSOM as one <style id="i1-style"> appended to <head>, with the selector and
// @media it would be committed with. Everything goes through the kit's lib-telemetry (run-tag header, sliding pacer, ledger, beacon sink, loopback only), the beta cookie,
// consent declined, and the stored theme mechanism of the capture spec (localStorage['afldb-theme'] by init script, then documentElement.dataset.theme is read back).
// Placeholder logic is a port of readConfiguredPlaceholders / measurePlaceholders (tests/admin-nav/site-design-capture-p5-tables.ts:265-358) with `margin` added.
// Modes (one design build per run):
//   p    Part P: /search and /search?scope=aflw (both non-logging), widths 360 (360x780), 390 and the design's bound widths, light and dark: box chain, empty, focused and populated
//        states of the page field and the header field, then every ladder rung (cumulative) re-measured empty. Filling a field is a ledgered autocomplete read, never a logging load.
//   n    Part N (Stats Desk only): /search?q=goals%20after%20the%20siren%20to%20win (LOGGING: one load per width and scheme, tagged, paced and ledgered): the Item N rules injected on
//        the "Every matching kick" table at 360 390 760 761, light and dark, with a same-page negative control (served CSS only) measured first.
//   reg  Regression read (Stats Desk only): every other logging NL instance of p5-nl.json at 390 light, sticky cells before and after the Item N injection.
// I2-B (13 Dec 2026): `--mode p --served-only` runs ONLY the served CSS (the ladder's first entry: nothing injected, no ALT) on the design's own WIDTHS (360, 390, bound, bound+1, wrap-row bound, +1), light and dark, AFL and
//   AFLW, page and header fields, empty, focused and populated, in the same output shape (`i1-p-<build>.json`, plus `servedSummary`); one `SERVED` line per width gives the minimum margin and the hard-limit readings
//   (placeholder font size and contrast, field and submit-button boxes, the input's font size, page overflow, the populated state, and the ::placeholder and input letter-spacing). The shot-name sanitiser spells `+`
//   out (`plus`), so `N+1` and `N-1` no longer collide (F-I1-02). This is the run that is binding at M4/M5 (R16-388-09): `node i1-probe.cjs <repo> <url> <out> --mode p --design <d> --build <label> --served-only`.
// Usage: node i1-probe.cjs <repo-with-playwright> <base-url> <out-dir> --mode p|n|reg --design <design> --build <label> [--shots <dir>] [--widths a,b,c] [--served-only]
//        AFLDB_P5_TELEMETRY_DIR is required (the pacer / ledger directory); AFLDB_P5_PLANNED_LOADS and AFLDB_P5_PASS_ID bound and label the logging loads.
// Output: <out-dir>/i1-<mode>-<build>.json and images under --shots. No secret, cookie, DSN or HTML body is written.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { makeTarget, readEnv, betaCookie, gotoSettled, isLoggingSearch } = require('./lib-telemetry.cjs');
const { ROUTES } = require('./routes.cjs');
const { assertDom, needsState } = require('./search-states.cjs');

// ---- the in-page library: stringified and evaluated once per page --------------------------------------------------------------------------------
function LIB() {
  const V = {};
  const R2 = (n) => Math.round(n * 100) / 100;
  const cvs = document.createElement('canvas'); cvs.width = 1; cvs.height = 1;
  const g = cvs.getContext('2d', { willReadFrequently: true });
  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
  function parseColor(c) {
    const s = String(c || '').trim().toLowerCase();
    let m = /^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+)(%?))?\s*\)$/.exec(s);
    if (m) return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : (m[5] ? +m[4] / 100 : +m[4])];
    m = /^color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)(?:\s*\/\s*([\d.]+)(%?))?\s*\)$/.exec(s);
    if (m) return [m[1] * 255, m[2] * 255, m[3] * 255, m[4] === undefined ? 1 : (m[5] ? +m[4] / 100 : +m[4])];
    if (s === 'transparent' || s === '') return [0, 0, 0, 0];
    g.clearRect(0, 0, 1, 1); g.fillStyle = 'rgba(0,0,0,0)'; g.fillStyle = s; g.fillRect(0, 0, 1, 1);
    const d = g.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255];
  }
  const over = (fg, bg) => [fg[0] * fg[3] + bg[0] * (1 - fg[3]), fg[1] * fg[3] + bg[1] * (1 - fg[3]), fg[2] * fg[3] + bg[2] * (1 - fg[3]), 1];
  const lin = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const ratio = (a, b) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  function effBg(el) {
    const layers = []; let image = false;
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e); const c = parseColor(cs.backgroundColor);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') image = true;
      if (c[3] > 0) { layers.push(c); if (c[3] >= 1) break; }
    }
    let acc = [255, 255, 255, 1];
    for (let i = layers.length - 1; i >= 0; i -= 1) acc = over(layers[i], acc);
    return { rgb: acc, image };
  }
  const near = (a, b) => Math.abs(a[0] - b[0]) <= 1.5 && Math.abs(a[1] - b[1]) <= 1.5 && Math.abs(a[2] - b[2]) <= 1.5;
  const vis = (el) => el.getClientRects().length > 0;
  const fieldEls = () => Array.from(document.querySelectorAll('input[placeholder]')).filter((el) => vis(el) && el.type !== 'hidden');
  const alphaOf = (color) => { const c = color.trim().toLowerCase(); if (c === 'transparent') return 0; const slash = /\/\s*([\d.]+)(%?)\s*\)$/.exec(c); if (slash) return parseFloat(slash[1]) / (slash[2] ? 100 : 1); const legacy = /^rgba\(\s*[^,]+,[^,]+,[^,]+,\s*([\d.]+)(%?)\s*\)$/.exec(c); return legacy ? parseFloat(legacy[1]) / (legacy[2] ? 100 : 1) : null; };

  V.docOverflow = () => { const sw = document.documentElement.scrollWidth; const iw = window.innerWidth; return { sw, iw, over: sw > iw }; };
  V.blur = () => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); };
  V.focus = (i) => { const e = fieldEls()[i]; if (e) e.focus(); return !!e; };
  V.count = () => fieldEls().length;
  V.fonts = () => { const s = new Set(); document.fonts.forEach((f) => { if (f.status === 'loaded') s.add(String(f.family).replace(/^["']|["']$/g, '')); }); return [...s]; };
  V.theme = () => document.documentElement.dataset.theme ?? null;
  V.cfg = () => {
    const found = new Set(); const sources = [];
    const take = (value, source) => { if (!Array.isArray(value)) return; if (!sources.includes(source)) sources.push(source); for (const s of value) if (typeof s === 'string' && s.trim() !== '') found.add(s); };
    for (const el of Array.from(document.querySelectorAll('[data-ds-placeholders]'))) { try { take(JSON.parse(el.getAttribute('data-ds-placeholders') || '[]'), 'data-ds-placeholders'); } catch { /* not JSON */ } }
    const chunks = []; const flight = self.__next_f; if (Array.isArray(flight)) for (const e of flight) if (Array.isArray(e) && typeof e[1] === 'string') chunks.push(e[1]);
    for (const s of Array.from(document.querySelectorAll('script:not([src])'))) chunks.push((s.textContent || '').replace(/\\"/g, '"'));
    const re = /"placeholders":(\[(?:"(?:[^"\\]|\\.)*"(?:,|(?=\])))*\])/g; let empty = false;
    for (const chunk of chunks) for (const m of chunk.matchAll(re)) { try { const list = JSON.parse(m[1]); if (Array.isArray(list) && list.length === 0) empty = true; take(list, 'flight-payload'); } catch { /* chunk boundary */ } }
    if (found.size === 0 && empty) { const aflw = new URLSearchParams(location.search).get('scope') === 'aflw'; found.add(aflw ? 'Search AFLW players and clubs…' : 'Search players, clubs, venues, seasons…'); sources.push('searchbox-default'); }
    return { source: sources.join('+') || 'none', list: [...found] };
  };
  const box4 = (el) => {
    if (!el) return null; const cs = getComputedStyle(el); const q = el.getBoundingClientRect();
    return { cls: typeof el.className === 'string' ? el.className.slice(0, 50) : '', display: cs.display, l: R2(q.left), r: R2(q.right), w: R2(q.width), h: R2(q.height), mL: parseFloat(cs.marginLeft), mR: parseFloat(cs.marginRight), pL: parseFloat(cs.paddingLeft), pR: parseFloat(cs.paddingRight), bL: parseFloat(cs.borderLeftWidth), bR: parseFloat(cs.borderRightWidth) };
  };
  V.chain = () => {
    const input = fieldEls().find((i) => i.name === 'q' && i.closest('main#main') !== null && i.closest('form.search-form') !== null);
    const form = input ? input.closest('form') : null; const blk = input ? input.closest('.ds-p5-searchbox, .ds-fr-p5-enquiry, .ds-ca-enquiry') : null;
    const fcs = form ? getComputedStyle(form) : null;
    return { viewport: { iw: window.innerWidth, ih: window.innerHeight }, main: box4(document.querySelector('main#main')), dsMain: box4(document.querySelector('.ds-main')), page: box4(document.querySelector('main#main [data-ds-page="search"]')),
      block: box4(blk), form: form ? { ...box4(form), gap: fcs.columnGap, wrap: fcs.flexWrap, dir: fcs.flexDirection } : null, field: box4(input), fieldFontSize: input ? getComputedStyle(input).fontSize : null };
  };
  // One entry per visible placeholder input: box, placeholder style, contrast, and every configured string measured with the placeholder font against the content box. Restores the placeholder.
  V.measure = (cfg) => {
    const canvas = document.createElement('canvas').getContext('2d'); const out = [];
    fieldEls().forEach((input, i) => {
      const box = input.name === 'q' && input.closest('main#main') !== null && input.closest('form.search-form') !== null;
      const header = input.closest('[data-ds-search]') !== null || input.closest('header') !== null;
      const where = box ? 'page' : header ? 'header' : 'other';
      const cs = getComputedStyle(input); const r = input.getBoundingClientRect(); const pl = parseFloat(cs.paddingLeft); const pr = parseFloat(cs.paddingRight);
      const contentWidth = input.clientWidth - pl - pr; const form = input.closest('form');
      const btns = form ? [...form.querySelectorAll('button,input[type=submit]')].filter(vis) : []; const bg = effBg(input);
      const orig = input.placeholder; const strings = [...new Set([orig, ...(box ? cfg : [])])]; let ph0 = null; const rows = [];
      for (const s of strings) {
        input.placeholder = s; const ph = getComputedStyle(input, '::placeholder'); let text = s;
        if (ph.textTransform === 'uppercase') text = text.toUpperCase(); else if (ph.textTransform === 'lowercase') text = text.toLowerCase();
        canvas.font = `${ph.fontStyle} ${ph.fontWeight} ${ph.fontSize} ${ph.fontFamily}`;
        const spacing = ph.letterSpacing === 'normal' ? 0 : parseFloat(ph.letterSpacing) || 0; const textWidth = canvas.measureText(text).width + spacing * Array.from(text).length;
        const transparent = alphaOf(ph.color) === 0;
        if (!ph0) { const phc = parseColor(ph.color); const op = parseFloat(ph.opacity); phc[3] *= Number.isNaN(op) ? 1 : op; ph0 = { fontSize: R2(parseFloat(ph.fontSize)), family: ph.fontFamily.slice(0, 70), letterSpacing: ph.letterSpacing, color: ph.color, opacity: ph.opacity, transparent, contrast: R2(ratio(over(phc, bg.rgb), bg.rgb)) }; }
        rows.push([s, R2(textWidth), R2(contentWidth - textWidth), s === orig ? 1 : 0, (textWidth <= contentWidth || transparent) ? 1 : 0]);
      }
      input.placeholder = orig;
      out.push({ i, where, name: input.name, rect: { l: R2(r.left), r: R2(r.right), t: R2(r.top), w: R2(r.width), h: R2(r.height) }, clientWidth: input.clientWidth, bL: parseFloat(cs.borderLeftWidth), bR: parseFloat(cs.borderRightWidth), padL: pl, padR: pr,
        contentWidth: R2(contentWidth), fontSize: R2(parseFloat(cs.fontSize)), inputLetterSpacing: cs.letterSpacing, ph: ph0, bgImage: bg.image, buttons: btns.map((b) => { const q = b.getBoundingClientRect(); return { w: R2(q.width), h: R2(q.height), l: R2(q.left), t: R2(q.top) }; }),
        strings: rows, minMargin: Math.min(...rows.map((x) => x[2])) });
    });
    return { fields: out, doc: V.docOverflow() };
  };
  // After the driver filled the field, clicked it and pressed End: where the caret and the last character are.
  V.pop = (i) => {
    const el = fieldEls()[i]; if (!el) return null; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); const canvas = document.createElement('canvas').getContext('2d');
    canvas.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; const ls = cs.letterSpacing === 'normal' ? 0 : parseFloat(cs.letterSpacing) || 0;
    const full = canvas.measureText(el.value).width + ls * Array.from(el.value).length; const pl = parseFloat(cs.paddingLeft); const pr = parseFloat(cs.paddingRight);
    const contentLeft = r.left + parseFloat(cs.borderLeftWidth) + pl; const contentW = el.clientWidth - pl - pr; const lastRight = contentLeft - el.scrollLeft + full;
    const form = el.closest('form'); const btns = form ? [...form.querySelectorAll('button,input[type=submit]')].filter(vis) : []; const px = lastRight - 2; const py = r.top + r.height / 2;
    const hit = document.elementFromPoint(px, py);
    const under = btns.some((b) => { const q = b.getBoundingClientRect(); return px >= q.left && px <= q.right && py >= q.top && py <= q.bottom; }) || (!!hit && hit.closest('button') !== null);
    return { len: el.value.length, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, scrollLeft: R2(el.scrollLeft), caretAtEnd: el.selectionStart === el.value.length && el.selectionEnd === el.value.length,
      reachEnd: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1, fullTextWidth: R2(full), lastRight: R2(lastRight), contentLeft: R2(contentLeft), contentRight: R2(contentLeft + contentW), lastOverRight: R2(lastRight - (contentLeft + contentW)),
      lastInside: lastRight <= contentLeft + contentW + 1 && lastRight > contentLeft, underButton: under, fontSize: R2(parseFloat(cs.fontSize)), h: R2(r.height), doc: V.docOverflow() };
  };
  V.p3 = (blockSel) => { const b = document.querySelector(blockSel); const input = fieldEls().find((i) => i.name === 'q' && i.closest('main#main') !== null); if (!b || !input) return null; return R2(parseFloat(getComputedStyle(b).marginLeft) - (input.getBoundingClientRect().left - 10)); };
  V.gap = () => { const input = fieldEls().find((i) => i.name === 'q' && i.closest('main#main') !== null); if (!input) return null; const r = input.getBoundingClientRect(); return { left: R2(r.left), right: R2(window.innerWidth - r.right) }; };
  V.drawnGeom = () => { const input = fieldEls().find((i) => i.name === 'q' && i.closest('main#main') !== null); const form = input.closest('form'); const cs = getComputedStyle(input); const fr = form.getBoundingClientRect(); const ir = input.getBoundingClientRect(); return { left: R2(ir.left - fr.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft)), top: R2(ir.top - fr.top), height: R2(ir.height) }; };
  // the rotating placeholder can be empty for an instant (typewriter), which would hide the drawn text through :placeholder-shown: pin a non-empty placeholder for the read, then restore it
  V.drawnRead = () => { const input = fieldEls().find((i) => i.name === 'q' && i.closest('main#main') !== null); const form = input.closest('form'); const orig = input.placeholder; if (!orig) input.placeholder = 'x'; const p = getComputedStyle(form, '::after'); const cs = getComputedStyle(input); const contentW = input.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const w = parseFloat(p.width); const rec = { width: R2(w), height: R2(parseFloat(p.height)), left: p.left, display: p.display, fontSize: p.fontSize, contentWidth: R2(contentW), margin: R2(contentW - w), fits: w <= contentW, fieldHeight: R2(input.getBoundingClientRect().height), placeholderWasEmpty: !orig }; input.placeholder = orig; return rec; };
  V.regionWidths = () => ({ nl: [...document.querySelectorAll('.ds-p5-nl .table-wrap')].map((w) => w.clientWidth), scroll: [...document.querySelectorAll('[data-ds-scroll]')].map((w) => w.clientWidth) });

  // ---- Part N: the after-siren table ---------------------------------------------------------------------------------------------------------------
  const regs = () => [...document.querySelectorAll('.ds-p5-nl .table-wrap')];
  V.nRegion = () => {
    const hits = regs().map((w, i) => {
      const t = w.querySelector('table'); if (!t || !t.tHead || !t.tBodies[0] || !t.tBodies[0].rows[0]) return null;
      const tds = [...t.tBodies[0].rows[0].cells]; const K = tds.findIndex((c) => c.matches('td.wide')) + 1; if (!K) return null;
      return { i, K, head: [...t.tHead.rows[0].cells].map((c) => clean(c.textContent)), rows: t.tBodies[0].rows.length, cols: tds.length, wideCountRow1: tds.filter((c) => c.matches('td.wide')).length };
    }).filter(Boolean);
    return { regions: regs().length, hits };
  };
  V.setScroll = (i, s) => { const w = regs()[i]; w.scrollLeft = s; return w.scrollLeft; };
  V.focusTop = (i) => { const w = regs()[i]; const th = w.querySelector('thead th'); th.scrollIntoView({ block: 'center' }); return true; };
  V.nRead = (i, K) => {
    const w = regs()[i]; const t = w.querySelector('table'); const rr = w.getBoundingClientRect(); const regionLeft = rr.left + w.clientLeft; const cw = w.clientWidth;
    const rows = [...t.tBodies[0].rows]; const cells = rows.map((r) => r.querySelector('td.wide')); const head = t.tHead.rows[0].cells[K - 1];
    const cs0 = getComputedStyle(cells[0]); const q0 = cells[0].getBoundingClientRect();
    const per = cells.map((c) => { const q = c.getBoundingClientRect(); const cs = getComputedStyle(c); const nx = c.nextElementSibling || c.previousElementSibling; return { left: q.left, alpha: parseColor(cs.backgroundColor)[3], eq: near(effBg(c).rgb, effBg(nx).rgb), sticky: cs.position === 'sticky' && cs.left !== 'auto' }; });
    const hq = head.getBoundingClientRect(); const hcs = getComputedStyle(head); const hnx = head.nextElementSibling || head.previousElementSibling; const shadow = cs0.boxShadow;
    return { sl: R2(w.scrollLeft), max: R2(w.scrollWidth - cw), cw, regionLeft: R2(regionLeft), regionRight: R2(regionLeft + cw), cellLeft: R2(q0.left), cellW: R2(q0.width), cellH: R2(q0.height), offset: R2(q0.left - regionLeft),
      leftMin: R2(Math.min(...per.map((p) => p.left))), leftMax: R2(Math.max(...per.map((p) => p.left))), alphaMin: R2(Math.min(...per.map((p) => p.alpha))), bgEqAll: per.every((p) => p.eq), stickyN: per.filter((p) => p.sticky).length, rowsN: per.length,
      position: cs0.position, boxShadow: shadow.slice(0, 70), edge: /inset/.test(shadow) && /-\d+(\.\d+)?px\s+0/.test(shadow), headLeft: R2(hq.left), headW: R2(hq.width), headSticky: hcs.position === 'sticky' && hcs.left !== 'auto', headAlpha: R2(parseColor(hcs.backgroundColor)[3]),
      headEq: near(effBg(head).rgb, effBg(hnx).rgb), rowH: R2(rows[0].getBoundingClientRect().height), row2H: rows[1] ? R2(rows[1].getBoundingClientRect().height) : null };
  };
  V.nCols = (i, K) => {
    const w = regs()[i]; const t = w.querySelector('table'); const rr = w.getBoundingClientRect(); const regionLeft = rr.left + w.clientLeft; const regionRight = regionLeft + w.clientWidth;
    const row = t.tBodies[0].rows[0]; const pin = row.cells[K - 1]; const pq = pin.getBoundingClientRect(); const pcs = getComputedStyle(pin);
    const pinned = pcs.position === 'sticky' && pcs.left !== 'auto' && Math.abs(pq.left - regionLeft) <= 0.5; const pinRight = pinned ? pq.right : regionLeft;
    const one = (c, j) => { const q = c.getBoundingClientRect(); const vl = j === K - 1 ? regionLeft : pinRight; const whole = q.left >= vl - 0.5 && q.right <= regionRight + 0.5;
      const x0 = Math.max(q.left, vl) + 1; const x1 = Math.min(q.right, regionRight) - 1; const x = Math.min(Math.max((q.left + q.right) / 2, x0), x1); const y = (q.top + q.bottom) / 2; const el = document.elementFromPoint(x, y);
      return { whole, hit: x1 >= x0 && !!el && c.contains(el), w: R2(q.width), vis: R2(Math.max(0, Math.min(q.right, regionRight) - Math.max(q.left, vl))) }; };
    return [...row.cells].map((c, j) => ({ j, head: one(t.tHead.rows[0].cells[j], j), body: one(c, j) }));
  };
  V.stickyList = () => {
    const out = [];
    regs().forEach((w, ri) => { const t = w.querySelector('table'); if (!t) return;
      const rowsOf = [...(t.tHead ? [...t.tHead.rows].map((r) => ['head', r]) : []), ...(t.tBodies[0] ? [...t.tBodies[0].rows].map((r) => ['body', r]) : [])];
      rowsOf.forEach(([kind, r], rowIdx) => [...r.cells].forEach((c, ci) => { const cs = getComputedStyle(c); if (cs.position === 'sticky' && cs.left !== 'auto') out.push(`r${ri}|${kind}|${kind === 'head' ? 0 : rowIdx - (t.tHead ? t.tHead.rows.length : 0)}|c${ci + 1}|${c.tagName.toLowerCase()}${c.className ? `.${c.className}` : ''}`); })); });
    return out;
  };
  // the cells the Item N rules are meant to pin: every td.wide of a body row sitting at index 1 or 3, and the head cell at that index
  V.expectedPins = () => {
    const out = [];
    regs().forEach((w, ri) => { const t = w.querySelector('table'); if (!t || !t.tBodies[0]) return; const ks = new Set();
      [...t.tBodies[0].rows].forEach((r, rowIdx) => [...r.cells].forEach((c, ci) => { if (c.matches('td.wide')) { ks.add(ci + 1); if (ci + 1 === 1 || ci + 1 === 3) out.push(`r${ri}|body|${rowIdx}|c${ci + 1}|td.${c.className}`); } }));
      for (const k of ks) if ((k === 1 || k === 3) && t.tHead) { const th = t.tHead.rows[0].cells[k - 1]; out.push(`r${ri}|head|0|c${k}|th${th && th.className ? `.${th.className}` : ''}`); } });
    return out;
  };
  V.uncoveredWide = () => { const out = []; regs().forEach((w, ri) => { const t = w.querySelector('table'); if (!t || !t.tBodies[0]) return; for (const r of t.tBodies[0].rows) [...r.cells].forEach((c, ci) => { if (c.matches('td.wide') && ci + 1 !== 1 && ci + 1 !== 3) out.push(`r${ri}|c${ci + 1}`); }); }); return [...new Set(out)]; };
  V.synth = (i, text) => { const w = regs()[i]; const c = w.querySelector('tbody tr td.wide'); const el = c.querySelector('a, span') || c; const old = el.textContent; el.textContent = text; return old; };
  V.unsynth = (i, old) => { const w = regs()[i]; const c = w.querySelector('tbody tr td.wide'); const el = c.querySelector('a, span') || c; el.textContent = old; return true; };
  V.clipOf = (i) => { const w = regs()[i]; const th = w.querySelector('thead th').getBoundingClientRect(); const top = Math.max(0, th.top - 10); return { x: 0, y: top, width: window.innerWidth, height: Math.min(window.innerHeight - top, 380) }; };
  return V;
}

// ---- driver ------------------------------------------------------------------------------------------------------------------------------------
const argv = process.argv.slice(2);
const [repo, url, outDir] = argv;
const flag = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const mode = flag('--mode'); const design = flag('--design'); const build = flag('--build') || design || 'i1';
const shotsDir = flag('--shots') || path.join(outDir || '.', 'shots');
const WIDTHS_FLAG = (flag('--widths') || '').split(',').map((s) => Number(s.trim())).filter((n) => Number.isFinite(n) && n > 0);
const SERVED_ONLY = argv.includes('--served-only');
if (!repo || !url || !outDir || !['p', 'n', 'reg'].includes(mode) || !design) { console.error('usage: node i1-probe.cjs <repo> <base-url> <out-dir> --mode p|n|reg --design <d> --build <label> [--shots dir] [--widths a,b] [--served-only (mode p)]'); process.exit(2); }
if (SERVED_ONLY && mode !== 'p') { console.error('--served-only belongs to mode p (the placeholder matrix on the served CSS)'); process.exit(2); }
const SCHEMES = ['light', 'dark'];
const vpFor = (w) => (w === 390 ? { width: 390, height: 844 } : { width: w, height: w <= 480 ? 780 : 900 });
const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
const env = readEnv(path.join(repo, '.env'));
const target = makeTarget({ cls: 'loopback', base: url, build, tool: 'i1-probe', telemetryDir: process.env.AFLDB_P5_TELEMETRY_DIR });
let browser;
const J = { mode, design, build, startedAt: new Date().toISOString(), items: [], notes: [] };
const images = [];
// F-I1-02 (I2-B): `+` is spelled out before the sanitiser runs, so `s-N+1` and `s-N-1` (or `P1+P3` and `P1-P3`) never share a file name; every other character is replaced as before
const safeName = (name) => String(name).replace(/\+/g, 'plus').replace(/[^A-Za-z0-9_.\-]+/g, '-');
const save = (name, buf) => { fs.mkdirSync(shotsDir, { recursive: true }); const f = `${safeName(name)}.png`; fs.writeFileSync(path.join(shotsDir, f), buf); images.push(f); return f; };
const call = (page, name, ...args) => page.evaluate(([n, a]) => window.__i1[n](...a), [name, args]);

async function mkCtx(vp, scheme) {
  const ctx = await target.newContext(browser, { viewport: vp, deviceScaleFactor: 1 });
  await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url }, { name: 'afldb_consent', value: 'declined', url }]);
  await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* storage unavailable */ } }, scheme);
  return ctx;
}
async function open(route, vp, scheme, allowLogging, fn) {
  if (isLoggingSearch(route) && !allowLogging) throw new Error(`REFUSE: logging URL ${route.slice(0, 60)} in this mode`);
  const ctx = await mkCtx(vp, scheme); const page = await ctx.newPage();
  try {
    const resp = await gotoSettled(page, url + route); await page.waitForTimeout(300);
    await page.evaluate(`(() => { window.__i1 = (${LIB.toString()})(); return true; })()`);
    const theme = await call(page, 'theme');
    return await fn({ page, status: resp ? resp.status() : null, theme, themeOk: theme === scheme });
  } finally { await ctx.close(); }
}
const setCss = (page, text) => page.evaluate((t) => { let s = document.getElementById('i1-style'); if (!s) { s = document.createElement('style'); s.id = 'i1-style'; document.head.appendChild(s); } s.textContent = t; return document.styleSheets.length; }, text);

// ---- the three design hooks (selectors exactly as the committed rules name them) -----------------------------------------------------------------
const DROOT = { 'stats-desk': '.site-design.ds-root.ds-stats-desk[data-site-design="stats-desk"]', 'footy-record': '.site-design.ds-root.ds-footy-record[data-site-design="footy-record"]', 'club-archive': '.site-design.ds-root.ds-club-archive[data-site-design="club-archive"]' };
const PAGE = { 'stats-desk': '.ds-page[data-ds-page="search"]', 'footy-record': '.ds-page.ds-fr-p5-page[data-ds-page="search"]', 'club-archive': '.ds-page[data-ds-page="search"]' };
const BLOCKCLS = { 'stats-desk': '.ds-p5-searchbox', 'footy-record': '.ds-fr-p5-enquiry', 'club-archive': '.ds-ca-enquiry' };
const FIELDTAIL = { 'stats-desk': 'form input[type="search"]', 'footy-record': "form input[type='search']", 'club-archive': 'form input[type="search"]' };
const BOUND = { 'stats-desk': 500, 'footy-record': 480, 'club-archive': 549 };
const WIDTHS = { 'stats-desk': [360, 390, 500, 501, 600, 601], 'footy-record': [360, 390, 480, 481, 600, 601], 'club-archive': [360, 390, 549, 550, 680, 681] };
const TEXTVAR = { 'stats-desk': 'var(--text-muted)', 'footy-record': 'var(--text-faint)', 'club-archive': 'var(--text-faint)' };
const R = () => `${DROOT[design]} ${PAGE[design]}`;
const BLK = () => `${R()} ${BLOCKCLS[design]}`;
const FLD = () => `${BLK()} ${FIELDTAIL[design]}`;
const MAINSEL = () => `${DROOT[design]} .ds-main:has(> .ds-page[data-ds-page="search"])`;
const DRAWN_TEXT = 'Search or ask a question';
async function partCss(page, part, ctx) {
  const mq = (x) => `@media (max-width: ${BOUND[design]}px) { ${x} }`;
  switch (part) {
    case 'P1': return mq(`${FLD()} { padding-inline: 6px; }`);
    case 'P2': return mq(`${BLK()} { padding-inline: 6px; }`);
    case 'P3': { const m = await call(page, 'p3', BLOCKCLS[design]); ctx.p3 = m; return mq(`${BLK()} { margin-inline: ${m}px; }`); }
    case 'P3m': return mq(`${MAINSEL()} { padding-inline: 10px; }`);
    case 'P4': return `${FLD()}::placeholder { font-size: 12px; }`;
    case 'SPINE': return mq(`${BLK()} { border-left-width: 0; }`);
    case 'BORDERS': return mq(`${BLK()} { border-width: 0; }`);
    case 'LS1': return `${FLD()}::placeholder { letter-spacing: -0.01em; }`;
    case 'LS2': return `${FLD()}::placeholder { letter-spacing: -0.02em; }`;
    case 'DRAWN': { const gm = await call(page, 'drawnGeom'); return `${FLD()}::placeholder { color: transparent; } ${BLK()} form { position: relative; } ${BLK()} form::after { content: "${DRAWN_TEXT}"; position: absolute; left: ${gm.left}px; top: ${gm.top}px; height: ${gm.height}px; display: flex; align-items: center; white-space: nowrap; font-size: 12px; font-family: inherit; color: ${TEXTVAR[design]}; pointer-events: none; } ${BLK()} form:has(input[type="search"]:not(:placeholder-shown))::after { display: none; }`; }
    default: if (part.startsWith('FONT:')) return `${FLD()}::placeholder { font-family: ${part.slice(5)}; }`; throw new Error(`unknown part ${part}`);
  }
}
async function applyParts(page, parts) {
  const ctx = {}; let text = '';
  for (const p of parts) { await setCss(page, text); await page.waitForTimeout(60); text += `${await partCss(page, p, ctx)}\n`; }
  await setCss(page, text); await page.waitForTimeout(120); return ctx;
}
function ladder(fonts) {
  if (design === 'stats-desk') return [['today', []], ['P1', ['P1']], ['P1+P3', ['P1', 'P3']], ['P1+P3m', ['P1', 'P3m']]];
  if (design === 'footy-record') return [['today', []], ['P1', ['P1']], ['P1+P2', ['P1', 'P2']], ['P1+P2+P3', ['P1', 'P2', 'P3']], ['P1+P2+P3m', ['P1', 'P2', 'P3m']]];
  const base = ['P4', 'P1', 'P2'];
  return [['11px today', []], ['11px P1', ['P1']], ['11px P1+P2', ['P1', 'P2']], ['11px P1+P2+P3', ['P1', 'P2', 'P3']], ['11px P1+P2+P3m', ['P1', 'P2', 'P3m']],
    ['12px P4', ['P4']], ['12px P4+P1', ['P4', 'P1']], ['12px P4+P1+P2', base], ['12px P4+P1+P2+P3', [...base, 'P3']], ['12px P4+P1+P2+P3m', [...base, 'P3m']],
    ['ALT spine-0 (on 12px P4+P1+P2+P3)', [...base, 'SPINE', 'P3']], ['ALT spine+borders-0', [...base, 'BORDERS', 'P3']], ['ALT letter-spacing -0.01em', [...base, 'P3', 'LS1']], ['ALT letter-spacing -0.02em', [...base, 'P3', 'LS2']],
    ...fonts.map((f) => [`ALT font ${f}`, [...base, 'P3', `FONT:"${f}"`]]), ['ALT CSS-drawn fixed text', [...base, 'P3', 'DRAWN']]];
}
const compact = (m) => ({ doc: m.doc, fields: m.fields.map((f) => ({ i: f.i, where: f.where, h: f.rect.h, rect: f.rect, contentWidth: f.contentWidth, padL: f.padL, padR: f.padR, fontSize: f.fontSize, inputLetterSpacing: f.inputLetterSpacing, ph: f.ph, buttons: f.buttons, strings: f.strings, minMargin: f.minMargin })) });
async function formShot(page, name) {
  try { const gm = await page.evaluate(() => { const i = document.querySelector('main#main form.search-form'); const r = i.getBoundingClientRect(); return { x: Math.max(0, r.left - 24), y: Math.max(0, r.top + window.scrollY - 24), w: Math.min(window.innerWidth - Math.max(0, r.left - 24), r.width + 48), h: r.height + 48 }; });
    return save(name, await page.screenshot({ fullPage: true, clip: { x: gm.x, y: gm.y, width: gm.w, height: gm.h }, animations: 'disabled', caret: 'hide' })); } catch (e) { J.notes.push(`shot ${name}: ${String(e.message).split('\n')[0].slice(0, 100)}`); return null; }
}

// ---- Part P ----------------------------------------------------------------------------------------------------------------------------------------
async function partP(route, w, scheme) {
  const vp = vpFor(w); const tag = `${route.includes('aflw') ? 'aflw' : 'afl'}__${w}__${scheme}`;
  await open(route, vp, scheme, false, async ({ page, status, theme, themeOk }) => {
    const item = { route, width: w, scheme, status, theme, themeOk, viewport: vp }; J.items.push(item);
    const cfgRes = await call(page, 'cfg'); item.configured = cfgRes; const cfg = cfgRes.list;
    item.fonts = await call(page, 'fonts'); await call(page, 'blur'); await page.waitForTimeout(150);
    item.chain = await call(page, 'chain'); const m0 = await call(page, 'measure', cfg); item.empty = compact(m0);
    // focused
    item.focused = []; item.populated = []; const n = await call(page, 'count');
    for (let i = 0; i < n; i++) {
      await call(page, 'blur'); await call(page, 'focus', i); await page.waitForTimeout(250); const mf = await call(page, 'measure', cfg); item.focused.push({ field: i, ...compact(mf).fields[i], doc: mf.doc, activeIsField: await page.evaluate((k) => document.activeElement === Array.from(document.querySelectorAll('input[placeholder]')).filter((e) => e.getClientRects().length > 0 && e.type !== 'hidden')[k], i) });
      await call(page, 'blur');
    }
    // populated: the longest configured string (by the placeholder font) typed with fill, a pointer click, End, then cleared
    const longest = (f) => f.strings.slice().sort((a, b) => b[1] - a[1])[0][0];
    const pageField = m0.fields.find((f) => f.where === 'page'); const longestText = pageField ? longest(pageField) : cfg.slice().sort((a, b) => b.length - a.length)[0];
    for (let i = 0; i < n; i++) {
      const hd = (await page.evaluateHandle((k) => Array.from(document.querySelectorAll('input[placeholder]')).filter((e) => e.getClientRects().length > 0 && e.type !== 'hidden')[k], i)).asElement();
      const rec = { field: i, text: longestText, textLength: longestText.length };
      try {
        await hd.fill(longestText); await page.waitForTimeout(350); await hd.click({ position: { x: 6, y: 6 } }); await page.keyboard.press('End'); await page.waitForTimeout(300);
        rec.read = await call(page, 'pop', i);
        if (i === 0 && (w === 360 || w === 390)) rec.shot = await formShot(page, `i1__${design}__${tag}__populated`);
        await hd.fill(''); await page.waitForTimeout(250); await call(page, 'blur'); await page.waitForTimeout(150);
        const after = await call(page, 'measure', cfg); rec.placeholderBack = after.fields[i] ? after.fields[i].strings[0][0].length > 0 : null; rec.docAfter = after.doc;
      } catch (e) { rec.error = String(e.message).split('\n')[0].slice(0, 160); }
      item.populated.push(rec);
    }
    if (w === 360 || w === 390) item.shotToday = await formShot(page, `i1__${design}__${tag}__today-empty`);
    // R17-388-01 (MED, targeted review, 13 Dec 2026): frames of the PAGE field (`main#main input[name="q"]`, not input index 0, which is the header field) showing (a) the widest
    // configured string at rest (focus stops the typewriter, SearchBox.tsx:71-72; the placeholder attribute is then set to that string and its survival read back) and
    // (b) the same string typed (fill, click, End). --served-only at 360 and 390 only. Both are restored afterwards (attribute and value).
    if (SERVED_ONLY && (w === 360 || w === 390)) {
      const pf = (await page.$('main#main input[name="q"]'));
      const vis = { pageFieldFound: !!pf, text: longestText };
      if (pf) {
        try {
          const orig = await pf.getAttribute('placeholder');
          await pf.focus(); await page.waitForTimeout(300);
          await pf.evaluate((e, t) => e.setAttribute('placeholder', t), longestText); await page.waitForTimeout(500);
          vis.attrSurvives = (await pf.getAttribute('placeholder')) === longestText;
          vis.atRest = await pf.evaluate((e) => { const cs = getComputedStyle(e); const ps = getComputedStyle(e, '::placeholder'); const c = document.createElement('canvas').getContext('2d');
            c.font = `${ps.fontStyle} ${ps.fontWeight} ${ps.fontSize} ${ps.fontFamily}`; const ls = parseFloat(ps.letterSpacing) || 0; const t = e.getAttribute('placeholder');
            const tw = c.measureText(t).width + ls * t.length; const cw = e.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
            return { textWidth: Math.round(tw * 100) / 100, contentWidth: Math.round(cw * 100) / 100, margin: Math.round((cw - tw) * 100) / 100, fontSize: ps.fontSize, letterSpacing: ps.letterSpacing, inputLetterSpacing: cs.letterSpacing }; });
          vis.shotWidest = await formShot(page, `i1__${design}__${tag}__widest-at-rest`);
          await pf.fill(longestText); await page.waitForTimeout(350); await pf.click({ position: { x: 6, y: 6 } }); await page.keyboard.press('End'); await page.waitForTimeout(300);
          vis.typed = await pf.evaluate((e) => ({ scrollWidth: e.scrollWidth, clientWidth: e.clientWidth, caretAtEnd: e.selectionStart === e.value.length, scrollLeft: e.scrollLeft, letterSpacing: getComputedStyle(e).letterSpacing }));
          vis.shotTyped = await formShot(page, `i1__${design}__${tag}__typed-page`);
          await pf.fill(''); if (orig !== null) await pf.evaluate((e, t) => e.setAttribute('placeholder', t), orig); await call(page, 'blur'); await page.waitForTimeout(150);
        } catch (e) { vis.error = String(e.message).split('\n')[0].slice(0, 160); }
      }
      item.pageFieldVisual = vis;
    }
    // rungs, cumulative, empty state
    item.configs = {};
    const curFam = pageField && pageField.ph ? String(pageField.ph.family).split(',')[0].replace(/["']/g, '').trim() : '';
    item.currentFamily = curFam;
    // --served-only (I2-B): the ladder's first entry only (today / 11px today = the CSS as served, nothing injected, no ALT); the rest of the output shape is unchanged
    item.servedOnly = SERVED_ONLY; const rungs = ladder(item.fonts.filter((f) => f !== curFam));
    for (const [name, parts] of SERVED_ONLY ? rungs.slice(0, 1) : rungs) {
      if (name === 'today' || name === '11px today') { item.configs[name] = { parts, ...compact(m0) }; continue; }
      try {
        await call(page, 'blur'); const ctx = await applyParts(page, parts); const m = await call(page, 'measure', cfg); const rec = { parts, ctx, ...compact(m), gap: await call(page, 'gap'), chain: undefined };
        rec.chain = await call(page, 'chain'); if (parts.includes('DRAWN')) rec.drawn = await call(page, 'drawnRead');
        if ((name === 'P1+P3' || name === 'P1+P2+P3' || name === '12px P4+P1+P2+P3') && (w === 360 || w === 390)) rec.shot = await formShot(page, `i1__${design}__${tag}__${name.replace(/[^A-Za-z0-9+]/g, '')}`);
        item.configs[name] = rec;
      } catch (e) { item.configs[name] = { parts, error: String(e.message).split('\n')[0].slice(0, 160) }; }
      await setCss(page, ''); await page.waitForTimeout(80);
    }
    const lines = Object.entries(item.configs).filter(([, c]) => c.fields).map(([k, c]) => `${k}:${c.fields.filter((f) => f.where === 'page').map((f) => f.minMargin).join('/')}${c.doc && c.doc.over ? '!OVER' : ''}`);
    console.log(`P ${design} ${route} ${w} ${scheme} fields=${n} configured=${cfg.length} | ${lines.join(' ').slice(0, 260)}`);
  });
}

// ---- Part N ----------------------------------------------------------------------------------------------------------------------------------------
const NL_ROUTE = '/search?q=goals%20after%20the%20siren%20to%20win';
const SDR = `${DROOT['stats-desk']} .ds-page[data-ds-page="search"] .ds-p5-nl .table-wrap`;
function itemNCss() {
  const hs = (k) => `${SDR} table:has(> tbody > tr > td.wide:nth-child(${k})) > thead > tr > th:nth-child(${k})`;
  return `@media (max-width: 760px) {
  ${SDR} tbody td.wide, ${hs(1)}, ${hs(3)} { position: sticky; left: 0; z-index: 1; min-width: 9rem; width: 9rem; white-space: normal; overflow-wrap: anywhere; box-shadow: inset -1px 0 0 var(--text-faint); }
  ${SDR} tbody td.wide { background: var(--bg); }
  ${SDR} tbody tr:hover > td.wide { background: var(--bg-hover); }
  ${hs(1)}, ${hs(3)} { background: var(--bg-subtle); }
}`;
}
const SYN30 = 'Montgomery Featherstonehaugh J';
async function sweep(page, i, K, label, w, scheme, shotAt) {
  await call(page, 'focusTop', i); await page.waitForTimeout(150);
  await call(page, 'setScroll', i, 0); await page.waitForTimeout(220); const r0 = await call(page, 'nRead', i, K); const N = r0.offset; const max = r0.max;
  const clampS = (s) => Math.max(0, Math.min(max, s));
  const samples = [['0', 0], ['N-1', N - 1], ['N', N], ['N+1', N + 1], ['max/2', max / 2], ['max', max]].map(([k, s]) => [k, clampS(Math.round(s * 100) / 100)]);
  const sweepS = []; for (let s = 0; s <= max; s += 20) sweepS.push(s);
  const all = [...samples.map(([k, s]) => ({ k, s })), ...sweepS.map((s) => ({ k: null, s })), { k: null, s: max }];
  const out = { label, N, max, region: { cw: r0.cw, regionLeft: r0.regionLeft }, samples: [], colsSeen: {}, colW: {}, colVisMax: {}, shots: [] };
  const ncols = (await call(page, 'nCols', i, K)).length; for (let j = 0; j < ncols; j++) out.colsSeen[j] = false;
  for (const { k, s } of all) {
    await call(page, 'setScroll', i, s); await page.waitForTimeout(200); const r = await call(page, 'nRead', i, K); const cols = await call(page, 'nCols', i, K);
    for (const c of cols) { if (c.head.whole && c.head.hit && c.body.whole && c.body.hit) out.colsSeen[c.j] = true; out.colW[c.j] = c.body.w; out.colVisMax[c.j] = Math.max(out.colVisMax[c.j] || 0, Math.min(c.head.vis, c.body.vis)); }
    if (k) {
      const expected = r.regionLeft + Math.max(0, N - r.sl); const left = (v) => Math.abs(v - expected) <= 0.5;
      const rec = { k, s: r.sl, expectedLeft: R2(expected), leftMin: r.leftMin, leftMax: r.leftMax, leftOk: left(r.leftMin) && left(r.leftMax), position: r.position, alphaMin: r.alphaMin, bgEqAll: r.bgEqAll, edge: r.edge, cellW: r.cellW, window: R2(r.cw - r.cellW),
        headLeft: r.headLeft, headSame: Math.abs(r.headLeft - r.cellLeft) <= 0.5, headSticky: r.headSticky, headAlpha: r.headAlpha, headEq: r.headEq, stickyN: r.stickyN, rowsN: r.rowsN, cellH: r.cellH, rowH: r.rowH,
        seasonRoundWhole: k === '0' ? cols.filter((c) => c.j < K - 1).every((c) => c.head.whole && c.head.hit && c.body.whole && c.body.hit) : null };
      const geq = r.sl + 0.01 >= N || Math.abs(r.leftMin - r.regionLeft) <= 0.5;
      rec.pinChecks = geq ? { alpha1: r.alphaMin === 1, bgEqual: r.bgEqAll, edge: r.edge, windowOk: rec.window >= 120, headSame: rec.headSame && r.headSticky && r.headAlpha === 1 } : null;
      out.samples.push(rec);
      if (shotAt && ['0', 'N+1', 'max'].includes(k)) { try { const clip = await call(page, 'clipOf', i); const f = save(`i1__sd__nl-after-siren__${w}__${scheme}__${label}__s-${k.replace('/', '')}`, await page.screenshot({ clip, animations: 'disabled', caret: 'hide' })); out.shots.push(f); } catch (e) { J.notes.push(`n shot ${w} ${scheme} ${label} ${k}: ${String(e.message).split('\n')[0].slice(0, 80)}`); } }
    }
  }
  out.colsWholeSomewhere = Object.values(out.colsSeen).every(Boolean);
  const sNum = samples.find(([k]) => k === 'max')[1];
  out.partlyOutside = { cellW: r0.cellW, N, cw: r0.cw, hiddenAtS0: R2(Math.max(0, N + r0.cellW - r0.cw)), sRange: N + r0.cellW - r0.cw > 0 ? `0 <= s < ${R2(N + r0.cellW - r0.cw)}` : 'none', maxS: sNum };
  return out;
}
const R2 = (n) => Math.round(n * 100) / 100;
async function partN(w, scheme) {
  const vp = vpFor(w); const route = ROUTES.find((r) => r.name === 'nl-after-siren-event');
  await open(NL_ROUTE, vp, scheme, true, async ({ page, status, theme, themeOk }) => {
    const item = { route: NL_ROUTE, width: w, scheme, status, theme, themeOk, viewport: vp }; J.items.push(item);
    if (route && needsState(route)) { const st = await assertDom(page, route.state, { status, strict: false }); item.state = { ok: st.ok, kind: st.kind, problems: st.problems }; }
    const loc = await call(page, 'nRegion'); item.regionInfo = loc; const hit = loc.hits.find((h) => h.K === 3 && h.head[2] === 'Player') || loc.hits[0];
    if (!hit) { item.error = 'no table with a td.wide found'; return; }
    item.table = { index: hit.i, K: hit.K, head: hit.head, rows: hit.rows, cols: hit.cols, wideCountRow1: hit.wideCountRow1 };
    item.matchMedia760 = await page.evaluate(() => window.matchMedia('(max-width: 760px)').matches); item.docOverflow = await call(page, 'docOverflow');
    item.stickyControl = (await call(page, 'stickyList')).length;
    if (w >= 761) { await setCss(page, itemNCss()); await page.waitForTimeout(250); item.stickyRules = (await call(page, 'stickyList')).length; item.note = 'no sticky cell is expected at 761 and wider (served and injected)'; return; }
    item.control = await sweep(page, hit.i, hit.K, 'control', w, scheme, (w === 360 || w === 390) && scheme === 'light');
    await setCss(page, itemNCss()); await page.waitForTimeout(300); item.stickyRules = (await call(page, 'stickyList')).length;
    item.rules = await sweep(page, hit.i, hit.K, 'rules', w, scheme, w === 360 || w === 390);
    // synthetic 30-character player name in row 1 (labelled SYNTHETIC)
    const old = await call(page, 'synth', hit.i, SYN30); item.synthetic = { label: 'SYNTHETIC 30-character player name written into row 1 td.wide', text: SYN30, reads: [] };
    for (const [k, s] of [['N+1', item.rules.N + 1], ['max', item.rules.max]]) { await call(page, 'focusTop', hit.i); await call(page, 'setScroll', hit.i, Math.min(item.rules.max, s)); await page.waitForTimeout(220); const r = await call(page, 'nRead', hit.i, hit.K);
      item.synthetic.reads.push({ k, sl: r.sl, cellW: r.cellW, cellH: r.cellH, rowH: r.rowH, row2H: r.row2H, window: R2(r.cw - r.cellW), left: r.cellLeft, regionLeft: r.regionLeft, pinned: Math.abs(r.cellLeft - r.regionLeft) <= 0.5 }); }
    await call(page, 'unsynth', hit.i, old);
    if (w <= 390) { // P3m (the .ds-main alternative): the O-1 region widths on /search with the main gutter at 10px
      const before = await call(page, 'regionWidths'); await setCss(page, `${itemNCss()}\n@media (max-width: 760px) { ${MAINSEL_SD()} { padding-inline: 10px; } }`); await page.waitForTimeout(250);
      item.p3m = { before, after: await call(page, 'regionWidths'), docOverflow: await call(page, 'docOverflow') };
    }
    await setCss(page, '');
    console.log(`N ${w} ${scheme} K=${hit.K} N=${item.rules.N} max=${item.rules.max} control@max pinned=${item.control.samples.find((s) => s.k === 'max').leftOk} rules=${item.rules.samples.map((s) => `${s.k}:${s.leftOk}`).join(',')} cols=${item.rules.colsWholeSomewhere}`);
  });
}
const MAINSEL_SD = () => `${DROOT['stats-desk']} .ds-main:has(> .ds-page[data-ds-page="search"])`;

// ---- regression read -------------------------------------------------------------------------------------------------------------------------------
async function partReg(route) {
  const vp = vpFor(390);
  await open(route.path, vp, 'light', true, async ({ page, status, theme, themeOk }) => {
    const item = { name: route.name, kind: route.state && route.state.kind, route: route.path, status, theme, themeOk }; J.items.push(item);
    item.regions = (await call(page, 'nRegion')).regions; item.uncoveredWide = await call(page, 'uncoveredWide'); item.expected = await call(page, 'expectedPins');
    item.before = await call(page, 'stickyList'); await setCss(page, itemNCss()); await page.waitForTimeout(300); item.after = await call(page, 'stickyList'); await setCss(page, '');
    const eq = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
    item.sameCells = eq(item.before, item.after); item.afterEqualsExpected = eq(item.after.slice().sort(), item.expected.slice().sort()); item.beforeEqualsExpected = eq(item.before.slice().sort(), item.expected.slice().sort());
    console.log(`REG ${route.name} regions=${item.regions} before=${item.before.length} after=${item.after.length} same=${item.sameCells} afterEqExpected=${item.afterEqualsExpected} uncovered=${item.uncoveredWide.length}`);
  });
}

// ---- --served-only summary (I2-B; binding at M4/M5 when run on the build served at Y, R16-388-09) -------------------------------------------------------------------------
// Per width: the minimum margin (px; 4 needed; transparent placeholders are not counted, as the spec's rule) over every configured string of the page field and the header field, AFL and AFLW, light and dark,
// empty and focused; and the hard-limit readings of the same loads: placeholder font size (>= 12), placeholder contrast, field and submit-button boxes, the input's own font size, page overflow, and the populated
// state (caret reachable, last character inside the content box and not under the button). Club Archive also records the computed ::placeholder letter-spacing and the input's own (must be `normal`).
function servedSummary() {
  const by = {}; const min = (a, b) => (a === null || b < a ? b : a); const rg = (set, v) => { set.lo = set.lo === undefined ? v : Math.min(set.lo, v); set.hi = set.hi === undefined ? v : Math.max(set.hi, v); };
  for (const it of J.items) {
    if (!it.empty) continue;
    const b = by[it.width] || (by[it.width] = { loads: 0, minMargin: null, page: null, header: null, afl: null, aflw: null, phFont: null, contrast: null, fieldH: {}, inputFont: new Set(), buttons: new Set(), overflow: 0, populatedBad: 0, populated: 0, themeBad: 0, lsPh: new Set(), lsInput: new Set(), transparentHeaders: 0 });
    b.loads += 1; if (it.themeOk === false) b.themeBad += 1;
    const aflw = String(it.route).includes('aflw'); const fields = [...it.empty.fields, ...(it.focused || [])];
    for (const f of fields) {
      const tr = !!(f.ph && f.ph.transparent); if (tr) b.transparentHeaders += 1;
      if (f.where === 'page') { rg(b.fieldH, f.h); b.inputFont.add(f.fontSize); b.lsInput.add(f.inputLetterSpacing); if (f.ph) b.lsPh.add(f.ph.letterSpacing); for (const bt of f.buttons || []) b.buttons.add(`${bt.w}x${bt.h}`); }
      if (tr || !f.ph || !Number.isFinite(f.minMargin)) continue;
      b.minMargin = min(b.minMargin, f.minMargin); if (f.where === 'page') b.page = min(b.page, f.minMargin); else if (f.where === 'header') b.header = min(b.header, f.minMargin);
      if (aflw) b.aflw = min(b.aflw, f.minMargin); else b.afl = min(b.afl, f.minMargin);
      b.phFont = min(b.phFont, f.ph.fontSize); b.contrast = b.contrast === null ? f.ph.contrast : Math.min(b.contrast, f.ph.contrast);
    }
    if ((it.empty.doc && it.empty.doc.over) || (it.focused || []).some((f) => f.doc && f.doc.over) || (it.populated || []).some((p) => p.read && p.read.doc && p.read.doc.over)) b.overflow += 1;
    for (const p of it.populated || []) { b.populated += 1; const r = p.read; if (p.error || !r || !r.caretAtEnd || !r.reachEnd || !r.lastInside || r.underButton) b.populatedBad += 1; }
  }
  const out = {};
  for (const [w, b] of Object.entries(by)) {
    out[w] = { loads: b.loads, minMargin: b.minMargin, minMarginPage: b.page, minMarginHeader: b.header, minMarginAfl: b.afl, minMarginAflw: b.aflw, marginOk: b.minMargin !== null && b.minMargin >= 4, placeholderFontMin: b.phFont, fontOk: b.phFont !== null && b.phFont >= 12,
      placeholderContrastMin: b.contrast, pageFieldHeight: { min: b.fieldH.lo, max: b.fieldH.hi }, submitButtonBoxes: [...b.buttons], inputFontSizes: [...b.inputFont], pageOverflowLoads: b.overflow, populatedReads: b.populated, populatedProblems: b.populatedBad, themeNotConfirmed: b.themeBad,
      transparentFieldReads: b.transparentHeaders, placeholderLetterSpacing: [...b.lsPh], inputLetterSpacing: [...b.lsInput], inputLetterSpacingNormal: [...b.lsInput].every((x) => x === 'normal') };
  }
  return out;
}

// ---- main ------------------------------------------------------------------------------------------------------------------------------------------
(async () => {
  browser = await chromium.launch(); fs.mkdirSync(outDir, { recursive: true });
  const step = async (label, f) => { try { await f(); } catch (e) { const m = String(e && e.message ? e.message : e).split('\n')[0].slice(0, 200); J.notes.push(`STEP ${label}: ${m}`); console.log(`STEP ERROR ${label}: ${m}`); } };
  if (mode === 'p') {
    const widths = WIDTHS_FLAG.length ? WIDTHS_FLAG : WIDTHS[design];
    for (const route of ['/search', '/search?scope=aflw']) for (const w of widths) for (const s of SCHEMES) await step(`P ${route} ${w} ${s}`, () => partP(route, w, s));
    if (SERVED_ONLY) {
      J.servedSummary = servedSummary(); J.servedOnly = true;
      for (const [w, x] of Object.entries(J.servedSummary)) console.log(`SERVED ${design} w=${w} loads=${x.loads} minMargin=${x.minMargin} (page ${x.minMarginPage}, header ${x.minMarginHeader}; afl ${x.minMarginAfl}, aflw ${x.minMarginAflw}) marginOk=${x.marginOk} | phFont>=${x.placeholderFontMin} contrast>=${x.placeholderContrastMin} fieldH=${x.pageFieldHeight.min}-${x.pageFieldHeight.max} buttons=${x.submitButtonBoxes.join('|')} inputFont=${x.inputFontSizes.join('|')} overflowLoads=${x.pageOverflowLoads} populatedProblems=${x.populatedProblems}/${x.populatedReads} | placeholderLS=${x.placeholderLetterSpacing.join('|')} inputLS=${x.inputLetterSpacing.join('|')} inputLSnormal=${x.inputLetterSpacingNormal}`);
    }
  } else if (mode === 'n') {
    if (design !== 'stats-desk') throw new Error('Part N is Stats Desk only');
    const widths = WIDTHS_FLAG.length ? WIDTHS_FLAG : [360, 390, 760, 761];
    for (const s of SCHEMES) for (const w of widths) await step(`N ${w} ${s}`, () => partN(w, s));
  } else {
    if (design !== 'stats-desk') throw new Error('the regression read is Stats Desk only');
    const names = (flag('--names') || '').split(',').filter(Boolean);
    const list = ROUTES.filter((r) => r.group === 'p5-nl' && isLoggingSearch(r.path) && r.expect === 200 && r.name !== 'nl-after-siren-event' && (names.length ? names.includes(r.name) : /^(nl-|legacy-)/.test(r.name)));
    J.plannedInstances = list.map((r) => r.name);
    for (const r of list) await step(`REG ${r.name}`, () => partReg(r));
  }
  await browser.close();
  J.finishedAt = new Date().toISOString(); J.telemetry = target.report(); J.images = images;
  const file = path.join(outDir, `i1-${mode}-${build}.json`); fs.writeFileSync(file, JSON.stringify(J, null, 1));
  const t = J.telemetry; console.log(`i1-probe ${mode} ${build} done: ${J.items.length} items, ${images.length} images, logging=${t.logging} autocomplete=${t.autocomplete} rscPrefetch=${t.rscPrefetch} beacons=${t.beacons} blocked=${t.blocked.length} refused=${t.refused.length} notes=${J.notes.length}`);
  for (const n of J.notes.slice(0, 12)) console.log(`NOTE ${n}`);
})().catch((e) => { console.error('FAILED', e && e.stack); process.exit(1); });
