// deploy | ISSUE-388 P5 V2 browser probe kit tool for the visual review
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P5 V2 (13 Dec 2026): runs the probe spec of documentation/plans/PLAN-issue388-site-designs-REVIEW-p5-visual.md section 6 (P0 common setup,
// P1a P1b P1c P2 P3 P4 P4x P5 P6a P6b P6c P6d P7) against ONE loopback build, through the kit only: lib-telemetry's browser context (run-tag header, sliding pacer,
// ledger, beacon sink, loopback-only), the beta cookie, consent declined, and the 15.5 state assertion on every /search instance. It measures and reports numbers;
// each rule is evaluated exactly as the spec words it and reported PASS / FAIL / N/A with the deciding number. It judges no finding.
// Scheme: the capture spec's mechanism (an init script writing localStorage['afldb-theme'], tests/admin-nav/site-design-capture-p5.ts:153), then
// documentElement.dataset.theme is asserted equal to the scheme (:473-475). deviceScaleFactor 1. After any scroll the tool waits 200 ms.
// Placeholder logic is a port of readConfiguredPlaceholders / measurePlaceholders (tests/admin-nav/site-design-capture-p5-tables.ts:265-358).
// Interpretations, all recorded in the result files: PINNED cell = position sticky AND a non-auto `left` (a sticky-top-only header cell is counted apart as
// stickyTopOnly, because counting it would make the window zero for every table); P1b places each No-data cell at the window start before measuring (the spec
// names no scroll state for a non-last column), and the last-column ones are also measured at max; P1a does the focus step before the click's page is left behind
// by reloading the instance (the focus test needs the original board).
// Telemetry: only P6d loads a logging /search?q= URL (refused anywhere else); P6c fills the input, which is a ledgered autocomplete request, never a logging load.
// M1-B additions (13 Dec 2026, plan PLAN-issue388-p5-amendments.md 15.13 and 15.13a R15-388-02, -03, -05, -09, -10; review section 12.2, 12.3, 12.8). Every one is an addition or a
// stated widening; no P1a..P7 rule, threshold or verdict is changed:
//   (1) edgeOf (F-V5d-01, R15-388-10): an inset box-shadow with a NEGATIVE x offset on a STICKY-left cell is a pinned edge (kind `inset-shadow`); a positive-x inset on a
//       non-sticky cell (the open-square markers, stats-desk.css:2653 and club-archive.css:2680) is still skipped, and so is any other inset shadow.
//   (2) P8 (F-V5b-02, R15-388-05), named in --probes only (never by `all`): a wrapped square link at scrollLeft = max; each client rect inside pinRight..regionRight (0.5 px);
//       elementFromPoint at each rect centre; per line, on a fresh load and re-scroll, page.mouse.click at that line's centre; destination = the link's own href, the
//       #grid-drill-down heading `<row> x <column>`, the square marked open (data-ds-open on the square; Footy Record's square is a span, Stats Desk's a td) and aria-current.
//       NO P8 URL is a logging /search?q= URL: every P8 load is /grid-solver?g=<token> (the visit() guard refuses isLoggingSearch for every probe but P6d and an opted-in P9,
//       and P8 re-asserts it on the URL after each click). Zero wrapped links is NOT RUN (never PASS); a labelled SYNTHETIC two-word name is the last resort.
//   (3) P9 (O-1 matrix, Stats Desk only, R15-388-01/-02/-03/-09), named in --probes only: widths 360 390 760 761 834 1440, light and dark, on every SD P5 route instance of
//       routes.cjs (plus the two long boards GRID_LONG_ROW / GRID_LONG_COL) with the two region kinds `[data-ds-scroll]` and `.ds-p5-nl .table-wrap`. One load per instance and
//       scheme, widths set with setViewportSize (as the capture spec's long-row check does; --p9-reload reloads per width). Logging NL instances are skipped unless --p9-logging.
//       Includes the labelled SYNTHETIC 30-character identity cases and the labelled SYNTHETIC negative control (O-1 pin rules deleted through CSSOM, then a reload).
//   (4) --widths a,b,c: widens P1a P1b P1c P3 P4 (and P8, P9) to the named widths (360 runs at 360x780, the capture spec's size). Default widths are unchanged.
//   (5) report(): a verdict list holding `NOT RUN` and no FAIL reports NOT RUN (no earlier probe emits it).
// I2-B (13 Dec 2026, plan PLAN-issue388-p5-amendments-o1.md 15.13d R16-388-05, -06 and 15.13f). Every M1 P9 behaviour is kept except the one R16-388-06 removes (the NL owner exception):
//   (6) the NL identity is the row's `td.wide` at any index (`idK` in `p9list`); an NL region with no pinned first cell now FAILS `pin`/`alpha`/`window` where it was N/A. An NL table whose td.wide is
//       not first (idK > 0: the Season-first `nl-after-siren-event`, "Every matching kick", td.wide third) is read by `sirenAt` at <= 760, on the same page load and --p9-logging only:
//       R16-388-05 exactly (N = the td.wide offset at scrollLeft 0; samples 0, N-1, N, N+1, max/2, max; left = regionLeft + max(0, N - s) within 0.5 px; for s >= N alpha 1, background equal to the next
//       unpinned cell's, inset edge, window >= 120, a hit-testable cell and the head th at the same index sticky at the same left; Season and Round wholly visible at s = 0; the s range where the player cell
//       is partly outside before it pins, with a frame), plus: every column wholly visible and hit-testable at some scrollLeft (`columnsAll`); at >= 761 no sticky cell (`noSticky`, as before) and column 6's
//       computed white-space is `nowrap` (`wrapNone`).
//   (7) the "What happened" wrap (15.13f), at 360 390 760: column 6 (cell index 5) outer width 160 px within 0.5 (360 and 390), at s* = clamp(ceil(colRight - clientWidth)) every column-6 body cell wholly
//       inside pinRight..regionRight with elementFromPoint at its centre inside it (`wrapInside`), no cell scrolling inside itself (`wrapNoScroll`), computed text-overflow not ellipsis and overflow visible
//       (`wrapNoEllipsis`), the tallest column-6 cell and every row height recorded, and `wrapVisible` (the column wholly visible at some scrollLeft).
//   (8) labelled SYNTHETIC negative controls at 360, same page, no reload: the Item N pin rules deleted through the CSSOM (`controlN`: pin FAIL, then PASS once put back) and the wrap rule found by selector text
//       containing `td.wide:nth-child(3) ~` (`controlWrap`: wrap width FAIL, then PASS once put back). A control that deletes no rule is NOT RUN (a build before Y has no wrap rule).
//   (9) wrap isolation (`--p9-logging`, runs with it unless --p9-routes narrows the run, then add --p9-wrap-iso): on each of the eight other NL instances that render a `.ds-p5-nl .table-wrap` (WRAP_ISO), at 390
//       light, the sticky-left cell set and every cell's box (left, width, height; 0.5 px) are identical with the wrap rule enabled and deleted (`P9w|<name>|390|light`).
//   Frames (360 and 390, both schemes, after-siren region, 380 px high from the head): `P9siren__<build>__<w>__<scheme>__s-0 | s-Nplus1 | s-star | s-max`.
// Usage: node vr-probe.cjs <repo-with-playwright> <base-url> <out-dir> --build <label> --design classic|footy-record|stats-desk|club-archive
//          [--probes P1a,P1b,...|all|P8|P9] [--widths 360,390,...] [--shots <dir>] [--precheck]       AFLDB_P5_TELEMETRY_DIR is required (the pacer / ledger directory)
//          [--p9-logging] [--p9-reload] [--p9-routes name1,name2] [--p9-wrap-iso]       (P9 only; --p9-logging loads the logging NL instances, ledgered and paced by the kit;
//          --p9-routes limits P9 to the named instances and skips the synthetic identity and negative-control cases, which then need a run without it; the after-siren controls
//          and the wrap isolation are I2-B: the controls run on the instance's own page whenever 360 is in the widths, the isolation with --p9-logging unless --p9-routes narrows it, then --p9-wrap-iso)
// I2-B: the after-siren table alone, every width, both schemes:  ... --build sd --design stats-desk --probes P9 --p9-logging --p9-routes nl-after-siren-event --p9-wrap-iso
// Examples: P8 on the fr build at 390 and 360:  ... --build fr --design footy-record --probes P8
//           P9 on the sd build, every width, non-logging instances:  ... --build sd --design stats-desk --probes P9
//           the V2 probes at 360 on fr and ca:  ... --design footy-record --probes P1a,P1b,P1c,P3,P4 --widths 360   (P4 carries (e-paint))
// Output: <out-dir>/probe-results.<build>.json (merged per run) and images under --shots. No secret, cookie, DSN or HTML body is ever written.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { makeTarget, readEnv, betaCookie, gotoSettled, isLoggingSearch } = require('./lib-telemetry.cjs');
const { ROUTES, GRID_LONG_ROW, GRID_LONG_COL } = require('./routes.cjs');
const { assertDom, needsState } = require('./search-states.cjs');
const { probeInPage } = require('./probe-overflow.cjs');

// ---- the in-page library: stringified and evaluated once per page (self-contained, no closure over this module) -------------------------
function LIB() {
  const V = {};
  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const R2 = (n) => Math.round(n * 100) / 100;
  const rect = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
  const rnd = (r) => (r ? { l: R2(r.l), t: R2(r.t), r: R2(r.r), b: R2(r.b), w: R2(r.w), h: R2(r.h) } : null);
  const union = (rs) => { if (!rs.length) return null; const l = Math.min(...rs.map((x) => x.l)); const t = Math.min(...rs.map((x) => x.t)); const r = Math.max(...rs.map((x) => x.r)); const b = Math.max(...rs.map((x) => x.b)); return { l, t, r, b, w: r - l, h: b - t }; };
  const cvs = document.createElement('canvas'); cvs.width = 1; cvs.height = 1;
  const g = cvs.getContext('2d', { willReadFrequently: true });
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
    return { rgb: acc, image, canvasFallback: !(layers.length && layers[layers.length - 1][3] >= 1) };
  }
  function hiddenAt(el) {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return true;
      if (cs.clip && cs.clip !== 'auto' && /rect\(\s*0(px)?[, ]+0(px)?[, ]+0(px)?[, ]+0(px)?\s*\)/.test(cs.clip)) return true;
      if (cs.clipPath && /inset\(\s*50%/.test(cs.clipPath)) return true;
      if (cs.overflow !== 'visible') { const r = e.getBoundingClientRect(); if (r.width <= 1.5 || r.height <= 1.5) return true; }
    }
    return false;
  }
  function textBoxes(root, skip) {
    const out = []; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      if (!clean(n.nodeValue)) continue;
      if (skip && skip(n)) continue;
      if (hiddenAt(n.parentElement)) continue;
      const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect();
      if (b.width > 0 && b.height > 0) out.push({ l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height, text: clean(n.nodeValue), node: n });
    }
    return out;
  }
  const visText = (root, skip) => clean(textBoxes(root, skip).map((x) => x.text).join(' '));
  const stickyLeft = (c) => { const cs = getComputedStyle(c); return cs.position === 'sticky' && cs.left !== 'auto'; };
  const stickyAny = (c) => getComputedStyle(c).position === 'sticky';
  const idOf = (el) => (el ? `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? `.${el.className.split(' ')[0]}` : ''}` : null);

  // ---- regions ------------------------------------------------------------------------------------------------------------------------
  function classicScroller(t) { for (let p = t && t.parentElement; p && p !== document.body; p = p.parentElement) { const ox = getComputedStyle(p).overflowX; if (ox === 'auto' || ox === 'scroll') return p; } return null; }
  function regionOfTable(w) {
    if (!w) return null;
    if (w.hasAttribute && w.hasAttribute('data-ds-scroll')) return w;
    const inner = w.querySelector('[data-ds-scroll]'); if (inner) return inner;
    const up = w.closest('[data-ds-scroll]'); if (up) return up;
    const t = w.tagName === 'TABLE' ? w : w.querySelector('table'); if (!t) return null;
    return classicScroller(t) || t.parentElement;
  }
  const tableHook = (name) => document.querySelector(`main#main [data-ds-table="${name}"]`) || document.querySelector(`[data-ds-table="${name}"]`);
  const firstTable = () => document.querySelector('main#main table');
  function allRegions() {
    const ds = [...document.querySelectorAll('[data-ds-scroll]')]; if (ds.length) return ds;
    const out = []; for (const t of document.querySelectorAll('main#main table')) { const s = classicScroller(t); if (s && !out.includes(s)) out.push(s); } return out;
  }
  function regionByRef(ref) {
    if (ref.p9 !== undefined) return p9Regions()[ref.p9].el; // M1-B: an index into the P9 region list (both region kinds)
    if (ref.sel) return regionOfTable(document.querySelector(ref.sel)); // M1-B: a table wrapper selector (the synthetic identity cases)
    if (ref.hook) return regionOfTable(tableHook(ref.hook) || firstTable());
    return allRegions()[ref.index];
  }
  V.region = regionByRef; V.allRegions = allRegions;
  V.regionCount = () => allRegions().length;
  V.regionLabel = (i) => { const r = allRegions()[i]; if (!r) return null; return clean(r.getAttribute('aria-label') || (r.closest('[data-ds-table]') || r).getAttribute('data-ds-table') || '').slice(0, 40); };
  function geom(R) {
    const client = R.clientWidth; const sw = R.scrollWidth; const rl = R.getBoundingClientRect().left;
    const cells = [...R.querySelectorAll('th,td')]; const pinned = cells.filter(stickyLeft); const any = cells.filter(stickyAny).length;
    const raw = pinned.length ? Math.max(...pinned.map((c) => c.getBoundingClientRect().right)) : null;
    // V4 correction 1 (review section 7 item 2, 13 Dec 2026): a region clips its content at its PADDING box, so its right edge is `left + clientLeft + clientWidth` (the left border is
    // part of the offset). V2 used `left + clientWidth` (kept below as regionRightLiteral / winLiteral, so both readings are recorded). regionRightInner and winInner keep their names and
    // now equal the corrected regionRight and win, so every consumer below (r1i, r2i, r6i, capOkInner, okInner) reads the corrected edge; the plain r1, r2, r6 etc. now do too.
    const regionRightLiteral = rl + client; const regionRight = regionRightLiteral + R.clientLeft; const pinRight = raw === null ? rl : raw;
    return { client, scrollWidth: sw, max: sw - client, scrollLeft: R.scrollLeft, regionLeft: R2(rl), regionRight: R2(regionRight), regionRightLiteral: R2(regionRightLiteral), borderLeft: R.clientLeft, regionRightInner: R2(regionRight), pinned: pinned.length, stickyTopOnly: any - pinned.length, pinRight: R2(pinRight), win: R2(raw === null ? client : regionRight - raw), winLiteral: R2(raw === null ? client : regionRightLiteral - raw), winInner: R2(raw === null ? client : regionRight - raw) };
  }
  V.geom = (ref) => geom(regionByRef(ref));
  // V4 correction 6 (review section 7 item 9): P4x's tables sit in closed <details> panels (club-archive/pages/p3-parts.tsx:93), so the hit test returned `summary` on every cell and the element shot timed out.
  V.openDetails = () => { const closed = [...document.querySelectorAll('main#main details:not([open])')]; for (const d of closed) d.open = true; return { opened: closed.length, total: document.querySelectorAll('main#main details').length }; };
  V.setScroll = (ref, v) => { const R = regionByRef(ref); const max = R.scrollWidth - R.clientWidth; R.scrollLeft = v === 'max' ? max : v === 'mid' ? max / 2 : v; return R.scrollLeft; };
  V.vcenter = (ref) => { const R = regionByRef(ref); const r = R.getBoundingClientRect(); const top = r.height < innerHeight ? window.scrollY + r.top - (innerHeight - r.height) / 2 : window.scrollY + r.top - 80; window.scrollTo({ top: Math.max(0, top), behavior: 'instant' }); return true; };
  V.docOverflow = () => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, over: document.documentElement.scrollWidth > window.innerWidth });
  V.witness = () => ({ pageWitness: document.querySelectorAll('[data-ds-page]').length, h1: document.querySelectorAll('h1').length, design: document.documentElement.getAttribute('data-site-design') || (document.querySelector('[data-site-design]') || {}).getAttribute?.('data-site-design') || null });
  function tableParts(R) {
    const t = R.tagName === 'TABLE' ? R : R.querySelector('table'); if (!t) return null;
    const head = t.tHead ? [...t.tHead.rows] : []; const body = [...t.tBodies].flatMap((b) => [...b.rows]);
    return { t, headRow: head.length ? head[head.length - 1] : null, body };
  }

  // ---- P1: board cells ------------------------------------------------------------------------------------------------------------------
  const lastCells = (R) => { const P = tableParts(R); return P ? P.body.map((r) => r.cells[r.cells.length - 1]) : []; };
  const noDataCells = (R) => [...R.querySelectorAll('td')].filter((td) => [...td.querySelectorAll('a')].some((a) => clean(a.textContent) === 'No data'));
  const cellSet = (R, set) => (set === 'last' ? lastCells(R) : noDataCells(R));
  V.cellCount = (ref, set) => cellSet(regionByRef(ref), set).length;
  V.labels = (ref) => { const R = regionByRef(ref); const P = tableParts(R); if (!P) return null; const hc = P.headRow ? [...P.headRow.cells].map((c) => clean(c.textContent)) : []; return { cols: hc, rows: P.body.map((r) => clean(r.cells[0] ? r.cells[0].textContent : '')) }; };
  V.align = (ref, set, i) => { const R = regionByRef(ref); const c = cellSet(R, set)[i]; if (!c) return null; const m = geom(R); const cb = rect(c); const t = R.scrollLeft + (cb.l - m.pinRight); R.scrollLeft = Math.max(0, Math.min(m.max, t)); return R.scrollLeft; };
  V.cell = (ref, set, i) => {
    const R = regionByRef(ref); const c = cellSet(R, set)[i]; if (!c) return null;
    const a = c.querySelector('a[href*="cell="]'); const m = geom(R); const cb = rect(c);
    const tb = textBoxes(c); const lb = a ? rect(a) : null;
    const hit = a && lb ? document.elementFromPoint((lb.l + lb.r) / 2, (lb.t + lb.b) / 2) : null;
    const lo = m.pinRight - 0.5; const hi = m.regionRight + 0.5;
    const inA = a ? textBoxes(a).length : 0;
    const capGroups = new Map();
    for (const x of tb) { const p = x.node.parentElement; if (a && a.contains(p)) continue; if (!capGroups.has(p)) capGroups.set(p, []); capGroups.get(p).push(x); }
    const captions = [...capGroups.entries()].map(([p, xs]) => { const u = union(xs); return { text: clean(p.textContent).slice(0, 60), w: R2(u.w), l: R2(u.l), r: R2(u.r) }; });
    return {
      text: clean(c.textContent).slice(0, 60), linkText: a ? clean(a.textContent).slice(0, 60) : null, cell: rnd(cb), link: rnd(lb), linkTextBoxes: inA, textBoxes: tb.map((x) => ({ l: R2(x.l), r: R2(x.r), w: R2(x.w) })).slice(0, 8), captions,
      r1: cb.l >= lo && cb.r <= hi, r2: tb.length > 0 && tb.every((x) => x.l >= lo && x.r <= hi), r3: !!(hit && a && (hit === a || a.contains(hit))), hit: idOf(hit),
      r1i: cb.l >= lo && cb.r <= m.regionRightInner + 0.5, r2i: tb.length > 0 && tb.every((x) => x.l >= lo && x.r <= m.regionRightInner + 0.5),
      capOk: captions.every((x) => x.w <= m.win + 0.5), capOkInner: captions.every((x) => x.w <= m.winInner + 0.5), geom: m,
    };
  };
  // V4 correction 2 (review section 7 item 3): focus() on the element that is already the active element does nothing and scrolls nothing, so a "fresh" focus at scroll 0 must follow a blur.
  V.blur = () => { const a = document.activeElement; if (a && a !== document.body && a.blur) a.blur(); return document.activeElement === document.body || document.activeElement === null; };
  V.focusLink = (ref, set, i) => { const R = regionByRef(ref); const c = cellSet(R, set)[i]; const a = c && c.querySelector('a[href*="cell="]'); if (!a) return false; a.focus(); return document.activeElement === a; };
  V.focusState = (ref, set, i) => {
    const R = regionByRef(ref); const c = cellSet(R, set)[i]; const a = c && c.querySelector('a[href*="cell="]'); if (!a) return null; const m = geom(R); const lb = rect(a);
    return { scrollLeft: R.scrollLeft, focused: document.activeElement === a, link: rnd(lb), visibleWidth: R2(Math.max(0, Math.min(lb.r, m.regionRight) - Math.max(lb.l, m.pinRight))), pinRight: m.pinRight, regionRight: m.regionRight };
  };
  // V4 correction 7 (review V-VR-08, section 7 item 8): ONE observation step, never a verdict: focus arriving from the right (Shift+Tab from the next square) under a pinned column (WCAG 2.2 SC 2.4.11).
  V.focusNthLink = (ref, n) => { const R = regionByRef(ref); const a = [...R.querySelectorAll('a[href*="cell="]')][n]; if (!a) return false; a.focus(); return document.activeElement === a; };
  V.activeState = (ref) => {
    const R = regionByRef(ref); const a = document.activeElement; const m = geom(R); const inside = !!a && R.contains(a) && a.matches('a[href*="cell="]'); if (!inside) return { inBoard: false, active: idOf(a), scrollLeft: R.scrollLeft };
    const lb = rect(a); return { inBoard: true, index: [...R.querySelectorAll('a[href*="cell="]')].indexOf(a), scrollLeft: R.scrollLeft, link: rnd(lb), visibleWidth: R2(Math.max(0, Math.min(lb.r, m.regionRight) - Math.max(lb.l, m.pinRight))), hiddenUnderPin: R2(Math.max(0, Math.min(lb.r, m.pinRight) - lb.l)), pinRight: m.pinRight, regionRight: m.regionRight };
  };
  V.heading = (labels) => {
    const el = document.getElementById('grid-drill-down'); if (!el) return { present: false };
    const hs = [...el.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => clean(h.textContent)); const own = clean(el.textContent).slice(0, 160);
    return { present: true, headings: hs.slice(0, 4), own, ok: hs.some((h) => h === labels) || hs.some((h) => h.includes(labels)), url: location.search.slice(0, 80) };
  };
  V.clickTarget = (ref, set, i) => { const R = regionByRef(ref); const c = cellSet(R, set)[i]; const a = c && c.querySelector('a[href*="cell="]'); if (a) a.setAttribute('data-vr-click', '1'); return !!a; };
  // V4 correction 3 (review section 7 item 10): a square is a body cell other than the row header (the th[scope=row] or the first cell of the row). V2 excluded only sticky cells, so on a build
  // with no pin the row-label cell was counted as a square (cand0 461.19, sd0 445 "MED by rule").
  V.widest = (ref) => { const R = regionByRef(ref); const P = tableParts(R); if (!P) return null; const w = P.body.flatMap((r) => [...r.cells].filter((c) => c.cellIndex !== 0 && !(c.tagName === 'TH' && c.getAttribute('scope') === 'row') && !stickyLeft(c)).map((c) => c.getBoundingClientRect().width)); return { widestSquare: R2(Math.max(0, ...w)), rowLabelWidth: R2(P.body[0] && P.body[0].cells[0] ? P.body[0].cells[0].getBoundingClientRect().width : 0), rowLabelText: P.body[0] && P.body[0].cells[0] ? clean(P.body[0].cells[0].textContent).slice(0, 120) : null }; };
  V.replaceRowLabel = (ref, text) => { const R = regionByRef(ref); const P = tableParts(R); const c = P.body[0].cells[0]; c.textContent = text; return clean(c.textContent).length; };

  // ---- P4 / P7: region audit, hit test, identity -------------------------------------------------------------------------------------------
  function edgeOf(c) {
    const cs = getComputedStyle(c);
    if (parseFloat(cs.borderRightWidth) > 0 && cs.borderRightStyle !== 'none' && cs.borderRightStyle !== 'hidden') return { kind: 'border', color: parseColor(cs.borderRightColor), px: parseFloat(cs.borderRightWidth) };
    const sh = cs.boxShadow;
    if (sh && sh !== 'none') {
      const parts = []; let d = 0; let cur = '';
      for (const ch of sh) { if (ch === '(') d += 1; if (ch === ')') d -= 1; if (ch === ',' && d === 0) { parts.push(cur); cur = ''; } else cur += ch; }
      parts.push(cur);
      for (const p of parts) {
        const lens = [...p.matchAll(/(-?[\d.]+)px/g)].map((x) => parseFloat(x[1]));
        if (/inset/.test(p)) {
          // M1-B (F-V5d-01, R15-388-10): an inset shadow with a NEGATIVE x offset on a STICKY cell is the pinned edge (FIX-3b form `inset -1px 0 0`). Any other inset shadow, including
          // the positive-x open-square marker on a non-sticky cell (stats-desk.css:2653, club-archive.css:2680), is still skipped.
          if (stickyLeft(c) && lens.length >= 2 && lens[0] < 0) return { kind: 'inset-shadow', color: parseColor(p.replace(/(-?[\d.]+)px/g, '').replace('inset', '').trim()), px: -lens[0] };
          continue;
        }
        if (lens.length >= 2 && lens[0] > 0) return { kind: 'shadow', color: parseColor(p.replace(/(-?[\d.]+)px/g, '').replace('inset', '').trim()), px: lens[0] };
      }
    }
    return { kind: 'none', color: null };
  }
  V.audit = (ref) => {
    const R = regionByRef(ref); const m = geom(R); const P = tableParts(R); const out = { geom: m, hasTable: !!P };
    if (!P) return out;
    const colCells = (idx) => [...(P.headRow ? [P.headRow.cells[idx]] : []), ...P.body.slice(0, 300).map((r) => r.cells[idx])].filter(Boolean);
    const hr = P.headRow || P.body[0]; const cols = [];
    // Decision 1 (plan 15.13h, V-VR-07): `reach` = the column lies in the reachable band (left at scroll 0 at or right of the pin, right within regionRight + max), so every part of it is
    // visible at some scroll position; (b) FAILS only on an over-wide column outside the band (hit-testing stays in (f)); over-wide reachable columns are listed in `overWide` as LOW.
    const sL = R.scrollLeft;
    for (const c of hr ? [...hr.cells] : []) { if (c.colSpan > 1) continue; const idx = c.cellIndex; const b = c.getBoundingClientRect(); cols.push({ idx, w: R2(b.width), pinned: colCells(idx).some(stickyLeft), reach: b.left + sL >= m.pinRight - 0.5 && b.right + sL <= m.regionRight + m.max + 0.5 }); }
    out.cols = cols; out.tooWide = cols.filter((c) => !c.pinned && c.w > m.win + 0.5);
    out.overWide = out.tooWide.filter((c) => c.reach).map((c) => ({ idx: c.idx, w: c.w, win: R2(m.win), grade: 'LOW' }));
    const pcells = [...R.querySelectorAll('th,td')].filter(stickyLeft);
    const alphas = pcells.map((c) => ({ idx: c.cellIndex, tag: c.tagName, alpha: parseColor(getComputedStyle(c).backgroundColor)[3], img: getComputedStyle(c).backgroundImage !== 'none' }));
    out.pinnedBg = { n: pcells.length, minAlpha: alphas.length ? R2(Math.min(...alphas.map((x) => x.alpha))) : null, badCount: alphas.filter((x) => x.alpha < 1).length, bad: alphas.filter((x) => x.alpha < 1).slice(0, 4).map((x) => ({ ...x, alpha: R2(x.alpha) })) };
    const lastIdx = hr ? hr.cells.length - 1 : 0; const lastCellsAll = [...(P.headRow ? [P.headRow.cells[lastIdx]] : []), ...P.body.map((r) => r.cells[r.cells.length - 1])].filter(Boolean).map(rect);
    out.last = { minL: R2(Math.min(...lastCellsAll.map((x) => x.l))), maxR: R2(Math.max(...lastCellsAll.map((x) => x.r))), ok: lastCellsAll.every((x) => x.l >= m.pinRight - 0.5 && x.r <= m.regionRight + 0.5), okInner: lastCellsAll.every((x) => x.l >= m.pinRight - 0.5 && x.r <= m.regionRightInner + 0.5) };
    // (c) is NOT changed by decision 1; when it fails only because the last column itself is over-wide and reachable, that cause is recorded here for the records (`lastOverWide`).
    out.last.lastOverWide = out.overWide.some((c) => c.idx === lastIdx); out.last.rightOk = lastCellsAll.every((x) => x.r <= m.regionRight + 0.5);
    // R18-388-01 (pre-declared, plan 15.13h): a (c) FAIL with lastOverWide && rightOk is the decision-1 LOW class (`cLow`), non-stopping; any other (c) FAIL stops.
    out.last.cLow = !out.last.ok && out.last.lastOverWide && out.last.rightOk;
    out.tooWideInner = cols.filter((c) => !c.pinned && c.w > m.winInner + 0.5);
    const stickyCols = new Set(); let leftUnpinned = 0; const lu = [];
    P.body.forEach((r, ri) => { for (const c of r.cells) if (stickyLeft(c)) { stickyCols.add(c.cellIndex); const left = [...r.cells].filter((x) => x.cellIndex < c.cellIndex && !stickyLeft(x)); if (left.length) { leftUnpinned += 1; if (lu.length < 4) lu.push({ row: ri, idx: c.cellIndex, text: clean(left[0].textContent).slice(0, 24) }); } } });
    const headMissing = [...stickyCols].filter((i) => !(P.headRow && P.headRow.cells[i] && stickyLeft(P.headRow.cells[i])));
    out.structure = { stickyBodyCols: [...stickyCols], headMissing, leftUnpinned, leftUnpinnedExamples: lu };
    if (stickyCols.size) {
      const k = Math.max(...stickyCols); const rows = [...(P.headRow ? [P.headRow] : []), ...P.body.slice(0, 60)]; let minP = Infinity; let minRow = Infinity; let noRule = 0; const kinds = {}; let ex = null;
      for (const r of rows) {
        const c = r.cells[k]; if (!c || !stickyLeft(c)) continue; const e = edgeOf(c); kinds[e.kind] = (kinds[e.kind] || 0) + 1;
        if (!e.color) { noRule += 1; continue; }
        const nb = [...r.cells].find((x) => x.cellIndex > k && !stickyLeft(x));
        const pb = effBg(c).rgb; const rb = effBg(nb || r).rgb;
        const rp = ratio(over(e.color, pb), pb); const rr = ratio(over(e.color, rb), rb);
        if (rp < minP) { minP = rp; ex = { kind: e.kind, px: e.px, color: e.color.map(R2), pinnedBg: pb.map(R2) }; }
        if (rr < minRow) minRow = rr;
      }
      out.edge = { col: k, kinds, noRule, minRatioPinned: minP === Infinity ? null : R2(minP), minRatioRow: minRow === Infinity ? null : R2(minRow), worst: ex };
    }
    return out;
  };
  // Correction 8 (plan section 12.2 FIX-3b step 1, 13 Dec 2026): (e-paint) reads PIXELS. Rule (e) above reads computed style only (edgeOf), so it cannot tell a painted edge from a declared one.
  // paintGeom: the pinned (last pinned column) body cells' pixel row ranges inside the region's border box, taken AFTER the region shot at max; paintScan decodes that shot in the page (canvas,
  // no library) and looks in crop columns floor(pinRight - regionLeft) - 2 .. +1 (+2 as well, see paintScan) for a column whose colour is 3:1 or more against the pinned cell's background on at least 90% of those pixel rows.
  V.paintGeom = (ref) => {
    const R = regionByRef(ref); const m = geom(R); const P = tableParts(R); if (!P) return { pinned: 0, rows: [] };
    const stickyCols = new Set(); for (const r of P.body) for (const c of r.cells) if (stickyLeft(c)) stickyCols.add(c.cellIndex);
    if (!stickyCols.size) return { pinned: 0, rows: [] };
    const k = Math.max(...stickyCols); const rr = R.getBoundingClientRect(); const rows = [];
    for (const r of P.body) {
      const c = r.cells[k]; if (!c || !stickyLeft(c)) continue; const b = c.getBoundingClientRect();
      const y0 = Math.max(0, Math.ceil(b.top - rr.top)); const y1 = Math.min(Math.floor(rr.height), Math.floor(b.bottom - rr.top)); if (y1 <= y0) continue;
      rows.push({ y0, y1, bg: effBg(c).rgb });
    }
    return { pinned: stickyCols.size, k, d: R2(m.pinRight - rr.left), width: R2(rr.width), height: R2(rr.height), rows };
  };
  V.paintScan = async (b64, gm) => {
    const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i += 1) u[i] = bin.charCodeAt(i);
    const bmp = await createImageBitmap(new Blob([u], { type: 'image/png' }), { colorSpaceConversion: 'none' });
    const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(bmp, 0, 0);
    // Chromium rounds a fractional clip OUT (first run: a region at left 29.8 and width 330 came back 332 wide), so the image origin can sit up to 1 px left of the border box and the size
    // may differ by up to 3 px: tolerance 3, and the scan window is the spec's four columns plus ONE more (floor(d) + 2); the spec's four-column best is recorded beside it (specBestFrac).
    const sizeOk = Math.abs(bmp.width - gm.width) <= 3 && Math.abs(bmp.height - gm.height) <= 3;
    const c0 = Math.floor(gm.d) - 2; const cols = []; let total = 0; for (const r of gm.rows) total += r.y1 - r.y0;
    const midY = Math.min(bmp.height - 1, gm.rows.length ? gm.rows[Math.floor(gm.rows.length / 2)].y0 + 2 : 0);
    for (let col = c0; col <= c0 + 4; col += 1) {
      if (col < 0 || col >= bmp.width) continue;
      const strip = cx.getImageData(col, 0, 1, bmp.height).data; let hit = 0; const ratios = [];
      for (const r of gm.rows) for (let y = r.y0; y < r.y1 && y < bmp.height; y += 1) {
        const px = [strip[y * 4], strip[y * 4 + 1], strip[y * 4 + 2], 1]; const q = ratio(px, r.bg); ratios.push(q); if (q >= 3) hit += 1;
      }
      ratios.sort((a, b) => a - b);
      cols.push({ col, frac: total ? R2(hit / total) : 0, medianRatio: ratios.length ? R2(ratios[Math.floor(ratios.length / 2)]) : null, midRgb: [strip[midY * 4], strip[midY * 4 + 1], strip[midY * 4 + 2]] });
    }
    const best = cols.reduce((a, b) => (!a || b.frac > a.frac ? b : a), null); const spec = cols.filter((x) => x.col <= c0 + 3).reduce((a, b) => (!a || b.frac > a.frac ? b : a), null);
    return { verdict: !sizeOk ? 'N/A' : best && best.frac >= 0.9 ? 'PASS' : 'FAIL', specBestFrac: spec ? spec.frac : null, specBestCol: spec ? spec.col : null, sizeOk, imgW: bmp.width, imgH: bmp.height, geomW: gm.width, geomH: gm.height, d: gm.d, pinnedRows: gm.rows.length, pixelRows: total, bestCol: best ? best.col : null, bestFrac: best ? best.frac : null, cols };
  };
  V.hit = (ref, cap) => {
    const R = regionByRef(ref); const m = geom(R); const P = tableParts(R); const sy = window.scrollY; const out = { checked: 0, fail: 0, rowsChecked: 0, rowsTotal: P ? P.body.length : 0, examples: [] };
    if (!P) return out;
    P.body.slice(0, cap || 120).forEach((tr, ri) => {
      const rr = tr.getBoundingClientRect(); window.scrollTo({ top: window.scrollY + rr.top + rr.height / 2 - innerHeight / 2, behavior: 'instant' }); out.rowsChecked += 1;
      for (const cell of tr.cells) {
        const cr = cell.getBoundingClientRect(); const st = stickyLeft(cell); const vl = st ? m.regionLeft : Math.max(m.regionLeft, m.pinRight); const vr = m.regionRight;
        if (cr.right <= vl + 0.5 || cr.left >= vr - 0.5) continue;
        const u = union(textBoxes(cell)); if (!u) continue; const a = Math.max(u.l, vl); const b = Math.min(u.r, vr); if (b - a <= 0) continue;
        const el = document.elementFromPoint((a + b) / 2, (u.t + u.b) / 2); out.checked += 1;
        if (!(el && (el === cell || cell.contains(el)))) { out.fail += 1; if (out.examples.length < 6) out.examples.push({ row: ri, idx: cell.cellIndex, text: clean(cell.textContent).slice(0, 24), hit: idOf(el) }); }
      }
    });
    window.scrollTo({ top: sy, behavior: 'instant' });
    return out;
  };
  V.identity = (ref, linkSel, cap) => {
    const R = regionByRef(ref); const m = geom(R); const P = tableParts(R); const sy = window.scrollY; const rows = []; if (!P) return { geom: m, rows: 0, fail: 0, noTable: true };
    P.body.slice(0, cap || 400).forEach((tr, ri) => {
      const idCell = tr.querySelector('th[scope="row"]') || tr.cells[0]; const link = linkSel ? tr.querySelector(linkSel) : null; const target = link || idCell;
      const rr = tr.getBoundingClientRect(); window.scrollTo({ top: window.scrollY + rr.top + rr.height / 2 - innerHeight / 2, behavior: 'instant' });
      const N = union(textBoxes(target)); let hitOk = false; let hitTag = null;
      if (N) { const el = document.elementFromPoint((N.l + N.r) / 2, (N.t + N.b) / 2); hitOk = !!el && (el === target || target.contains(el) || (!link && idCell.contains(el))); hitTag = idOf(el); }
      const pcell = [...tr.cells].find(stickyLeft) || null; const alpha = pcell ? parseColor(getComputedStyle(pcell).backgroundColor)[3] : null;
      const inside = !!N && N.l >= m.regionLeft - 0.5 && N.r <= m.regionRight + 0.5;
      const vis = [...tr.cells].filter((c) => { const r = c.getBoundingClientRect(); return r.right > m.regionLeft + 0.5 && r.left < m.regionRight - 0.5; });
      const visUn = vis.filter((c) => !stickyLeft(c) && c.getBoundingClientRect().right > m.pinRight + 0.5);
      rows.push({ i: ri, name: clean(target.textContent).slice(0, 28), N: rnd(N), inside, insideI: !!N && N.l >= m.regionLeft - 0.5 && N.r <= m.regionRightInner + 0.5, hitOk, hitTag: hitOk ? undefined : hitTag, alpha: alpha === null ? null : R2(alpha), leftmost: vis[0] ? clean(vis[0].textContent).slice(0, 24) : null, leftmostUnpinned: visUn[0] ? clean(visUn[0].textContent).slice(0, 24) : null });
    });
    window.scrollTo({ top: sy, behavior: 'instant' });
    const bad = rows.filter((x) => !(x.inside && x.hitOk && x.alpha === 1));
    return { geom: m, rows: rows.length, fail: bad.length, failing: bad.slice(0, 10), sample: rows.slice(0, 3), notInside: rows.filter((x) => !x.inside).length, notInsideInner: rows.filter((x) => !x.insideI).length, notHit: rows.filter((x) => !x.hitOk).length, alphaNot1: rows.filter((x) => x.alpha !== 1).length, leftmostUnpinned: [...new Set(rows.map((x) => x.leftmostUnpinned))].slice(0, 6), leftmost: [...new Set(rows.map((x) => x.leftmost))].slice(0, 6) };
  };

  // ---- P2: labels, captions, controls ---------------------------------------------------------------------------------------------------
  V.p2 = () => {
    const main = document.querySelector('main#main') || document.body; const fsets = [...main.querySelectorAll('fieldset')]; let root = main;
    if (fsets.length) { let a = fsets[0].parentElement; while (a && !fsets.every((f) => a.contains(f))) a = a.parentElement; root = a || main; }
    const iw = window.innerWidth; const items = [];
    for (const l of root.querySelectorAll('label')) {
      const ctl = l.control || l.querySelector('input:not([type=hidden]),select,textarea'); if (!ctl) continue;
      const skip = (n) => { const q = n.parentElement.closest('select,option,input,textarea,button'); return !!q && l.contains(q); };
      const tb = textBoxes(l, skip); if (!tb.length) continue;
      const T = union(tb); const C = rect(ctl); const ov = Math.min(T.b, C.b) - Math.max(T.t, C.t); const same = ov > T.h * 0.5; const gap = same ? C.l - T.r : C.t - T.b;
      const inter = Math.min(T.r, C.r) - Math.max(T.l, C.l) > 0.5 && Math.min(T.b, C.b) - Math.max(T.t, C.t) > 0.5;
      const fset = l.closest('fieldset'); let inFs = true;
      if (fset) { const fr = rect(fset); const cs = getComputedStyle(fset); const lo = fr.l + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft); const hi = fr.r - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight); inFs = T.l >= lo - 0.5 && T.r <= hi + 0.5; }
      const lcs = getComputedStyle(l); const bg = effBg(l); const fg = over(parseColor(lcs.color), bg.rgb);
      items.push({ text: clean(tb.map((x) => x.text).join(' ')).slice(0, 36), same, gap: R2(gap), inter, inFs, inVp: T.l >= -0.5 && T.r <= iw + 0.5, fs: R2(parseFloat(lcs.fontSize)), contrast: R2(ratio(fg, bg.rgb)), T: rnd(T), C: rnd(C), bgImage: bg.image });
    }
    const controls = [...root.querySelectorAll('input:not([type=hidden]),select,textarea,button,[role="button"]')].filter((e) => e.getClientRects().length).map((e) => { const r = rect(e); return { tag: e.tagName.toLowerCase(), text: clean(e.textContent || e.getAttribute('aria-label') || '').slice(0, 20), w: R2(r.w), h: R2(r.h) }; });
    return { labels: items.length, fieldsets: fsets.length, items, controls, docOverflow: V.docOverflow() };
  };

  // ---- P5: tie beside not recorded --------------------------------------------------------------------------------------------------------
  V.p5 = () => {
    const out = { tables: {}, glyphs: [], keys: [], sentences: [] };
    const hasNr = (c) => !!(c && (c.hasAttribute('data-not-recorded') || c.querySelector('[data-not-recorded]')));
    const nrGlyph = (c) => { const e = c.hasAttribute('data-not-recorded') ? c : c.querySelector('[data-not-recorded]'); return e ? visText(e) : null; };
    const hiddenNr = (c) => { const full = clean(c.textContent); const vis = visText(c); return /not recorded/i.test(full) && !/not recorded/i.test(vis); };
    for (const name of ['career', 'statistics']) {
      const wrap = tableHook(name); if (!wrap) { out.tables[name] = null; continue; }
      const t = wrap.querySelector('table'); if (!t) { out.tables[name] = { noTable: true }; continue; }
      const P = tableParts(t); const hc = P.headRow ? [...P.headRow.cells].map((c) => clean(c.textContent)) : []; const names = [hc[1], hc[2]];
      const R = regionOfTable(wrap); const rows = [];
      P.body.forEach((tr, ri) => {
        const cs = [...tr.cells]; const a = cs[1]; const b = cs[2]; const lead = cs[cs.length - 1];
        const va = { text: visText(a), nr: hasNr(a), glyph: nrGlyph(a) }; const vb = { text: visText(b), nr: hasNr(b), glyph: nrGlyph(b) }; const lt = visText(lead);
        let cls = 'led';
        if (va.nr || vb.nr) cls = 'not-recorded'; else if (lt !== names[0] && lt !== names[1]) cls = va.text === vb.text ? 'tied' : 'dash-other';
        for (const v of [va, vb]) if (v.glyph) out.glyphs.push(v.glyph);
        rows.push({ i: ri, label: visText(cs[0]).slice(0, 30), a: va, b: vb, leader: lt, leaderNr: hasNr(lead), leaderHiddenNr: hiddenNr(lead), cls });
      });
      out.tables[name] = { heads: hc, region: R ? R.getAttribute('aria-label') || null : null, rows };
    }
    for (const k of document.querySelectorAll('[data-ds-nr-key]')) out.keys.push(visText(k).slice(0, 160));
    // V4 correction 4 (review section 7 item 5b): the rule says "any visible sentence on the page", so the scan root is document.body (V2 scanned main#main and missed the page footer's sentence
    // `Statistics not collected in a given era are shown as "—"`), and the block-key test reads the WHOLE block's visible text (V2 read only its last 400 characters).
    const main = document.body; const seen = new Set();
    const cheap = (el) => /not (collected|recorded)/i.test(el.textContent || '');
    for (const e of main.querySelectorAll('*')) {
      if (e.closest('script,style') || !cheap(e)) continue;
      if ([...e.children].some((c) => cheap(c) && /not (collected|recorded)/i.test(visText(c)))) continue;
      const full = visText(e); if (!/not (collected|recorded)/i.test(full)) continue;
      for (const s of full.split(/(?<=[.!?])\s+/)) if (/not (collected|recorded)/i.test(s) && !seen.has(s)) { seen.add(s); out.sentences.push(s.slice(0, 200)); }
    }
    const blockKey = (name) => { const w = tableHook(name); const blk = w && (w.closest('.ds-table-block') || w); const k = blk ? [...blk.querySelectorAll('[data-ds-nr-key]')] : []; return k.map((x) => visText(x)).join(' ') + (blk ? ' ' + visText(blk).replace(/\s+/g, ' ') : ''); };
    out.blockDefinesLeader = { career: /\b(level|tied|equal)\b/i.test(blockKey('career')), statistics: /\b(level|tied|equal)\b/i.test(blockKey('statistics')) };
    return out;
  };
  V.visibleBeside = (name, rowIdx) => {
    const w = tableHook(name); const R = regionOfTable(w); const P = R && tableParts(R); if (!P || !P.body[rowIdx]) return null; const m = geom(R); const cs = [...P.body[rowIdx].cells];
    const sees = (c) => { const r = c.getBoundingClientRect(); const a = Math.max(r.left, m.pinRight); const b = Math.min(r.right, m.regionRight); return b - a > 0.5; };
    return { scrollLeft: R.scrollLeft, max: m.max, leaderVisible: sees(cs[cs.length - 1]), visibleColumns: cs.map((c, i) => ({ i, text: visText(c).slice(0, 18), visible: sees(c), pinned: stickyLeft(c) })).filter((x) => x.visible || x.pinned) };
  };

  // ---- P6: the search box -------------------------------------------------------------------------------------------------------------------------
  V.p6a = (sel) => {
    const input = document.querySelector(sel); if (!input) return { found: false };
    const cs = getComputedStyle(input); const ph = getComputedStyle(input, '::placeholder'); const bg = effBg(input); const phc = parseColor(ph.color); const op = parseFloat(ph.opacity); phc[3] *= Number.isNaN(op) ? 1 : op;
    const form = input.closest('form'); const btns = form ? [...form.querySelectorAll('button,input[type=submit]')].filter((b) => b.getClientRects().length) : [];
    const ib = rect(input); const bb = btns.map((b) => ({ text: clean(b.textContent || b.value || b.getAttribute('aria-label') || '').slice(0, 16), box: rnd(rect(b)) }));
    const inter = btns.some((b) => { const r = rect(b); return Math.min(ib.r, r.r) - Math.max(ib.l, r.l) > 0.5 && Math.min(ib.b, r.b) - Math.max(ib.t, r.t) > 0.5; });
    return { found: true, value: input.value, placeholder: input.placeholder, input: rnd(ib), fontSize: R2(parseFloat(cs.fontSize)), phFontSize: R2(parseFloat(ph.fontSize)), phColor: ph.color, phOpacity: ph.opacity, phContrast: R2(ratio(over(phc, bg.rgb), bg.rgb)), inputBgImage: bg.image, buttons: bb, intersects: inter, docOverflow: V.docOverflow() };
  };
  V.p6scroll = (sel) => { const i = document.querySelector(sel); if (!i) return null; return { value: i.value, scrollWidth: i.scrollWidth, clientWidth: i.clientWidth, scrollLeft: R2(i.scrollLeft), clientHeight: i.clientHeight, fontSize: R2(parseFloat(getComputedStyle(i).fontSize)), docOverflow: V.docOverflow() }; };
  V.focusEnd = (sel) => { const i = document.querySelector(sel); if (!i) return false; i.focus(); const n = i.value.length; i.setSelectionRange(n, n); return true; };
  V.p6dShows = (sel, q) => { const main = document.querySelector('main#main') || document.body; const input = document.querySelector(sel); const hits = []; for (const e of main.querySelectorAll('*')) { if (e === input || e.contains(input) || e.closest('script,style')) continue; if ([...e.children].some((c) => visText(c).includes(q))) continue; if (visText(e).includes(q)) hits.push(idOf(e)); } return hits.slice(0, 6); };
  V.p6overlap = (sel) => { const input = document.querySelector(sel); if (!input) return null; const ib = rect(input); const form = input.closest('form') || document; return [...form.querySelectorAll('button,a,input,select')].filter((e) => e !== input && e.getClientRects().length).map((e) => ({ e, r: rect(e) })).filter(({ r }) => Math.min(ib.r, r.r) - Math.max(ib.l, r.l) > 0.5 && Math.min(ib.b, r.b) - Math.max(ib.t, r.t) > 0.5).map(({ e }) => idOf(e)); };

  // ---- P8 (F-V5b-02, R15-388-05): a wrapped square link --------------------------------------------------------------------------------------------
  const boardLinks = (R) => [...R.querySelectorAll('a[href*="cell="]')];
  V.p8find = (ref) => {
    const R = regionByRef(ref); const m = geom(R); const links = boardLinks(R);
    const out = links.map((a, i) => {
      const rs = [...a.getClientRects()]; const td = a.closest('td,th');
      return { i, n: rs.length, vis: rs.some((r) => r.right > m.pinRight + 0.5 && r.left < m.regionRight - 0.5), col: td ? td.cellIndex : -1, row: td && td.parentElement ? td.parentElement.rowIndex : -1, text: clean(a.textContent).slice(0, 60) };
    });
    return { links: links.length, wrapped: out.filter((x) => x.n >= 2), visibleWrapped: out.filter((x) => x.n >= 2 && x.vis), pinRight: m.pinRight, regionRight: m.regionRight };
  };
  // Labelled SYNTHETIC (R15-388-05 last resort): replace the text of the row-1 last-column square link with a two-word name; returns the number of line boxes it now has.
  V.p8synth = (ref, text) => {
    const R = regionByRef(ref); const c = lastCells(R)[0]; const a = c && c.querySelector('a[href*="cell="]'); if (!a) return 0;
    a.textContent = text; return a.getClientRects().length;
  };
  V.p8lines = (ref, i) => {
    const R = regionByRef(ref); const m = geom(R); const P = tableParts(R); const a = boardLinks(R)[i]; if (!a) return null;
    const td = a.closest('td,th'); const tr = td.parentElement;
    const rowLabel = clean(tr.cells[0].textContent); const colLabel = P && P.headRow && P.headRow.cells[td.cellIndex] ? clean(P.headRow.cells[td.cellIndex].textContent) : null;
    const lines = [...a.getClientRects()].map((r) => {
      const cx = (r.left + r.right) / 2; const cy = (r.top + r.bottom) / 2; const el = document.elementFromPoint(cx, cy);
      return {
        l: r.left, t: r.top, r: r.right, b: r.bottom, w: R2(r.width), h: R2(r.height), cx, cy, inside: r.left >= m.pinRight - 0.5 && r.right <= m.regionRight + 0.5,
        inViewport: cx >= 0 && cx <= innerWidth && cy >= 0 && cy <= innerHeight, hitOk: !!el && (el === a || a.contains(el)), hit: idOf(el),
      };
    });
    return { href: a.getAttribute('href'), text: clean(a.textContent), rowLabel, colLabel, n: lines.length, lines, scrollLeft: R.scrollLeft, max: m.max, pinRight: m.pinRight, regionRight: m.regionRight };
  };
  V.centerLink = (ref, i) => {
    const R = regionByRef(ref); const a = boardLinks(R)[i]; if (!a) return false; const rs = [...a.getClientRects()];
    const t = Math.min(...rs.map((r) => r.top)); const b = Math.max(...rs.map((r) => r.bottom));
    window.scrollTo({ top: Math.max(0, window.scrollY + (t + b) / 2 - innerHeight / 2), behavior: 'instant' }); return true;
  };
  // Outlines are position:absolute in PAGE coordinates (stable across a window scroll) and pointer-events:none; removed before any click.
  V.p8outline = (rects) => {
    V.p8unoutline();
    rects.forEach((r, k) => {
      const d = document.createElement('div'); d.setAttribute('data-vr-outline', String(k));
      d.style.cssText = `position:absolute;left:${r.l + window.scrollX}px;top:${r.t + window.scrollY}px;width:${r.r - r.l}px;height:${r.b - r.t}px;border:2px solid ${k % 2 ? '#0050ff' : '#ff2d2d'};box-sizing:border-box;pointer-events:none;z-index:2147483647;`;
      document.body.appendChild(d);
    });
    return rects.length;
  };
  V.p8unoutline = () => { document.querySelectorAll('[data-vr-outline]').forEach((e) => e.remove()); return true; };
  V.p8mark = (href) => {
    const all = [...document.querySelectorAll('main#main a[href*="cell="]')]; const a = all.find((x) => x.getAttribute('href') === href); if (!a) return { found: false };
    const open = a.closest('[data-ds-open]');
    return { found: true, dsOpen: !!open, openOn: open ? idOf(open) : null, ariaCurrent: a.getAttribute('aria-current'), anyAriaCurrent: all.some((x) => x.hasAttribute('aria-current')), dsOpenCount: document.querySelectorAll('main#main [data-ds-open]').length };
  };
  V.p8drill = (want, text) => {
    const el = document.getElementById('grid-drill-down'); if (!el) return { present: false };
    const hs = [...el.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => clean(h.textContent)); const own = clean(el.textContent);
    return { present: true, headings: hs.slice(0, 4), exact: hs.some((h) => h === want), includes: hs.some((h) => h.includes(want)), timedOut: /timed out/i.test(own), listHasText: own.toLowerCase().includes(String(text).toLowerCase()), len: own.length };
  };

  // ---- P9 (O-1 matrix, Stats Desk; R15-388-01/-02/-03/-09) ---------------------------------------------------------------------------------------------
  // A "P9 region" is a `[data-ds-scroll]` element or a `.ds-p5-nl .table-wrap` (the reused Classic NL answer tables) that is not inside or around one.
  function p9Regions() {
    const ds = [...document.querySelectorAll('[data-ds-scroll]')];
    const nl = [...document.querySelectorAll('.ds-p5-nl .table-wrap')].filter((w) => !ds.some((r) => r === w || r.contains(w) || w.contains(r)));
    return [...ds.map((el) => ({ el, kind: 'ds' })), ...nl.map((el) => ({ el, kind: 'nl' }))];
  }
  // I2-B (R16-388-06): the identity column of an NL region is where its body rows hold `td.wide` (0-based cell index of the first such cell; -1 none). Any other region: 0.
  function nlIdx(el) { const t = el.querySelector('table'); if (!t) return -1; for (const tb of t.tBodies) for (const r of tb.rows) { const c = [...r.cells].find((x) => x.matches('td.wide')); if (c) return c.cellIndex; } return -1; }
  V.p9list = () => p9Regions().map(({ el, kind }, i) => {
    const holder = el.closest('[data-ds-table]') || el.querySelector('[data-ds-table]');
    return { i, kind, wide: el.scrollWidth > el.clientWidth + 1, table: holder ? holder.getAttribute('data-ds-table') : (kind === 'nl' ? 'nl-answer' : ''), idK: kind === 'nl' ? nlIdx(el) : 0 };
  });
  // >= 761: the number of sticky-left cells in every P9 region (wide or not) and the white-space of each `.ds-table tbody th[scope="row"]` (the stats-desk.css:2669 rule gives `normal`).
  V.p9sticky = () => {
    let n = 0; const ex = []; let rowHeaders = 0; const notNormal = [];
    for (const { el } of p9Regions()) {
      for (const c of el.querySelectorAll('th,td')) if (stickyLeft(c)) { n += 1; if (ex.length < 3) ex.push({ tag: c.tagName.toLowerCase(), text: clean(c.textContent).slice(0, 24) }); }
      for (const th of el.querySelectorAll('.ds-table tbody th[scope="row"]')) { rowHeaders += 1; const ws = getComputedStyle(th).whiteSpace; if (ws !== 'normal' && notNormal.length < 3) notNormal.push({ text: clean(th.textContent).slice(0, 24), whiteSpace: ws }); }
    }
    return { regions: p9Regions().length, stickyLeft: n, examples: ex, rowHeaders, rowHeaderNotNormal: notNormal.length, notNormalExamples: notNormal };
  };
  const nearRgb = (a, b) => Math.abs(a[0] - b[0]) <= 1 && Math.abs(a[1] - b[1]) <= 1 && Math.abs(a[2] - b[2]) <= 1;
  // Probe correction (C), plan 15.13h (14 Dec 2026): the board's OPEN square is tinted `--bg-hover` by design (`td.ds-p5-sq[data-ds-open]`), so it is not the row's own background;
  // the pair skips a `[data-ds-open]` cell and compares with the next unpinned cell after it. The open-square pair is still recorded (`openPair`), never judged.
  const nextUnpinned = (row, c) => [...row.cells].find((x) => x.cellIndex > c.cellIndex && !stickyLeft(x) && !x.matches('td.ds-p5-sq[data-ds-open]')) || null;
  function colourPair(c, row) {
    const op = [...row.cells].find((x) => x.cellIndex > c.cellIndex && !stickyLeft(x) && x.matches('td.ds-p5-sq[data-ds-open]'));
    const openPair = op ? { col: op.cellIndex, open: effBg(op).rgb.slice(0, 3).map(R2) } : null;
    const nb = nextUnpinned(row, c); if (!nb) return null;
    const a = effBg(c).rgb; const b = effBg(nb).rgb; return { pinned: a.slice(0, 3).map(R2), next: b.slice(0, 3).map(R2), equal: nearRgb(a, b), openPair };
  }
  // R15-388-02: the declared `width` (Typed OM computed value: a px length, or auto) of a pinned cell against its measured width. Box-sizing aware: a content-box cell is measured
  // border-box (declared + padding + border; half of each border in a collapsed table), and the literal reading (measured == declared) is also accepted and recorded as `reading`.
  function declaredWidth(c) {
    const cs = getComputedStyle(c); let w = null; let mn = null;
    try { const m = c.computedStyleMap(); const a = m.get('width'); const b = m.get('min-width'); w = a && a.unit === 'px' ? a.value : null; mn = b && b.unit === 'px' ? b.value : null; } catch (e) { /* no typed OM */ }
    const tbl = c.closest('table'); const collapsed = !!tbl && getComputedStyle(tbl).borderCollapse === 'collapse';
    const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight); const bw = parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
    const outer = w === null ? null : (cs.boxSizing === 'border-box' ? w : w + pad + (collapsed ? bw / 2 : bw));
    const measured = c.getBoundingClientRect().width;
    const readingOuter = outer !== null && Math.abs(measured - outer) <= 0.5; const readingLiteral = w !== null && Math.abs(measured - w) <= 0.5;
    const minEq = w !== null && mn !== null && Math.abs(mn - w) <= 0.5;
    return { declared: w === null ? null : R2(w), minWidth: mn === null ? null : R2(mn), box: cs.boxSizing, outer: outer === null ? null : R2(outer), measured: R2(measured), reading: readingOuter ? 'outer' : readingLiteral ? 'literal' : null, minEq, ok: (readingOuter || readingLiteral) && minEq, text: clean(c.textContent).slice(0, 18) };
  }
  V.p9state = (ref) => {
    const R = regionByRef(ref); const m = geom(R); const P = tableParts(R); const meta = ref.p9 !== undefined ? p9Regions()[ref.p9] : null; const kind = meta ? meta.kind : 'ds';
    if (!P) return { noTable: true, geom: m };
    const hr = P.headRow; const rows = P.body; const pinnedAll = [...R.querySelectorAll('th,td')].filter(stickyLeft).length;
    const headPinned = !!(hr && hr.cells[0] && stickyLeft(hr.cells[0])); const bodyPinned = rows.filter((r) => r.cells[0] && stickyLeft(r.cells[0])).length;
    const expected = rows.length + (hr ? 1 : 0);
    // I2-B (R16-388-06): the R15-388-01 (4) owner exception for the Season-first NL table is removed; an NL region with its identity first (or with no td.wide at all) is judged here on its first cell,
    // so a region with no pinned first cell FAILS; an NL region whose td.wide is not first (`idK > 0`, the after-siren table) is routed to `sirenAt` by `p9width` and never reaches this function.
    const pairs = []; if (hr && hr.cells[0] && stickyLeft(hr.cells[0])) pairs.push([hr, 'head']); rows.slice(0, 150).forEach((r, i) => { if (r.cells[0] && stickyLeft(r.cells[0])) pairs.push([r, i]); });
    let alphaBad = 0; let colourBad = 0; const sample = [];
    for (const [r, tag] of pairs) {
      const alpha = parseColor(getComputedStyle(r.cells[0]).backgroundColor)[3]; if (alpha < 1) alphaBad += 1;
      const cp = colourPair(r.cells[0], r); if (cp && !cp.equal) { colourBad += 1; if (sample.length < 3) sample.push({ at: tag, alpha: R2(alpha), ...cp }); }
    }
    const wl = pairs.slice(0, 60).map(([r]) => declaredWidth(r.cells[0])); const wbad = wl.filter((x) => !x.ok);
    const ncol = (hr || rows[0]).cells.length; const idx = [...new Set([0, Math.floor((ncol - 1) / 2), ncol - 1])];
    const cols = idx.map((j) => {
      const cells = [hr && hr.cells[j], ...rows.slice(0, 60).map((r) => r.cells[j])].filter(Boolean); const u = union(cells.map(rect)); const pinnedCol = cells.some(stickyLeft);
      const lo = pinnedCol ? m.regionLeft : m.pinRight; const hi = m.regionRight;
      const probe = (c) => { if (!c) return null; const r = rect(c); const a = Math.max(r.l, lo); const b = Math.min(r.r, hi); if (b - a <= 0.5) return false; const el = document.elementFromPoint((a + b) / 2, (r.t + r.b) / 2); return !!el && (el === c || c.contains(el)); };
      // Decision 1 (plan 15.13h, the V-VR-07 standard): a column wider than the window passes when every part of it is visible at SOME scroll position, i.e. it lies in the reachable band
      // (at scroll 0 its left is at or right of the pin, and its right is within regionRight + max), and it is hit-testable; `w`/`win` are the measurements recorded with it.
      const sL = R.scrollLeft; const reach = !!u && (pinnedCol || (u.l + sL >= m.pinRight - 0.5 && u.r + sL <= m.regionRight + m.max + 0.5));
      return { j, whole: !!u && u.l >= lo - 0.5 && u.r <= hi + 0.5, reach, w: u ? R2(u.w) : null, win: R2(m.win), hitHead: probe(hr && hr.cells[j]), hitBody: probe(rows[0] && rows[0].cells[j]), l: u ? R2(u.l) : null, r: u ? R2(u.r) : null };
    });
    // R18-388-02: every head column (not only the three sampled) wider than the window, with its reach (the same expression as V.audit)
    const hc = hr ? [...hr.cells] : (rows[0] ? [...rows[0].cells] : []); const sLa = R.scrollLeft;
    const overWideAll = hc.filter((c) => c.colSpan === 1 && !stickyLeft(c)).map((c) => { const b = c.getBoundingClientRect(); return { j: c.cellIndex, w: R2(b.width), win: R2(m.win), reach: b.left + sLa >= m.pinRight - 0.5 && b.right + sLa <= m.regionRight + m.max + 0.5 }; }).filter((c) => c.w > c.win + 0.5);
    return {
      overWideAll, kind, geom: { client: m.client, scrollWidth: m.scrollWidth, max: m.max, scrollLeft: R2(m.scrollLeft), pinRight: m.pinRight, regionRight: m.regionRight, win: m.win }, bodyRows: rows.length, hasHead: !!hr, headPinned, bodyPinned, pinnedAll, expected,
      pinOk: (hr ? headPinned : true) && bodyPinned === rows.length && pinnedAll === expected, alphaBad, colourBad, colourSample: sample, widths: { n: wl.length, bad: wbad.length, sample: wbad[0] || wl[0] || null }, cols,
    };
  };
  V.p9hoverPoint = (ref) => {
    const R = regionByRef(ref); const P = tableParts(R); if (!P || !P.body.length) return null; const m = geom(R); const ri = Math.min(1, P.body.length - 1);
    const r = P.body[ri].getBoundingClientRect(); const y = (r.top + r.bottom) / 2; if (y < 0 || y > innerHeight) return null;
    return { ri, x: (m.pinRight + m.regionRight) / 2, y };
  };
  V.p9rowcheck = (ref, ri) => {
    const R = regionByRef(ref); const P = tableParts(R); const tr = P.body[ri]; const c = tr.cells[0]; const cp = colourPair(c, tr);
    return { applied: tr.matches(':hover'), pinned: stickyLeft(c), alpha: R2(parseColor(getComputedStyle(c).backgroundColor)[3]), equal: cp ? cp.equal : null, pair: cp };
  };
  V.p9board = (ref) => {
    const R = regionByRef(ref); const m = geom(R); const sq = lastCells(R).filter((c) => c && !stickyLeft(c)).map((c) => { const b = c.getBoundingClientRect(); return { l: b.left, r: b.right }; });
    const bad = sq.filter((s) => s.l < m.pinRight - 0.5 || s.r > m.regionRight + 0.5); const w = V.widest(ref);
    return { n: sq.length, bad: bad.length, win: m.win, widest: w ? w.widestSquare : null, pinRight: m.pinRight, regionRight: m.regionRight };
  };
  // Labelled SYNTHETIC (R15-388-02): a 30-character identity in row 1 of the table (the link text when the cell holds a link, else the cell text).
  V.p9synthText = (ref, text) => { const R = regionByRef(ref); const P = tableParts(R); if (!P || !P.body.length) return 0; const c = P.body[0].cells[0]; const a = c.querySelector('a'); (a || c).textContent = text; return clean(c.textContent).length; };
  // Labelled SYNTHETIC negative control (R15-388-03 (6)): delete the stats-desk rules that pin a cell sideways (`position: sticky` with a non-auto `left`) from the live CSSOM; if none
  // could be deleted, fall back to an `!important` override that unpins every cell of a P9 region. Returns how, and how many.
  V.p9disable = () => {
    let deleted = 0; const sel = [];
    const walk = (parent) => {
      let rules; try { rules = parent.cssRules; } catch (e) { return; }
      for (let i = rules.length - 1; i >= 0; i -= 1) {
        const r = rules[i];
        if (r.type === 1 && r.style && r.style.position === 'sticky' && r.style.left && r.style.left !== 'auto' && /ds-stats-desk/.test(r.selectorText)) { if (sel.length < 6) sel.push(r.selectorText.slice(0, 140)); parent.deleteRule(i); deleted += 1; }
        else if (r.cssRules && r.type !== 1) walk(r);
      }
    };
    for (const sheet of [...document.styleSheets]) walk(sheet);
    if (deleted === 0) { const st = document.createElement('style'); st.textContent = '[data-ds-scroll] :is(th,td), .ds-p5-nl .table-wrap :is(th,td) { position: static !important; left: auto !important; }'; document.head.appendChild(st); return { method: 'override-style', deleted: 0, selectors: [] }; }
    return { method: 'cssom-deleteRule', deleted, selectors: sel };
  };

  // ---- P9, I2-B: the Season-first after-siren table (R16-388-05) and the "What happened" wrap (plan 15.13f) -------------------------------------------------------------------
  // `i` is an index into the P9 region list (`p9list`); the table's identity is its `td.wide` (index K, 0-based), column 6 of the wrap is cell index 5.
  function sirenParts(i) { const R = p9Regions()[i].el; const t = R.querySelector('table'); const K = nlIdx(R); const rows = [...t.tBodies].flatMap((b) => [...b.rows]); const head = t.tHead && t.tHead.rows.length ? t.tHead.rows[t.tHead.rows.length - 1] : null; return { R, t, K, rows, head }; }
  const regionBox = (R) => { const rr = R.getBoundingClientRect(); const left = rr.left + R.clientLeft; return { left, right: left + R.clientWidth, cw: R.clientWidth }; };
  const hitIn = (c, lo, hi) => { const q = c.getBoundingClientRect(); const a = Math.max(q.left, lo); const b = Math.min(q.right, hi); if (b - a <= 0.5) return null; const y = (q.top + q.bottom) / 2; if (y < 0 || y > innerHeight) return null; const el = document.elementFromPoint((a + b) / 2, y); return !!el && c.contains(el); };
  // One read at the region's current scrollLeft: where every body identity cell and the head cell at the same index sit, and how they are painted.
  V.p9sirenRead = (i) => {
    const { R, K, rows, head } = sirenParts(i); const B = regionBox(R); const idc = rows.map((r) => r.cells[K]).filter(Boolean);
    const per = idc.map((c) => { const q = c.getBoundingClientRect(); const nb = [...c.parentElement.cells].find((x) => x.cellIndex > K && !stickyLeft(x)); return { left: q.left, alpha: parseColor(getComputedStyle(c).backgroundColor)[3], eq: nb ? nearRgb(effBg(c).rgb, effBg(nb).rgb) : null, sticky: stickyLeft(c), inset: edgeOf(c).kind === 'inset-shadow' }; });
    const c0 = idc[0]; const q0 = c0.getBoundingClientRect(); const hc = head ? head.cells[K] : null; const hq = hc ? hc.getBoundingClientRect() : null;
    const hnb = hc ? [...head.cells].find((x) => x.cellIndex > K && !stickyLeft(x)) : null;
    return {
      sl: R2(R.scrollLeft), max: R2(R.scrollWidth - B.cw), cw: B.cw, regionLeft: R2(B.left), regionRight: R2(B.right), K, rowsN: per.length, stickyTd: per.filter((p) => p.sticky).length,
      cellLeft: R2(q0.left), cellRight: R2(q0.right), cellW: R2(q0.width), offset: R2(q0.left - B.left), leftMin: R2(Math.min(...per.map((p) => p.left))), leftMax: R2(Math.max(...per.map((p) => p.left))),
      alphaMin: R2(Math.min(...per.map((p) => p.alpha))), bgEqAll: per.every((p) => p.eq !== false), insetAll: per.every((p) => p.inset), cellH: R2(q0.height), rowH: R2(rows[0].getBoundingClientRect().height),
      headSticky: !!hc && stickyLeft(hc), headLeft: hq ? R2(hq.left) : null, headAlpha: hc ? R2(parseColor(getComputedStyle(hc).backgroundColor)[3]) : null, headEq: hc && hnb ? nearRgb(effBg(hc).rgb, effBg(hnb).rgb) : null,
      hitBody: hitIn(c0, B.left, B.right), hitHead: hc ? hitIn(hc, B.left, B.right) : null,
    };
  };
  // Every column of row 1 and the head cell over it: wholly visible beside the pin (or, for the identity column, inside the region) and hit-testable, at the current scrollLeft.
  V.p9sirenCols = (i) => {
    const { R, K, rows, head } = sirenParts(i); const B = regionBox(R); const row = rows[0]; const pin = row.cells[K]; const pq = pin.getBoundingClientRect();
    const pinned = stickyLeft(pin) && Math.abs(pq.left - B.left) <= 0.5; const pinRight = pinned ? pq.right : B.left;
    const one = (c, j) => {
      const q = c.getBoundingClientRect(); const vl = j === K ? B.left : pinRight; const whole = q.left >= vl - 0.5 && q.right <= B.right + 0.5;
      const x0 = Math.max(q.left, vl) + 1; const x1 = Math.min(q.right, B.right) - 1; const x = Math.min(Math.max((q.left + q.right) / 2, x0), x1); const y = (q.top + q.bottom) / 2;
      const el = document.elementFromPoint(x, y); return { whole, hit: x1 >= x0 && !!el && c.contains(el), w: R2(q.width) };
    };
    return [...row.cells].map((c, j) => ({ j, head: head ? one(head.cells[j], j) : null, body: one(c, j) }));
  };
  // Column 6 (cell index 5) at scrollLeft 0: where its right edge sits in table coordinates, for s* = clamp(colRight - clientWidth).
  V.p9sirenCol6 = (i) => {
    const { R, rows, head } = sirenParts(i); const B = regionBox(R); const c = rows[0].cells[5]; if (!c) return null; const q = c.getBoundingClientRect();
    return { colRight: R2(q.right - B.left + R.scrollLeft), colLeft: R2(q.left - B.left + R.scrollLeft), width: R2(q.width), headText: head && head.cells[5] ? clean(head.cells[5].textContent) : null, cols: rows[0].cells.length };
  };
  // The wrap check at the current scrollLeft (the caller sets s*): every column-6 body cell (and the head cell) 160 px outer, wholly inside pinRight..regionRight, hit-testable at its centre,
  // not scrolling inside itself, no ellipsis, overflow visible; the tallest cell and every row height are recorded. Scrolls the WINDOW (not the region) to bring each row to the middle.
  V.p9sirenWrap = (i) => {
    const { R, K, rows, head } = sirenParts(i); const B = regionBox(R); const pin = rows[0].cells[K]; const pq = pin.getBoundingClientRect(); const pinned = stickyLeft(pin) && Math.abs(pq.left - B.left) <= 0.5;
    const pinRight = pinned ? pq.right : B.left; const sy = window.scrollY;
    const out = { n: 0, pinned, pinRight: R2(pinRight), regionRight: R2(B.right), sl: R2(R.scrollLeft), widthMin: null, widthMax: null, widthBad: 0, headWidth: head && head.cells[5] ? R2(head.cells[5].getBoundingClientRect().width) : null, notWhole: 0, notHit: 0, scrollsInside: 0, ellipsis: 0, overflowNotVisible: 0, whiteSpace: [], textOverflow: [], tallest: 0, rowHeights: [], examples: [] };
    const ws = new Set(); const to = new Set(); const ws2 = [];
    rows.forEach((tr, ri) => {
      const c = tr.cells[5]; if (!c) return; const rg = tr.getBoundingClientRect(); window.scrollTo({ top: window.scrollY + rg.top + rg.height / 2 - innerHeight / 2, behavior: 'instant' });
      const q = c.getBoundingClientRect(); const cs = getComputedStyle(c); out.n += 1;
      out.widthMin = out.widthMin === null ? q.width : Math.min(out.widthMin, q.width); out.widthMax = out.widthMax === null ? q.width : Math.max(out.widthMax, q.width); if (Math.abs(q.width - 160) > 0.5) out.widthBad += 1;
      const whole = q.left >= pinRight - 0.5 && q.right <= B.right + 0.5; if (!whole) { out.notWhole += 1; if (out.examples.length < 4) out.examples.push({ row: ri, l: R2(q.left), r: R2(q.right), pinRight: R2(pinRight), regionRight: R2(B.right) }); }
      const el = document.elementFromPoint((q.left + q.right) / 2, (q.top + q.bottom) / 2); if (!(el && c.contains(el))) out.notHit += 1;
      if (c.scrollWidth > c.clientWidth) out.scrollsInside += 1; if (cs.textOverflow === 'ellipsis') out.ellipsis += 1; if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') out.overflowNotVisible += 1;
      ws.add(cs.whiteSpace); to.add(cs.textOverflow); out.tallest = Math.max(out.tallest, R2(q.height)); out.rowHeights.push(R2(rg.height)); ws2.push(cs.overflowWrap);
    });
    out.whiteSpace = [...ws]; out.textOverflow = [...to]; out.overflowWrap = [...new Set(ws2)]; out.widthMin = out.widthMin === null ? null : R2(out.widthMin); out.widthMax = out.widthMax === null ? null : R2(out.widthMax);
    window.scrollTo({ top: sy, behavior: 'instant' }); return out;
  };
  // At >= 761 the wrap rule does not apply: the computed white-space of the column-6 cells (head and body) as served before Y (`nowrap`, Classic `th, td`).
  V.p9sirenWs = (i) => { const { rows, head } = sirenParts(i); const cells = [...(head && head.cells[5] ? [head.cells[5]] : []), ...rows.map((r) => r.cells[5]).filter(Boolean)]; return { n: cells.length, whiteSpace: [...new Set(cells.map((c) => getComputedStyle(c).whiteSpace))], stickyLeft: [...document.querySelectorAll('.ds-p5-nl .table-wrap th,.ds-p5-nl .table-wrap td')].filter(stickyLeft).length }; };
  V.p9sirenClip = (i) => { const { R } = sirenParts(i); const th = R.querySelector('thead th').getBoundingClientRect(); const top = Math.max(0, th.top - 10); return { x: 0, y: top, width: innerWidth, height: Math.min(innerHeight - top, 380) }; };
  // Every cell of every NL region: [region, row, cell, sticky-left, left, width, height] (the wrap-isolation snapshot).
  V.p9snapAll = () => {
    const out = [];
    p9Regions().forEach(({ el, kind }, ri) => { if (kind !== 'nl') return; const t = el.querySelector('table'); if (!t) return; [...t.rows].forEach((tr, rIdx) => [...tr.cells].forEach((c, cIdx) => { const q = c.getBoundingClientRect(); out.push([ri, rIdx, cIdx, stickyLeft(c) ? 1 : 0, R2(q.left), R2(q.width), R2(q.height)]); })); });
    return out;
  };
  // CSSOM switch (labelled SYNTHETIC negative control and the wrap-isolation read): delete the rules of a kind from the live CSSOM, remembering where each sat so `p9ruleOn` can put them back
  // in the same place without a reload. kind `n` = the Item N pin rules (`td.wide` selectors that set `position: sticky` and a left, under the Stats Desk root); kind `wrap` = the "What happened"
  // wrap rule (selector text contains `td.wide:nth-child(3) ~`). Returns how many rules went and their selectors.
  window.__vrOff = window.__vrOff || {};
  V.p9ruleOff = (kind) => {
    const hit = [];
    const match = (r) => (kind === 'wrap' ? /td\.wide:nth-child\(3\)\s*~/.test(r.selectorText) : /ds-stats-desk/.test(r.selectorText) && /td\.wide/.test(r.selectorText) && r.style.position === 'sticky' && r.style.left && r.style.left !== 'auto');
    const walk = (parent) => {
      let rules; try { rules = parent.cssRules; } catch (e) { return; }
      for (let k = rules.length - 1; k >= 0; k -= 1) { const r = rules[k]; if (r.type === 1 && r.selectorText && match(r)) { hit.push({ parent, index: k, css: r.cssText, sel: r.selectorText.slice(0, 160) }); parent.deleteRule(k); } else if (r.cssRules && r.type !== 1) walk(r); }
    };
    for (const sheet of [...document.styleSheets]) walk(sheet);
    window.__vrOff[kind] = (window.__vrOff[kind] || []).concat(hit);
    return { kind, deleted: hit.length, selectors: hit.slice(0, 6).map((h) => h.sel) };
  };
  V.p9ruleOn = (kind) => {
    const hit = (window.__vrOff[kind] || []).slice().sort((a, b) => a.index - b.index); let back = 0;
    for (const h of hit) { try { h.parent.insertRule(h.css, h.index); back += 1; } catch (e) { /* a rule that cannot be put back is counted as not restored */ } }
    window.__vrOff[kind] = []; return { kind, restored: back, of: hit.length };
  };
  V.probeInPage = null;
  return V;
}

