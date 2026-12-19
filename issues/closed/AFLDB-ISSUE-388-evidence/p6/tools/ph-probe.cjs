// deploy | ISSUE-388 P5 N1 corrected placeholder probe with CDP text area and pixel check
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P5 N1 (14 Dec 2026, plan PLAN-issue388-p5-amendments-o1b.md 15.13j N1, 15.13k R19-388-01..08): the CORRECTED placeholder measure, one tool for N1 now and N4 later. MEASURES and reports; chooses no fix.
// Through the kit's lib-telemetry (run-tag header, pacer, ledger, beacon sink, loopback only), the beta cookie, consent declined, the stored theme by init script (documentElement.dataset.theme read back).
//   textArea  (R19-388-03) per visible field, EMPTY state, a non-empty placeholder pinned: CDP DOM.describeNode {pierce:true, depth:-1} on the input reaches its user-agent shadow tree; DOM.getBoxModel per node;
//             widths from the CONTENT QUAD (never BoxModel.width). textArea = min(placeholder element width, inner editor width). If pierce returns no user-agent shadow tree the run STOPS (exit 3, no fallback).
//   margin    = textArea - textWidth (R19-388-01: a missing or non-numeric textArea is a FAIL for every non-transparent row); contentMargin = contentWidth - textWidth is recorded only.
//   pixel     (R19-388-02) the at-rest frame of the field with the WIDEST configured string pinned (focus stops the typewriter, the attribute is set and read back), device scale factor 1, decoded in a separate
//             about:blank page (canvas); ink = a pixel whose colour differs from the band's modal colour by more than INK_THR (max channel difference, of 255); band = the input's content box horizontally, and the text row vertically (the content centre +/- max(6, 0.6 x the placeholder font size) px, so an inset focus ring at the field's edge is never read as ink). inkClear = textAreaRight - inkRight.
//             REFERENCE extent = the same field with `<field>::-webkit-search-cancel-button { display: none }` injected on that field only. PASS = abs(inkExtent - inkExtentRef) <= 1 and inkClear >= 4.
//   states    empty, focused, populated (longest string, End), cleared by a pointer click on the cancel button, typed again, Escape with text, the suggestions list (reads only, ledgered).
// Modes: cause (A: served CSS vs the cancel button hidden, 360 and 390, light, /search and /players), served (B + D: served CSS, the whole matrix, before-set frames), candidate (C: the committed-selector candidate rule injected),
//        popload (N4, R19-388-07: populated on load, /search?q=<an existing p5-nl.json logging query> at 360 and 390, light and dark: a LOGGING load each, planned, tagged, paced and ledgered by the target).
// P6 S3 (15 Dec 2026): a `filter` field is every input[type=search] with a placeholder inside main#main that is not the page SearchBox: the TableFilters text fields of the P6 routes (E9). Its selector is the
//        generic `main#main form input[type="search"]` (S2 owns the design CSS; the probe MEASURES the field as served). Routes: `node routes.cjs ph-routes p6` (run.sh phase `ph`).
// P6 S4a (15 Dec 2026, F-S4a-05): the TableFilters fields sit in a CLOSED `<details>`; the probe now opens the closed ancestors (as a reader does) before tagging, refuses to measure a field that is not painted (fail closed, pixel FAIL),
//        and refuses a pixel read when the field moved between the rect read and the end of the screenshot. `--name=value` single-token flags are accepted (run.sh passes one optional extra argument); `--no-open-details` is a negative control only.
// P6 S6a (16 Dec 2026, owner instruction 16 Dec item 3, brief 104): the S4v viewers judged placeholder clipping from a `before__` frame shot mid-typewriter ("Search AFLW players and cl"; SearchBox.tsx types 40 ms per
//        character, holds the full string max(1200, interval) ms, deletes at 25 ms). The out-of-date item was that FRAME (and the absence of a completed-string measure), not the pinned-widest assertion nor the hook's width rule.
//        (1) served mode: the `before__` frame is shot only when every animated field (configured list > 1) shows a FULL configured string unchanged for >= 300 ms (in-page poll, timeout 20 s, then NO frame and a counted FAIL
//        `typewriter-not-complete`), and a MutationObserver proves the attribute did not move while the shot was taken (else retry, up to 3, then FAIL `typewriter-interrupted`). Each animated field also gets `f.completed` =
//        {text, textWidth, textArea, margin, fontPx, pixel, verdict}: the RENDERED completed string, unpinned and unfocused (canvas width in the computed ::placeholder font, CDP text area, clearance >= 4, font >= 12 px, the
//        same pixelCheck: ink clear >= 4 and extent against the cancel-suppressed reference). A transparent placeholder is NA-transparent as everywhere else. Every pinned-widest assertion below is unchanged.
//        (2) `--mode completed --routes <list> --widths <list>` (both required; light and dark): per load and animated field, the natural cycle (no pin, no focus, pointer away) is followed through EVERY configured string;
//        per string: the measure above, a viewport shot `cmp__<design>__<route>__<w>__<scheme>__<where><i>__s<k>.png` and the field crop `...__s<k>__served.png`; a configured string never completed is a FAIL.
//        (3) `--expect-filter N` (served mode only): the count of `filter` fields measured must equal N and every one PASS (pixel PASS, no row failure, no error); prints `EXPECT-FILTER PASS N/N` or `EXPECT-FILTER FAIL got=<n> pass=<p> expected=<N>`
//        and exits 5. run.sh `ph` passes fr 80, sd 64, ca 64 on the default matrix only. A completed-string FAIL exits 4 (fatal 3). `--tw-timeout <ms>` overrides the 20 s wait (default kept).
// Usage: node ph-probe.cjs <repo-with-playwright> <base-url> <out-dir> --mode cause|served|candidate|popload|completed --design <d> --build <label> [--shots <dir>] [--widths a,b] [--routes /a,/b] [--inject <css-file>] [--no-states] [--query /search?q=...] [--expect-filter N] [--tw-timeout ms]
//        AFLDB_P5_TELEMETRY_DIR is required (the pacer / ledger directory); AFLDB_P5_PLANNED_LOADS and AFLDB_P5_PASS_ID label the loads (this probe makes no logging load).
// Output: <out-dir>/ph-<mode>-<build>.json and images under --shots. No secret, cookie, DSN or HTML body is written.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { makeTarget, readEnv, betaCookie, gotoSettled, isLoggingSearch } = require('./lib-telemetry.cjs');

