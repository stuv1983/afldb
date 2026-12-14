// deploy | N5s bound and state frame capture script for F-M7-01 images
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P5 N5s (14 Dec 2026, brief 138; owner decision 15.13j "inspect actual screenshots alongside automated measurements"): IMAGES for the F-M7-01 fields. This pass re-measures nothing new.
// It REUSES ph-probe.cjs (same directory): the in-page LIB, cdpRead and pixelCheck are cut out of its source text between the PORT BLOCK markers and evaluated here, so the readings are the probe's own.
// Parts (--parts bounds,states,f481):
//   bounds  the bound+1 widths at rest, the widest configured string pinned (focus stops the typewriter; the attribute is set and read back), twice per load: served CSS (AFTER) and with the F-M7-01 rule deleted
//           through the CSSOM (BEFORE; Y'' CSS minus that rule equals Y' CSS for these fields, 15.13l/15.13m). Per image: margin = textArea - textWidth, inkClear, verdict (pixelCheck).
//   states  at 360 and 390 on served CSS: empty at rest, focused empty, typed (longest configured string by key presses, End; plus a hover frame on the clear button), cleared by a pointer click on the button,
//           typed again, Escape with text. Per frame the button's box and computed opacity, document.activeElement, value and placeholder state.
//   f481    the FR /search page field (not affected) at 481, served, at rest.
// Every frame = an element crop of the field with 24 px of context (__crop) plus a full-viewport frame (__vp). Non-logging loads only (isLoggingSearch refuses any /search?q=); autocomplete reads from typing are ledgered by the kit target.
// Usage: node n5s-frames.cjs <repo-with-playwright> <base-url> <out-dir> --design stats-desk|footy-record|club-archive --build sd|fr|ca --shots <dir> [--parts bounds,states,f481]
//        AFLDB_P5_TELEMETRY_DIR is required. Output: <out-dir>/n5s-<build>.json and the images under --shots. No secret, cookie, DSN or HTML body is written.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { makeTarget, readEnv, betaCookie, gotoSettled, isLoggingSearch } = require('./lib-telemetry.cjs');

// ---- the probe's own in-page library and CDP / pixel functions, cut out of ph-probe.cjs --------------------------------------------------------------
const SRC = fs.readFileSync(path.join(__dirname, 'ph-probe.cjs'), 'utf8');
const libM = /function LIB\(\) \{[\s\S]*?\n  return V;\n\}/.exec(SRC);
const b0 = SRC.indexOf('// ---- CDP text area (R19-388-03): PORT BLOCK 1 begins'); const b1 = SRC.indexOf('// ---- PORT BLOCK 2 ends');
if (!libM || b0 < 0 || b1 < 0) { console.error('REFUSE: ph-probe.cjs markers not found'); process.exit(2); }
const LIB = new Function(`${libM[0]}\nreturn LIB;`)();
const BLOCK = SRC.slice(SRC.indexOf('\n', b0) + 1, b1);

const argv = process.argv.slice(2);
const [repo, url, outDir] = argv;
const flag = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const design = flag('--design'); const build = flag('--build'); const shotsDir = flag('--shots'); const PARTS = (flag('--parts') || 'bounds,states,f481').split(',');
const TOKEN = { 'stats-desk': 'ds-stats-desk', 'footy-record': 'ds-footy-record', 'club-archive': 'ds-club-archive' };
const PLAN = {
  'stats-desk': { bounds: [500, 501, 600, 601], fields: [{ route: '/search', where: 'page' }], f481: false },
  'club-archive': { bounds: [549, 550, 680, 681], fields: [{ route: '/search', where: 'page' }], f481: false },
  'footy-record': { bounds: [760, 761], fields: [{ route: '/search', where: 'header' }, { route: '/players', where: 'header' }], f481: true } };
