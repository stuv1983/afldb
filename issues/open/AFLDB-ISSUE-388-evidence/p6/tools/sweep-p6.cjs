// deploy | ISSUE-388 P6 S7 whole-site readiness sweep tool
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P6 S7 (brief 110, 16 Dec 2026; plan row P6-I-9, section 9.1, E3 and E9): the whole-site readiness SWEEP. MEASURES and reports; chooses no fix and edits nothing.
// ONE loopback build (a design at the readiness head, or the Classic candidate) x EVERY public route of the coverage manifest (src/lib/site-design-coverage.ts SITE_DESIGN_COVERAGE), one named instance each
// (INSTANCE below: names from routes.cjs ROUTES, i.e. p6/instances.json, p5/instances.json and the earlier phases) x widths 360,390,760,761,834,1440 x stored theme light and dark. ONE load per route x width x scheme
// (one browser, one context and one page at a time) runs these probes in this order:
//   overflow     document scrollWidth vs clientWidth on html and body (<= +0.5); a FAIL names the offenders with probe-overflow.cjs probeInPage
//   frame        one full-page PNG at 360, 390 and 1440 (`images/sweep__<design>__<instance>__<w>__<scheme>.png`), taken after every animated placeholder shows a COMPLETE, stable string; pages over 16000 px are flagged (browser limit)
//   focus        Tab from the fresh load (no click, no earlier focus): skip link first and visible, every stop has a visible indicator (outline-style/width or box-shadow not none), no stop on a zero-size element, no
//                drop to <body> that later returns to a new element; ends on wrap, on the end of the page or at the 60-stop cap (the count is recorded)
//   placeholder  every visible input with a placeholder (the page SearchBox, header and home fields, TableFilters text fields after their closed <details> are opened, any other text input): the COMPLETED string of an animated
//                field is measured unpinned and unfocused: font >= 12 px and margin >= 4 px against the CDP text area (the cancel button's space is excluded from that area). LIB and cdpRead are ph-probe.cjs's own code, read from its
//                source (see loadPh); the pixel reference-extent check stays in `run.sh ph`. Fields inside a CLOSED nav panel have no box and are measured by `ph` / the capture, not here.
//   pinned       every scroll region ([data-ds-scroll] and the nearest overflow ancestor of every <table>) with scrollWidth > clientWidth: the first body row's identity cell (th[scope=row], else cells[0]; the port of
//                tests/admin-nav/site-design-capture-p6-tables.ts identityRead) is whole inside the region and hit-testable at scrollLeft 0, mid and max; an overflow:hidden/clip region that overflows is a FAIL (not scrollable);
//                a region that fits records `fits` with scrollWidth and clientWidth; an overflowing region with no body row is NA (named in the notes), never a pass
//   hydration    console errors and pageerror (React #418/#423/#425 by code), no hydration marker within 10 s = FAIL (unverified); `load`: HTTP status = the instance's, stored theme applied, data-site-design = the build's design
//                (absent on Classic). Health beacons are answered locally by lib-telemetry and counted per load, never sent.
// Fail closed: an unreadable measure is a FAIL with a reason; a probe error on one route never stops the run. Exit 0 unless fatal (3); usage errors exit 2.
// Telemetry: through lib-telemetry only (run-tag header, pass id AFLDB_P5_PASS_ID, pacer, ledger, beacon sink, loopback ports 3890-3899). No route here writes nl_search_log: a logging URL is REFUSED, and the /search?q= states are
// EXCLUDED (named in the output); the header search forms are never submitted. `--planned-loads N` (env AFLDB_SWEEP_PLANNED_LOADS) is the caller's PAGE-LOAD budget: a run planning more than +10% of it is refused.
// Usage: node sweep-p6.cjs <repo-with-playwright> <base-url> <out-dir> --design fr|sd|ca|cand [--label L] [--routes a,b] [--widths a,b] [--schemes light,dark] [--no-frames] [--planned-loads N]
//        node sweep-p6.cjs --list [--design d] [--routes ..] [--widths ..] [--schemes ..]    the route -> instance table, load counts and manifest check; no browser, no server, no telemetry directory
//        `--name=value` single-token flags and env AFLDB_SWEEP_<NAME> (e.g. AFLDB_SWEEP_ROUTES) narrow a re-run (env wins). AFLDB_P5_TELEMETRY_DIR is required for a run.
// Output: <out-dir>/sweep-<label>.json (per route x width x scheme: status and every probe's numbers and verdict), sweep-<label>.txt (one line per load, totals per probe, every FAIL), images/. No secret, cookie or HTML body is written.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { makeTarget, readEnv, betaCookie, gotoSettled, isLoggingSearch } = require('./lib-telemetry.cjs');
const { ROUTES } = require('./routes.cjs');
const { probeInPage } = require('./probe-overflow.cjs');