// ---- the in-page library: stringified and evaluated once per page --------------------------------------------------------------------------------
function LIB() {
  const V = {}; const R2 = (n) => Math.round(n * 100) / 100; const vis = (el) => el.getClientRects().length > 0;
  const alphaOf = (color) => { const c = color.trim().toLowerCase(); if (c === 'transparent') return 0; const slash = /\/\s*([\d.]+)(%?)\s*\)$/.exec(c); if (slash) return parseFloat(slash[1]) / (slash[2] ? 100 : 1); const legacy = /^rgba\(\s*[^,]+,[^,]+,[^,]+,\s*([\d.]+)(%?)\s*\)$/.exec(c); return legacy ? parseFloat(legacy[1]) / (legacy[2] ? 100 : 1) : null; };
  const whereOf = (el) => (el.name === 'q' && el.closest('main#main') !== null && el.closest('form.search-form') !== null ? 'page' : el.closest('[data-ds-home-search]') !== null ? 'home' : (el.closest('[data-ds-search]') !== null || el.closest('header') !== null) ? 'header' : (el.type === 'search' && el.closest('main#main') !== null) ? 'filter' : 'other');
  const fieldEls = () => Array.from(document.querySelectorAll('input[placeholder]')).filter((el) => vis(el) && el.type !== 'hidden' && whereOf(el) !== 'other');
  const el = (i) => document.querySelector(`input[data-ph-i="${i}"]`);
  // P6 S4a F-S4a-05: a TableFilters text field lives in a CLOSED `<details>` (the filter panel) whose content Chromium still reports boxes for (getClientRects non-empty) while the pixels there are the NEXT visible content, so the
  // probe read a field that is not painted. A reader opens the disclosure to type in the field; the probe does the same (instant, no animation) before it tags and measures. Only closed ancestors of a text field with a placeholder in main#main.
  V.openDetails = () => { let n = 0; for (const e of Array.from(document.querySelectorAll('main#main input[type="search"][placeholder]'))) { const closed = []; for (let a = e.parentElement; a; a = a.parentElement) if (a.tagName === 'DETAILS' && !a.open) closed.push(a); for (const d of closed.reverse()) { d.open = true; n += 1; } } return n; };
  // fail closed: a field is "shown" only with no closed <details> ancestor and checkVisibility() true (it is painted, not merely boxed)
  V.shown = (i) => { const e = el(i); for (let a = e.parentElement; a; a = a.parentElement) if (a.tagName === 'DETAILS' && !a.open) return false; return typeof e.checkVisibility === 'function' ? e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true }) : true; };
  V.docOverflow = () => { const sw = document.documentElement.scrollWidth; const iw = window.innerWidth; return { sw, iw, over: sw > iw }; };
  V.blur = () => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); };
  V.theme = () => document.documentElement.dataset.theme ?? null;
  V.top = () => { window.scrollTo(0, 0); return true; };
  V.tag = () => { document.querySelectorAll('[data-ph-i]').forEach((e) => e.removeAttribute('data-ph-i'));
    return fieldEls().map((e, i) => { e.setAttribute('data-ph-i', String(i)); const r = e.getBoundingClientRect(); return { i, where: whereOf(e), name: e.name, id: e.id, placeholder: e.getAttribute('placeholder'), box: { l: R2(r.left + scrollX), t: R2(r.top + scrollY), w: R2(r.width), h: R2(r.height) } }; }); };
  V.cfg = () => { // the AFL / AFLW configured strings of the page (port of readConfiguredPlaceholders)
    const found = new Set(); const sources = [];
    const take = (value, source) => { if (!Array.isArray(value)) return; if (!sources.includes(source)) sources.push(source); for (const s of value) if (typeof s === 'string' && s.trim() !== '') found.add(s); };
    for (const e of Array.from(document.querySelectorAll('[data-ds-placeholders]'))) { try { take(JSON.parse(e.getAttribute('data-ds-placeholders') || '[]'), 'data-ds-placeholders'); } catch { /* not JSON */ } }
    const chunks = []; const flight = self.__next_f; if (Array.isArray(flight)) for (const e of flight) if (Array.isArray(e) && typeof e[1] === 'string') chunks.push(e[1]);
    for (const s of Array.from(document.querySelectorAll('script:not([src])'))) chunks.push((s.textContent || '').replace(/\\"/g, '"'));
    const re = /"placeholders":(\[(?:"(?:[^"\\]|\\.)*"(?:,|(?=\])))*\])/g; let empty = false;
    for (const chunk of chunks) for (const m of chunk.matchAll(re)) { try { const list = JSON.parse(m[1]); if (Array.isArray(list) && list.length === 0) empty = true; take(list, 'flight-payload'); } catch { /* chunk boundary */ } }
    if (found.size === 0 && empty) { const aflw = new URLSearchParams(location.search).get('scope') === 'aflw'; found.add(aflw ? 'Search AFLW players and clubs…' : 'Search players, clubs, venues, seasons…'); sources.push('searchbox-default'); }
    return { source: sources.join('+') || 'none', list: [...found] };
  };
  // every string (own placeholder plus, for the page field, the configured list) in the computed ::placeholder font; the attribute is set and restored in ONE synchronous call (React never re-renders in between)
  V.strings = (i, cfg) => { const e = el(i); const canvas = document.createElement('canvas').getContext('2d'); const orig = e.placeholder; const page = whereOf(e) === 'page'; const rows = []; let tr = false; let ph0 = null;
    const h = e.closest('[data-ds-placeholders]'); let ds = []; try { ds = h ? JSON.parse(h.getAttribute('data-ds-placeholders') || '[]') : []; } catch { ds = []; }
    const list = page && cfg.length ? cfg : [orig, ...ds.filter((x) => typeof x === 'string')];
    for (const s of [...new Set(list)].filter((x) => x !== '')) { e.placeholder = s; const ph = getComputedStyle(e, '::placeholder'); let text = s;
      if (ph.textTransform === 'uppercase') text = text.toUpperCase(); else if (ph.textTransform === 'lowercase') text = text.toLowerCase();
      canvas.font = `${ph.fontStyle} ${ph.fontWeight} ${ph.fontSize} ${ph.fontFamily}`; const ls = ph.letterSpacing === 'normal' ? 0 : parseFloat(ph.letterSpacing) || 0;
      const textWidth = canvas.measureText(text).width + ls * Array.from(text).length; tr = alphaOf(ph.color) === 0; if (!ph0) ph0 = { fontSize: R2(parseFloat(ph.fontSize)), family: ph.fontFamily.slice(0, 60), letterSpacing: ph.letterSpacing, color: ph.color };
      rows.push([s, R2(textWidth), s === orig ? 1 : 0]); }
    e.placeholder = orig; return { rows, transparent: tr, ph: ph0 }; };
  V.geom = (i) => { const e = el(i); const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); const pl = parseFloat(cs.paddingLeft); const pr = parseFloat(cs.paddingRight);
    return { w: R2(r.width), h: R2(r.height), padL: pl, padR: pr, bL: parseFloat(cs.borderLeftWidth), bR: parseFloat(cs.borderRightWidth), clientWidth: e.clientWidth, contentWidth: R2(e.clientWidth - pl - pr), fontSize: R2(parseFloat(cs.fontSize)), textOverflow: cs.textOverflow }; };
  V.pin = (i, t) => { const e = el(i); e.focus(); e.setAttribute('placeholder', t); return true; };
  V.setPh = (i, t) => { el(i).setAttribute('placeholder', t); return true; };
  V.attr = (i) => el(i).getAttribute('placeholder');
  // P6 S6a: the typewriter. animList mirrors the list V.strings uses (the page field: the configured strings; any other: own placeholder plus data-ds-placeholders); a field is ANIMATED when the list holds more than one string.
  V.animList = (i, cfg) => { const e = el(i); const orig = e.getAttribute('placeholder'); const page = whereOf(e) === 'page'; const h = e.closest('[data-ds-placeholders]'); let ds = []; try { ds = h ? JSON.parse(h.getAttribute('data-ds-placeholders') || '[]') : []; } catch { ds = []; }
    return [...new Set(page && cfg.length ? cfg : [orig, ...ds.filter((x) => typeof x === 'string')])].filter((x) => x !== ''); };
  V.animated = (cfg) => Array.from(document.querySelectorAll('input[data-ph-i]')).map((e) => ({ i: Number(e.getAttribute('data-ph-i')), list: V.animList(Number(e.getAttribute('data-ph-i')), cfg) })).filter((x) => x.list.length > 1);
  // settle resolves when EVERY target's placeholder attribute equals a string of its list, is not its `after`, and has been unchanged for stableMs, at the same moment (the typewriter holds a full string >= 1200 ms). On success a
  // MutationObserver then counts later placeholder writes of those fields (mutCount): a measure that outlasts the hold is detected and discarded. On timeout (or an error) ok is false and `pending` names the fields not complete.
  V.settle = (targets, stableMs, timeoutMs) => new Promise((resolve) => {
    const t0 = performance.now(); const st = targets.map((x) => ({ i: x.i, list: x.list, after: x.after === undefined ? null : x.after, val: null, since: t0 }));
    const tick = () => { try { const now = performance.now(); const pending = [];
      for (const s of st) { const v = el(s.i).getAttribute('placeholder'); if (v !== s.val) { s.val = v; s.since = now; } if (!(s.val !== null && s.list.includes(s.val) && s.val !== s.after && now - s.since >= stableMs)) pending.push(s.i); }
      const waitedMs = Math.round(now - t0);
      if (pending.length === 0) { if (window.__phObs) window.__phObs.disconnect(); window.__phMut = 0; const ob = new MutationObserver((rs) => { window.__phMut += rs.length; }); const texts = {};
        for (const s of st) { ob.observe(el(s.i), { attributes: true, attributeFilter: ['placeholder'] }); texts[s.i] = s.val; } window.__phObs = ob; resolve({ ok: true, waitedMs, texts, pending: [] }); return; }
      if (now - t0 >= timeoutMs) { resolve({ ok: false, waitedMs, texts: {}, pending }); return; }
      setTimeout(tick, 20); } catch (err) { resolve({ ok: false, waitedMs: -1, texts: {}, pending: st.map((s) => s.i), error: String(err && err.message ? err.message : err).slice(0, 120) }); } };
    tick(); });
  V.mutCount = () => window.__phMut || 0;
  // the RENDERED attribute as it is (no pin, no write): canvas width in the computed ::placeholder font, with the text-transform and letter-spacing the strings measure applies
  V.measureAttr = (i) => { const e = el(i); const text0 = e.getAttribute('placeholder') || ''; const ph = getComputedStyle(e, '::placeholder'); let text = text0;
    if (ph.textTransform === 'uppercase') text = text.toUpperCase(); else if (ph.textTransform === 'lowercase') text = text.toLowerCase();
    const canvas = document.createElement('canvas').getContext('2d'); canvas.font = `${ph.fontStyle} ${ph.fontWeight} ${ph.fontSize} ${ph.fontFamily}`; const ls = ph.letterSpacing === 'normal' ? 0 : parseFloat(ph.letterSpacing) || 0;
    return { text: text0, textWidth: R2(canvas.measureText(text).width + ls * Array.from(text).length), fontPx: R2(parseFloat(ph.fontSize)), transparent: alphaOf(ph.color) === 0, active: document.activeElement === e, valueEmpty: e.value === '' }; };
  V.rect = (i, pad) => { const r = el(i).getBoundingClientRect(); const x = Math.max(0, Math.floor(r.left + scrollX - pad)); const y = Math.max(0, Math.floor(r.top + scrollY - pad));
    return { x, y, w: Math.ceil(r.right + scrollX + pad) - x, h: Math.ceil(r.bottom + scrollY + pad) - y, left: r.left + scrollX, top: r.top + scrollY, vl: r.left, vt: r.top }; };
  V.matches = (i, sel) => { try { return [...document.querySelectorAll(sel)].includes(el(i)); } catch { return null; } };
  V.watch = (i) => { window.__phIn = 0; el(i).addEventListener('input', () => { window.__phIn += 1; }); return true; };
  V.state = (i) => { const e = el(i); const lid = e.getAttribute('aria-controls'); const lb = lid ? document.getElementById(lid) : null; const lr = lb && vis(lb) ? lb.getBoundingClientRect() : null;
    return { value: e.value, valueEmpty: e.value === '', attr: e.getAttribute('placeholder'), placeholderShown: e.matches(':placeholder-shown'), active: document.activeElement === e, inputEvents: window.__phIn || 0, expanded: e.getAttribute('aria-expanded'),
      list: lb ? { visible: !!lr, items: lb.querySelectorAll('[role="option"], li').length, l: lr ? R2(lr.left) : null, w: lr ? R2(lr.width) : null } : null, doc: V.docOverflow() }; };
  // after the driver filled the field and pressed End: the caret and the last character (viewport coordinates)
  V.pop = (i) => { const e = el(i); const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); const canvas = document.createElement('canvas').getContext('2d'); canvas.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const ls = cs.letterSpacing === 'normal' ? 0 : parseFloat(cs.letterSpacing) || 0; const full = canvas.measureText(e.value).width + ls * Array.from(e.value).length; const pl = parseFloat(cs.paddingLeft);
    const contentLeft = r.left + parseFloat(cs.borderLeftWidth) + pl;
    return { len: e.value.length, scrollWidth: e.scrollWidth, clientWidth: e.clientWidth, scrollLeft: R2(e.scrollLeft), caretAtEnd: e.selectionStart === e.value.length && e.selectionEnd === e.value.length, reachEnd: e.scrollLeft + e.clientWidth >= e.scrollWidth - 1, lastRight: R2(contentLeft - e.scrollLeft + full), doc: V.docOverflow() }; };
  return V;
}