// ---- driver ---------------------------------------------------------------------------------------------------------------------------------
const argv = process.argv.slice(2);
const [repo, url, outDir] = argv;
const flag = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const build = flag('--build') || 'probe'; const design = flag('--design') || 'classic';
const wanted = (flag('--probes') || 'all').split(',');
const shotsDir = flag('--shots') || path.join(outDir || '.', 'shots');
const want = (p) => wanted.includes('all') || wanted.includes(p);
if (!repo || !url || !outDir) { console.error('usage: node vr-probe.cjs <repo> <base-url> <out-dir> --build <label> --design <classic|footy-record|stats-desk|club-archive> [--probes P1a,...|all] [--shots <dir>] [--precheck]'); process.exit(2); }
const isClassic = design === 'classic';
const SWEEP = { 'footy-record': [479, 481, 599, 601, 760, 762, 999, 1001], 'stats-desk': [499, 501, 599, 601, 760, 762, 1023, 1025, 1319, 1321], 'club-archive': [548, 550, 639, 641, 679, 681, 760, 762, 899, 901, 1023, 1024, 1099, 1101] };
SWEEP.classic = [...new Set([...SWEEP['footy-record'], ...SWEEP['stats-desk'], ...SWEEP['club-archive']])].sort((a, b) => a - b);
const VP = { 390: { width: 390, height: 844 }, 834: { width: 834, height: 1112 }, 1440: { width: 1440, height: 900 } };
// M1-B: any other width (360, 760, 761, ...) gets the capture spec's size for 360 (360x780) and height 900 above 480; VP itself, and so every earlier probe's viewports, is unchanged.
const vpFor = (w) => VP[w] || { width: w, height: w <= 480 ? 780 : 900 };
const WIDTHS_FLAG = (flag('--widths') || '').split(',').map((s) => Number(s.trim())).filter((n) => Number.isFinite(n) && n > 0);
const W = (dflt) => (WIDTHS_FLAG.length ? WIDTHS_FLAG : dflt);
const P9_LOGGING = argv.includes('--p9-logging'); const P9_WRAP_ISO = argv.includes('--p9-wrap-iso'); const P9_RELOAD = argv.includes('--p9-reload'); const P9_ONLY = flag('--p9-routes') ? flag('--p9-routes').split(',').map((s) => s.trim()).filter(Boolean) : null;
const SCHEMES = ['light', 'dark'];
const SEARCH_INPUT = isClassic ? 'main#main form.search-form input[role="combobox"]' : 'main#main [data-ds-page="search"] form.search-form input[role="combobox"]';
const routeOf = (name) => { const r = ROUTES.find((x) => x.name === name); if (!r) throw new Error(`route instance ${name} does not exist in routes.cjs / p5-nl.json`); return r; };
const J = {}; const images = []; const notes = [];
const sleep = (page) => page.waitForTimeout(200);
const call = (page, name, ...args) => page.evaluate(([n, a]) => window.__vr[n](...a), [name, args]);
const tol = 0.5;