const DESIGNS = { fr: 'footy-record', sd: 'stats-desk', ca: 'club-archive', cand: 'classic', classic: 'classic', 'footy-record': 'footy-record', 'stats-desk': 'stats-desk', 'club-archive': 'club-archive' };
const WIDTHS = [360, 390, 760, 761, 834, 1440]; const VH = { 360: 780, 390: 844, 760: 1112, 761: 1112, 834: 1112, 1440: 900 }; const FRAME_W = [360, 390, 1440]; const SCHEMES = ['light', 'dark'];
const FOCUS_CAP = 60; const TW_STABLE_MS = 300; const TW_TIMEOUT_MS = 20000; const TW_TRIES = 3; const TALL_PX = 16000;
const R2 = (n) => Math.round(n * 100) / 100;
// manifest route pattern -> instance name in routes.cjs ROUTES (null = not swept, with the reason in NOT_SWEPT). One instance per route; dynamic segments take one real instance.
const INSTANCE = {
  '/': 'home', '/about': 'about', '/advanced-search': null, '/aflw': 'aflw-home', '/aflw/clubs': 'aflw-clubs', '/aflw/clubs/[code]': 'aflw-club-mel', '/aflw/match-search': 'aflw-ms-results', '/aflw/matches/[key]': 'aflw-match-2017-gf',
  '/aflw/players': 'aflw-players', '/aflw/players/[slug]': 'aflw-player-long-career', '/aflw/seasons': 'aflw-seasons', '/aflw/seasons/[key]': 'aflw-season-2017', '/aflw/venues': 'aflw-venues',
  '/awards': 'awards-index', '/awards/[slug]': 'award-rising-star', '/awards/[slug]/[season]': 'award-season-rising-star-2013', '/brownlow': 'brownlow-index', '/brownlow/[year]': 'brownlow-2003',
  '/clubs': 'clubs-index', '/clubs/[slug]': 'club-fitzroy', '/clubs/compare': 'club-compare-compared', '/coaches': 'coaches-index', '/coaches/[slug]': 'coach-dan-minogue', '/coaches/compare': 'coach-compare-compared',
  '/draft': 'draft', '/draft/[year]': 'draft-1986', '/grid-solver': 'grid-solved', '/hall-of-fame': 'hall-of-fame', '/honour-teams/[slug]': 'honour-team-afl-vfl-century', '/match-search': 'ms-filtered', '/matches/[id]': 'match-16726-bv-full',
  '/players': 'players-default', '/players/[slug]': 'player-jack-dyer', '/players/[slug]/matches': 'matches-jack-dyer', '/players/compare': 'compare-modern', '/privacy': 'privacy',
  '/records': 'records-index', '/records/[category]': 'record-most-goals', '/records/after-the-siren': 'records-after-siren', '/records/coaches': 'records-coaches', '/records/family': 'records-family',
  '/records/father-son': 'records-father-son', '/records/first-kick-goal': 'records-first-kick-goal', '/search': 'search-none', '/search/qualifying-matches': 'qm-rows-geelong',
  '/seasons': 'seasons-index', '/seasons/[year]': 'season-1964', '/venues': 'venues-index', '/venues/[slug]': 'venue-mcg', '/venues/[slug]/matches': 'venue-mcg-p1',
};
const NOT_SWEPT = { '/advanced-search': 'redirect-only: it permanentRedirects to /players (no body, no page branch; P5-I-2), so its target is swept as /players' };
// excluded by rule, not by the manifest: a /search render with a query writes nl_search_log (P6-I-13); `/search` is swept without one (search-none) and the header search forms are never submitted
const EXCLUDED = ['/search?q=<2+ characters> (every NL state: no-results, unanswerable, nl-answer, legacy-*, intent): logging render, excluded from the sweep'];

// ---- arguments ---------------------------------------------------------------------------------------------------------------------------------
const argv = process.argv.slice(2); const LIST = argv.includes('--list');
const flag = (n) => { const ev = process.env[`AFLDB_SWEEP_${n.replace(/^--/, '').replace(/-/g, '_').toUpperCase()}`]; if (ev) return ev; const eq = argv.find((a) => a.startsWith(`${n}=`)); if (eq) return eq.slice(n.length + 1); const i = argv.indexOf(n); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : null; };
const [repo, url, outDir] = LIST ? [] : argv; const dkey = flag('--design') || 'cand'; const design = DESIGNS[dkey]; const label = flag('--label') || dkey; const NO_FRAMES = argv.includes('--no-frames');
const csv = (v) => (v ? v.split(',').map((s) => s.trim()).filter(Boolean) : null);
const wantW = (csv(flag('--widths')) || WIDTHS).map(Number); const wantS = csv(flag('--schemes')) || SCHEMES; const wantR = csv(flag('--routes')); const BUDGET = Number(flag('--planned-loads')) || 0;
const usage = (m) => { console.error(`${m}\nusage: node sweep-p6.cjs <repo> <base-url> <out-dir> --design fr|sd|ca|cand [--label L] [--routes a,b] [--widths a,b] [--schemes light,dark] [--no-frames] [--planned-loads N] | --list`); process.exit(2); };
if (!design) usage(`unknown design ${dkey}`);
if (!LIST && (!repo || !url || !outDir)) usage('a run needs <repo> <base-url> <out-dir>');
if (wantW.some((w) => !VH[w]) || wantS.some((s) => !SCHEMES.includes(s))) usage(`widths are ${WIDTHS.join(',')}; schemes are light,dark`);