// ---- driver ------------------------------------------------------------------------------------------------------------------------------------
const argv = process.argv.slice(2);
const [repo, url, outDir] = argv;
// Narrowing for a re-run: env AFLDB_PH_<NAME> (e.g. AFLDB_PH_WIDTHS=390, AFLDB_PH_ROUTES=/aflw/clubs) wins, then `--name=value` (one token, so run.sh's single optional extra argument can carry it), then `--name value`
const flag = (n) => { const ev = process.env[`AFLDB_PH_${n.replace(/^--/, '').replace(/-/g, '_').toUpperCase()}`]; if (ev) return ev; const eq = argv.find((a) => a.startsWith(`${n}=`)); if (eq) return eq.slice(n.length + 1); const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const mode = flag('--mode'); const design = flag('--design'); const build = flag('--build') || design || 'ph';
const shotsDir = flag('--shots') || path.join(outDir || '.', 'shots');
const WIDTHS_FLAG = (flag('--widths') || '').split(',').map((s) => Number(s.trim())).filter((n) => Number.isFinite(n) && n > 0);
const ROUTES_FLAG = (flag('--routes') || '').split(',').map((s) => s.trim()).filter(Boolean);
const INJECT = flag('--inject') ? fs.readFileSync(flag('--inject'), 'utf8') : ''; const NO_STATES = argv.includes('--no-states');
const NO_OPEN = argv.includes('--no-open-details'); // negative control only: reproduces the F-S4a-05 defect (closed filter panels left closed); the fail-closed guard must then FAIL every filter field
const EF = flag('--expect-filter'); const EXPECT_FILTER = EF === null ? null : Number(EF); // P6 S6a: the asserted count of filter fields (served mode only)
const TW_STABLE_MS = 300; const TW_TIMEOUT_MS = Number(flag('--tw-timeout')) || 20000; const TW_TRIES = 3; // P6 S6a: a full string unchanged >= 300 ms; wait bounded at 20 s; a measure interrupted by the typewriter is retried up to 3 times
if (!repo || !url || !outDir || !['cause', 'served', 'candidate', 'popload', 'completed'].includes(mode) || !design) { console.error('usage: node ph-probe.cjs <repo> <base-url> <out-dir> --mode cause|served|candidate|popload|completed --design <d> --build <label> [--shots dir] [--widths a,b] [--routes /a,/b] [--inject css] [--no-states] [--query /search?q=...] [--expect-filter N] [--tw-timeout ms]'); process.exit(2); }
if (EXPECT_FILTER !== null && (!Number.isInteger(EXPECT_FILTER) || EXPECT_FILTER < 0 || mode !== 'served')) { console.error('--expect-filter takes a non-negative integer and only applies to --mode served'); process.exit(2); }
if (mode === 'completed' && (!ROUTES_FLAG.length || !WIDTHS_FLAG.length)) { console.error('--mode completed needs --routes and --widths (one load per route x width x scheme; each load follows every configured string, so it is never run on the default matrix)'); process.exit(2); }
const SCHEMES = ['light', 'dark']; const INK_THR = 40; const DSF = 1; const R2 = (n) => Math.round(n * 100) / 100;
const vpFor = (w) => (w === 390 ? { width: 390, height: 844 } : { width: w, height: w <= 480 ? 780 : 900 });
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
const env = readEnv(path.join(repo, '.env'));
const target = makeTarget({ cls: 'loopback', base: url, build, tool: 'ph-probe', telemetryDir: process.env.AFLDB_P5_TELEMETRY_DIR });
let browser; let dec; const J = { mode, design, build, startedAt: new Date().toISOString(), dsf: DSF, inkThreshold: INK_THR, items: [], notes: [], uaNodes: null, completedFail: 0, expectFilter: null };
const images = []; const cdps = new WeakMap();
const safeName = (name) => String(name).replace(/\+/g, 'plus').replace(/[^A-Za-z0-9_.\-]+/g, '-');
const save = (name, buf) => { fs.mkdirSync(shotsDir, { recursive: true }); const f = `${safeName(name)}.png`; fs.writeFileSync(path.join(shotsDir, f), buf); images.push(f); return f; };
const call = (page, name, ...args) => page.evaluate(([n, a]) => window.__ph[n](...a), [name, args]);
const sleep = (page, ms) => page.waitForTimeout(ms);

// the committed selectors of each design's fields (the rooted selectors of the design CSS)
const DROOT = { 'stats-desk': '.site-design.ds-root.ds-stats-desk[data-site-design="stats-desk"]', 'footy-record': '.site-design.ds-root.ds-footy-record[data-site-design="footy-record"]', 'club-archive': '.site-design.ds-root.ds-club-archive[data-site-design="club-archive"]' };
const FSEL = {
  'stats-desk': { page: '.ds-page[data-ds-page="search"] .ds-p5-searchbox form input[type="search"]', header: '.ds-sd-search input', home: '.ds-home-search input', filter: 'main#main form input[type="search"]' },
  'footy-record': { page: ".ds-page.ds-fr-p5-page .ds-fr-p5-enquiry input[type='search']", header: '.ds-fr-search-row input', home: '.ds-page .ds-fr-home-search-row input', filter: 'main#main form input[type="search"]' },
  'club-archive': { page: '.ds-page[data-ds-page="search"] .ds-ca-enquiry form input[type="search"]', header: '.ds-ca-search-input', home: '.ds-ca-home-input', filter: 'main#main form input[type="search"]' } };
const fieldSel = (where) => `${DROOT[design]} ${FSEL[design][where]}`;
const candidateCss = () => Object.keys(FSEL[design]).map((w) => `${fieldSel(w)}:placeholder-shown::-webkit-search-cancel-button { display: none; }`).join('\n');
const causeCss = () => Object.keys(FSEL[design]).map((w) => `${fieldSel(w)}::-webkit-search-cancel-button { display: none; }`).join('\n');
const WIDTHS = { 'stats-desk': [360, 390, 500, 501, 600, 601, 834, 1440], 'footy-record': [360, 390, 480, 481, 600, 601, 760, 761, 834, 1440], 'club-archive': [360, 390, 549, 550, 680, 681, 834, 1440] };
const ROUTES = ['/search', '/search?scope=aflw', '/', '/players']; const FRAME_W = [360, 390, 834, 1440];

async function mkCtx(vp, scheme) {
  const ctx = await target.newContext(browser, { viewport: vp, deviceScaleFactor: DSF });
  await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url }, { name: 'afldb_consent', value: 'declined', url }]);
  await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* storage unavailable */ } }, scheme);
  return ctx;
}
async function open(route, vp, scheme, fn, allowLogging = false) {
  if (isLoggingSearch(route) && !allowLogging) throw new Error(`REFUSE: logging URL ${route.slice(0, 60)}`);
  const ctx = await mkCtx(vp, scheme); const page = await ctx.newPage();
  try {
    const resp = await gotoSettled(page, url + route); await sleep(page, 300);
    await page.evaluate(`(() => { window.__ph = (${LIB.toString()})(); return true; })()`);
    if (!NO_OPEN) { const opened = await call(page, 'openDetails'); if (opened) { await sleep(page, 250); J.detailsOpened = (J.detailsOpened || 0) + opened; } }
    const theme = await call(page, 'theme'); return await fn({ page, ctx, status: resp ? resp.status() : null, theme, themeOk: theme === scheme });
  } finally { await ctx.close(); }
}
const setCss = (page, id, text) => page.evaluate(([i, t]) => { let s = document.getElementById(i); if (!s) { s = document.createElement('style'); s.id = i; document.head.appendChild(s); } s.textContent = t; return document.styleSheets.length; }, [id, text]);