if (!repo || !url || !outDir || !shotsDir || !build || !PLAN[design]) { console.error('usage: node n5s-frames.cjs <repo> <base-url> <out-dir> --design <d> --build sd|fr|ca --shots <dir> [--parts bounds,states,f481]'); process.exit(2); }
const SCHEMES = ['light', 'dark']; const INK_THR = 40; const DSF = 1; const R2 = (n) => Math.round(n * 100) / 100;
const vpFor = (w) => (w === 390 ? { width: 390, height: 844 } : { width: w, height: w <= 480 ? 780 : 900 });
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
const env = readEnv(path.join(repo, '.env'));
const target = makeTarget({ cls: 'loopback', base: url, build, tool: 'n5s-frames', telemetryDir: process.env.AFLDB_P5_TELEMETRY_DIR });
let browser; let dec; let port; const J = { design, build, startedAt: new Date().toISOString(), dsf: DSF, inkThreshold: INK_THR, records: [], notes: [], uaNodes: null, parts: PARTS };
const images = []; const cdps = new WeakMap();
const safeName = (name) => String(name).replace(/\+/g, 'plus').replace(/[^A-Za-z0-9_.\-]+/g, '-');
const save = (name, buf) => { fs.mkdirSync(shotsDir, { recursive: true }); const f = `${safeName(name)}.png`; fs.writeFileSync(path.join(shotsDir, f), buf); images.push(f); return f; };
const call = (page, name, ...args) => page.evaluate(([n, a]) => window.__ph[n](...a), [name, args]);
const sleep = (page, ms) => page.waitForTimeout(ms);
const setCss = (page, id, text) => page.evaluate(([i, t]) => { let s = document.getElementById(i); if (!s) { s = document.createElement('style'); s.id = i; document.head.appendChild(s); } s.textContent = t; return document.styleSheets.length; }, [id, text]);
const widestOf = (rows) => rows.slice().sort((a, b) => b[1] - a[1])[0];
const routeTag = (r) => r.replace(/[^A-Za-z0-9]+/g, '_');

async function mkCtx(vp, scheme) {
  const ctx = await target.newContext(browser, { viewport: vp, deviceScaleFactor: DSF });
  await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url }, { name: 'afldb_consent', value: 'declined', url }]);
  await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* storage unavailable */ } }, scheme);
  return ctx;
}
async function open(route, vp, scheme, fn) {
  if (isLoggingSearch(route)) throw new Error(`REFUSE: logging URL ${route.slice(0, 60)}`);
  const ctx = await mkCtx(vp, scheme); const page = await ctx.newPage();
  try {
    const resp = await gotoSettled(page, url + route); await sleep(page, 300);
    await page.evaluate(`(() => { window.__ph = (${LIB.toString()})(); return true; })()`);
    const theme = await call(page, 'theme'); return await fn({ page, status: resp ? resp.status() : null, theme, themeOk: theme === scheme, vp });
  } finally { await ctx.close(); }
}
// in-page helpers (this script's own): the F-M7-01 rule, counted and deleted through the CSSOM; the active element
const ruleCount = (token) => { let n = 0; const walk = (list) => { for (const r of Array.from(list)) { if (r.selectorText !== undefined) { if (r.selectorText.includes('-webkit-search-cancel-button') && r.selectorText.includes(':placeholder-shown') && r.selectorText.includes(token)) n += 1; } else if (r.cssRules) walk(r.cssRules); } };
  for (const s of Array.from(document.styleSheets)) { try { walk(s.cssRules); } catch { /* cross-origin sheet */ } } return n; };
const dropRule = (token) => { const removed = []; let skipped = 0; const walk = (owner) => { const list = owner.cssRules; for (let k = list.length - 1; k >= 0; k--) { const r = list[k];
    if (r.selectorText !== undefined) { if (r.selectorText.includes('-webkit-search-cancel-button') && r.selectorText.includes(':placeholder-shown') && r.selectorText.includes(token)) { removed.push(r.selectorText.slice(0, 160)); owner.deleteRule(k); } } else if (r.cssRules) walk(r); } };
  for (const s of Array.from(document.styleSheets)) { try { walk(s); } catch { skipped += 1; } } return { removed, skipped }; };