// ---- the manifest and the instance table (no browser, no network) -----------------------------------------------------------------------------
function manifestOf() {
  const cands = [repo && path.join(repo, 'src', 'lib', 'site-design-coverage.ts'), process.env.AFLDB_SWEEP_MANIFEST, path.join(__dirname, '..', '..', '..', '..', '..', 'src', 'lib', 'site-design-coverage.ts')].filter(Boolean);
  const f = cands.find((c) => fs.existsSync(c)); if (!f) usage(`REFUSE: coverage manifest not found; looked at ${cands.join(', ')}`);
  const text = fs.readFileSync(f, 'utf8'); const a = text.indexOf('SITE_DESIGN_COVERAGE'); const b = text.indexOf('\n};', a);
  const out = []; for (const m of text.slice(a, b).matchAll(/^\s*'(\/[^']*)':\s*\[([^\]]*)\]/gm)) out.push({ key: m[1], designs: [...m[2].matchAll(/'([a-z-]+)'/g)].map((x) => x[1]) });
  if (out.length === 0) usage(`REFUSE: no routes parsed from ${f}`); return { file: f, entries: out };
}
function plan() {
  const man = manifestOf(); const routes = []; const notSwept = []; const problems = [];
  for (const e of man.entries) {
    const name = INSTANCE[e.key]; if (name === null) { notSwept.push({ key: e.key, reason: NOT_SWEPT[e.key] || 'no instance' }); continue; }
    if (name === undefined) { notSwept.push({ key: e.key, reason: 'no instance mapped in sweep-p6.cjs INSTANCE' }); continue; }
    const r = ROUTES.find((x) => x.name === name);
    if (!r) { notSwept.push({ key: e.key, reason: `instance ${name} is not in routes.cjs` }); continue; }
    if (r.expect !== 200 || r.noCapture || r.logging || isLoggingSearch(r.path)) { notSwept.push({ key: e.key, reason: `instance ${name} is not a plain 200 page (expect ${r.expect}, noCapture ${!!r.noCapture}, logging ${r.logging})` }); continue; }
    routes.push({ key: e.key, name, path: r.path, expect: r.expect, covered: design === 'classic' || e.designs.includes(design) });
  }
  for (const k of Object.keys(INSTANCE)) if (!man.entries.some((e) => e.key === k)) problems.push(`INSTANCE maps ${k}, which is not in the manifest`);
  let sel = routes; if (wantR) { sel = routes.filter((r) => wantR.includes(r.key) || wantR.includes(r.name)); const miss = wantR.filter((t) => !routes.some((r) => r.key === t || r.name === t)); if (miss.length) usage(`unknown --routes entries: ${miss.join(', ')}`); }
  return { manifestFile: man.file, manifestKeys: man.entries.length, routes: sel, all: routes, notSwept, problems };
}
const P = plan(); const PLANNED = P.routes.length * wantW.length * wantS.length;
const framesPlanned = NO_FRAMES ? 0 : P.routes.length * wantW.filter((w) => FRAME_W.includes(w)).length * wantS.length;
if (LIST) {
  console.log(`sweep-p6 --list: design=${design} label=${label} manifest=${path.relative(process.cwd(), P.manifestFile) || P.manifestFile} (${P.manifestKeys} keys)`);
  for (const r of P.routes) console.log(`${r.key.padEnd(34)} -> ${r.name.padEnd(32)} ${r.path.length > 90 ? `${r.path.slice(0, 87)}...` : r.path}${r.covered ? '' : '   [no design presentation: Classic inside the frame]'}`);
  for (const n of P.notSwept) console.log(`${n.key.padEnd(34)} -> NOT SWEPT: ${n.reason}`);
  for (const x of EXCLUDED) console.log(`EXCLUDED ${x}`); for (const p of P.problems) console.log(`PROBLEM ${p}`);
  console.log(`routes swept ${P.routes.length} of ${P.manifestKeys} manifest keys (${P.all.length} instanced); widths ${wantW.join(',')}; schemes ${wantS.join(',')}; planned page loads ${PLANNED}; planned frames ${framesPlanned} (widths ${FRAME_W.join(',')}); logging loads 0`);
  process.exit(P.problems.length || P.all.length + P.notSwept.length !== P.manifestKeys ? 1 : 0);
}
if (BUDGET > 0 && PLANNED > Math.floor(BUDGET * 1.1)) { console.error(`REFUSE: this run plans ${PLANNED} page loads against a budget of ${BUDGET}; the limit is +10%`); process.exit(3); }
if (BUDGET === 0) console.log(`WARNING: no page-load budget (--planned-loads / AFLDB_SWEEP_PLANNED_LOADS); this run plans ${PLANNED} loads and is unbudgeted`);

// ---- ph-probe.cjs's own LIB and cdpRead, read from its source (it has no module export and runs on require; it is not edited) -------------------
function loadPh() {
  const src = fs.readFileSync(path.join(__dirname, 'ph-probe.cjs'), 'utf8'); const a = src.indexOf('function LIB() {'); const b = src.indexOf('\n// ---- driver', a);
  const c = src.indexOf('// ---- CDP text area (R19-388-03): PORT BLOCK 1 begins'); const d = src.indexOf('// ---- PORT BLOCK 1 ends', c);
  if (a < 0 || b < 0 || c < 0 || d < 0) { const e = new Error('ph-probe.cjs layout changed: the LIB / PORT BLOCK 1 markers were not found (fail closed)'); e.fatal = true; throw e; }
  const { cdpRead } = new Function('J', 'cdps', 'R2', `${src.slice(c, d)}\nreturn { cdpRead };`)({ uaNodes: null }, new WeakMap(), R2);
  return { LIB_SRC: src.slice(a, b), cdpRead };
}