// ---- CDP text area (R19-388-03): PORT BLOCK 1 begins ---------------------------------------------------------------------------------------------
const qd = (q) => { const xs = [q[0], q[2], q[4], q[6]]; const ys = [q[1], q[3], q[5], q[7]]; const l = Math.min(...xs); const r = Math.max(...xs); const t = Math.min(...ys); const b = Math.max(...ys); return { l, r, t, b, w: r - l, h: b - t }; };
async function cdpOf(page) { let c = cdps.get(page); if (!c) { c = await page.context().newCDPSession(page); await c.send('DOM.enable'); await c.send('CSS.enable'); await c.send('DOM.getDocument', { depth: 0 }); cdps.set(page, c); } return c; }
// Reads, for field i (data-ph-i), the content / placeholder / inner-editor / cancel-button boxes from the user-agent shadow tree. widths come from the CONTENT QUADS. Relative coordinates are to the input's border-box left/top.
async function cdpRead(page, i) {
  const cdp = await cdpOf(page);
  const ev = await cdp.send('Runtime.evaluate', { expression: `document.querySelector('input[data-ph-i="${i}"]')` });
  const objectId = ev.result && ev.result.objectId; if (!objectId) throw new Error(`CDP: no remote object for field ${i}`);
  const { node } = await cdp.send('DOM.describeNode', { objectId, pierce: true, depth: -1 });
  const found = []; const walk = (n, shadow, parent) => { const a = {}; const at = n.attributes || []; for (let k = 0; k + 1 < at.length; k += 2) a[at[k]] = at[k + 1]; found.push({ id: n.backendNodeId, name: n.localName || n.nodeName, shadow, a, parent });
    for (const s of n.shadowRoots || []) walk(s, s.shadowRootType || 'shadow', n.backendNodeId); for (const c of n.children || []) walk(c, shadow, n.backendNodeId); };
  walk(node, null, null); const ua = found.filter((n) => n.shadow === 'user-agent');
  if (ua.length === 0) { const e = new Error('CDP pierce did not return the user-agent shadow tree'); e.fatal = true; throw e; }
  if (!J.uaNodes) J.uaNodes = ua.map((n) => ({ name: n.name, id: n.a.id || null, pseudo: n.a.pseudo || null, attrs: Object.keys(n.a), parentId: (ua.find((p) => p.id === n.parent) || {}).a ? (ua.find((p) => p.id === n.parent).a.id || ua.find((p) => p.id === n.parent).name) : null }));
  const find = (f) => ua.find(f);
  const viewN = find((n) => n.a.id === 'editing-view-port'); // the inner editor is the element child of #editing-view-port (it carries no id or pseudo attribute in this Chromium) or the node with id inner-editor
  const innerN = find((n) => n.a.id === 'inner-editor') || (viewN ? find((n) => n.parent === viewN.id && n.name !== '#text') : null); const phN = find((n) => n.a.id === 'placeholder' || n.a.pseudo === '-webkit-input-placeholder'); const cancelN = find((n) => n.a.pseudo === '-webkit-search-cancel-button' || n.a.id === 'search-clear');
  const box = async (n) => { if (!n) return null; try { const { model } = await cdp.send('DOM.getBoxModel', { backendNodeId: n.id }); return { content: qd(model.content), border: qd(model.border), margin: qd(model.margin) }; } catch (e) { return { none: String(e.message).slice(0, 60) }; } };
  const cstyle = async (n) => { try { const r = await cdp.send('DOM.pushNodesByBackendIdsToFrontend', { backendNodeIds: [n.id] }); const { computedStyle } = await cdp.send('CSS.getComputedStyleForNode', { nodeId: r.nodeIds[0] }); const o = {}; for (const c of computedStyle) if (['display', 'visibility', 'opacity', 'margin-left', 'margin-right', 'width', 'pointer-events'].includes(c.name)) o[c.name] = c.value; return o; } catch (e) { return { error: String(e.message).slice(0, 60) }; } };
  const inB = await box({ id: node.backendNodeId }); const innerB = await box(innerN); const viewB = await box(viewN); const phB = await box(phN); const canB = await box(cancelN);
  const off = await page.evaluate((k) => { const r = document.querySelector(`input[data-ph-i="${k}"]`).getBoundingClientRect(); return { l: r.left, t: r.top }; }, i);
  const dx = off.l - inB.border.l; const dy = off.t - inB.border.t; const rel = (b, k) => (b && b.content ? R2(b.content[k] - (k === 'l' || k === 'r' ? inB.border.l : inB.border.t)) : null);
  const w = (b) => (b && b.content ? R2(b.content.w) : null);
  const out = { dx: R2(dx), dy: R2(dy), contentW: w(inB), borderW: R2(inB.border.w), contentL: rel(inB, 'l'), contentR: rel(inB, 'r'), contentT: rel(inB, 't'), contentB: rel(inB, 'b'),
    viewW: w(viewB), innerW: w(innerB), innerL: rel(innerB, 'l'), innerR: rel(innerB, 'r'), phW: w(phB), phL: rel(phB, 'l'), phR: rel(phB, 'r'), cancel: null };
  if (innerB && innerB.content) out.innerRightVp = R2(innerB.content.r + dx);
  if (cancelN) { const cs = await cstyle(cancelN); const c = canB && canB.border ? { boxW: R2(canB.border.w), boxH: R2(canB.border.h), marginTotal: R2(canB.margin.w - canB.border.w), left: R2(canB.border.l - inB.border.l), right: R2(canB.border.r - inB.border.l),
      leftVp: R2(canB.border.l + dx), rightVp: R2(canB.border.r + dx), topVp: R2(canB.border.t + dy), bottomVp: R2(canB.border.b + dy), computed: cs } : { boxW: null, none: canB && canB.none, computed: cs };
    out.cancel = c; out.cancelInLayout = !!(canB && canB.border) && cs.display !== 'none'; } else out.cancelInLayout = false;
  // textArea = min(placeholder element, inner editor); both are reported and a difference over 0.5 px is flagged (R19-388-03)
  const both = [out.phW, out.innerW].filter((v) => Number.isFinite(v)); out.textArea = both.length === 2 ? R2(Math.min(out.phW, out.innerW)) : null; out.phInnerDiff = both.length === 2 ? R2(Math.abs(out.phW - out.innerW)) : null; out.phInnerDiffFlag = out.phInnerDiff !== null && out.phInnerDiff > 0.5;
  out.textAreaLeft = Number.isFinite(out.phL) ? out.phL : out.innerL; out.textAreaRight = out.textArea !== null && Number.isFinite(out.textAreaLeft) ? R2(out.textAreaLeft + out.textArea) : null;
  out.gapInnerToContentRight = Number.isFinite(out.innerR) ? R2(out.contentR - out.innerR) : null;
  return out;
}
// ---- PORT BLOCK 1 ends; PORT BLOCK 2 (pixel check) begins ---------------------------------------------------------------------------------------
// decode a PNG in the blank page (canvas), ink columns in the band (CSS px relative to the shot origin); the band background is the modal colour
const decode = (b64, band) => dec.evaluate(async ({ b64, band, thr }) => {
  const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data; const x0 = Math.max(0, Math.floor(band.x0)); const x1 = Math.min(c.width, Math.ceil(band.x1)); const y0 = Math.max(0, Math.floor(band.y0)); const y1 = Math.min(c.height, Math.ceil(band.y1)); const hist = new Map();
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const k = (y * c.width + x) * 4; const key = (d[k] << 16) | (d[k + 1] << 8) | d[k + 2]; hist.set(key, (hist.get(key) || 0) + 1); }
  let bg = 0; let n = 0; for (const [k, v] of hist) if (v > n) { n = v; bg = k; } const br = bg >> 16; const bgc = (bg >> 8) & 255; const bb = bg & 255; let l = -1; let r = -1; let px = 0;
  for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) { const k = (y * c.width + x) * 4; if (Math.max(Math.abs(d[k] - br), Math.abs(d[k + 1] - bgc), Math.abs(d[k + 2] - bb)) > thr) { if (l < 0) l = x; r = x + 1; px += 1; } }
  return { imgW: c.width, imgH: c.height, bg: [br, bgc, bb], inkLeftPx: l < 0 ? null : l, inkRightPx: l < 0 ? null : r, inkPixels: px };
}, { b64, band, thr: INK_THR });
// one field crop (document coordinates, scrolled to the top first) and the ink read against the CDP text area. relative CSS px: the input's border-box left is 0.
async function inkOf(page, i, c, name, half) {
  await call(page, 'top'); await sleep(page, 80); const rc = await call(page, 'rect', i, 0); const buf = await page.screenshot({ fullPage: true, clip: { x: rc.x, y: rc.y, width: rc.w, height: rc.h }, animations: 'disabled', caret: 'hide' });
  // F-S4a-05 fail-closed guard: the field must not have moved between the rect read and the end of the screenshot (the full-page capture resizes the viewport); a moved field is an unreadable crop, never a pass
  const rc2 = await call(page, 'rect', i, 0); const stable = Math.abs(rc2.left - rc.left) <= 0.5 && Math.abs(rc2.top - rc.top) <= 0.5;
  const sx = rc.left - rc.x; const sy = rc.top - rc.y; const band = { x0: c.contentL + sx, x1: c.contentR + sx, y0: (c.contentT + c.contentB) / 2 + sy - half, y1: (c.contentT + c.contentB) / 2 + sy + half }; const r = await decode(buf.toString('base64'), band);
  const o = { stable, shot: name ? save(name, buf) : null, imgW: r.imgW, imgH: r.imgH, bg: r.bg, inkPixels: r.inkPixels, inkLeft: null, inkRight: null, inkExtent: null };
  if (r.inkLeftPx !== null) { o.inkLeft = R2(r.inkLeftPx - sx); o.inkRight = R2(r.inkRightPx - sx); o.inkExtent = R2(o.inkRight - o.inkLeft); } return o;
}
// PASS = abs(inkExtent - inkExtentRef) <= 1 and inkClear >= 4 (R19-388-02); the reference is the same field with the cancel button suppressed on that field only
async function pixelCheck(page, i, c, nameBase, saveShot, half) {
  const served = await inkOf(page, i, c, saveShot ? `${nameBase}__served` : null, half);
  await setCss(page, 'ph-ref', `input[data-ph-i="${i}"]::-webkit-search-cancel-button { display: none; }`); await sleep(page, 150);
  const c2 = await cdpRead(page, i); const ref = await inkOf(page, i, c2, null, half); await setCss(page, 'ph-ref', ''); await sleep(page, 100);
  const inkClear = served.inkRight !== null && c.textAreaRight !== null ? R2(c.textAreaRight - served.inkRight) : null; const refClear = ref.inkRight !== null && c2.textAreaRight !== null ? R2(c2.textAreaRight - ref.inkRight) : null;
  const dExt = served.inkExtent !== null && ref.inkExtent !== null ? R2(served.inkExtent - ref.inkExtent) : null; const pass = dExt !== null && inkClear !== null && Math.abs(dExt) <= 1 && inkClear >= 4 && served.stable && ref.stable;
  return { served, ref: { stable: ref.stable, inkLeft: ref.inkLeft, inkRight: ref.inkRight, inkExtent: ref.inkExtent, textArea: c2.textArea, cancelInLayout: c2.cancelInLayout }, inkClear, refClear, extentDiff: dExt, verdict: pass ? 'PASS' : 'FAIL' };
}
// ---- PORT BLOCK 2 ends ----------------------------------------------------------------------------------------------------------------------------
const slim = (c) => ({ contentW: c.contentW, viewW: c.viewW, innerW: c.innerW, phW: c.phW, textArea: c.textArea, phInnerDiff: c.phInnerDiff, phInnerDiffFlag: c.phInnerDiffFlag, gapInnerToContentRight: c.gapInnerToContentRight, cancelInLayout: c.cancelInLayout,
  cancel: c.cancel ? { boxW: c.cancel.boxW, boxH: c.cancel.boxH, marginTotal: c.cancel.marginTotal, left: c.cancel.left, right: c.cancel.right, computed: c.cancel.computed, none: c.cancel.none } : null, contentL: c.contentL, contentR: c.contentR, innerL: c.innerL, innerR: c.innerR, phL: c.phL, phR: c.phR });