const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
const env = readEnv(path.join(repo, '.env'));
const target = makeTarget({ cls: 'loopback', base: url, build, tool: 'vr-probe', telemetryDir: process.env.AFLDB_P5_TELEMETRY_DIR });
let browser;

async function mkCtx(vp, scheme) {
  const ctx = await target.newContext(browser, { viewport: vp, deviceScaleFactor: 1 });
  await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url }, { name: 'afldb_consent', value: 'declined', url }]);
  await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* storage unavailable */ } }, scheme);
  return ctx;
}
async function visit(route, vp, scheme, probe, fn, pathOverride) {
  const p = pathOverride || route.path;
  if (isLoggingSearch(p) && probe !== 'P6d' && !(probe === 'P9' && P9_LOGGING)) throw new Error(`REFUSE: ${probe} may not load the logging URL ${p.slice(0, 60)}`);
  const ctx = await mkCtx(vp, scheme); const page = await ctx.newPage();
  try {
    const resp = await gotoSettled(page, url + p); await page.waitForTimeout(300);
    await page.evaluate(`(() => { window.__vr = (${LIB.toString()})(); return true; })()`);
    const theme = await page.evaluate(() => document.documentElement.dataset.theme ?? null);
    const st = needsState(route) ? await assertDom(page, route.state, { status: resp ? resp.status() : undefined, strict: isClassic }) : null;
    const meta = { status: resp ? resp.status() : null, theme, themeOk: theme === scheme, state: st ? { ok: st.ok, kind: st.kind, problems: st.problems } : null };
    return await fn({ page, meta, ctx });
  } finally { await ctx.close(); }
}
async function safe(key, fn) { try { J[key] = await fn(); } catch (e) { J[key] = { error: String(e && e.message ? e.message : e).split('\n')[0].slice(0, 300) }; console.log(`ERROR ${key}: ${J[key].error}`); } }
function save(name, buf) { fs.mkdirSync(shotsDir, { recursive: true }); const f = `${name.replace(/[^A-Za-z0-9_.\-]+/g, '-')}.png`; fs.writeFileSync(path.join(shotsDir, f), buf); images.push(f); return f; }
async function regionShot(page, ref, names, opt = {}) {
  try {
    const h = (await page.evaluateHandle((r) => window.__vr.region(r), ref)).asElement(); if (!h) return null;
    let buf;
    try { buf = await h.screenshot({ animations: 'disabled', caret: 'hide', timeout: 20000 }); } catch (e1) {
      // fallback: a clip of the element's own box from a full-page capture (the element shot can wait on an unstable box)
      const b = await h.boundingBox(); const sc = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY, w: document.documentElement.scrollWidth, ht: document.documentElement.scrollHeight }));
      const x = Math.max(0, b.x + sc.x); const y = Math.max(0, b.y + sc.y);
      buf = await page.screenshot({ fullPage: true, clip: { x, y, width: Math.min(sc.w - x, b.width), height: Math.min(sc.ht - y, b.height) }, animations: 'disabled', caret: 'hide', timeout: 30000 });
      notes.push(`shot ${names[0]}: element screenshot timed out, saved by page clip`);
    }
    if (opt.raw) return buf; // correction 8: (e-paint) wants the buffer, not a saved file
    return names.map((n) => save(n, buf));
  } catch (e) { notes.push(`shot ${names[0]}: ${String(e.message).split('\n')[0].slice(0, 120)}`); return null; }
}
// Correction 8 (plan section 12.2 FIX-3b step 1): (e-paint), recorded beside (e), never replacing it. Shot at the current (max) scroll, THEN geometry, then the in-page pixel scan.
async function paintCheck(page, ref, tag) {
  const buf = await regionShot(page, ref, [`ePaint-${tag}`], { raw: true });
  if (!buf) return { verdict: 'N/A', note: 'no shot' };
  const gm = await call(page, 'paintGeom', ref);
  if (!gm.pinned || !gm.rows.length) return { verdict: 'N/A', pinned: gm.pinned, note: 'no pinned body cell' };
  return call(page, 'paintScan', buf.toString('base64'), gm);
}
async function selShot(page, sel, names, pad) {
  try {
    const h = await page.$(sel); if (!h) return null; await h.scrollIntoViewIfNeeded();
    const b = await h.boundingBox(); const sc = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY, w: document.documentElement.scrollWidth, ht: document.documentElement.scrollHeight }));
    const p = pad === undefined ? 24 : pad; const x = Math.max(0, b.x + sc.x - p); const y = Math.max(0, b.y + sc.y - p);
    const buf = await page.screenshot({ fullPage: true, clip: { x, y, width: Math.min(sc.w - x, b.width + 2 * p), height: Math.min(sc.ht - y, b.height + 2 * p) }, animations: 'disabled', caret: 'hide' }); return names.map((n) => save(n, buf));
  } catch (e) { notes.push(`shot ${names[0]}: ${String(e.message).split('\n')[0].slice(0, 120)}`); return null; }
}
const fmtV = (o) => Object.entries(o).map(([k, v]) => `${k}=${v}`).join(' ');
function report(key, verdicts, deciding) { const all = Object.values(verdicts); const overall = all.includes('FAIL') ? 'FAIL' : all.includes('NOT RUN') ? 'NOT RUN' : all.every((v) => v === 'N/A') ? 'N/A' : 'PASS'; console.log(`${key} ${overall} [${fmtV(verdicts)}] ${deciding}`); return { verdicts, verdict: overall, deciding }; }
const pf = (b) => (b ? 'PASS' : 'FAIL');
const base = (meta) => ({ status: meta.status, theme: meta.theme, themeOk: meta.themeOk, state: meta.state });