// ---- the sweep's own in-page library (stringified, evaluated once per page) -------------------------------------------------------------------
function SW() {
  const V = {}; const R2 = (n) => Math.round(n * 100) / 100; const vis = (e) => e.getClientRects().length > 0; const reg = (i) => document.querySelector(`[data-sw-region="${i}"]`);
  V.theme = () => document.documentElement.dataset.theme ?? null;
  V.design = () => { const r = document.querySelector('[data-site-design]'); return r ? r.getAttribute('data-site-design') : null; };
  V.hydrated = () => { for (const e of document.querySelectorAll('button, a[href], input, summary')) if (Object.keys(e).some((k) => k.startsWith('__reactProps$') || k.startsWith('__reactFiber$'))) return true; return false; };
  V.overflow = () => { const de = document.documentElement; const bd = document.body; return { htmlSW: de.scrollWidth, htmlCW: de.clientWidth, bodySW: bd.scrollWidth, bodyCW: bd.clientWidth, iw: window.innerWidth, pageH: de.scrollHeight }; };
  V.tagExtra = (start) => { const ok = ['', 'text', 'search', 'email', 'url', 'tel', 'password', 'number']; let n = start; const out = [];
    for (const e of document.querySelectorAll('input[placeholder]')) { if (e.hasAttribute('data-ph-i') || !ok.includes(e.getAttribute('type') || '') || !vis(e) || (e.getAttribute('placeholder') || '').trim() === '') continue; e.setAttribute('data-ph-i', String(n)); out.push({ i: n, where: 'other', name: e.name, placeholder: e.getAttribute('placeholder') }); n += 1; }
    return out; };
  V.openAll = () => { let n = 0; document.querySelectorAll('details').forEach((d) => { if (!d.open) { d.open = true; n += 1; } }); return n; };
  V.regions = () => { document.querySelectorAll('[data-sw-region]').forEach((e) => e.removeAttribute('data-sw-region')); const set = new Set(document.querySelectorAll('[data-ds-scroll]'));
    for (const t of document.querySelectorAll('table')) for (let a = t.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) { const ox = getComputedStyle(a).overflowX; if (['auto', 'scroll', 'hidden', 'clip'].includes(ox)) { set.add(a); break; } }
    const all = [...set]; const keep = all.filter((a) => !all.some((b) => b !== a && a.contains(b))); keep.forEach((e, i) => e.setAttribute('data-sw-region', String(i)));
    return keep.map((e, i) => ({ i, table: ((e.closest('[data-ds-table]') || e.querySelector('[data-ds-table]') || { getAttribute: () => '' }).getAttribute('data-ds-table')) || '', ds: e.hasAttribute('data-ds-scroll'), ox: getComputedStyle(e).overflowX, sw: e.scrollWidth, cw: e.clientWidth, rows: e.querySelectorAll('tbody tr').length, focusable: e.tabIndex >= 0, named: !!(e.getAttribute('aria-label') || e.getAttribute('aria-labelledby')) })); };
  V.setScroll = (i, x) => { const e = reg(i); e.scrollLeft = x; return e.scrollLeft; };
  // port of identityRead (tests/admin-nav/site-design-capture-p6-tables.ts:307): the row header (th[scope=row]) else the first cell of the first body row, against its scroll region
  V.ident = (i) => { const el = reg(i); const row = el.querySelector('tbody tr'); const cell = row ? (Array.from(row.cells).find((c) => c.tagName === 'TH' && c.getAttribute('scope') === 'row') || row.cells[0] || null) : null; if (!row || !cell) return { found: false };
    window.scrollTo({ top: Math.max(0, window.scrollY + row.getBoundingClientRect().top - window.innerHeight / 2), behavior: 'instant' }); const box = el.getBoundingClientRect(); const left = box.left + el.clientLeft; const right = left + el.clientWidth; const r = cell.getBoundingClientRect();
    const hit = document.elementFromPoint((Math.max(r.left, left) + Math.min(r.right, right)) / 2, r.top + Math.min(r.height / 2, 12));
    return { found: true, wholly: r.left >= left - 0.5 && r.right <= right + 0.5, hitInside: hit !== null && cell.contains(hit), sticky: getComputedStyle(cell).position === 'sticky', cellW: R2(r.width), regionW: R2(el.clientWidth), cellL: R2(r.left), regionL: R2(left), regionR: R2(right), text: (cell.textContent || '').trim().slice(0, 30) }; };
  V.focusClear = () => { document.querySelectorAll('[data-sw-stop]').forEach((e) => e.removeAttribute('data-sw-stop')); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); window.scrollTo(0, 0); return true; };
  V.focusRead = (k) => { const a = document.activeElement; if (!a || a === document.body || a === document.documentElement) return { body: true }; const seen = a.hasAttribute('data-sw-stop'); if (!seen) a.setAttribute('data-sw-stop', String(k));
    const cs = getComputedStyle(a); const r = a.getBoundingClientRect(); const label = (a.getAttribute('aria-label') || a.textContent || a.value || a.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 30);
    return { body: false, seen, tag: a.tagName.toLowerCase(), id: a.id || '', cls: String(a.className || '').slice(0, 40), label, href: (a.getAttribute('href') || '').slice(0, 30), outlineOk: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, shadowOk: cs.boxShadow !== 'none', outline: `${cs.outlineStyle} ${cs.outlineWidth}`, shadow: cs.boxShadow.slice(0, 40), rendered: r.width > 0 && r.height > 0, inView: r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth }; };
  return V;
}