// the state checks of item 4 for one field (the autocomplete read is paced >= 2.5 s apart, so the page field waits 3.6 s for its list) (reads only; the suggestions list is the page SearchBox's own autocomplete read, ledgered)
async function states(page, i, longest, isPage) {
  const S = {}; const hd = await page.$(`input[data-ph-i="${i}"]`); await call(page, 'watch', i);
  await hd.focus(); await sleep(page, 300); S.focused = { ...slim(await cdpRead(page, i)), state: await call(page, 'state', i) };
  await hd.fill(longest); await sleep(page, 500); await hd.click({ position: { x: 6, y: 6 } }); await page.keyboard.press('End'); await sleep(page, 350);
  const pop = await call(page, 'pop', i); const c = await cdpRead(page, i); const cc = c.cancel && c.cancel.leftVp !== undefined ? c.cancel : null;
  S.populated = { ...pop, text: longest.slice(0, 40), textAreaRightVp: c.innerRightVp, lastRightOverTextArea: Number.isFinite(c.innerRightVp) ? R2(pop.lastRight - c.innerRightVp) : null, lastInsideTextArea: Number.isFinite(c.innerRightVp) ? pop.lastRight <= c.innerRightVp + 1 : null,
    lastNotUnderCancel: cc ? pop.lastRight <= cc.leftVp + 0.5 : true, cancel: slim(c).cancel, cancelVisible: !!cc && c.cancelInLayout && cc.computed.visibility !== 'hidden' && parseFloat(cc.computed.opacity || '1') > 0, state: await call(page, 'state', i) };
  if (cc && c.cancelInLayout) {
    const cx = R2((cc.leftVp + cc.rightVp) / 2); const cy = R2((cc.topVp + cc.bottomVp) / 2); await call(page, 'watch', i); await page.mouse.click(cx, cy); await sleep(page, 450); const st = await call(page, 'state', i); const ce = await cdpRead(page, i);
    S.cleared = { clickAt: { x: cx, y: cy }, valueEmpty: st.valueEmpty, inputEventSeen: st.inputEvents > 0, placeholderBack: !!st.attr && st.placeholderShown, focusKept: st.active, cancelInLayoutNow: ce.cancelInLayout, textArea: ce.textArea };
  } else S.cleared = { skipped: 'no cancel button box while populated' };
  if (!S.cleared.focusKept) await hd.focus();
  await page.keyboard.type('Ma', { delay: 40 }); await sleep(page, isPage ? 3600 : 700); const t = await cdpRead(page, i); const tc = t.cancel && t.cancel.leftVp !== undefined ? t.cancel : null; const ts = await call(page, 'state', i);
  S.typedAgain = { value: ts.value, cancelInLayout: t.cancelInLayout, cancelVisible: !!tc && t.cancelInLayout && tc.computed.visibility !== 'hidden' && parseFloat(tc.computed.opacity || '1') > 0, cancel: slim(t).cancel, expanded: ts.expanded, list: ts.list, textArea: t.textArea };
  await page.keyboard.press('Escape'); await sleep(page, 350); const es = await call(page, 'state', i); S.escape = { valueBefore: ts.value, valueAfter: es.value, nativeCleared: es.valueEmpty, focusKept: es.active, expandedBefore: ts.expanded, expandedAfter: es.expanded, listAfter: es.list };
  await hd.fill(''); await call(page, 'blur'); await sleep(page, 200); return S;
}