// ---- P1a / P1b / P1c -----------------------------------------------------------------------------------------------------------------------
const BOARD = { hook: 'board' };
async function lastColumn(page, count) {
  const cells = []; for (let i = 0; i < count; i += 1) cells.push(await call(page, 'cell', BOARD, 'last', i)); return cells;
}
async function p1a(vp, scheme) {
  const route = routeOf('grid-solved'); const key = `P1a|grid-solved|${vp.width}|${scheme}`;
  await safe(key, () => visit(route, vp, scheme, 'P1a', async ({ page, meta }) => {
    const n = await call(page, 'cellCount', BOARD, 'last'); await call(page, 'vcenter', BOARD); await call(page, 'setScroll', BOARD, 'max'); await sleep(page);
    const g = await call(page, 'geom', BOARD); const cells = await lastColumn(page, n); const wid = await call(page, 'widest', BOARD);
    const names = [`P1a__${build}__${vp.width}__${scheme}`, `C-012__${build}__${vp.width}__${scheme}__solved-max-scroll`];
    await regionShot(page, BOARD, names);
    const labels = await call(page, 'labels', BOARD); const want4 = labels ? `${labels.rows[2]} × ${labels.cols[labels.cols.length - 1]}` : null;
    let click = { ok: false };
    try {
      await call(page, 'clickTarget', BOARD, 'last', 2);
      await page.locator('[data-vr-click="1"]').click({ timeout: 8000 });
      await page.waitForURL(/cell=2-2/, { timeout: 10000 }); await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {}); await page.waitForTimeout(500);
      const hd = await call(page, 'heading', want4); click = { ok: true, urlHasCell: /cell=2-2/.test(page.url()), heading: hd };
    } catch (e) { click = { ok: false, error: String(e.message).split('\n')[0].slice(0, 160), urlHasCell: /cell=2-2/.test(page.url()), heading: await call(page, 'heading', want4).catch(() => null) }; }
    // the focus step runs on a fresh load of the instance (the click left the board with square 2-2 open)
    const focus = {}; const resp = await gotoSettled(page, url + route.path); await page.waitForTimeout(300); await page.evaluate(`(() => { window.__vr = (${LIB.toString()})(); return true; })()`);
    for (const at of ['0', 'max']) {
      await call(page, 'vcenter', BOARD); await call(page, 'setScroll', BOARD, at === '0' ? 0 : 'max'); await sleep(page);
      await call(page, 'focusLink', BOARD, 'last', 2); await sleep(page); focus[at] = await call(page, 'focusState', BOARD, 'last', 2);
    }
    // V4 correction 7: focus arriving from the right (observation only; recorded in `fromRight`, never in a verdict). Scroll to the end, blur, focus the second square link of the board, press Shift+Tab, read the focused link.
    let fromRight = null;
    try {
      await call(page, 'vcenter', BOARD); await call(page, 'setScroll', BOARD, 'max'); await sleep(page); await call(page, 'blur');
      const from = await call(page, 'focusNthLink', BOARD, 1); const before = await call(page, 'activeState', BOARD);
      await page.keyboard.press('Shift+Tab'); await sleep(page); const after = await call(page, 'activeState', BOARD);
      fromRight = { from, before, after };
    } catch (e) { fromRight = { error: String(e.message).split('\n')[0].slice(0, 160) }; }
    const v = {
      r1: pf(cells.every((c) => c && c.r1)), r2: pf(cells.every((c) => c && c.r2)), r3: pf(cells.every((c) => c && c.r3)),
      r4: pf(click.ok && click.urlHasCell && click.heading && click.heading.ok), r5: pf(focus['0'] && focus.max && focus['0'].visibleWidth > 0 && focus.max.visibleWidth > 0), r6: pf(g.max <= 0.5 || (await call(page, 'audit', BOARD).catch(() => ({ tooWide: [] }))).tooWide.length === 0),
    };
    const aud = await call(page, 'audit', BOARD); v.r6 = pf(aud.tooWide.length === 0);
    const inner = { r1i: pf(cells.every((c) => c && c.r1i)), r2i: pf(cells.every((c) => c && c.r2i)), r6i: pf(aud.tooWideInner.length === 0), borderLeft: g.borderLeft, regionRightInner: g.regionRightInner, winInner: g.winInner };
    return { ...base(meta), geom: g, cells, widest: wid, click, focus, fromRight, tooWide: aud.tooWide, inner, expectedHeading: want4, imageNames: names, ...report(key, v, `borderAdjusted[r1=${inner.r1i} r2=${inner.r2i} r6=${inner.r6i} regionRightInner=${g.regionRightInner}] n=${cells.length} pinRight=${g.pinRight} regionRight=${g.regionRight} win=${g.win} max=${g.max} cellL=[${cells.map((c) => c && c.cell.l)}] cellR=[${cells.map((c) => c && c.cell.r)}] hit=[${cells.map((c) => c && c.hit)}] click=${click.ok}/${click.urlHasCell}/${click.heading && click.heading.ok} focusVis0=${focus['0'] && focus['0'].visibleWidth} focusVisMax=${focus.max && focus.max.visibleWidth} tooWide=${aud.tooWide.length}`) };
  }));
}
async function p1b(vp, scheme) {
  const route = routeOf('grid-empty-axis'); const key = `P1b|grid-empty-axis|${vp.width}|${scheme}`;
  await safe(key, () => visit(route, vp, scheme, 'P1b', async ({ page, meta }) => {
    const n = await call(page, 'cellCount', BOARD, 'nodata'); const cells = []; const focus = [];
    for (let i = 0; i < n; i += 1) {
      await call(page, 'vcenter', BOARD); await call(page, 'align', BOARD, 'nodata', i); await sleep(page);
      const m = await call(page, 'cell', BOARD, 'nodata', i); await call(page, 'focusLink', BOARD, 'nodata', i); await sleep(page); const f1 = await call(page, 'focusState', BOARD, 'nodata', i);
      await call(page, 'setScroll', BOARD, 0); await sleep(page); await call(page, 'blur'); await call(page, 'focusLink', BOARD, 'nodata', i); await sleep(page); const f0 = await call(page, 'focusState', BOARD, 'nodata', i);
      cells.push({ i, aligned: m, focusAligned: f1, focusAt0: f0 });
    }
    await call(page, 'setScroll', BOARD, 'max'); await sleep(page); const atMax = [];
    for (let i = 0; i < n; i += 1) atMax.push(await call(page, 'cell', BOARD, 'nodata', i));
    await regionShot(page, BOARD, [`P1b__${build}__${vp.width}__${scheme}`]);
    const g = await call(page, 'geom', BOARD); const aud = await call(page, 'audit', BOARD);
    const ok = (f) => n > 0 && cells.every((c) => c.aligned && f(c));
    const v = { r1: n ? pf(ok((c) => c.aligned.r1)) : 'N/A', r2: n ? pf(ok((c) => c.aligned.r2)) : 'N/A', r3: n ? pf(ok((c) => c.aligned.r3)) : 'N/A', r5: n ? pf(ok((c) => c.focusAligned && c.focusAligned.visibleWidth > 0 && c.focusAt0 && c.focusAt0.visibleWidth > 0)) : 'N/A', r6: pf(aud.tooWide.length === 0), caption: n ? pf(ok((c) => c.aligned.capOk)) : 'N/A' };
    const inner = { r1i: n ? pf(ok((c) => c.aligned.r1i)) : 'N/A', r2i: n ? pf(ok((c) => c.aligned.r2i)) : 'N/A', captionI: n ? pf(ok((c) => c.aligned.capOkInner)) : 'N/A', r6i: pf(aud.tooWideInner.length === 0), borderLeft: g.borderLeft, regionRightInner: g.regionRightInner, winInner: g.winInner };
    return { ...base(meta), geom: g, noDataLinks: n, cells, atMax, tooWide: aud.tooWide, inner, ...report(key, v, `borderAdjusted[r1=${inner.r1i} r2=${inner.r2i} r6=${inner.r6i} caption=${inner.captionI} regionRightInner=${g.regionRightInner}] noData=${n} win=${g.win} cellW=[${cells.map((c) => c.aligned && c.aligned.cell.w)}] captionW=[${cells.map((c) => c.aligned && c.aligned.captions.map((x) => x.w).join('/'))}] focusVisAligned=[${cells.map((c) => c.focusAligned && c.focusAligned.visibleWidth)}] focusVis0=[${cells.map((c) => c.focusAt0 && c.focusAt0.visibleWidth)}] hit=[${cells.map((c) => c.aligned && c.aligned.hit)}]`) };
  }));
}
async function p1c(vp, scheme) {
  const route = routeOf('grid-default'); const key = `P1c|grid-default|${vp.width}|${scheme}`; const Q = 'X+ of a stat in one game, for Y+ clubs (mergers folded)';
  await safe(key, () => visit(route, vp, scheme, 'P1c', async ({ page, meta }) => {
    let mode = 'form'; let formError = null;
    try {
      const fs1 = page.locator('fieldset', { has: page.locator('legend', { hasText: /^Row 1$/ }) });
      await fs1.locator('label', { hasText: 'Category' }).locator('select').selectOption({ label: 'Single-game feats' });
      await fs1.locator('label', { hasText: 'Question' }).locator('select').selectOption({ value: 'single_game_stat_multi_club_min' });
      await page.waitForTimeout(300);
      const sels = fs1.locator('select'); await sels.nth(2).selectOption({ index: 1 });
      await fs1.locator('input').nth(0).fill('1'); await fs1.locator('input').nth(1).fill('2');
      await page.getByRole('button', { name: 'Solve' }).click({ timeout: 8000 });
      await page.waitForURL(/[?&]g=/, { timeout: 15000 }); await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(500);
      await page.evaluate(`(() => { window.__vr = (${LIB.toString()})(); return true; })()`);
      if (!(await page.$('main#main table'))) throw new Error('no board table after Solve');
    } catch (e) {
      formError = String(e.message).split('\n')[0].slice(0, 200); mode = 'synthetic';
      await gotoSettled(page, url + routeOf('grid-solved').path); await page.waitForTimeout(300); await page.evaluate(`(() => { window.__vr = (${LIB.toString()})(); return true; })()`);
      await call(page, 'replaceRowLabel', BOARD, `${Q} and a padding tail`.slice(0, 68)); await page.waitForTimeout(200);
    }
    const wid0 = await call(page, 'widest', BOARD); await call(page, 'vcenter', BOARD); await call(page, 'setScroll', BOARD, 'max'); await sleep(page);
    const g = await call(page, 'geom', BOARD); const n = await call(page, 'cellCount', BOARD, 'last'); const cells = await lastColumn(page, n); const aud = await call(page, 'audit', BOARD);
    await regionShot(page, BOARD, [`P1c__${build}__${vp.width}__${scheme}`, `C-012__${build}__${vp.width}__${scheme}__long-row-label-max-scroll`]);
    const widest = wid0 ? wid0.widestSquare : null;
    const v = { window120: pf(g.win >= 120), r1: pf(cells.every((c) => c && c.r1)), r2: pf(cells.every((c) => c && c.r2)), r3: pf(cells.every((c) => c && c.r3)), r6: pf(aud.tooWide.length === 0) };
    const grade = g.win < 44 && vp.width <= 390 ? 'HIGH-by-rule(window<44 at 390)' : (widest !== null && g.win < widest ? 'MED-by-rule(window<widest square)' : 'none');
    const inner = { r1i: pf(cells.every((c) => c && c.r1i)), r2i: pf(cells.every((c) => c && c.r2i)), r6i: pf(aud.tooWideInner.length === 0), winInner: g.winInner, borderLeft: g.borderLeft };
    return { ...base(meta), mode: mode === 'form' ? 'form' : 'synthetic', formError, labelLength: wid0 && wid0.rowLabelText ? wid0.rowLabelText.length : null, geom: g, widest: wid0, cells, tooWide: aud.tooWide, inner, gradeByRule: grade, ...report(key, v, `borderAdjusted[r1=${inner.r1i} r2=${inner.r2i} r6=${inner.r6i} winInner=${g.winInner}] ${mode} labelLen=${wid0 && wid0.rowLabelText ? wid0.rowLabelText.length : '?'} window=${g.win} pinRight=${g.pinRight} regionRight=${g.regionRight} widestSquare=${widest} grade=${grade} tooWide=${aud.tooWide.length} cellL=[${cells.map((c) => c && c.cell.l)}]`) };
  }));
}