const activeInfo = () => { const a = document.activeElement; return a ? { tag: a.tagName, name: a.getAttribute('name'), type: a.getAttribute('type'), ph: a.getAttribute('data-ph-i'), isBody: a === document.body } : null; };

// ---- frames: an element crop with 24 px of context and a full-viewport frame -------------------------------------------------------------------------
async function frames(page, i, name, vp) {
  await call(page, 'top'); await sleep(page, 80); const rc = await call(page, 'rect', i, 24);
  const crop = save(`${name}__crop`, await page.screenshot({ fullPage: true, clip: { x: rc.x, y: rc.y, width: rc.w, height: rc.h }, animations: 'disabled', caret: 'hide' }));
  const vpf = save(`${name}__vp`, await page.screenshot({ animations: 'disabled', caret: 'hide' }));
  return { crop, vp: vpf, fieldInViewport: rc.vt >= 0 && rc.vl >= 0 && rc.vt <= vp.height, fieldViewportTop: R2(rc.vt) };
}
const btn = (c) => { const cc = c.cancel && c.cancel.leftVp !== undefined ? c.cancel : null; return cc ? { boxW: cc.boxW, boxH: cc.boxH, leftVp: cc.leftVp, rightVp: cc.rightVp, topVp: cc.topVp, bottomVp: cc.bottomVp, opacity: cc.computed.opacity, display: cc.computed.display, visibility: cc.computed.visibility, pointerEvents: cc.computed['pointer-events'] } : null; };
const centre = (b) => (b ? { x: R2((b.leftVp + b.rightVp) / 2), y: R2((b.topVp + b.bottomVp) / 2) } : null);
const showsButton = (c) => { const b = btn(c); return !!b && c.cancelInLayout && b.visibility !== 'hidden' && parseFloat(b.opacity || '1') > 0; };

// ---- 1 and 3: at rest, widest string pinned, served (AFTER) and rule deleted (BEFORE) --------------------------------------------------------------
async function restLoad(kind, route, where, w, scheme, variants) {
  await open(route, vpFor(w), scheme, async ({ page, status, theme, themeOk, vp }) => {
    const tags = await call(page, 'tag'); const t = tags.find((x) => x.where === where);
    if (!t) { J.notes.push(`${kind} ${route} ${w} ${scheme}: no ${where} field (fields: ${tags.map((x) => x.where).join(',')})`); console.log(`NO FIELD ${kind} ${route} ${w} ${scheme}`); return; }
    const cfg = (await call(page, 'cfg')).list; await call(page, 'blur'); const st = await call(page, 'strings', t.i, cfg); const wide = widestOf(st.rows); const half = Math.max(6, 0.6 * ((st.ph && st.ph.fontSize) || 12));
    await call(page, 'pin', t.i, wide[0]); await sleep(page, 450); const rules0 = await page.evaluate(ruleCount, TOKEN[design]);
    for (const variant of variants) {
      let drop = null; if (variant === 'before') { drop = await page.evaluate(dropRule, TOKEN[design]); await sleep(page, 300); }
      const rulesNow = await page.evaluate(ruleCount, TOKEN[design]); let pin = (await call(page, 'attr', t.i)) === wide[0]; let repinned = false;
      if (!pin) { await call(page, 'pin', t.i, wide[0]); await sleep(page, 350); pin = (await call(page, 'attr', t.i)) === wide[0]; repinned = true; }
      const c = await port.cdpRead(page, t.i); const px = st.transparent ? { verdict: 'NA-transparent' } : await port.pixelCheck(page, t.i, c, '', false, half);
      const nm = `${kind}__${build}__${routeTag(route)}__${where}__${w}__${scheme}__${variant}`; const fr = await frames(page, t.i, nm, vp);
      const rec = { kind, design, build, route, where, width: w, scheme, variant, status, theme, themeOk, viewport: vp, widest: { text: wide[0], textWidth: wide[1] }, transparent: st.transparent, pinSurvives: pin, repinned, ruleCountLoad: rules0, ruleCountNow: rulesNow, ruleDropped: drop,
        contentW: c.contentW, innerW: c.innerW, phW: c.phW, textArea: c.textArea, phInnerDiffFlag: c.phInnerDiffFlag, cancelInLayout: c.cancelInLayout, cancelBox: btn(c), margin: Number.isFinite(c.textArea) ? R2(c.textArea - wide[1]) : null,
        inkClear: px.inkClear === undefined ? null : px.inkClear, extentDiff: px.extentDiff === undefined ? null : px.extentDiff, inkExtent: px.served ? px.served.inkExtent : null, inkExtentRef: px.ref ? px.ref.inkExtent : null, verdict: px.verdict, ...fr };
      J.records.push(rec); console.log(`${kind} ${build} ${route} ${where} ${w} ${scheme} ${variant}: margin=${rec.margin} inkClear=${rec.inkClear} verdict=${rec.verdict} cancelInLayout=${rec.cancelInLayout} rules=${rulesNow}${drop ? ` dropped=${drop.removed.length}` : ''}`);
    }
  });
}