// ---- P6 S6a: the completed typewriter string (unpinned, unfocused) ---------------------------------------------------------------------------------
const routeKey = (route) => route.replace(/[^A-Za-z0-9]+/g, '_');
// One read of the string the field shows NOW (the caller waited for it to be complete and stable): optional viewport shot, canvas width, CDP text area, margin, font, the same pixelCheck. The typewriter keeps running (no pin, no focus), so a
// MutationObserver (V.settle) and the attribute read-back prove it did not move: if it did the read is INTERRUPTED and discarded, never a pass.
async function completedRead(page, t, expect, nameBase, shotPix, viewportName) {
  const viewportShot = viewportName ? (await call(page, 'top'), save(viewportName, await page.screenshot({ animations: 'disabled', caret: 'hide' }))) : null;
  const m = await call(page, 'measureAttr', t.i); const c = await cdpRead(page, t.i); const ta = Number.isFinite(c.textArea) ? c.textArea : null; const margin = ta !== null ? R2(ta - m.textWidth) : null;
  const pixel = m.transparent ? { verdict: 'NA-transparent' } : await pixelCheck(page, t.i, c, nameBase, shotPix, Math.max(6, 0.6 * (m.fontPx || 12)));
  const interrupted = (await call(page, 'mutCount')) > 0 || (await call(page, 'attr', t.i)) !== expect || m.text !== expect; const reasons = [];
  if (m.active || !m.valueEmpty) reasons.push('focused-or-populated');
  if (!m.transparent) { if (ta === null) reasons.push('text-area-unreadable'); else if (!(margin >= 4)) reasons.push('clearance<4px'); if (!(m.fontPx >= 12)) reasons.push('font<12px'); if (pixel.verdict !== 'PASS') reasons.push('pixel-check'); }
  const verdict = interrupted ? 'INTERRUPTED' : reasons.length ? 'FAIL' : m.transparent ? 'NA-transparent' : 'PASS';
  return { text: m.text, textWidth: m.textWidth, textArea: ta, margin, fontPx: m.fontPx, pixel, verdict, reasons, interrupted, viewportShot };
}
// served mode: ONE completed string of one animated field (no focus, no pin), retried while interrupted; a wait that times out is a FAIL (typewriter-not-complete), never a pass
async function completedOne(page, t, list, nameBase, shotPix) {
  const o = { configured: list.length, tries: 0, verdict: 'FAIL', reasons: ['typewriter-not-complete'] }; let waited = 0;
  try {
    for (let k = 1; k <= TW_TRIES; k++) {
      o.tries = k; await call(page, 'blur'); await page.mouse.move(1, 1);
      const r = await call(page, 'settle', [{ i: t.i, list, after: null }], TW_STABLE_MS, TW_TIMEOUT_MS); waited += r.waitedMs;
      if (!r.ok) { o.verdict = 'FAIL'; o.reasons = ['typewriter-not-complete']; break; }
      Object.assign(o, await completedRead(page, t, r.texts[t.i], nameBase, shotPix, null));
      if (!o.interrupted) break; o.verdict = 'FAIL'; o.reasons = ['typewriter-interrupted'];
    }
  } catch (e) { if (e.fatal) throw e; o.verdict = 'FAIL'; o.reasons = [`error: ${String(e.message).split('\n')[0].slice(0, 120)}`]; }
  o.waitedMs = waited; if (o.verdict === 'FAIL') J.completedFail += 1; return o;
}
// served mode: the `before__` frame only when every animated field is at the end of its string (all at once, each unchanged >= 300 ms); a timeout means NO frame and a counted FAIL
async function frameShot(page, name, item) {
  await call(page, 'blur'); await page.mouse.move(1, 1); await call(page, 'top'); await call(page, 'tag'); const cfg = (await call(page, 'cfg')).list; const animated = await call(page, 'animated', cfg);
  const out = { animated: animated.map((a) => ({ i: a.i, strings: a.list.length })), tries: 0, ok: false, reason: null };
  for (let k = 1; k <= TW_TRIES; k++) {
    out.tries = k;
    if (animated.length) { const r = await call(page, 'settle', animated.map((a) => ({ i: a.i, list: a.list, after: null })), TW_STABLE_MS, TW_TIMEOUT_MS); out.waitedMs = r.waitedMs; if (!r.ok) { out.reason = 'typewriter-not-complete'; out.pending = r.pending; break; } }
    const buf = await page.screenshot({ fullPage: true, animations: 'disabled', caret: 'hide' });
    if (animated.length && (await call(page, 'mutCount')) > 0) { out.reason = 'typewriter-interrupted'; continue; }
    item.frame = save(name, buf); out.ok = true; out.reason = null; break;
  }
  if (!out.ok) { J.completedFail += 1; J.notes.push(`frame ${name}: no frame (${out.reason})`); } return out;
}
// completed mode: one load, every animated field followed through EVERY configured string in turn (natural cycle: no pin, no focus, pointer away)
async function completedLoad(route, w, scheme) {
  const vp = vpFor(w); const rt = routeKey(route);
  await open(route, vp, scheme, async ({ page, status, theme, themeOk }) => {
    const item = { route, width: w, scheme, rule: 'completed', status, theme, themeOk, viewport: vp, dsf: DSF, fields: [] }; J.items.push(item); const tags = await call(page, 'tag'); const cfg = (await call(page, 'cfg')).list; item.configured = cfg.length;
    for (const t of tags) {
      const f = { i: t.i, where: t.where, name: t.name, ownPlaceholder: t.placeholder, selector: fieldSel(t.where), selectorMatches: await call(page, 'matches', t.i, fieldSel(t.where)), strings: [], interrupted: 0, reasons: [] }; item.fields.push(f);
      try {
        await call(page, 'blur'); await page.mouse.move(1, 1); f.shown = await call(page, 'shown', t.i);
        if (!f.shown) { f.verdict = 'FAIL'; f.reasons = ['field not painted (closed <details> ancestor or checkVisibility false); fail closed']; J.completedFail += 1; continue; }
        const list = await call(page, 'animList', t.i, cfg); f.list = list; if (list.length < 2) { f.verdict = 'NA-not-animated'; continue; }
        const seen = new Set(); let after = null; let guard = 0; let waited = 0;
        while (seen.size < list.length && guard++ < list.length * 3 + TW_TRIES) {
          await call(page, 'blur'); await page.mouse.move(1, 1);
          const r = await call(page, 'settle', [{ i: t.i, list, after }], TW_STABLE_MS, TW_TIMEOUT_MS); waited += r.waitedMs;
          if (!r.ok) { f.reasons.push('typewriter-not-complete'); break; }
          const text = r.texts[t.i]; after = text; if (seen.has(text)) continue;
          const k = seen.size; const nm = `cmp__${design}__${rt}__${w}__${scheme}__${t.where}${t.i}__s${k}`; const m = await completedRead(page, t, text, nm, true, nm);
          if (m.interrupted) { f.interrupted += 1; continue; }
          seen.add(text); f.strings.push({ k, ...m }); if (m.verdict === 'FAIL') J.completedFail += 1;
          console.log(`completed ${design} ${route} ${w} ${scheme} ${t.where}${t.i} s${k}/${list.length} "${text.slice(0, 40)}" width=${m.textWidth} area=${m.textArea} margin=${m.margin} font=${m.fontPx} pixel=${m.pixel.verdict} => ${m.verdict}${m.reasons.length ? ` (${m.reasons.join(',')})` : ''}`);
        }
        f.waitedMs = waited; f.unmeasured = list.filter((s) => !seen.has(s));
        if (f.unmeasured.length) { f.reasons.push('configured-string-not-completed'); J.completedFail += 1; console.log(`completed ${design} ${route} ${w} ${scheme} ${t.where}${t.i} FAIL ${f.unmeasured.length} of ${list.length} configured strings never measured complete (interrupted=${f.interrupted})`); }
        f.verdict = f.unmeasured.length || f.strings.some((s) => s.verdict === 'FAIL') ? 'FAIL' : 'PASS';
      } catch (e) { if (e.fatal) throw e; f.error = String(e.message).split('\n')[0].slice(0, 200); f.verdict = 'FAIL'; J.completedFail += 1; }
    }
    item.doc = await call(page, 'docOverflow');
    console.log(`completed ${design} ${route} ${w} ${scheme} fields=${item.fields.length} ${item.fields.map((f) => `${f.where}${f.i}:${f.verdict === undefined ? 'ERR' : f.verdict}${f.strings.length ? `(${f.strings.filter((s) => s.verdict !== 'FAIL').length}/${f.list.length})` : ''}`).join(' ')} over=${item.doc.over}`);
  });
}