// ---- P2 ----------------------------------------------------------------------------------------------------------------------------------------------
function judgeP2(m, key) {
  const items = m.items; const gaps = items.map((x) => x.gap);
  const v = {
    a: pf(items.every((x) => x.gap >= 0 && !x.inter)), b: pf(items.every((x) => x.inFs && x.inVp)), c: pf(items.every((x) => x.fs >= 12 && x.contrast >= 4.5)),
    d: pf(m.controls.every((c) => c.w >= 24 && c.h >= 24)), e: pf(!m.docOverflow.over),
  };
  const low = items.filter((x) => x.same && x.gap >= 0 && x.gap < 4).length; const lt44 = m.controls.filter((c) => c.h < 44).length;
  const bad = (f) => items.filter(f).slice(0, 3).map((x) => `${x.text}:gap${x.gap}${x.inter ? ' INTERSECT' : ''}`);
  return report(key, v, `labels=${items.length} minGap=${Math.min(...gaps)} aFail=[${bad((x) => x.gap < 0 || x.inter)}] bFail=${items.filter((x) => !x.inFs || !x.inVp).length} minFs=${Math.min(...items.map((x) => x.fs))} minContrast=${Math.min(...items.map((x) => x.contrast))} minCtl=${Math.min(...m.controls.map((c) => c.w))}x${Math.min(...m.controls.map((c) => c.h))} pageScroll=${m.docOverflow.sw}/${m.docOverflow.iw} | recorded: sameLineGap<4=${low} controlsUnder44High=${lt44}`);
}
async function p2(name, widths, scheme, tag, shotNames) {
  const route = routeOf(name);
  for (const w of widths) {
    const vp = VP[w] || { width: w, height: w === 360 ? 800 : 900 }; const key = `P2|${name}|${w}|${scheme}${tag || ''}`;
    await safe(key, () => visit(route, vp, scheme, 'P2', async ({ page, meta }) => {
      const m = await call(page, 'p2'); const j = judgeP2(m, key);
      if (shotNames && VP[w]) {
        const sel = 'main#main fieldset'; const lca = await page.evaluateHandle(() => { const f = [...document.querySelectorAll('main#main fieldset')]; if (!f.length) return document.querySelector('main#main'); let a = f[0].parentElement; while (a && !f.every((x) => a.contains(x))) a = a.parentElement; return a; });
        const names = [`P2-${name}__${build}__${w}__${scheme}`]; if (design === 'footy-record') names.push(`V-FR-07__${build}__${w}__${scheme}__${name}-builder`); if (design === 'club-archive' && w !== 1440) names.push(`V-CA-09__${build}__${w}__${scheme}__${name}-builder`);
        try { const buf = await lca.asElement().screenshot({ animations: 'disabled', caret: 'hide', timeout: 20000 }); for (const n of names) save(n, buf); } catch (e) { notes.push(`P2 shot ${names[0]}: ${String(e.message).split('\n')[0].slice(0, 100)}`); }
        void sel;
      }
      return { ...base(meta), viewport: vp, labels: m.labels, items: m.items.map((x) => ({ text: x.text, same: x.same, gap: x.gap, inFs: x.inFs, inVp: x.inVp, fs: x.fs, contrast: x.contrast })), controls: { n: m.controls.length, min: { w: Math.min(...m.controls.map((c) => c.w)), h: Math.min(...m.controls.map((c) => c.h)) }, under44High: m.controls.filter((c) => c.h < 44).length }, docOverflow: m.docOverflow, ...j };
    }));
  }
}

// ---- P3 / P4 / P4x / P7 ------------------------------------------------------------------------------------------------------------------------------
async function p3(vp, scheme) {
  const route = routeOf('players-default'); const key = `P3|players-default|${vp.width}|${scheme}`; const HOOK = { hook: 'players' };
  await safe(key, () => visit(route, vp, scheme, 'P3', async ({ page, meta }) => {
    const g0 = await call(page, 'geom', HOOK); const scrolls = g0.max > 1; await call(page, 'vcenter', HOOK);
    const names0 = [`P3__${build}__${vp.width}__${scheme}__scroll0`]; if (design === 'footy-record' && vp.width === 834) names0.push(`V-FR-08__${build}__834__${scheme}__players-scroll0`);
    await regionShot(page, HOOK, names0);
    let idn = null; let g1 = g0;
    if (scrolls) {
      await call(page, 'setScroll', HOOK, 'max'); await sleep(page); g1 = await call(page, 'geom', HOOK); idn = await call(page, 'identity', HOOK, 'a[href^="/players/"]', 400);
      const namesM = [`P3__${build}__${vp.width}__${scheme}`]; if (design === 'footy-record' && vp.width === 834) namesM.push(`V-FR-08__${build}__834__${scheme}__players-scrollmax`);
      await call(page, 'vcenter', HOOK); await regionShot(page, HOOK, namesM);
    }
    const v = { rule: scrolls ? pf(idn.fail === 0 && idn.rows > 0) : 'PASS' };
    return { ...base(meta), scrollsAt: vp.width, geom0: g0, geomMax: g1, scrolls, identity: idn, ...report(key, v, scrolls ? `scrollWidth=${g1.scrollWidth} client=${g1.client} pinned=${g1.pinned} rows=${idn.rows} fail=${idn.fail} notInside=${idn.notInside}(borderAdjusted ${idn.notInsideInner}) notHit=${idn.notHit} alphaNot1=${idn.alphaNot1} leftmostUnpinned=[${idn.leftmostUnpinned.slice(0, 3)}]` : `does not scroll (scrollWidth=${g0.scrollWidth} client=${g0.client})`) };
  }));
}
function judgeAudit(a, h, atMax) {
  if (!a.hasTable) return { a: 'N/A', b: 'N/A', c: 'N/A', d: 'N/A', e: 'N/A', f: 'N/A' };
  const pinned = a.pinnedBg && a.pinnedBg.n > 0; const e = a.edge;
  return {
    a: pinned ? pf(a.pinnedBg.badCount === 0) : 'N/A', b: pf(a.tooWide.every((c) => c.reach)), c: atMax ? pf(a.last.ok) : 'N/A',
    d: pinned ? pf(a.structure.headMissing.length === 0 && a.structure.leftUnpinned === 0) : 'N/A',
    e: pinned ? pf(!!e && e.noRule === 0 && e.minRatioPinned !== null && e.minRatioPinned >= 3 && e.minRatioRow >= 3) : 'N/A', f: pf(h.fail === 0),
  };
}
const merge = (acc, v) => { for (const [k, x] of Object.entries(v)) { if (x === 'FAIL') acc[k] = 'FAIL'; else if (x === 'PASS' && acc[k] !== 'FAIL') acc[k] = 'PASS'; else if (!(k in acc)) acc[k] = x; } return acc; };
async function regionsPass(page, probe, vp, scheme, routeName, o) {
  const count = await call(page, 'regionCount'); const regions = []; const verdicts = {}; let scrolling = 0; let imgDone = 0; const cIn = []; const bIn = [];
  for (let i = 0; i < count; i += 1) {
    const ref = { index: i }; await call(page, 'vcenter', ref); await call(page, 'setScroll', ref, 0); await sleep(page);
    const g0 = await call(page, 'geom', ref); const label = await call(page, 'regionLabel', i); const R = { index: i, label, geom0: g0, scrolls: g0.max > 1, states: [] };
    if (R.scrolls) {
      scrolling += 1;
      for (const at of ['0', 'mid', 'max']) {
        await call(page, 'setScroll', ref, at === '0' ? 0 : at); await sleep(page);
        const a = await call(page, 'audit', ref); const h = await call(page, 'hit', ref, 120); const v = judgeAudit(a, h, at === 'max'); let paint = null;
        if (o.paint && at === 'max') { await call(page, 'vcenter', ref); paint = await paintCheck(page, ref, `${routeName}-r${i + 1}__${build}__${vp.width}__${scheme}`); v.ePaint = paint.verdict; }
        merge(verdicts, v);
        if (a.hasTable) { bIn.push(a.tooWideInner.length === 0); if (at === 'max') cIn.push(a.last.okInner); }
        R.states.push({ at, audit: a, hit: h, verdicts: v, paint });
        if (o.stateShots && imgDone < 6) { await call(page, 'vcenter', ref); await regionShot(page, ref, [`V-CA-02__${build}__${vp.width}__${scheme}__${routeName}-r${i + 1}-scroll${at === '0' ? '0' : at}`]); }
      }
      imgDone += 1;
      await call(page, 'setScroll', ref, 'max'); await sleep(page); await call(page, 'vcenter', ref);
      if (scrolling === 1) await regionShot(page, ref, [`${probe}-${routeName}__${build}__${vp.width}__${scheme}`]);
      if (o.identity) { R.identity = await call(page, 'identity', ref, o.identity.link || null, 300); }
    }
    regions.push(R);
  }
  return { regions, verdicts, count, scrolling, borderAdjusted: { b: bIn.length ? pf(bIn.every(Boolean)) : 'N/A', c: cIn.length ? pf(cIn.every(Boolean)) : 'N/A' } };
}
async function p4(name, vp, scheme, probe, opt) {
  const route = routeOf(name); const key = `${probe}|${name}|${vp.width}|${scheme}`;
  await safe(key, () => visit(route, vp, scheme, probe, async ({ page, meta }) => {
    const details = probe === 'P4x' ? await call(page, 'openDetails') : null; if (details) await page.waitForTimeout(300);
    const r = await regionsPass(page, probe, vp, scheme, name, { stateShots: !!(opt && opt.stateShots), paint: true });
    const v = Object.keys(r.verdicts).length ? r.verdicts : { a: 'N/A', b: 'N/A', c: 'N/A', d: 'N/A', e: 'N/A', f: 'N/A', ePaint: 'N/A' };
    const paintLine = r.regions.filter((x) => x.scrolls).map((x) => { const p = (x.states.find((s) => s.at === 'max') || {}).paint; return p ? `r${x.index + 1}:${p.verdict}${p.bestFrac !== undefined && p.bestFrac !== null ? `(${p.bestFrac}@${p.bestCol})` : ''}` : `r${x.index + 1}:-`; });
    const fails = r.regions.filter((x) => x.states.some((s) => Object.values(s.verdicts).includes('FAIL'))).map((x) => `r${x.index + 1}:${x.label}:${[...new Set(x.states.flatMap((s) => Object.entries(s.verdicts).filter(([, y]) => y === 'FAIL').map(([k]) => k)))]}`);
    const sample = r.regions.find((x) => x.scrolls); const s = sample && sample.states[2];
    // R18-388-02: the decision-1 LOW register printed on the line (region:at:[col:w/win]) and the pre-declared (c) LOW class (R18-388-01: cLow = lastOverWide && rightOk)
    const lowOW = r.regions.flatMap((x) => x.states.filter((st) => st.audit && st.audit.overWide && st.audit.overWide.length).map((st) => `r${x.index + 1}:${st.at}:[${st.audit.overWide.map((c) => `${c.idx}:${c.w}/${c.win}`)}]`));
    const cInfo = r.regions.flatMap((x) => x.states.filter((st) => st.verdicts.c === 'FAIL').map((st) => `r${x.index + 1}:${st.audit.last.cLow ? 'cLow' : 'cSTOP'}(lastOverWide=${st.audit.last.lastOverWide} rightOk=${st.audit.last.rightOk})`));
    return { ...base(meta), details, regionsTotal: r.count, scrollingRegions: r.scrolling, regions: r.regions.map((x) => ({ ...x, states: x.states.map((st) => ({ at: st.at, verdicts: st.verdicts, audit: st.audit, hit: st.hit, paint: st.paint })) })), borderAdjusted: r.borderAdjusted, lowOverWide: lowOW, cFails: cInfo, ...report(key, v, `LOW-overWide=[${lowOW.join(' ; ')}] cFails=[${cInfo.join(' ; ')}] borderAdjusted[b=${r.borderAdjusted.b} c=${r.borderAdjusted.c}] ePaint[${paintLine}] regions=${r.count} scrolling=${r.scrolling} failing=[${fails.slice(0, 5)}]${s ? ` firstScrolling@max win=${s.audit.geom.win} pinnedN=${s.audit.pinnedBg.n} minAlpha=${s.audit.pinnedBg.minAlpha} edge=${s.audit.edge ? `${s.audit.edge.minRatioPinned}/${s.audit.edge.minRatioRow}` : 'none'} hitFail=${s.hit.fail}/${s.hit.checked}` : ''}`) };
  }));
}
async function p7(name, scheme) {
  const route = routeOf(name); const vp = VP[834]; const key = `P7|${name}|834|${scheme}`;
  await safe(key, () => visit(route, vp, scheme, 'P7', async ({ page, meta }) => {
    const ov = await page.evaluate(probeInPage); const wit = await call(page, 'witness');
    save(`P7-${name}__${build}__834__${scheme}`, await page.screenshot({ fullPage: true, animations: 'disabled', caret: 'hide' }));
    const r = await regionsPass(page, 'P7', vp, scheme, name, { identity: { link: null } });
    const idFails = r.regions.filter((x) => x.identity && x.identity.fail > 0).map((x) => `r${x.index + 1}:${x.label}`);
    const bc = Object.fromEntries(['b', 'c'].map((k) => [k, r.verdicts[k] || 'N/A']));
    const v = { pageScroll: pf(ov.scrollWidth <= ov.innerWidth), escape0: pf(ov.escapeCount === 0), content0: pf(ov.contentOverflowCount === 0), witness1: pf(wit.pageWitness === 1), h1one: pf(wit.h1 === 1), identity: r.scrolling ? pf(idFails.length === 0) : 'N/A', ...(r.scrolling ? bc : { b: 'N/A', c: 'N/A' }) };
    return { ...base(meta), overflow: { scrollWidth: ov.scrollWidth, innerWidth: ov.innerWidth, escapeCount: ov.escapeCount, contentOverflowCount: ov.contentOverflowCount, top: ov.top.slice(0, 2).map((t) => ({ tag: t.el.tag, ds: t.el.ds, right: t.el.right })), contentTop: ov.contentTop.slice(0, 2).map((t) => ({ tag: t.el.tag, ds: t.el.ds, w: t.el.w, scrollW: t.scrollWidth })) }, witness: wit, regionsTotal: r.count, scrolling: r.scrolling, regions: r.regions.map((x) => ({ index: x.index, label: x.label, scrolls: x.scrolls, geom0: x.geom0, identity: x.identity ? { rows: x.identity.rows, fail: x.identity.fail, failing: x.identity.failing, notInside: x.identity.notInside, notHit: x.identity.notHit, alphaNot1: x.identity.alphaNot1, leftmostUnpinned: x.identity.leftmostUnpinned } : null, states: x.states.map((st) => ({ at: st.at, verdicts: st.verdicts, last: st.audit.last, tooWide: st.audit.tooWide })) })), borderAdjusted: r.borderAdjusted, ...report(key, v, `borderAdjusted[b=${r.borderAdjusted.b} c=${r.borderAdjusted.c}] pageScroll=${ov.scrollWidth}/${ov.innerWidth} escape=${ov.escapeCount} content=${ov.contentOverflowCount} witness=${wit.pageWitness} h1=${wit.h1} regions=${r.count} scrolling=${r.scrolling} idFail=[${idFails}] b=${r.verdicts.b || '-'} c=${r.verdicts.c || '-'}`) };
  }));
}