// ---- 2: states at 360 and 390 on served CSS ------------------------------------------------------------------------------------------------------------
async function stateLoad(route, where, w, scheme) {
  await open(route, vpFor(w), scheme, async ({ page, status, theme, themeOk, vp }) => {
    const tags = await call(page, 'tag'); const t = tags.find((x) => x.where === where);
    if (!t) { J.notes.push(`states ${route} ${w} ${scheme}: no ${where} field`); console.log(`NO FIELD states ${route} ${w} ${scheme}`); return; }
    const i = t.i; const hd = await page.$(`input[data-ph-i="${i}"]`); const cfg = (await call(page, 'cfg')).list; await call(page, 'blur'); const st = await call(page, 'strings', i, cfg);
    const longest = st.rows.slice().sort((a, b) => b[0].length - a[0].length)[0][0]; const rules0 = await page.evaluate(ruleCount, TOKEN[design]);
    const item = { kind: 'states', design, build, route, where, width: w, scheme, status, theme, themeOk, viewport: vp, longest, ruleCountLoad: rules0, frames: [] }; J.records.push(item);
    const snap = async (label, extra) => {
      await call(page, 'top'); await sleep(page, 60); const c = await port.cdpRead(page, i); const s = await call(page, 'state', i); const a = await page.evaluate(activeInfo);
      const fr = await frames(page, i, `state__${build}__${routeTag(route)}__${where}__${w}__${scheme}__${label}`, vp);
      const rec = { label, ...fr, valueLen: s.value.length, valueEmpty: s.valueEmpty, placeholderShown: s.placeholderShown, attr: s.attr, activeIsField: a && a.ph === String(i), active: a, cancelInLayout: c.cancelInLayout, cancelVisible: showsButton(c), button: btn(c),
        textArea: c.textArea, contentW: c.contentW, innerW: c.innerW, expanded: s.expanded, list: s.list, doc: s.doc, ...(extra || {}) };
      item.frames.push(rec); console.log(`state ${build} ${route} ${where} ${w} ${scheme} ${label}: value=${s.value.length} shown=${s.placeholderShown} active=${rec.activeIsField} inLayout=${c.cancelInLayout} opacity=${rec.button ? rec.button.opacity : '-'} box=${rec.button ? rec.button.boxW : '-'}`); return { c, s, rec };
    };
    try {
      await page.mouse.move(1, 1); await sleep(page, 400); await snap('s1-empty-rest'); // placeholder shown, no button
      await hd.focus(); await sleep(page, 500); await snap('s2-focused-empty');
      await call(page, 'watch', i); await page.keyboard.type(longest, { delay: 10 }); await page.keyboard.press('End'); await sleep(page, 3600);
      const pop = await call(page, 'pop', i); const typed = await snap('s3-typed', { pop: { scrollWidth: pop.scrollWidth, clientWidth: pop.clientWidth, scrollLeft: pop.scrollLeft, caretAtEnd: pop.caretAtEnd, lastRight: pop.lastRight } });
      const cb = btn(typed.c); const ctr = centre(cb);
      if (ctr && typed.c.cancelInLayout) {
        await page.mouse.move(ctr.x, ctr.y); await sleep(page, 350); await snap('s3b-typed-hover', { hoverAt: ctr });
        await call(page, 'watch', i); await page.mouse.click(ctr.x, ctr.y); await sleep(page, 600); const after = await call(page, 'state', i);
        await snap('s4-cleared', { clickAt: ctr, inputEventSeen: after.inputEvents > 0, focusKept: after.active, placeholderBack: !!after.attr && after.placeholderShown });
      } else { item.cleared = { skipped: 'no clear button box while populated' }; J.notes.push(`states ${route} ${w} ${scheme}: no button to click`); await hd.fill(''); await sleep(page, 300); }
      await hd.focus(); await sleep(page, 200); await page.keyboard.type(longest, { delay: 10 }); await page.keyboard.press('End'); await sleep(page, 3600); await snap('s5-typed-again');
      await page.mouse.move(1, 1); await page.keyboard.press('Escape'); await sleep(page, 600); await snap('s6-escape');
    } catch (e) { if (e.fatal) throw e; item.error = String(e.message).split('\n')[0].slice(0, 200); console.log(`STATE ERROR ${route} ${w} ${scheme}: ${item.error}`); }
    try { await hd.fill(''); await call(page, 'blur'); } catch { /* page closing */ }
  });
}