// ---- one load: the whole matrix (served or candidate), or the cause pair ----------------------------------------------------------------------------
const widestOf = (rows) => rows.slice().sort((a, b) => b[1] - a[1])[0];
async function runLoad(route, w, scheme, rule) {
  const vp = vpFor(w); const wantStates = !NO_STATES && (w === 360 || w === 390) && (scheme === 'light' || w === 360);
  await open(route, vp, scheme, async ({ page, status, theme, themeOk }) => {
    const item = { route, width: w, scheme, rule, status, theme, themeOk, viewport: vp, dsf: DSF, fields: [] }; J.items.push(item);
    if (rule === 'served' && FRAME_W.includes(w)) { try { item.frameWait = await frameShot(page, `before__${design}__${route.replace(/[^A-Za-z0-9]+/g, '_')}__${w}__${scheme}`, item); } catch (e) { J.notes.push(`frame ${route} ${w} ${scheme}: ${String(e.message).slice(0, 80)}`); } }
    if (rule === 'candidate') { await setCss(page, 'ph-style', candidateCss() + INJECT); await sleep(page, 200); } else if (INJECT) { await setCss(page, 'ph-style', INJECT); await sleep(page, 200); }
    const tags = await call(page, 'tag'); item.borderBoxes = tags.map((t) => ({ i: t.i, where: t.where, box: t.box })); const cfg = (await call(page, 'cfg')).list; item.configured = cfg.length;
    for (const t of tags) {
      const f = { i: t.i, where: t.where, name: t.name, ownPlaceholder: t.placeholder, selector: fieldSel(t.where), selectorMatches: await call(page, 'matches', t.i, fieldSel(t.where)) }; item.fields.push(f);
      try {
        await call(page, 'blur'); f.shown = await call(page, 'shown', t.i);
        if (!f.shown) { f.pixel = { verdict: 'FAIL', reason: 'field not painted (a closed <details> ancestor or checkVisibility false); fail closed' }; f.rowsFail = 1; throw new Error('FAIL-CLOSED: field not painted (closed <details> ancestor or checkVisibility false)'); }
        if (rule === 'served') { const animList = await call(page, 'animList', t.i, cfg); if (animList.length > 1) f.completed = await completedOne(page, t, animList, `ph__${design}__completed__${routeKey(route)}__${w}__${scheme}__${t.where}${t.i}`, w === 360 || w === 390); } // P6 S6a: BEFORE the pin below: unpinned, unfocused
        const st = await call(page, 'strings', t.i, cfg); f.geom = await call(page, 'geom', t.i); f.transparent = st.transparent; f.ph = st.ph; const wide = widestOf(st.rows); f.widest = { text: wide[0], textWidth: wide[1] };
        await call(page, 'pin', t.i, wide[0]); await sleep(page, 450); f.pinSurvives = (await call(page, 'attr', t.i)) === wide[0];
        const c = await cdpRead(page, t.i); f.cdp = slim(c); const ta = c.textArea;
        f.strings = st.rows.map(([s, tw, shown]) => { const margin = Number.isFinite(ta) ? R2(ta - tw) : null; const fits = st.transparent ? 1 : (Number.isFinite(ta) && tw <= ta ? 1 : 0); return [s, tw, R2(f.geom.contentWidth - tw), margin, fits, shown]; });
        f.minMargin = st.transparent ? null : (Number.isFinite(ta) ? Math.min(...f.strings.map((r) => r[3])) : null); f.minContentMargin = Math.min(...f.strings.map((r) => r[2])); f.rowsFail = st.transparent ? 0 : f.strings.filter((r) => !r[4] || !(r[3] >= 4)).length;
        if (!st.transparent) f.pixel = await pixelCheck(page, t.i, c, `ph__${design}__${rule}__${route.replace(/[^A-Za-z0-9]+/g, '_')}__${w}__${scheme}__${t.where}${t.i}`, w === 360 || w === 390, Math.max(6, 0.6 * (st.ph.fontSize || 12))); else f.pixel = { verdict: 'NA-transparent' };
        if (t.where === 'page' && design === 'footy-record') f.quoteBeforeEllipsis = { endsWithQuote: /["'”’]$/.test(wide[0].trim()), fitsTextArea: wide[1] <= (ta || 0), note: 'crop saved at 360 and 390 (served pixel shot); the closing quote is drawn when the string fits the text area' };
        await call(page, 'setPh', t.i, t.placeholder); await call(page, 'blur');
        if (wantStates) { const longest = st.rows.slice().sort((a, b) => b[0].length - a[0].length)[0][0]; try { f.states = await states(page, t.i, longest, t.where === 'page'); } catch (e) { if (e.fatal) throw e; f.states = { error: String(e.message).split('\n')[0].slice(0, 160) }; } }
      } catch (e) { if (e.fatal) throw e; f.error = String(e.message).split('\n')[0].slice(0, 200); }
    }
    item.doc = await call(page, 'docOverflow'); item.minMargin = Math.min(...item.fields.filter((f) => Number.isFinite(f.minMargin)).map((f) => f.minMargin));
    console.log(`${rule} ${design} ${route} ${w} ${scheme} fields=${item.fields.length} min=${item.fields.map((f) => `${f.where}:${f.minMargin === undefined ? 'ERR' : f.minMargin}/${f.pixel ? f.pixel.verdict : '-'}${f.completed ? `/completed:${f.completed.verdict}(${f.completed.margin})` : ''}`).join(' ')} over=${item.doc.over}${item.frameWait && !item.frameWait.ok ? ` FRAME-FAIL=${item.frameWait.reason}` : ''}`);
  });
}
// A. the cause: served CSS against the cancel button hidden (the four widths of the input, the inner editor and the cancel box), the frame of the field in both
async function causeLoad(route, w, scheme) {
  await open(route, vpFor(w), scheme, async ({ page, status, theme, themeOk }) => {
    const item = { route, width: w, scheme, status, theme, themeOk, dsf: DSF, fields: [] }; J.items.push(item); const tags = await call(page, 'tag'); const cfg = (await call(page, 'cfg')).list;
    for (const t of tags) {
      const f = { i: t.i, where: t.where, selector: fieldSel(t.where), selectorMatches: await call(page, 'matches', t.i, fieldSel(t.where)) }; item.fields.push(f);
      try {
        await call(page, 'blur'); const st = await call(page, 'strings', t.i, cfg); const wide = widestOf(st.rows); f.widest = wide; await call(page, 'pin', t.i, wide[0]); await sleep(page, 450); f.pinSurvives = (await call(page, 'attr', t.i)) === wide[0]; f.geom = await call(page, 'geom', t.i);
        const nm = `cause__${design}__${route.replace(/[^A-Za-z0-9]+/g, '_')}__${w}__${t.where}${t.i}`; const read = async (label) => { const c = await cdpRead(page, t.i); await call(page, 'top'); const rc = await call(page, 'rect', t.i, 8);
          const shot = save(`${nm}__${label}`, await page.screenshot({ fullPage: true, clip: { x: rc.x, y: rc.y, width: rc.w, height: rc.h }, animations: 'disabled', caret: 'hide' })); return { ...slim(c), shot, domContentWidth: f.geom.contentWidth }; };
        f.served = await read('served'); await setCss(page, 'ph-style', `${fieldSel(t.where)}::-webkit-search-cancel-button { display: none; }`); await sleep(page, 250); f.injected = await read('injected');
        const sv = f.served; const space = sv.cancel && sv.cancel.boxW !== null && sv.cancel.boxW !== undefined ? R2(sv.cancel.boxW + (sv.cancel.marginTotal || 0)) : null;
        f.check = { servedExpected: space !== null ? R2(sv.contentW - space) : null, servedInner: sv.innerW, servedMatches: space !== null && Math.abs(sv.innerW - (sv.contentW - space)) <= 0.5, injectedInner: f.injected.innerW, injectedContent: f.injected.contentW, injectedRestores: Math.abs(f.injected.innerW - f.injected.contentW) <= 0.5, servedGapBased: R2(sv.contentW - sv.innerW) };
        f.confirmed = !!(f.check.servedMatches && f.check.injectedRestores && sv.innerW < sv.contentW - 0.5);
        await setCss(page, 'ph-style', ''); await call(page, 'setPh', t.i, t.placeholder); await call(page, 'blur');
      } catch (e) { if (e.fatal) throw e; f.error = String(e.message).split('\n')[0].slice(0, 200); }
    }
    console.log(`cause ${design} ${route} ${w} ${scheme} ${item.fields.map((f) => `${f.where}:${f.confirmed === undefined ? 'ERR' : f.confirmed ? 'CONFIRMED' : 'OTHER'}(inner ${f.served ? f.served.innerW : '-'}/${f.served ? f.served.contentW : '-'} -> ${f.injected ? f.injected.innerW : '-'})`).join(' ')}`);
  });
}

// N4 (R19-388-07): populated on load. Each field that holds the query is read at rest (unfocused, pointer away), hovered, focused, then emptied (fill('')) and read again. The first character's left is the inner editor's left at scrollLeft 0 (text-align start); the text area's left is read in the empty state (placeholder element left). Not shifted = within 0.5 px.
const POP_Q = flag('--query') || '/search?q=players%20with%20more%20than%20300%20games%20and%20500%20goals';
const visOf = (c) => { const cc = c.cancel && c.cancel.leftVp !== undefined ? c.cancel : null; return !!cc && c.cancelInLayout && cc.computed.visibility !== 'hidden' && parseFloat(cc.computed.opacity || '1') > 0; };
async function popLoad(w, scheme) {
  const vp = vpFor(w);
  await open(POP_Q, vp, scheme, async ({ page, status, theme, themeOk }) => {
    const item = { route: POP_Q, width: w, scheme, status, theme, themeOk, viewport: vp, dsf: DSF, fields: [] }; J.items.push(item); const tags = await call(page, 'tag'); item.borderBoxes = tags.map((t) => ({ i: t.i, where: t.where, box: t.box }));
    for (const t of tags) {
      const f = { i: t.i, where: t.where, ownPlaceholder: t.placeholder, selector: fieldSel(t.where), selectorMatches: await call(page, 'matches', t.i, fieldSel(t.where)) }; item.fields.push(f);
      try {
        const hd = await page.$(`input[data-ph-i="${t.i}"]`); await call(page, 'blur'); await page.mouse.move(1, 1); await sleep(page, 200); const s0 = await call(page, 'state', t.i);
        f.value = s0.value; f.valueEmpty = s0.valueEmpty; f.placeholderShown = s0.placeholderShown; f.activeAtRest = s0.active; if (s0.valueEmpty) { f.populated = false; continue; } f.populated = true;
        const rest = await cdpRead(page, t.i); const pop = await call(page, 'pop', t.i); await call(page, 'top'); const rc = await call(page, 'rect', t.i, 8);
        f.restShot = save(`pop__${design}__${w}__${scheme}__${t.where}${t.i}__rest`, await page.screenshot({ fullPage: true, clip: { x: rc.x, y: rc.y, width: rc.w, height: rc.h }, animations: 'disabled', caret: 'hide' }));
        f.rest = { ...slim(rest), scrollLeft: pop.scrollLeft, scrollWidth: pop.scrollWidth, clientWidth: pop.clientWidth, cancelVisible: visOf(rest), innerNotOverCancel: rest.cancel && Number.isFinite(rest.cancel.left) && Number.isFinite(rest.innerR) ? rest.innerR <= rest.cancel.left + 0.5 : null };
        await hd.hover({ position: { x: 24, y: 8 } }); await sleep(page, 250); const hov = await cdpRead(page, t.i); f.hover = { cancelInLayout: hov.cancelInLayout, cancelVisible: visOf(hov), opacity: hov.cancel && hov.cancel.computed ? hov.cancel.computed.opacity : null };
        await page.mouse.move(1, 1); await hd.focus(); await sleep(page, 400); const foc = await cdpRead(page, t.i); f.focus = { cancelInLayout: foc.cancelInLayout, cancelVisible: visOf(foc), opacity: foc.cancel && foc.cancel.computed ? foc.cancel.computed.opacity : null, innerL: foc.innerL };
        await hd.fill(''); await sleep(page, 450); await call(page, 'blur'); await sleep(page, 200); const emp = await cdpRead(page, t.i);
        f.empty = { cancelInLayout: emp.cancelInLayout, innerL: emp.innerL, phL: emp.phL, textAreaLeft: emp.textAreaLeft, textArea: emp.textArea, contentL: emp.contentL };
        f.firstCharLeft = { innerLPopulated: rest.innerL, textAreaLeftEmpty: emp.textAreaLeft, innerLEmpty: emp.innerL, shift: R2(rest.innerL - emp.textAreaLeft), shiftVsEmptyInner: R2(rest.innerL - emp.innerL), scrollLeft: pop.scrollLeft, withinHalfPx: Math.abs(rest.innerL - emp.textAreaLeft) <= 0.5 && pop.scrollLeft === 0 };
      } catch (e) { if (e.fatal) throw e; f.error = String(e.message).split('\n')[0].slice(0, 200); }
    }
    item.doc = await call(page, 'docOverflow');
    console.log(`popload ${design} ${w} ${scheme} status=${status} ${item.fields.filter((f) => f.populated).map((f) => `${f.where}${f.i}:len=${f.value.length} inLayout=${f.rest && f.rest.cancelInLayout} visRest=${f.rest && f.rest.cancelVisible} visHover=${f.hover && f.hover.cancelVisible} shift=${f.firstCharLeft && f.firstCharLeft.shift} emptyInLayout=${f.empty && f.empty.cancelInLayout}`).join(' ') || 'NO POPULATED FIELD'} over=${item.doc.over}`);
  }, true);
}

// ---- main ------------------------------------------------------------------------------------------------------------------------------------------
(async () => {
  browser = await chromium.launch(); fs.mkdirSync(outDir, { recursive: true }); dec = await browser.newPage(); await dec.goto('about:blank'); let fatal = null;
  const step = async (label, f) => { if (fatal) return; try { await f(); } catch (e) { const m = String(e && e.message ? e.message : e).split('\n')[0].slice(0, 200); J.notes.push(`STEP ${label}: ${m}`); console.log(`STEP ERROR ${label}: ${m}`); if (e && e.fatal) fatal = m; } };
  if (mode === 'cause') { const widths = WIDTHS_FLAG.length ? WIDTHS_FLAG : [360, 390]; for (const route of ROUTES_FLAG.length ? ROUTES_FLAG : ['/search', '/players']) for (const w of widths) await step(`cause ${route} ${w}`, () => causeLoad(route, w, 'light')); }
  else if (mode === 'popload') { const widths = WIDTHS_FLAG.length ? WIDTHS_FLAG : [360, 390]; for (const w of widths) for (const s of SCHEMES) await step(`popload ${w} ${s}`, () => popLoad(w, s)); }
  else if (mode === 'completed') { for (const route of ROUTES_FLAG) for (const w of WIDTHS_FLAG) for (const s of SCHEMES) await step(`completed ${route} ${w} ${s}`, () => completedLoad(route, w, s)); }
  else { const widths = WIDTHS_FLAG.length ? WIDTHS_FLAG : WIDTHS[design]; for (const route of ROUTES_FLAG.length ? ROUTES_FLAG : ROUTES) for (const w of widths) for (const s of SCHEMES) await step(`${mode} ${route} ${w} ${s}`, () => runLoad(route, w, s, mode)); }
  await browser.close(); J.finishedAt = new Date().toISOString(); J.telemetry = target.report(); J.images = images; J.fatal = fatal;
  // P6 S6a: the asserted filter-field count (S6a review item 7): the number of `filter` fields measured must equal the expected value and every one must PASS (pixel PASS, no row failure, no error)
  if (EXPECT_FILTER !== null) { const fl = J.items.flatMap((it) => it.fields.filter((f) => f.where === 'filter')); const pass = fl.filter((f) => !f.error && f.pixel && f.pixel.verdict === 'PASS' && f.rowsFail === 0).length; J.expectFilter = { expected: EXPECT_FILTER, got: fl.length, pass, ok: fl.length === EXPECT_FILTER && pass === fl.length }; }
  fs.writeFileSync(path.join(outDir, `ph-${mode}-${build}.json`), JSON.stringify(J, null, 1)); const t = J.telemetry;
  console.log(`ph-probe ${mode} ${build} done: ${J.items.length} items, ${images.length} images, logging=${t.logging} autocomplete=${t.autocomplete} rscPrefetch=${t.rscPrefetch} beacons=${t.beacons} blocked=${t.blocked.length} refused=${t.refused.length} notes=${J.notes.length} completedFail=${J.completedFail}${fatal ? ` FATAL: ${fatal}` : ''}`);
  for (const n of J.notes.slice(0, 12)) console.log(`NOTE ${n}`);
  if (J.expectFilter) console.log(J.expectFilter.ok ? `EXPECT-FILTER PASS ${J.expectFilter.expected}/${J.expectFilter.expected}` : `EXPECT-FILTER FAIL got=${J.expectFilter.got} pass=${J.expectFilter.pass} expected=${J.expectFilter.expected}`);
  if (fatal) process.exit(3); if (J.expectFilter && !J.expectFilter.ok) process.exit(5); if (J.completedFail > 0) { console.log(`COMPLETED-STRING FAIL ${J.completedFail}`); process.exit(4); }
})().catch((e) => { console.error('FAILED', e && e.stack); process.exit(1); });