// ---- P5 -------------------------------------------------------------------------------------------------------------------------------------------------
function judgeP5(m, vp) {
  const rows = ['career', 'statistics'].flatMap((n) => (m.tables[n] && m.tables[n].rows ? m.tables[n].rows.map((r) => ({ ...r, table: n })) : []));
  const tied = rows.filter((r) => r.cls === 'tied'); const nrRows = rows.filter((r) => r.cls === 'not-recorded'); const nrLeaders = [...new Set(nrRows.map((r) => r.leader))];
  // the design's not-recorded glyph: the visible text of a data-not-recorded cell, else the glyph a page key names ("<glyph> means not recorded")
  const keyGlyphs = m.keys.map((k) => (/^(.{1,8}?) means not recorded/.exec(k) || [])[1]).filter(Boolean);
  const glyphs = [...new Set([...m.glyphs, ...keyGlyphs])]; const sent = m.sentences;
  const head = `nrCells=${m.glyphs.length} nrRows=${nrRows.length} cellGlyphs=[${[...new Set(m.glyphs)]}] keyGlyphs=[${[...new Set(keyGlyphs)]}] nrRowLeaders=[${nrLeaders}] keySentences=${sent.length}:[${sent.map((s) => s.slice(0, 60))}] keyDefinesLeader=${JSON.stringify(m.blockDefinesLeader)}`;
  if (!tied.length) return { verdicts: { a: 'N/A', b: 'N/A', c: 'N/A', d: 'N/A' }, deciding: `no tied row (led=${rows.filter((r) => r.cls === 'led').length} dashOther=${rows.filter((r) => r.cls === 'dash-other').length}) ${head}`, tied: 0 };
  const keyOk = (n) => m.blockDefinesLeader[n];
  const a = tied.every((r) => !glyphs.includes(r.leader));
  const b = tied.every((r) => keyOk(r.table) || !sent.some((s) => s.includes(r.leader)));
  const c = tied.every((r) => keyOk(r.table) || !nrLeaders.includes(r.leader));
  const d = tied.every((r) => !r.leaderNr && !r.leaderHiddenNr);
  // (c) compares with the leader text of a not-recorded ROW: with none on the page there is nothing to compare, so it is N/A (never a silent PASS)
  return { verdicts: { a: glyphs.length ? pf(a) : 'N/A', b: pf(b), c: nrRows.length || tied.every((r) => keyOk(r.table)) ? pf(c) : 'N/A', d: pf(d) }, deciding: `tied=${tied.length} tiedLeader=[${[...new Set(tied.map((r) => r.leader))]}] ${head}`, tied: tied.length };
}
async function p5(name, vp, scheme) {
  const route = routeOf(name); const key = `P5|${name}|${vp.width}|${scheme}`;
  await safe(key, () => visit(route, vp, scheme, 'P5', async ({ page, meta }) => {
    const m = await call(page, 'p5'); const j = judgeP5(m, vp); let beside = null;
    if (vp.width === 390) {
      beside = {};
      for (const n of ['career', 'statistics']) {
        const t = m.tables[n]; if (!t || !t.rows) continue; const tiedIdx = t.rows.filter((r) => r.cls === 'tied').map((r) => r.i); if (!tiedIdx.length) continue;
        await call(page, 'setScroll', { hook: n }, 'max'); await sleep(page); beside[n] = [];
        for (const ri of tiedIdx.slice(0, 4)) beside[n].push({ row: ri, ...(await call(page, 'visibleBeside', n, ri)) });
      }
    }
    for (const n of ['career', 'statistics']) { const hook = await page.$(`main#main [data-ds-table="${n}"]`); if (hook) { await hook.scrollIntoViewIfNeeded(); const buf = await hook.screenshot({ animations: 'disabled', caret: 'hide', timeout: 20000 }).catch(() => null); if (buf && vp.width !== 1440) { save(`V-CA-04__${build}__${vp.width}__${scheme}__${name}-${n}`, buf); if (n === 'career') save(`P5-${name}__${build}__${vp.width}__${scheme}`, buf); } } }
    const sumRows = ['career', 'statistics'].map((n) => ({ table: n, rows: (m.tables[n] && m.tables[n].rows ? m.tables[n].rows : []).map((r) => ({ i: r.i, label: r.label, a: r.a.text, b: r.b.text, aNr: r.a.nr, bNr: r.b.nr, leader: r.leader, leaderNr: r.leaderNr, cls: r.cls })) }));
    return { ...base(meta), tables: sumRows, glyphs: [...new Set(m.glyphs)], keys: m.keys, sentences: m.sentences, blockDefinesLeader: m.blockDefinesLeader, tiedRows: j.tied, beside, ...report(key, j.verdicts, j.deciding) };
  }));
}