(async () => {
  browser = await chromium.launch(); fs.mkdirSync(outDir, { recursive: true }); dec = await browser.newPage(); await dec.goto('about:blank');
  port = new Function('cdps', 'J', 'R2', 'INK_THR', 'dec', 'call', 'sleep', 'save', 'setCss', `${BLOCK}\nreturn { cdpRead, pixelCheck };`)(cdps, J, R2, INK_THR, dec, call, sleep, save, setCss);
  let fatal = null; const step = async (label, f) => { if (fatal) return; try { await f(); } catch (e) { const m = String(e && e.message ? e.message : e).split('\n')[0].slice(0, 200); J.notes.push(`STEP ${label}: ${m}`); console.log(`STEP ERROR ${label}: ${m}`); if (e && e.fatal) fatal = m; } };
  const P = PLAN[design];
  if (PARTS.includes('bounds')) for (const f of P.fields) for (const w of P.bounds) for (const s of SCHEMES) await step(`bounds ${f.route} ${w} ${s}`, () => restLoad('bound', f.route, f.where, w, s, ['after', 'before']));
  if (PARTS.includes('states')) for (const f of P.fields) for (const w of [360, 390]) for (const s of SCHEMES) await step(`states ${f.route} ${w} ${s}`, () => stateLoad(f.route, f.where, w, s));
  if (PARTS.includes('f481') && P.f481) for (const s of SCHEMES) await step(`f481 ${s}`, () => restLoad('f481', '/search', 'page', 481, s, ['after']));
  await browser.close(); J.finishedAt = new Date().toISOString(); J.telemetry = target.report(); J.images = images; J.fatal = fatal;
  fs.writeFileSync(path.join(outDir, `n5s-${build}.json`), JSON.stringify(J, null, 1)); const t = J.telemetry;
  console.log(`n5s-frames ${build} done: ${J.records.length} records, ${images.length} images, logging=${t.logging} autocomplete=${t.autocomplete} rscPrefetch=${t.rscPrefetch} beacons=${t.beacons} blocked=${t.blocked.length} refused=${t.refused.length} notes=${J.notes.length}${fatal ? ` FATAL: ${fatal}` : ''}`);
  for (const n of J.notes.slice(0, 12)) console.log(`NOTE ${n}`); if (fatal) process.exit(3);
})().catch((e) => { console.error('FAILED', e && e.stack); process.exit(1); });