// ---- probes (Node side) -------------------------------------------------------------------------------------------------------------------------
const ph = (page, n, ...a) => page.evaluate(([name, args]) => window.__ph[name](...args), [n, a]);
const sw = (page, n, ...a) => page.evaluate(([name, args]) => window.__sw[name](...args), [n, a]);
const verdictOf = (rows) => (rows.some((r) => r.verdict === 'FAIL') ? 'FAIL' : rows.some((r) => r.verdict === 'PASS') ? 'PASS' : 'NA');
const guard = async (fn) => { try { return await fn(); } catch (e) { if (e && e.fatal) throw e; return { verdict: 'FAIL', reasons: [`probe-error: ${String(e && e.message ? e.message : e).split('\n')[0].slice(0, 160)}`] }; } };

async function overflowStep(page) {
  const m = await sw(page, 'overflow'); const over = m.htmlSW > m.htmlCW + 0.5 || m.bodySW > m.bodyCW + 0.5; const o = { verdict: over ? 'FAIL' : 'PASS', reasons: over ? [`scrollWidth ${m.htmlSW}/${m.htmlCW} (html), ${m.bodySW}/${m.bodyCW} (body)`] : [], ...m };
  if (over) { const p = await page.evaluate(probeInPage); const d = (x) => `${x.tag}[${x.ds.join(' ')}] .${x.cls.split(' ')[0]} w=${x.w} right=${x.right}`; o.escapeCount = p.escapeCount; o.offenders = p.top.slice(0, 3).map((t) => ({ el: d(t.el), chain: t.chain.slice(0, 3).map(d) })); o.contentOverflow = p.contentTop.slice(0, 2).map((t) => ({ el: d(t.el), scrollWidth: t.scrollWidth, clientWidth: t.clientWidth })); }
  return o;
}
async function frameStep(page, file) {
  const o = { verdict: 'PASS', reasons: [], file: null, tries: 0, midType: false };
  await ph(page, 'blur'); await page.mouse.move(1, 1); await ph(page, 'top'); const tags = await ph(page, 'tag'); await sw(page, 'tagExtra', tags.length); const cfg = (await ph(page, 'cfg')).list;
  const anim = [];
  for (const a of await ph(page, 'animated', cfg)) if (await ph(page, 'shown', a.i)) anim.push({ i: a.i, list: a.list, after: null });
  for (let k = 1; k <= TW_TRIES; k++) {
    o.tries = k; if (anim.length) { const r = await ph(page, 'settle', anim, TW_STABLE_MS, TW_TIMEOUT_MS); o.midType = !r.ok; }
    o.pageH = (await sw(page, 'overflow')).pageH; const buf = await page.screenshot({ fullPage: true, animations: 'disabled', caret: 'hide' });
    if (anim.length && !o.midType && (await ph(page, 'mutCount')) > 0) { o.midType = true; if (k < TW_TRIES) continue; }
    fs.mkdirSync(path.join(outDir, 'images'), { recursive: true }); fs.writeFileSync(path.join(outDir, 'images', file), buf); o.file = file; break;
  }
  if (o.pageH > TALL_PX) o.reasons.push(`note: page ${o.pageH} px tall, the frame may be cut at the browser's 16384 px limit`);
  if (o.midType) o.reasons.push('note: an animated placeholder was not at a complete string when the frame was taken (the placeholder probe judges that separately)');
  if (!o.file) { o.verdict = 'FAIL'; o.reasons.push('no frame written'); } return o;
}
async function focusStep(page) {
  const o = { verdict: 'PASS', reasons: [], count: 0, capped: false, ended: null, lostAt: null, stops: [] }; const st = []; await sw(page, 'focusClear');
  for (let k = 0; k < FOCUS_CAP; k++) {
    await page.keyboard.press('Tab'); await page.waitForTimeout(40); let s = await sw(page, 'focusRead', st.length);
    if (s.body) { if (st.length === 0) { o.ended = 'nothing-focusable'; break; }
      await page.keyboard.press('Tab'); await page.waitForTimeout(40); const s2 = await sw(page, 'focusRead', st.length); if (s2.body || s2.seen) { o.ended = 'end-of-page'; break; } o.lostAt = st.length; s = s2; } else if (s.seen) { o.ended = 'wrapped'; break; }
    st.push(s);
  }
  if (!o.ended) { o.ended = 'cap'; o.capped = true; } o.count = st.length;
  o.stops = st.map((s) => [s.tag, s.id || s.label, s.outlineOk ? 'o' : s.shadowOk ? 's' : '-']); await sw(page, 'focusClear');
  const first = st[0]; const bad = st.filter((s) => !s.outlineOk && !s.shadowOk); const zero = st.filter((s) => !s.rendered);
  if (!first) o.reasons.push('no focusable element reached by Tab');
  else { if (!(first.tag === 'a' && /^#/.test(first.href) && /skip/i.test(`${first.label} ${first.cls} ${first.id} ${first.href}`))) o.reasons.push(`first stop is not the skip link (${first.tag} "${first.label}" ${first.href})`); else if (!first.inView || !first.rendered) o.reasons.push('skip link focused but not on screen');
    if (bad.length) o.reasons.push(`${bad.length} of ${st.length} stops with no outline or box-shadow: ${bad.slice(0, 4).map((s) => `${s.tag}"${s.label || s.id}"`).join(', ')}`);
    if (zero.length) o.reasons.push(`${zero.length} stops on a zero-size element: ${zero.slice(0, 3).map((s) => `${s.tag}"${s.label || s.id}"`).join(', ')}`);
    if (o.lostAt !== null) o.reasons.push(`focus dropped to <body> after stop ${o.lostAt} and came back to a new element`); }
  if (o.reasons.some((r) => !r.startsWith('note'))) o.verdict = 'FAIL'; return o;
}
async function measureField(page, t, shown) {
  const f = { i: t.i, where: t.where, name: t.name || '', verdict: 'FAIL', reasons: [] }; if (!shown) { f.reasons.push('field-not-painted (closed <details> ancestor or checkVisibility false)'); return f; }
  try {
    const m = await ph(page, 'measureAttr', t.i); const c = await cdpRead(page, t.i); const ta = Number.isFinite(c.textArea) ? c.textArea : null;
    Object.assign(f, { text: (m.text || '').slice(0, 60), textWidth: m.textWidth, textArea: ta, margin: ta !== null ? R2(ta - m.textWidth) : null, fontPx: m.fontPx, cancelInLayout: c.cancelInLayout });
    if (m.transparent) { f.verdict = 'NA'; f.reasons.push('transparent placeholder'); return f; }
    if (!m.text) f.reasons.push('placeholder-empty'); if (ta === null) f.reasons.push('text-area-unreadable'); else if (!(f.margin >= 4)) f.reasons.push(`clearance ${f.margin}px < 4`); if (!(m.fontPx >= 12)) f.reasons.push(`font ${m.fontPx}px < 12`);
    f.verdict = f.reasons.length ? 'FAIL' : 'PASS';
  } catch (e) { if (e.fatal) throw e; f.reasons.push(`error: ${String(e.message).split('\n')[0].slice(0, 100)}`); } return f;
}
async function phStep(page) {
  const o = { verdict: 'NA', reasons: [], fields: [], opened: 0, tries: 0 }; await ph(page, 'top'); o.opened = await ph(page, 'openDetails'); if (o.opened) await page.waitForTimeout(250);
  const tags = await ph(page, 'tag'); const all = [...tags, ...(await sw(page, 'tagExtra', tags.length))]; if (all.length === 0) { o.reasons.push('no visible field with a placeholder'); return o; }
  const cfg = (await ph(page, 'cfg')).list; const shown = {}; for (const t of all) shown[t.i] = await ph(page, 'shown', t.i);
  const anim = []; for (const a of await ph(page, 'animated', cfg)) if (shown[a.i]) anim.push({ i: a.i, list: a.list, after: null }); const isAnim = (i) => anim.some((a) => a.i === i); let why = null; let rows = [];
  for (let k = 1; k <= TW_TRIES; k++) {
    o.tries = k; why = null; await ph(page, 'blur'); await page.mouse.move(1, 1);
    if (anim.length) { const r = await ph(page, 'settle', anim, TW_STABLE_MS, TW_TIMEOUT_MS); if (!r.ok) { why = 'typewriter-not-complete'; break; } }
    rows = []; for (const t of all) rows.push(await measureField(page, t, shown[t.i]));
    if (anim.length && (await ph(page, 'mutCount')) > 0) { why = 'typewriter-interrupted'; continue; } break;
  }
  if (why) { rows = []; for (const t of all) { if (isAnim(t.i)) rows.push({ i: t.i, where: t.where, name: t.name || '', verdict: 'FAIL', reasons: [why] }); else rows.push(await measureField(page, t, shown[t.i])); } }
  o.fields = rows.map((f) => ({ ...f, animated: isAnim(f.i) })); o.verdict = verdictOf(o.fields); for (const f of o.fields.filter((x) => x.verdict === 'FAIL')) o.reasons.push(`${f.where}${f.i}: ${f.reasons.join('; ')}`); return o;
}
async function pinStep(page) {
  const o = { verdict: 'NA', reasons: [], regions: [], notes: [], opened: await sw(page, 'openAll') }; await page.waitForTimeout(150); const rows = [];
  for (const g of await sw(page, 'regions')) {
    const r = { i: g.i, table: g.table, ds: g.ds, ox: g.ox, scrollWidth: g.sw, clientWidth: g.cw, rows: g.rows, focusable: g.focusable, named: g.named }; o.regions.push(r);
    if (g.sw <= g.cw + 0.5) { r.verdict = 'fits'; continue; }
    if (g.ox === 'hidden' || g.ox === 'clip') { r.verdict = 'FAIL'; r.reasons = [`overflow-x ${g.ox} clips ${g.sw} px into ${g.cw} px (not scrollable)`]; rows.push(r); continue; }
    if (g.rows === 0) { r.verdict = 'NA'; r.reasons = ['overflowing region with no body row']; o.notes.push(`region ${g.i} ${g.table || ''}: ${r.reasons[0]}`); continue; }
    const max = g.sw - g.cw; r.stops = []; r.reasons = [];
    for (const [stop, x] of [['start', 0], ['mid', Math.round(max / 2)], ['max', max]]) {
      await sw(page, 'setScroll', g.i, x); await page.waitForTimeout(100); const id = await sw(page, 'ident', g.i); r.stops.push({ stop, scrollLeft: x, ...id });
      if (!(id.found && id.wholly && id.hitInside)) r.reasons.push(`${stop}: ${id.found ? `identity "${id.text}" ${id.wholly ? '' : `not whole (cell ${id.cellL}..${R2(id.cellL + id.cellW)} in region ${id.regionL}..${id.regionR}${id.cellW > id.regionW + 0.5 ? ', over-wide' : ''})`}${id.hitInside ? '' : ' not hit-testable'}` : 'no identity cell read'}`);
    }
    await sw(page, 'setScroll', g.i, 0); r.verdict = r.reasons.length ? 'FAIL' : 'PASS'; rows.push(r);
  }
  o.verdict = rows.some((r) => r.verdict === 'FAIL') ? 'FAIL' : o.regions.some((r) => r.verdict === 'fits' || r.verdict === 'PASS') ? 'PASS' : 'NA'; if (!o.regions.length) o.reasons.push('no scroll region or table'); for (const r of rows.filter((x) => x.verdict === 'FAIL')) o.reasons.push(`region ${r.i} ${r.table || ''}: ${r.reasons.join('; ')}`); return o;
}
function hydrationOf(errs, hydrated) {
  const codes = new Set(); for (const e of errs) for (const m of e.text.matchAll(/(?:react\.dev\/errors\/|Minified React error #)(\d+)/g)) codes.add(m[1]);
  const o = { verdict: 'PASS', reasons: [], hydrated, errors: errs.length, reactCodes: [...codes], target418_423_425: ['418', '423', '425'].filter((c) => codes.has(c)), messages: errs.slice(0, 3) };
  if (errs.length) o.reasons.push(`${errs.length} console error or pageerror${codes.size ? ` (React ${[...codes].map((c) => `#${c}`).join(' ')})` : ''}: ${errs[0].text.slice(0, 120)}`); if (!hydrated) o.reasons.push('hydration-unverified: no React-hydrated element within 10 s');
  if (o.reasons.length) o.verdict = 'FAIL'; return o;
}

// ---- one load ------------------------------------------------------------------------------------------------------------------------------------
let LIB_SRC; let cdpRead; let chromium; let env; let target;
try { ({ LIB_SRC, cdpRead } = loadPh()); ({ chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test')); env = readEnv(path.join(repo, '.env'));
  target = makeTarget({ cls: 'loopback', base: url, build: design === 'classic' ? 'cand' : dkey, tool: 'sweep-p6', telemetryDir: process.env.AFLDB_P5_TELEMETRY_DIR }); } catch (e) { console.error(`FATAL setup: ${String(e && e.message ? e.message : e).split('\n')[0].slice(0, 300)}`); process.exit(3); }
async function loadOne(browser, rt, w, scheme) {
  const vp = { width: w, height: VH[w] }; const b0 = target.report().beacons; const ctx = await target.newContext(browser, { viewport: vp, deviceScaleFactor: 1 });
  await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url }, { name: 'afldb_consent', value: 'declined', url }]); await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* storage unavailable */ } }, scheme);
  const page = await ctx.newPage(); page.setDefaultTimeout(30000); const errs = []; let cur = 'load'; let hydrated = false;
  page.on('console', (m) => { if (m.type() === 'error') errs.push({ phase: cur, text: m.text().slice(0, 300) }); }); page.on('pageerror', (e) => errs.push({ phase: cur, text: `pageerror: ${String(e && e.message ? e.message : e).slice(0, 280)}` }));
  const R = { route: rt.key, name: rt.name, path: rt.path, width: w, scheme, viewport: vp }; const lost = (m) => ({ verdict: 'FAIL', reasons: [`not run: ${m}`] });
  try {
    const resp = await gotoSettled(page, url + rt.path); R.status = resp ? resp.status() : null; await page.evaluate(`(() => { window.__ph = (${LIB_SRC})(); window.__sw = (${SW.toString()})(); return true; })()`);
    hydrated = await page.waitForFunction(() => window.__sw.hydrated(), null, { timeout: 10000 }).then(() => true, () => false); await page.evaluate(() => document.fonts.ready.then(() => true)); await page.waitForTimeout(500);
    R.theme = await sw(page, 'theme'); R.siteDesign = await sw(page, 'design'); R.overflow = await guard(() => overflowStep(page));
    R.frame = !NO_FRAMES && FRAME_W.includes(w) ? await guard(() => frameStep(page, `sweep__${design}__${rt.name}__${w}__${scheme}.png`)) : { verdict: 'NA', reasons: ['no frame at this width'] };
    cur = 'focus'; R.focus = await guard(() => focusStep(page)); cur = 'placeholder'; R.placeholder = await guard(() => phStep(page)); cur = 'pinned'; R.pinned = await guard(() => pinStep(page));
  } catch (e) { if (e.fatal) throw e; R.loadError = String(e && e.message ? e.message : e).split('\n')[0].slice(0, 200); errs.push({ phase: cur, text: `load error: ${R.loadError}` }); }
  finally { R.beacons = target.report().beacons - b0; await ctx.close().catch(() => undefined); }
  for (const k of ['overflow', 'frame', 'focus', 'placeholder', 'pinned']) if (!R[k]) R[k] = lost(R.loadError || 'earlier step failed');
  R.hydration = hydrationOf(errs, hydrated); const lr = [];
  if (R.status !== rt.expect) lr.push(`status ${R.status} (expected ${rt.expect})`); if (R.theme !== scheme) lr.push(`stored theme ${scheme} not applied (data-theme ${R.theme})`);
  if ((R.siteDesign || 'classic') !== design) lr.push(`serves design ${R.siteDesign || 'classic'}, expected ${design}`); if (R.loadError) lr.push(`load error: ${R.loadError}`);
  R.load = { verdict: lr.length ? 'FAIL' : 'PASS', reasons: lr }; return R;
}

// ---- main ----------------------------------------------------------------------------------------------------------------------------------------
const PROBES = ['load', 'overflow', 'frame', 'focus', 'placeholder', 'pinned', 'hydration']; const V1 = (v) => (v === 'PASS' ? 'P' : v === 'FAIL' ? 'F' : '-');
const S = { tool: 'sweep-p6', design, label, startedAt: new Date().toISOString(), widths: wantW, schemes: wantS, frameWidths: FRAME_W, plannedLoads: PLANNED, plannedFrames: framesPlanned, budget: BUDGET, manifestKeys: P.manifestKeys, instances: P.routes, notSwept: P.notSwept, excluded: EXCLUDED, results: [] };
const lineOf = (R) => `${PROBES.every((p) => R[p].verdict !== 'FAIL') ? 'PASS' : 'FAIL'} ${design} ${R.name} ${R.width} ${R.scheme} st=${R.status} ${PROBES.map((p) => `${p.slice(0, 3)}=${V1(R[p].verdict)}`).join(' ')} stops=${R.focus.count ?? '-'}${R.focus.capped ? '+' : ''} fields=${(R.placeholder.fields || []).length} regions=${(R.pinned.regions || []).length}(${(R.pinned.regions || []).filter((r) => r.verdict === 'fits').length} fit) beacons=${R.beacons}${R.frame.file ? ` frame=${R.frame.file}` : ''}`;
function finish(fatal) {
  S.fatal = fatal; S.telemetry = target.report(); S.loads = S.results.length; S.totals = {}; S.fails = [];
  for (const p of PROBES) S.totals[p] = { pass: S.results.filter((r) => r[p].verdict === 'PASS').length, fail: S.results.filter((r) => r[p].verdict === 'FAIL').length, na: S.results.filter((r) => r[p].verdict === 'NA').length };
  for (const r of S.results) for (const p of PROBES) if (r[p].verdict === 'FAIL') S.fails.push({ route: r.name, width: r.width, scheme: r.scheme, probe: p, reasons: r[p].reasons });
  S.pinNotes = S.results.flatMap((r) => (r.pinned.notes || []).map((n) => `${r.name} ${r.width} ${r.scheme}: ${n}`)); S.finishedAt = new Date().toISOString();
  fs.writeFileSync(path.join(outDir, `sweep-${label}.json`), JSON.stringify(S, null, 1));
  const t = S.telemetry; const txt = [`sweep-p6 ${design} (${label}) ${S.startedAt} -> ${S.finishedAt}`, `routes ${P.routes.length}/${P.manifestKeys} manifest keys; widths ${wantW.join(',')}; schemes ${wantS.join(',')}; loads ${S.loads}/${PLANNED}; frames ${S.results.filter((r) => r.frame.file).length}/${framesPlanned}`,
    ...P.notSwept.map((n) => `NOT SWEPT ${n.key}: ${n.reason}`), ...EXCLUDED.map((x) => `EXCLUDED ${x}`), ...S.results.map(lineOf), `TOTALS ${PROBES.map((p) => `${p} P${S.totals[p].pass}/F${S.totals[p].fail}/NA${S.totals[p].na}`).join('  ')}`,
    `TELEMETRY logging=${t.logging} autocomplete=${t.autocomplete} rscPrefetch=${t.rscPrefetch} beacons=${t.beacons} blocked=${t.blocked.length} refused=${t.refused.length} aborts=${t.aborts.length}`,
    ...S.pinNotes.slice(0, 40).map((n) => `NOTE ${n}`), `FAILS ${S.fails.length}`, ...S.fails.map((f) => `FAIL ${design} ${f.route} ${f.width} ${f.scheme} ${f.probe}: ${f.reasons.join(' | ').slice(0, 400)}`), ...(fatal ? [`FATAL ${fatal}`] : [])];
  fs.writeFileSync(path.join(outDir, `sweep-${label}.txt`), `${txt.join('\n')}\n`); return txt;
}
(async () => {
  fs.mkdirSync(outDir, { recursive: true }); const browser = await chromium.launch(); let fatal = null; console.log(`sweep-p6 ${design}: ${P.routes.length} routes x ${wantW.length} widths x ${wantS.length} schemes = ${PLANNED} loads, ${framesPlanned} frames`);
  try {
    for (const rt of P.routes) {
      for (const w of wantW) for (const scheme of wantS) { if (!browser.isConnected()) { const e = new Error('the browser disconnected'); e.fatal = true; throw e; } const R = await loadOne(browser, rt, w, scheme); S.results.push(R); console.log(lineOf(R)); }
      finish(null);
    }
  } catch (e) { fatal = String(e && e.message ? e.message : e).slice(0, 300); console.error(`FATAL ${fatal}`); }
  await browser.close().catch(() => undefined); const txt = finish(fatal); console.log(txt.filter((l) => /^(TOTALS|TELEMETRY|FAILS|FATAL)/.test(l)).join('\n'));
  process.exit(fatal ? 3 : 0);
})().catch((e) => { console.error('FAILED', e && e.stack); process.exit(3); });