// ---- P6 ---------------------------------------------------------------------------------------------------------------------------------------------------------
const Q = decodeURIComponent((routeOf('nl-head-to-head').path.match(/[?&]q=([^&]*)/) || [])[1] || '');
async function readCfg(page) {
  return page.evaluate(() => {
    const found = new Set(); const sources = [];
    const take = (value, source) => { if (!Array.isArray(value)) return; if (!sources.includes(source)) sources.push(source); for (const s of value) if (typeof s === 'string' && s.trim() !== '') found.add(s); };
    for (const el of Array.from(document.querySelectorAll('[data-ds-placeholders]'))) { try { take(JSON.parse(el.getAttribute('data-ds-placeholders') || '[]'), 'data-ds-placeholders'); } catch { /* not JSON */ } }
    const chunks = []; const flight = self.__next_f; if (Array.isArray(flight)) for (const e of flight) if (Array.isArray(e) && typeof e[1] === 'string') chunks.push(e[1]);
    for (const s of Array.from(document.querySelectorAll('script:not([src])'))) chunks.push((s.textContent || '').replace(/\\"/g, '"'));
    const re = /"placeholders":(\[(?:"(?:[^"\\]|\\.)*"(?:,|(?=\])))*\])/g; let empty = false;
    for (const chunk of chunks) for (const m of chunk.matchAll(re)) { try { const list = JSON.parse(m[1]); if (Array.isArray(list) && list.length === 0) empty = true; take(list, 'flight-payload'); } catch { /* chunk boundary */ } }
    if (found.size === 0 && empty) { const aflw = new URLSearchParams(location.search).get('scope') === 'aflw'; found.add(aflw ? 'Search AFLW players and clubs…' : 'Search players, clubs, venues, seasons…'); sources.push('searchbox-default'); }
    return { source: sources.join('+') || 'none', list: [...found] };
  });
}
async function measurePh(page, configured) {
  return page.evaluate((cfg) => {
    const canvas = document.createElement('canvas').getContext('2d');
    const alphaOf = (color) => { const c = color.trim().toLowerCase(); if (c === 'transparent') return 0; const slash = /\/\s*([\d.]+)(%?)\s*\)$/.exec(c); if (slash) return parseFloat(slash[1]) / (slash[2] ? 100 : 1); const legacy = /^rgba\(\s*[^,]+,[^,]+,[^,]+,\s*([\d.]+)(%?)\s*\)$/.exec(c); return legacy ? parseFloat(legacy[1]) / (legacy[2] ? 100 : 1) : null; };
    const out = [];
    const inputs = Array.from(document.querySelectorAll('input[placeholder]')).filter((el) => el.getClientRects().length > 0 && el.type !== 'hidden');
    for (const input of inputs) {
      const original = input.placeholder; const box = input.name === 'q' && input.closest('main#main') !== null && input.closest('form.search-form') !== null;
      const header = input.closest('[data-ds-search]') !== null || input.closest('header') !== null; const strings = [...new Set([original, ...(box ? cfg : [])])];
      const cs = getComputedStyle(input); const contentWidth = input.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      for (const s of strings) {
        input.placeholder = s; const ph = getComputedStyle(input, '::placeholder'); let text = s;
        if (ph.textTransform === 'uppercase') text = text.toUpperCase(); else if (ph.textTransform === 'lowercase') text = text.toLowerCase();
        if (canvas) canvas.font = `${ph.fontStyle} ${ph.fontWeight} ${ph.fontSize} ${ph.fontFamily}`;
        const spacing = ph.letterSpacing === 'normal' ? 0 : parseFloat(ph.letterSpacing) || 0; const textWidth = (canvas ? canvas.measureText(text).width : 0) + spacing * Array.from(text).length;
        const transparent = alphaOf(ph.color) === 0;
        out.push({ where: box ? 'search-box' : header ? 'header' : 'page', name: input.name, shown: s === original, text, textWidth: Math.round(textWidth * 100) / 100, contentWidth: Math.round(contentWidth * 100) / 100, fits: textWidth <= contentWidth || transparent, transparent });
      }
      input.placeholder = original;
    }
    return out;
  }, configured);
}
async function p6ab(vp, scheme) {
  const route = routeOf('search-none'); const key6a = `P6a|search-none|${vp.width}|${scheme}`;
  await visit(route, vp, scheme, 'P6a', async ({ page, meta }) => {
    await safe(key6a, async () => {
      const m = await call(page, 'p6a', SEARCH_INPUT); const btn = m.buttons[0];
      const v = m.found ? { input16: pf(m.fontSize >= 16), ph12: pf(m.phFontSize >= 12), phContrast: pf(m.phContrast >= 4.5), inputH24: pf(m.input.h >= 24), buttonH24: pf(btn ? btn.box.h >= 24 : false), noIntersect: pf(!m.intersects), pageScroll: pf(!m.docOverflow.over) } : { found: 'FAIL' };
      if (vp.width === 390) await selShot(page, SEARCH_INPUT, [`P6a__${build}__390__${scheme}`, `V-SD-06__${build}__390__${scheme}__search-empty`], 40);
      return { ...base(meta), measured: m, ...report(key6a, v, m.found ? `input=${m.input.w}x${m.input.h} font=${m.fontSize} phFont=${m.phFontSize} phContrast=${m.phContrast} button=${btn ? `${btn.box.w}x${btn.box.h}` : 'none'} intersects=${m.intersects} pageScroll=${m.docOverflow.sw}/${m.docOverflow.iw} | recorded: input/button under 44 high=${m.input.h < 44}/${btn ? btn.box.h < 44 : '-'}` : 'input not found') };
    });
    if (want('P6b')) await safe(`P6b|search-none|${vp.width}|${scheme}`, async () => {
      const cfg = await readCfg(page); const fits = await measurePh(page, cfg.list); const box = fits.filter((x) => x.where === 'search-box');
      const v = { allFit: box.length ? pf(box.every((x) => x.fits)) : 'N/A' };
      const worst = box.slice().sort((a, b) => (b.textWidth - b.contentWidth) - (a.textWidth - a.contentWidth))[0];
      return { ...base(meta), configured: cfg, fits, ...report(`P6b|search-none|${vp.width}|${scheme}`, v, `configured=${cfg.list.length} (${cfg.source}) searchBoxStrings=${box.length} notFit=${box.filter((x) => !x.fits).length} widest=${worst ? `${worst.textWidth}/${worst.contentWidth} "${worst.text.slice(0, 40)}"` : 'none'} header=${fits.filter((x) => x.where === 'header').map((x) => `${x.fits}`).join('/')}`) };
    });
  });
}
function judgeScroll(s, value, pageScroll) { return { value: pf(s.value === value), scrollsToEnd: pf(s.scrollLeft + s.clientWidth >= s.scrollWidth - 1), height: pf(s.clientHeight >= 1.2 * s.fontSize), pageScroll: pf(!pageScroll.over) }; }
async function p6c(vp, scheme) {
  const route = routeOf('search-none'); const key = `P6c|search-none|${vp.width}|${scheme}`;
  await safe(key, () => visit(route, vp, scheme, 'P6c', async ({ page, meta }) => {
    await page.locator(SEARCH_INPUT).fill(Q); await page.waitForTimeout(300); await call(page, 'focusEnd', SEARCH_INPUT); await page.keyboard.press('End'); await page.waitForTimeout(300);
    const s = await call(page, 'p6scroll', SEARCH_INPUT); const v = judgeScroll(s, Q, s.docOverflow);
    if (vp.width === 390) await selShot(page, SEARCH_INPUT, [`P6c__${build}__390__${scheme}`, `V-SD-06__${build}__390__${scheme}__search-typed-question`], 40);
    return { ...base(meta), q: Q, measured: s, ...report(key, v, `value=${s.value === Q} scrollWidth=${s.scrollWidth} clientWidth=${s.clientWidth} scrollLeft=${s.scrollLeft} reachEnd=${s.scrollLeft + s.clientWidth}>=${s.scrollWidth - 1} clientHeight=${s.clientHeight} font=${s.fontSize} pageScroll=${s.docOverflow.sw}/${s.docOverflow.iw}`) };
  }));
}
async function p6d(vp, scheme) {
  const route = routeOf('nl-head-to-head'); const key = `P6d|nl-head-to-head|${vp.width}|${scheme}`;
  await safe(key, () => visit(route, vp, scheme, 'P6d', async ({ page, meta }) => {
    const first = await call(page, 'p6a', SEARCH_INPUT); const shows = await call(page, 'p6dShows', SEARCH_INPUT, Q);
    // V4 correction 5 (review section 7 item 1): the rule means a pointer click into the field, then End. V2 used focus() + setSelectionRange(n, n), which puts the caret at the end before End is
    // pressed, so End moved nothing and the browser had nothing to scroll into view; no user can place a caret by script. (P6c keeps focusEnd: it fills the field, and a fill leaves the caret at the end.)
    await page.locator(SEARCH_INPUT).click(); await page.keyboard.press('End'); await page.waitForTimeout(300);
    const s = await call(page, 'p6scroll', SEARCH_INPUT); const ov =await call(page, 'p6overlap', SEARCH_INPUT); const v = judgeScroll(s, Q, s.docOverflow); v.noOverlap = pf(!ov.length);
    if (vp.width === 390) await selShot(page, SEARCH_INPUT, [`P6d__${build}__390__${scheme}`, `V-SD-06__${build}__390__${scheme}__search-submitted-question`], 40);
    return { ...base(meta), q: Q, onLoad: first, wholeQuestionShownOutsideInput: shows, overlaps: ov, measured: s, ...report(key, v, `value=${s.value === Q} scrollWidth=${s.scrollWidth} clientWidth=${s.clientWidth} scrollLeft=${s.scrollLeft} clientHeight=${s.clientHeight} overlaps=[${ov}] pageScroll=${s.docOverflow.sw}/${s.docOverflow.iw} | recorded: whole question visible outside the input in [${shows}], state=${meta.state ? meta.state.ok : 'n/a'}`) };
  }));
}

// P6x: a DIAGNOSTIC added beside the spec (run only when named in --probes, never by `all`). The P6d submitted-question page is a logging load and its budget is spent,
// so the caret-to-end methods are compared on the AFLW-scope proxy of the same page (`/search?q=<q>&scope=aflw`: same SearchBox input with the server-set value, and
// exactly the non-logging form isLoggingSearch accepts). It changes no spec rule; it shows whether the P6d result depends on HOW the caret is moved to the end.
async function p6x(vp, scheme) {
  const route = routeOf('search-aflw-empty'); const p = `/search?q=${encodeURIComponent(Q)}&scope=aflw`; const key = `P6x|aflw-proxy|${vp.width}|${scheme}`; const methods = {};
  await safe(key, async () => {
    const run = (name, act) => visit(route, vp, scheme, 'P6x', async ({ page, meta }) => {
      const init = await call(page, 'p6scroll', SEARCH_INPUT); await act(page); await page.waitForTimeout(300);
      const s = await call(page, 'p6scroll', SEARCH_INPUT); const lb = await page.evaluate(() => { const l = document.querySelector('[role="listbox"]'); return !!l && l.getClientRects().length > 0; });
      methods[name] = { valueIsQ: s.value === Q, initScrollLeft: init.scrollLeft, scrollLeft: s.scrollLeft, scrollWidth: s.scrollWidth, clientWidth: s.clientWidth, reachesEnd: s.scrollLeft + s.clientWidth >= s.scrollWidth - 1, listboxOpen: lb, stateOk: meta.state ? meta.state.ok : null };
    }, p);
    await run('A-focus+setSelectionRange+End', async (page) => { await call(page, 'focusEnd', SEARCH_INPUT); await page.keyboard.press('End'); });
    await run('B-click+End', async (page) => { await page.locator(SEARCH_INPUT).click(); await page.keyboard.press('End'); });
    await run('C-focus+setSelectionRange-only', async (page) => { await call(page, 'focusEnd', SEARCH_INPUT); });
    await run('D-click-only', async (page) => { await page.locator(SEARCH_INPUT).click(); });
    const v = Object.fromEntries(Object.entries(methods).map(([k, x]) => [k.split('-')[0], pf(x.reachesEnd)]));
    return { viewport: vp, path: p, methods, ...report(key, v, Object.entries(methods).map(([k, x]) => `${k}:scrollLeft=${x.scrollLeft}/${x.scrollWidth - x.clientWidth} listbox=${x.listboxOpen}`).join(' ')) };
  });
}

// ---- P8 (F-V5b-02, R15-388-05): a wrapped square link is visible, hit-testable and navigates --------------------------------------------------------------------
// Run on the fr build (any design works). Every URL is /grid-solver?g=<token>[&cell=r-c], never /search?q=. Destination of a square link is that square's drill-down, not a player profile.
const inject = (page) => page.evaluate(`(() => { window.__vr = (${LIB.toString()})(); return true; })()`);
const P8_ROUTES = ['grid-solved', 'grid-drilldown-p2', 'grid-empty-axis'];
const P8_SYNTH = ['Montgomery Featherstone', 'Bartholomew Featherstonehaugh', 'Wolfeschlegel Featherstonehaugh']; // labelled SYNTHETIC two-word names, shortest first
const byLastColumn = (a, b) => b.col - a.col || a.row - b.row;
async function p8pick(vp, scheme) {
  for (const name of P8_ROUTES) {
    const f = await visit(routeOf(name), vp, scheme, 'P8', async ({ page }) => {
      await call(page, 'vcenter', BOARD); await call(page, 'setScroll', BOARD, 'max'); await sleep(page);
      return call(page, 'p8find', BOARD);
    }).catch((e) => ({ visibleWrapped: [], error: String(e && e.message ? e.message : e).split('\n')[0].slice(0, 160) }));
    const hit = (f.visibleWrapped || []).slice().sort(byLastColumn)[0];
    if (hit) return { route: routeOf(name), idx: hit.i, tried: name };
  }
  return null;
}
async function p8(vp, scheme) {
  const key = `P8|grid|${vp.width}|${scheme}`;
  await safe(key, async () => {
    const pick = await p8pick(vp, scheme); const synthetic = !pick; const route = pick ? pick.route : routeOf('grid-solved');
    return visit(route, vp, scheme, 'P8', async ({ page, meta }) => {
      const setup = async () => { await call(page, 'vcenter', BOARD); await call(page, 'setScroll', BOARD, 'max'); await sleep(page); };
      let idx = pick ? pick.idx : null; let synthText = null;
      await setup();
      if (synthetic) {
        for (const t of P8_SYNTH) { const n = await call(page, 'p8synth', BOARD, t); await sleep(page); if (n >= 2) { synthText = t; break; } }
        if (synthText) { await setup(); const f = await call(page, 'p8find', BOARD); const h = f.visibleWrapped.slice().sort(byLastColumn)[0]; idx = h ? h.i : null; }
      }
      if (idx === null) return { ...base(meta), mode: synthetic ? 'synthetic' : 'real', ...report(key, { precondition: 'NOT RUN' }, `NOT RUN: no square link with 2+ line boxes is visible at scrollLeft = max on ${P8_ROUTES.join(', ')}${synthetic ? ' or after the synthetic two-word names' : ''}`) };
      await call(page, 'centerLink', BOARD, idx); await sleep(page);
      const L = await call(page, 'p8lines', BOARD, idx); const want = `${L.rowLabel} × ${L.colLabel}`;
      await call(page, 'p8outline', L.lines); const names = [`P8__${build}__${vp.width}__${scheme}__lines`]; const shot = await regionShot(page, BOARD, names); await call(page, 'p8unoutline');
      const target = new URL(L.href, url); const res = [];
      for (let li = 0; li < L.n; li += 1) {
        try {
          await gotoSettled(page, url + route.path); await page.waitForTimeout(300); await inject(page);
          if (synthText) await call(page, 'p8synth', BOARD, synthText);
          await setup(); const g = await call(page, 'geom', BOARD); const scrollOk = g.max > 0.5 && Math.abs(g.scrollLeft - g.max) <= 0.5;
          await call(page, 'centerLink', BOARD, idx); await sleep(page);
          const L2 = await call(page, 'p8lines', BOARD, idx); const line = L2 && L2.lines[li];
          if (!line) { res.push({ li, scrollOk, error: `line ${li + 1} missing after the fresh load (${L2 ? L2.n : 0} line boxes)` }); continue; }
          await page.mouse.click(line.cx, line.cy);
          let nav = true; try { await page.waitForURL((u) => u.pathname === target.pathname && u.search === target.search, { timeout: 10000 }); } catch { nav = false; }
          await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {}); await page.waitForTimeout(500); await inject(page);
          const cur = new URL(page.url()); if (isLoggingSearch(page.url())) throw new Error('REFUSE: a P8 URL is a logging /search?q= URL');
          const mark = await call(page, 'p8mark', L.href); const drill = await call(page, 'p8drill', want, L.text);
          const dshot = await selShot(page, '#grid-drill-down', [`P8__${build}__${vp.width}__${scheme}__drilldown-line${li + 1}`], 24);
          res.push({ li, click: { x: R2n(line.cx), y: R2n(line.cy) }, scrollOk, scrollLeft: g.scrollLeft, max: g.max, nav, urlOk: nav && cur.pathname === target.pathname && cur.search === target.search, url: `${cur.pathname}${cur.search}`.slice(0, 120), mark, drill, drilldownShot: dshot });
        } catch (e) { res.push({ li, error: String(e && e.message ? e.message : e).split('\n')[0].slice(0, 160) }); }
      }
      const all = (f) => res.length === L.n && res.every(f); const anyAria = res.some((x) => x.mark && x.mark.anyAriaCurrent);
      const v = {
        precondition: pf(L.n >= 2), rectsInside: pf(L.lines.every((l) => l.inside)), hitEachLine: pf(L.lines.every((l) => l.hitOk)), inViewport: pf(L.lines.every((l) => l.inViewport)),
        scrollMax: pf(all((x) => x.scrollOk)), destinationUrl: pf(all((x) => x.urlOk)), heading: pf(all((x) => x.drill && x.drill.present && x.drill.exact)), squareOpen: pf(all((x) => x.mark && x.mark.found && x.mark.dsOpen)),
        // aria-current is read where the design renders it (Stats Desk: sd-p5-grid.tsx:41); Footy Record's square marks the open one with data-ds-open on its span only (GridSolver.tsx:57), so N/A there
        ariaCurrent: anyAria ? pf(all((x) => x.mark && x.mark.ariaCurrent === 'true')) : 'N/A',
        listHasText: synthetic ? 'N/A' : pf(all((x) => x.drill && (x.drill.timedOut || x.drill.listHasText))),
      };
      return { ...base(meta), mode: synthetic ? 'synthetic' : 'real', synthetic, synthText, route: route.name, link: { href: L.href, text: L.text, rowLabel: L.rowLabel, colLabel: L.colLabel, lines: L.lines, pinRight: L.pinRight, regionRight: L.regionRight, scrollLeft: L.scrollLeft, max: L.max }, ariaCurrentRendered: anyAria, expectedHeading: want, clicks: res, images: [...(shot || []), ...res.map((x) => x.drilldownShot).flat().filter(Boolean)],
        ...report(key, v, `${synthetic ? 'SYNTHETIC ' : ''}route=${route.name} link="${L.text}" lines=${L.n} rects=[${L.lines.map((l) => `${R2n(l.l)}..${R2n(l.r)}x${R2n(l.t)}..${R2n(l.b)}`)}] pinRight=${L.pinRight} regionRight=${L.regionRight} scroll=${L.scrollLeft}/${L.max} hit=[${L.lines.map((l) => l.hitOk)}] clicks=[${res.map((x) => (x.error ? `ERR:${x.error}` : `${x.urlOk}/${x.drill && x.drill.exact}/${x.mark && x.mark.dsOpen}`))}] ariaCurrentRendered=${anyAria}`) };
    });
  });
}
const R2n = (n) => Math.round(n * 100) / 100;

// ---- P9 (O-1 matrix, Stats Desk; R15-388-01 -02 -03 -09) -------------------------------------------------------------------------------------------------------------
const P9_WIDTHS_DEFAULT = [360, 390, 760, 761, 834, 1440]; const P9_STATES = ['0', 'mid', 'max'];
const SYN30 = 'Montgomery Featherstonehaugh J'; // 30 characters, labelled SYNTHETIC wherever used
function p9Instances() {
  const real = ROUTES.filter((r) => (r.group === 'p5' || r.group === 'p5-nl') && r.pageId && r.expect === 200 && !r.noCapture && (P9_LOGGING || !r.logging));
  const long = [['grid-long-row', GRID_LONG_ROW], ['grid-long-col', GRID_LONG_COL]].map(([name, g]) => ({ name, path: `/grid-solver?g=${g}`, audience: 'public', expect: 200, group: 'p9-extra', pageId: 'grid-solver', logging: false }));
  const all = [...real, ...long]; return P9_ONLY ? all.filter((r) => P9_ONLY.includes(r.name)) : all;
}
// One width of one loaded page. At <= 760: every wide region (both kinds) must have a pinned head corner and a pinned first cell in every body row (pinned count = body rows + 1),
// background alpha 1 and equal to the next unpinned cell's effective background (body, head, hovered row), the declared width (360 and 390), window >= 120, first / middle / last column each
// wholly visible and hit-testable at some of the scroll states, identity and (e-paint) at max, the board's last-column squares inside the window. At >= 761: 0 sticky-left cells.
async function p9width(page, w, scheme, tag, opt) {
  const o = opt || {}; const verdicts = {}; const fails = []; const out = { w }; const lowList = [];
  const add = (v, label) => { for (const [k, x] of Object.entries(v)) if (x === 'FAIL') fails.push(`${w}:${label}:${k}`); merge(verdicts, v); };
  const iw = await page.evaluate(() => window.innerWidth); const mq = await page.evaluate(() => window.matchMedia('(max-width: 760px)').matches);
  const ov = await call(page, 'docOverflow'); const list = await call(page, 'p9list');
  Object.assign(out, { innerWidth: iw, mq, docOverflow: ov, regions: list.length, wideRegions: list.filter((r) => r.wide).length });
  add({ viewport: pf(iw === w), mq: pf(mq === (w <= 760)), pageOverflow: pf(!ov.over) }, 'page');
  if (w >= 761) {
    const s = await call(page, 'p9sticky'); out.sticky = s;
    add({ noSticky: pf(s.stickyLeft === 0), rowHeaderWrap: s.rowHeaders ? pf(s.rowHeaderNotNormal === 0) : 'N/A' }, 'regions');
    // I2-B (plan 15.13f): at 761 and wider the "What happened" wrap does not apply: the after-siren table's column 6 keeps the white-space it was served with before Y (`nowrap`, Classic `th, td`)
    for (const r of list) if (r.kind === 'nl' && r.idK === 2) {
      const ws = await call(page, 'p9sirenWs', r.i); out.sirenWs = ws; add({ wrapNone: ws.n > 0 ? pf(ws.whiteSpace.length === 1 && ws.whiteSpace[0] === 'nowrap') : 'NOT RUN' }, `nl:siren:${r.i}`);
    }
    return { verdicts, out, fails };
  }
  out.items = [];
  for (const r of list) {
    const ref = { p9: r.i }; const label = `${r.kind}:${r.table || r.i}`; const item = { i: r.i, kind: r.kind, table: r.table, wide: r.wide, idK: r.idK }; out.items.push(item);
    if (!r.wide) { item.note = 'does not scroll at this width'; continue; }
    // I2-B (R16-388-05, plan 15.13f): an NL table whose identity (td.wide) is not its first cell (the Season-first after-siren table, idK 2) is read by `sirenAt`, never by the first-cell checks below
    if (r.kind === 'nl' && r.idK > 0) { const sv = await sirenAt(page, r, w, scheme, tag); item.siren = sv.out; add(sv.v, label); continue; }
    const states = [];
    for (const at of (o.states || P9_STATES)) { await call(page, 'vcenter', ref); await call(page, 'setScroll', ref, at === '0' ? 0 : at); await sleep(page); states.push({ at, ...(await call(page, 'p9state', ref)) }); }
    if (states[0].noTable) { item.note = 'no table in the region'; continue; }
    item.states = states.map((s) => ({ at: s.at, win: s.geom.win, pinned: s.pinnedAll, expected: s.expected, bodyPinned: s.bodyPinned, headPinned: s.headPinned, alphaBad: s.alphaBad, colourBad: s.colourBad, colourSample: s.colourSample, widths: s.widths, pinRight: s.geom.pinRight, regionRight: s.geom.regionRight, max: s.geom.max }));
    // R16-388-06: no owner exception any more (the Season-first table is read by `sirenAt` above); a region with no pinned first cell FAILS `pin`, `alpha` and `window`
    const v = {};
    v.pin = pf(states.every((s) => s.pinOk)); v.alpha = pf(states.every((s) => s.alphaBad === 0 && s.pinnedAll > 0)); v.bgEqual = pf(states.every((s) => s.colourBad === 0));
    v.window = pf(states.every((s) => s.geom.win >= 120)); if (w <= 390) v.widthDecl = pf(states.every((s) => s.widths.n > 0 && s.widths.bad === 0));
    const idxs = states[0].cols.map((c) => c.j);
    const colOk = idxs.map((j) => states.some((s) => { const c = s.cols.find((x) => x.j === j); return !!c && c.whole && c.hitHead !== false && c.hitBody !== false; }));
    // Decision 1 (plan 15.13h, V-VR-07): a column never wholly visible passes when it lies in the reachable band and is hit-testable at some state; it is listed in `overWide` (LOW, with its
    // width and the window) and recorded per design/width/scheme. A column outside the band, or never hit-testable, still FAILS.
    const colReach = idxs.map((j, k) => colOk[k] || states.some((s) => { const c = s.cols.find((x) => x.j === j); return !!c && c.reach && c.hitHead !== false && c.hitBody !== false; }));
    v.columns = pf(colReach.every(Boolean)); item.columns = idxs.map((j, k) => ({ j, ok: colOk[k], reachable: colReach[k] }));
    item.overWide = idxs.filter((j, k) => !colOk[k] && colReach[k]).map((j) => { const c = states[0].cols.find((x) => x.j === j); return { j, w: c ? c.w : null, win: c ? c.win : null, wide: !!c && c.w > c.win + 0.5, grade: 'LOW' }; });
    item.overWideAll = states[0].overWideAll || []; if (item.overWideAll.some((c) => !c.reach)) v.columns = 'FAIL';
    const owl = [...new Map([...item.overWide.filter((c) => c.wide), ...item.overWideAll].map((c) => [c.j, c])).values()];
    if (owl.length) lowList.push(`${w}:${label}:[${owl.map((c) => `${c.j}:${c.w}/${c.win}`)}]`);
    const straddle = item.overWide.filter((c) => !c.wide); if (straddle.length) lowList.push(`${w}:${label}:straddle[${straddle.map((c) => `${c.j}:${c.w}/${c.win}`)}]`);
    if (states.some((s) => s.pinnedAll > 0)) {
      await call(page, 'vcenter', ref); await call(page, 'setScroll', ref, 0); await sleep(page);
      const hp = await call(page, 'p9hoverPoint', ref);
      if (hp) { await page.mouse.move(hp.x, hp.y); await sleep(page); const hv = await call(page, 'p9rowcheck', ref, hp.ri); await page.mouse.move(0, 0); item.hover = hv; v.hoverBg = hv.applied && hv.pinned ? pf(hv.alpha === 1 && hv.equal !== false) : 'N/A'; }
    }
    await call(page, 'vcenter', ref); await call(page, 'setScroll', ref, 'max'); await sleep(page);
    { // (formerly `if (!exc)`: the NL owner exception is removed, R16-388-06)
      const idn = await call(page, 'identity', ref, null, 40); v.identity = pf(idn.rows > 0 && idn.fail === 0);
      item.identity = { rows: idn.rows, fail: idn.fail, notInside: idn.notInside, notHit: idn.notHit, alphaNot1: idn.alphaNot1, failing: (idn.failing || []).slice(0, 3) };
      await call(page, 'vcenter', ref); await call(page, 'setScroll', ref, 'max'); await sleep(page);
      const paint = await paintCheck(page, ref, `P9-${tag}-r${r.i}`); item.paint = { verdict: paint.verdict, note: paint.note || null, bestFrac: paint.bestFrac === undefined ? null : paint.bestFrac, bestCol: paint.bestCol === undefined ? null : paint.bestCol, pinned: paint.pinned === undefined ? null : paint.pinned };
      // (e-paint) with no pinned body cell on a wide region at <= 760 is a FAIL here (the pin is required), where P4 reports it N/A
      v.ePaint = paint.note === 'no pinned body cell' ? 'FAIL' : paint.verdict;
      if (r.table === 'board') {
        const b = await call(page, 'p9board', ref); item.board = b; v.board = pf(b.n > 0 && b.bad === 0); v.boardWindow = pf(b.win >= Math.max(120, b.widest || 0));
        if (o.focusObs) {
          // observation only (R15-388-10): focus arriving from the right (Shift+Tab from the next square) under the pinned column; never a verdict
          try { await call(page, 'vcenter', ref); await call(page, 'setScroll', ref, 'max'); await sleep(page); await call(page, 'blur'); const from = await call(page, 'focusNthLink', ref, 1); const before = await call(page, 'activeState', ref); await page.keyboard.press('Shift+Tab'); await sleep(page); item.focusFromRight = { observation: true, from, before, after: await call(page, 'activeState', ref) }; } catch (e) { item.focusFromRight = { observation: true, error: String(e && e.message ? e.message : e).split('\n')[0].slice(0, 120) }; }
        }
      }
    }
    add(v, label);
  }
  out.lowOverWide = lowList;
  return { verdicts, out, fails, lowList };
}
// ---- I2-B: the Season-first after-siren table (R16-388-05) and the "What happened" wrap (plan 15.13f) --------------------------------------------------------------------
// Reached only through p9width, for an NL region whose `td.wide` is not its first cell (`idK > 0`) at <= 760, so only under --p9-logging (`nl-after-siren-event` is a logging instance) and
// on the same page load as the rest of that instance's P9 (no extra load). N = the identity cell's offset at scrollLeft 0 (the sample names are N-1, N, N+1, max/2, max, as the plan words them).
const SIREN_STEP = 10; // sweep step (px) for "every column wholly visible and hit-testable at some scrollLeft"; 30 missed the 23 px range s 485..508 where column 6 is whole at 360 (I2m)
const clampN = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
// The six R16-388-05 samples. left = regionLeft + max(0, N - s) within 0.5 px at every sample; for s >= N (taken as scrollLeft + 1 >= N: a browser snaps scrollLeft to a whole pixel) alpha 1, background equal to the
// next unpinned cell's, an inset edge, window (clientWidth - pinned width) >= 120, a hit-testable cell, and the head th at the same index sticky at the same left with alpha 1 and the same background rule.
async function sirenPinCore(page, i, N, max) {
  const ref = { p9: i }; const samples = [];
  for (const [k, s0] of [['0', 0], ['N-1', N - 1], ['N', N], ['N+1', N + 1], ['max/2', max / 2], ['max', max]]) {
    const s = R2n(clampN(s0, 0, max)); await call(page, 'vcenter', ref); await call(page, 'setScroll', ref, s); await sleep(page);
    const x = await call(page, 'p9sirenRead', i); const expected = x.regionLeft + Math.max(0, N - x.sl);
    samples.push({ k, ask: s, ...x, expectedLeft: R2n(expected), leftOk: Math.abs(x.leftMin - expected) <= 0.5 && Math.abs(x.leftMax - expected) <= 0.5, pinnedAfter: x.sl + 1 >= N, window: R2n(x.cw - x.cellW) });
  }
  const after = samples.filter((x) => x.pinnedAfter);
  // F-I2m-01 (orchestrator, 13 Dec 2026): where the region's maximum scroll is below N (760: max 193 < N 241), scrollLeft never reaches the identity cell's offset, so the cell never
  // needs to pin and the s >= N set is empty. Then the s >= N verdicts are N/A, and ONLY if the identity cell lies wholly inside the region at every sample (identity never lost;
  // `identityVisible`); an empty set with max >= N is still a FAIL.
  const unreachable = after.length === 0 && max + 1 < N;
  const whole = (x) => x.cellLeft >= x.regionLeft - 0.5 && x.cellLeft + x.cellW <= x.regionLeft + x.cw + 0.5;
  const identityVisible = unreachable ? pf(samples.every(whole)) : 'N/A';
  const pa = (ok) => (unreachable && identityVisible === 'PASS' ? 'N/A' : pf(after.length > 0 && ok));
  const v = {
    pinLeft: pf(samples.every((x) => x.leftOk)), pinAlpha: pa(after.every((x) => x.alphaMin === 1 && x.headAlpha === 1)), pinBg: pa(after.every((x) => x.bgEqAll && x.headEq !== false)),
    pinEdge: pa(after.every((x) => x.insetAll)), pinWindow: pa(after.every((x) => x.window >= 120)),
    pinHead: pa(after.every((x) => x.headSticky && x.headLeft !== null && Math.abs(x.headLeft - x.cellLeft) <= 0.5)), pinHit: pa(after.every((x) => x.hitBody === true && x.hitHead === true)),
    identityVisible,
  };
  return { samples, v };
}
// Every column of row 1 (and its head cell) wholly visible and hit-testable at some scrollLeft (a sweep every SIREN_STEP px plus max); Season and Round wholly visible at s = 0.
async function sirenColsCore(page, i, max, K) {
  const ref = { p9: i }; const seen = {}; const width = {}; let seasonRound = null; const ss = []; for (let s = 0; s <= max; s += SIREN_STEP) ss.push(s); ss.push(max);
  for (const s of ss) {
    await call(page, 'vcenter', ref); await call(page, 'setScroll', ref, s); await sleep(page); const cols = await call(page, 'p9sirenCols', i);
    if (s === 0) seasonRound = cols.filter((c) => c.j < K).every((c) => c.head && c.head.whole && c.head.hit && c.body.whole && c.body.hit);
    for (const c of cols) { const ok = c.body.whole && c.body.hit && (!c.head || (c.head.whole && c.head.hit)); seen[c.j] = seen[c.j] || ok; width[c.j] = c.body.w; }
  }
  return { seen, width, seasonRound, all: Object.values(seen).every(Boolean), swept: ss.length };
}
// The wrap check: s* = clamp(ceil(colRight - clientWidth)) puts column 6's right edge at the region's right edge; then the in-page p9sirenWrap reads every column-6 cell.
async function sirenWrapCore(page, i, wantWidth) {
  const ref = { p9: i }; await call(page, 'vcenter', ref); await call(page, 'setScroll', ref, 0); await sleep(page);
  const c6 = await call(page, 'p9sirenCol6', i); if (!c6) return null; const g = await call(page, 'p9sirenRead', i); const sStar = clampN(Math.ceil(c6.colRight - g.cw), 0, g.max);
  await call(page, 'setScroll', ref, sStar); await sleep(page); const wr = await call(page, 'p9sirenWrap', i);
  const v = {
    wrapWidth: wantWidth ? pf(wr.n > 0 && wr.widthBad === 0 && wr.headWidth !== null && Math.abs(wr.headWidth - 160) <= 0.5) : 'N/A', wrapInside: pf(wr.n > 0 && wr.notWhole === 0 && wr.notHit === 0),
    wrapNoScroll: pf(wr.n > 0 && wr.scrollsInside === 0), wrapNoEllipsis: pf(wr.n > 0 && wr.ellipsis === 0 && wr.overflowNotVisible === 0),
  };
  return { c6, sStar, wr, v };
}
// M4 (R17-388-02): the control read also records the tallest column-6 cell and the row heights with the wrap rule deleted and restored (n, min, max, distinct values), so the wrap's effect on the row height is measured, not inferred.
const rowHSummary = (h) => (h && h.length ? { n: h.length, min: Math.min(...h), max: Math.max(...h), distinct: [...new Set(h)].sort((a, b) => a - b) } : null);
async function sirenAt(page, r, w, scheme, tag) {
  const i = r.i; const ref = { p9: i }; const v = {}; const out = { K: r.idK, w };
  await call(page, 'vcenter', ref); await call(page, 'setScroll', ref, 0); await sleep(page);
  const r0 = await call(page, 'p9sirenRead', i); const N = r0.offset; const max = r0.max; out.N = N; out.max = max; out.cw = r0.cw; out.cellW = r0.cellW;
  const pin = await sirenPinCore(page, i, N, max); out.samples = pin.samples; merge(v, pin.v);
  const cols = await sirenColsCore(page, i, max, r.idK); out.colsSeen = cols.seen; out.colW = cols.width; out.swept = cols.swept; v.seasonRound = pf(cols.seasonRound === true); v.columnsAll = pf(cols.all);
  // the s range where the player cell is partly outside the region before it pins (a reading, with the s-0 frame; no verdict)
  const hidden = Math.max(0, N + r0.cellW - r0.cw); const s0 = pin.samples[0];
  out.partlyOutside = { cellW: r0.cellW, N, cw: r0.cw, hiddenAtS0: R2n(hidden), sRange: hidden > 0 ? `0 <= s < ${R2n(hidden)}` : 'none', observedAtS0: s0.cellRight > s0.regionRight + 0.5 };
  const wrapApplies = r.idK === 2 && (await call(page, 'p9sirenCol6', i));
  let sStar = null;
  if (wrapApplies) {
    const wc = await sirenWrapCore(page, i, w <= 390); sStar = wc.sStar;
    out.wrap = { headText: wc.c6.headText, cols: wc.c6.cols, colRight: wc.c6.colRight, sStar, ...wc.wr, rowHeights: wc.wr.rowHeights.length > 12 ? { n: wc.wr.rowHeights.length, min: Math.min(...wc.wr.rowHeights), max: Math.max(...wc.wr.rowHeights), all: wc.wr.rowHeights } : wc.wr.rowHeights };
    merge(v, wc.v); v.wrapVisible = pf(cols.seen[5] === true);
  } else out.wrap = { note: r.idK === 2 ? 'column 6 absent' : `the wrap rule targets td.wide:nth-child(3); this table has its identity at cell index ${r.idK}` };
  if (w === 360 || w === 390) {
    out.shots = [];
    for (const [name, s] of [['s-0', 0], ['s-Nplus1', N + 1], ['s-star', sStar], ['s-max', max]]) {
      if (s === null) continue;
      try { await call(page, 'vcenter', ref); await call(page, 'setScroll', ref, clampN(s, 0, max)); await sleep(page); const clip = await call(page, 'p9sirenClip', i); out.shots.push(save(`P9siren__${build}__${w}__${scheme}__${name}`, await page.screenshot({ clip, animations: 'disabled', caret: 'hide' }))); } catch (e) { notes.push(`P9siren shot ${w} ${scheme} ${name}: ${String(e.message).split('\n')[0].slice(0, 100)}`); }
    }
  }
  if (w === 360) {
    // labelled SYNTHETIC negative controls on this same page (no reload): the N pin rules, then the wrap rule, deleted through the CSSOM (FAIL) and put back (PASS)
    out.controls = {};
    try {
      const off = await call(page, 'p9ruleOff', 'n'); await page.waitForTimeout(400); const offR = off.deleted > 0 ? await sirenPinCore(page, i, N, max) : null;
      const on = await call(page, 'p9ruleOn', 'n'); await page.waitForTimeout(400); const onR = off.deleted > 0 ? await sirenPinCore(page, i, N, max) : null;
      out.controls.n = { label: 'SYNTHETIC: the Item N pin rules deleted through the CSSOM, then put back', deleted: off.deleted, restored: on.restored, selectors: off.selectors, disabledPinLeft: offR && offR.v.pinLeft, restoredPinLeft: onR && onR.v.pinLeft };
      v.controlN = off.deleted === 0 ? 'NOT RUN' : pf(offR.v.pinLeft === 'FAIL' && on.restored === on.of && onR.v.pinLeft === 'PASS');
    } catch (e) { out.controls.n = { error: String(e.message).split('\n')[0].slice(0, 160) }; v.controlN = 'FAIL'; } finally { await call(page, 'p9ruleOn', 'n').catch(() => null); }
    if (wrapApplies) {
      try {
        const off = await call(page, 'p9ruleOff', 'wrap'); await page.waitForTimeout(400); const offR = off.deleted > 0 ? await sirenWrapCore(page, i, true) : null;
        const on = await call(page, 'p9ruleOn', 'wrap'); await page.waitForTimeout(400); const onR = off.deleted > 0 ? await sirenWrapCore(page, i, true) : null;
        out.controls.wrap = { label: 'SYNTHETIC: the wrap rule deleted through the CSSOM, then put back', deleted: off.deleted, restored: on.restored, selectors: off.selectors, disabledWidth: offR && { widthMin: offR.wr.widthMin, widthMax: offR.wr.widthMax, verdict: offR.v.wrapWidth, tallest: offR.wr.tallest, rowHeights: rowHSummary(offR.wr.rowHeights) }, restoredWidth: onR && { widthMin: onR.wr.widthMin, widthMax: onR.wr.widthMax, verdict: onR.v.wrapWidth, tallest: onR.wr.tallest, rowHeights: rowHSummary(onR.wr.rowHeights) } };
        v.controlWrap = off.deleted === 0 ? 'NOT RUN' : pf(offR.v.wrapWidth === 'FAIL' && on.restored === on.of && onR.v.wrapWidth === 'PASS');
      } catch (e) { out.controls.wrap = { error: String(e.message).split('\n')[0].slice(0, 160) }; v.controlWrap = 'FAIL'; } finally { await call(page, 'p9ruleOn', 'wrap').catch(() => null); }
    }
    await call(page, 'setScroll', ref, 0); await sleep(page);
  }
  return { v, out };
}
// Wrap isolation (plan 15.13f): on an NL instance other than the after-siren event table, at 390 light, the sticky-left cell set and every cell's box (left, width, height; 0.5 px) are the same with the wrap rule
// enabled and with it deleted through the CSSOM (and again after it is put back). One logging load per instance.
const WRAP_ISO = ['nl-player-career-list', 'nl-player-game', 'nl-team-aggregate', 'nl-head-to-head', 'nl-club-season', 'nl-coach-record', 'nl-after-siren-player', 'nl-achievement-summary'];
function snapDiff(a, b) {
  if (a.length !== b.length) return { structureSame: false, stickyDiff: null, boxDiff: null, examples: [{ lengths: [a.length, b.length] }] };
  let structureSame = true; let stickyDiff = 0; let boxDiff = 0; const examples = [];
  a.forEach((x, k) => {
    const y = b[k]; if (x[0] !== y[0] || x[1] !== y[1] || x[2] !== y[2]) { structureSame = false; return; }
    if (x[3] !== y[3]) stickyDiff += 1;
    if (Math.abs(x[4] - y[4]) > 0.5 || Math.abs(x[5] - y[5]) > 0.5 || Math.abs(x[6] - y[6]) > 0.5) { boxDiff += 1; if (examples.length < 4) examples.push({ cell: x.slice(0, 3), enabled: x.slice(4), other: y.slice(4) }); }
  });
  return { structureSame, stickyDiff, boxDiff, examples };
}
async function p9wrapIso(name) {
  const key = `P9w|${name}|390|light`;
  await safe(key, () => visit(routeOf(name), vpFor(390), 'light', 'P9', async ({ page, meta }) => {
    const enabled = await call(page, 'p9snapAll');
    if (!enabled.length) return { ...base(meta), ...report(key, { precondition: 'NOT RUN' }, `NOT RUN: ${name} renders no .ds-p5-nl .table-wrap table at 390`) };
    const off = await call(page, 'p9ruleOff', 'wrap'); await page.waitForTimeout(400); const disabled = await call(page, 'p9snapAll');
    const on = await call(page, 'p9ruleOn', 'wrap'); await page.waitForTimeout(400); const again = await call(page, 'p9snapAll');
    if (off.deleted === 0) return { ...base(meta), cells: enabled.length, ...report(key, { wrapRule: 'NOT RUN' }, 'NOT RUN: no rule whose selector text contains td.wide:nth-child(3) ~ is in the served CSS (a build before Y)') };
    const d = snapDiff(enabled, disabled); const rest = snapDiff(enabled, again);
    const v = { stickyIdentical: pf(d.structureSame && d.stickyDiff === 0), boxesIdentical: pf(d.structureSame && d.boxDiff === 0), restored: pf(on.restored === on.of && rest.structureSame && rest.stickyDiff === 0 && rest.boxDiff === 0) };
    return { ...base(meta), path: routeOf(name).path, cells: enabled.length, deleted: off.deleted, selectors: off.selectors, restored: on.restored, diff: d, restoredDiff: rest, ...report(key, v, `cells=${enabled.length} deletedRules=${off.deleted} stickyDiff=${d.stickyDiff} boxDiff=${d.boxDiff} structureSame=${d.structureSame}`) };
  }));
}
async function p9(route, scheme) {
  const widths = W(P9_WIDTHS_DEFAULT); const key = `P9|${route.name}|${scheme}`;
  await safe(key, () => visit(route, vpFor(widths[0]), scheme, 'P9', async ({ page, meta }) => {
    const verdicts = {}; const fails = []; const byWidth = {}; const lows = [];
    for (const [n, w] of widths.entries()) {
      if (n > 0) { await page.setViewportSize(vpFor(w)); if (P9_RELOAD) { await gotoSettled(page, url + route.path); await page.waitForTimeout(300); await inject(page); } await page.waitForTimeout(400); }
      const r = await p9width(page, w, scheme, `${route.name}__${build}__${w}__${scheme}`, { focusObs: route.name === 'grid-solved' });
      byWidth[w] = r.out; merge(verdicts, r.verdicts); fails.push(...r.fails); lows.push(...(r.lowList || []));
    }
    const wide = Object.fromEntries(Object.entries(byWidth).map(([w, x]) => [w, x.wideRegions]));
    return { ...base(meta), path: route.path, widths, byWidth, wideRegionsByWidth: wide, failures: fails.slice(0, 80), lowOverWide: lows, ...report(key, verdicts, `wideRegions=${JSON.stringify(wide)} failing=[${fails.slice(0, 8)}]${fails.length > 8 ? ` +${fails.length - 8}` : ''} LOW-overWide=[${lows.join(' ; ')}]`) };
  }));
}
// Labelled SYNTHETIC (R15-388-02): a 30-character identity in row 1 of the players, squad and compare tables keeps the window >= 120 at 360.
async function p9synth(scheme) {
  for (const [name, sel] of [['players-default', '[data-ds-table="players"]'], ['match-16726-bv-full', '[data-ds-table^="squad-"]'], ['compare-modern', '[data-ds-table="career"]']]) {
    const key = `P9s|${name}|360|${scheme}`;
    await safe(key, () => visit(routeOf(name), vpFor(360), scheme, 'P9', async ({ page, meta }) => {
      const ref = { sel }; if (!(await page.evaluate((s) => !!document.querySelector(s), sel))) return { ...base(meta), ...report(key, { present: 'NOT RUN' }, `no ${sel} on ${name}`) };
      const len = await call(page, 'p9synthText', ref, SYN30); await call(page, 'vcenter', ref); await call(page, 'setScroll', ref, 'max'); await sleep(page);
      const g = await call(page, 'geom', ref); const idn = await call(page, 'identity', ref, null, 1); const v = { window120: pf(g.win >= 120), identity: pf(idn.rows > 0 && idn.fail === 0), pinned: pf(g.pinned > 0) };
      return { ...base(meta), synthetic: true, label: 'SYNTHETIC: a 30-character identity in row 1 (R15-388-02)', text: SYN30, textLength: len, geom: g, identity: idn, ...report(key, v, `SYNTHETIC len=${len} win=${g.win} pinned=${g.pinned} pinRight=${g.pinRight} regionRight=${g.regionRight} identityFail=${idn.fail}/${idn.rows}`) };
    }));
  }
}
// Labelled SYNTHETIC negative control (R15-388-03 (6)): on the same page at 360 the O-1 pin rules are deleted through the CSSOM; identity and (e-paint) must FAIL; a reload must PASS.
async function p9neg(name, scheme) {
  const key = `P9n|${name}|360|${scheme}`;
  await safe(key, () => visit(routeOf(name), vpFor(360), scheme, 'P9', async ({ page, meta }) => {
    const core = async (tag) => { const r = await p9width(page, 360, scheme, `${name}__${tag}`, { states: ['max'] }); return { r, s: Object.fromEntries(['pin', 'identity', 'ePaint'].map((k) => [k, r.verdicts[k] || 'N/A'])) }; };
    const baseline = await core('baseline'); const first = baseline.r.out.items.find((i) => i.wide && i.states);
    if (!first) return { ...base(meta), synthetic: true, ...report(key, { control: 'NOT RUN' }, `NOT RUN: no wide pinned region on ${name} at 360`) };
    const dis = await call(page, 'p9disable'); await page.waitForTimeout(400); const disabled = await core('disabled');
    const imgs = [await regionShot(page, { p9: first.i }, [`P9n__${build}__${name}__360__${scheme}__rules-disabled`])];
    await gotoSettled(page, url + routeOf(name).path); await page.waitForTimeout(300); await inject(page); await page.waitForTimeout(300);
    const restored = await core('restored'); imgs.push(await regionShot(page, { p9: first.i }, [`P9n__${build}__${name}__360__${scheme}__rules-restored`]));
    const allOf = (s, x) => ['pin', 'identity', 'ePaint'].every((k) => s[k] === x);
    const v = { baselinePasses: pf(allOf(baseline.s, 'PASS')), disabledFails: pf(disabled.s.identity === 'FAIL' && disabled.s.ePaint === 'FAIL' && disabled.s.pin === 'FAIL'), restoredPasses: pf(allOf(restored.s, 'PASS')) };
    return { ...base(meta), synthetic: true, label: 'SYNTHETIC negative control: O-1 rules deleted through the CSSOM, then a reload', disable: dis, baseline: baseline.s, disabled: disabled.s, restored: restored.s, disabledFails: disabled.r.fails.slice(0, 8), images: imgs.flat().filter(Boolean), ...report(key, v, `SYNTHETIC ${dis.method} deleted=${dis.deleted} baseline=${JSON.stringify(baseline.s)} disabled=${JSON.stringify(disabled.s)} restored=${JSON.stringify(restored.s)}`) };
  }));
}

// ---- main ---------------------------------------------------------------------------------------------------------------------------------------------------------
(async () => {
  browser = await chromium.launch();
  fs.mkdirSync(outDir, { recursive: true });
  const t0 = new Date().toISOString();
  if (argv.includes('--precheck')) {
    const res = await target.get('/grid-solver', { cookie: `afldb_beta=${betaCookie(env, 600)}; afldb_consent=declined` });
    console.log(`PRECHECK ${build} /grid-solver anonymous-beta status=${res.status}`); await browser.close(); process.exit(res.status === 200 ? 0 : 1);
  }
  const both = (w) => SCHEMES.map((s) => [vpFor(w), s]);
  const step = async (label, f) => { try { await f(); } catch (e) { const m = String(e && e.message ? e.message : e).split('\n')[0].slice(0, 200); notes.push(`STEP ${label}: ${m}`); console.log(`STEP ERROR ${label}: ${m}`); } };
  if (want('P1a')) for (const w of W([390, 834])) for (const [vp, s] of both(w)) await step(`P1a ${w} ${s}`, () => p1a(vp, s));
  if (want('P1b')) for (const w of W([390, 834])) for (const [vp, s] of both(w)) await step(`P1b ${w} ${s}`, () => p1b(vp, s));
  if (want('P1c')) for (const w of W([390, 834])) for (const [vp, s] of both(w)) await step(`P1c ${w} ${s}`, () => p1c(vp, s));
  if (want('P2')) for (const rn of ['grid-default', 'grid-empty-axis']) {
    for (const w of [390, 834]) for (const s of SCHEMES) await step(`P2 ${rn} ${w} ${s}`, () => p2(rn, [w], s, '', true));
    await step(`P2 ${rn} 1440`, () => p2(rn, [1440], 'light', '', true));
    await step(`P2 ${rn} sweep`, () => p2(rn, SWEEP[design], 'light', '|sweep'));
    await step(`P2 ${rn} 360`, () => p2(rn, [360], 'light', '|observation-360'));
  }
  if (want('P3')) for (const w of W([834, 390])) for (const [vp, s] of both(w)) await step(`P3 ${w} ${s}`, () => p3(vp, s));
  if (want('P4')) for (const rn of ['compare-modern', 'compare-pre1965', 'grid-solved', 'players-default', 'match-16726-bv-full', 'ms-example-1', 'qm-rows-geelong', 'venue-mcg-p1']) for (const w of W([390, 834])) for (const [vp, s] of both(w)) await step(`P4 ${rn} ${w} ${s}`, () => p4(rn, vp, s, 'P4', { stateShots: design === 'club-archive' && w === 390 && ['compare-modern', 'players-default', 'match-16726-bv-full'].includes(rn) }));
  if (want('P4x') && design === 'club-archive') for (const [vp, s] of both(390)) await step(`P4x 390 ${s}`, () => p4('season-1964', vp, s, 'P4x'));
  if (want('P5')) for (const rn of ['compare-pre1965', 'compare-modern']) { for (const w of [390, 834]) for (const [vp, s] of both(w)) await step(`P5 ${rn} ${w} ${s}`, () => p5(rn, vp, s)); await step(`P5 ${rn} 1440`, () => p5(rn, VP[1440], 'light')); }
  if (want('P6a') || want('P6b')) { const set = design === 'stats-desk' ? [[390, 'light'], [390, 'dark'], [834, 'light'], [834, 'dark']] : isClassic ? [[390, 'light']] : []; for (const [w, s] of set) await step(`P6a/b ${w} ${s}`, () => p6ab(VP[w], s)); }
  if (want('P6c')) { const set = design === 'stats-desk' ? [[390, 'light'], [390, 'dark'], [834, 'dark']] : isClassic ? [[390, 'light']] : []; for (const [w, s] of set) await step(`P6c ${w} ${s}`, () => p6c(VP[w], s)); }
  if (want('P6d')) { const set = design === 'stats-desk' ? [[390, 'light'], [390, 'dark'], [834, 'dark']] : isClassic ? [[390, 'light']] : []; for (const [w, s] of set) await step(`P6d ${w} ${s}`, () => p6d(VP[w], s)); }
  if (wanted.includes('P6x')) { const set = design === 'stats-desk' ? [[390, 'light'], [390, 'dark'], [834, 'dark']] : isClassic ? [[390, 'light']] : []; for (const [w, s] of set) await step(`P6x ${w} ${s}`, () => p6x(VP[w], s)); }
  if (want('P7')) for (const rn of ['ms-example-1', 'compare-modern', 'match-16726-bv-full', 'grid-solved']) for (const s of SCHEMES) await step(`P7 ${rn} ${s}`, () => p7(rn, s));
  // M1-B: P8 and P9 run only when named (`--probes P8,P9`), never by `all`: P9 is a long matrix and its logging instances need an explicit opt-in.
  if (wanted.includes('P8')) for (const w of W([390, 360])) for (const s of SCHEMES) await step(`P8 ${w} ${s}`, () => p8(vpFor(w), s));
  if (wanted.includes('P9')) {
    if (design !== 'stats-desk') { notes.push('P9 is the Stats Desk O-1 matrix: run it with --design stats-desk (skipped)'); console.log('P9 skipped: design is not stats-desk'); }
    else {
      const inst = p9Instances(); const wl = W(P9_WIDTHS_DEFAULT); const logging = inst.filter((r) => r.logging).length; const skipped = ROUTES.filter((r) => r.logging && (r.group === 'p5' || r.group === 'p5-nl') && r.pageId && r.expect === 200).length;
      const isoLoads = P9_LOGGING && (!P9_ONLY || P9_WRAP_ISO) ? WRAP_ISO.length : 0;
      console.log(`P9 plan: ${inst.length} instances x 2 schemes, widths ${wl.join(',')}; logging instances run=${logging} (loads ${logging * 2 * (P9_RELOAD ? wl.length : 1)}${isoLoads ? ` + ${isoLoads} wrap-isolation loads (390 light)` : ''}), skipped=${P9_LOGGING ? 0 : skipped}${P9_LOGGING ? '' : ' (pass --p9-logging to include them)'}`);
      if (P9_ONLY) for (const n of P9_ONLY) if (!inst.some((r) => r.name === n)) notes.push(`P9 --p9-routes ${n}: not a selected instance (unknown, not a P5 200 route, or a logging route without --p9-logging)`);
      for (const r of inst) for (const s of SCHEMES) await step(`P9 ${r.name} ${s}`, () => p9(r, s));
      // I2-B (plan 15.13f): the wrap-isolation read of the eight other NL instances (390 light, one logging load each); needs --p9-logging, runs by default with it unless --p9-routes narrows the run (then --p9-wrap-iso asks for it)
      if (P9_WRAP_ISO && !P9_LOGGING) notes.push('P9 wrap isolation loads logging NL instances: pass --p9-logging with --p9-wrap-iso (skipped)');
      else if (P9_LOGGING && (!P9_ONLY || P9_WRAP_ISO)) for (const n of WRAP_ISO) await step(`P9w ${n}`, () => p9wrapIso(n));
      if (!P9_ONLY) { for (const s of SCHEMES) await step(`P9s ${s}`, () => p9synth(s)); for (const n of ['players-default', 'grid-solved']) for (const s of SCHEMES) await step(`P9n ${n} ${s}`, () => p9neg(n, s)); }
    }
  }
  await browser.close();
  const file = path.join(outDir, `probe-results.${build}.json`); let prev = { measured: {}, runs: [], images: [] };
  try { prev = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* first run */ }
  const out = { build, design, tool: 'vr-probe.cjs', measured: { ...prev.measured, ...J }, runs: [...prev.runs, { start: t0, end: new Date().toISOString(), probes: wanted, passId: target.report().passId, telemetry: target.report(), notes }], images: [...new Set([...(prev.images || []), ...images])] };
  fs.writeFileSync(file, JSON.stringify(out, null, 1));
  const tel = target.report();
  console.log(`vr-probe ${build} done: ${Object.keys(J).length} measurements, ${images.length} images, logging=${tel.logging} autocomplete=${tel.autocomplete} rscPrefetch=${tel.rscPrefetch} beacons=${tel.beacons} blocked=${tel.blocked.length} refused=${tel.refused.length}; notes=${notes.length}`);
  for (const n of notes.slice(0, 12)) console.log(`NOTE ${n}`);
})().catch((e) => { console.error('FAILED', e && e.stack); process.exit(1); });
