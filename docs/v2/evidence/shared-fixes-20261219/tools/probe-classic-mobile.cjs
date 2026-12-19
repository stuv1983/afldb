// deploy | measures Classic search placeholders and players table at narrow widths
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// Shared-fixes run, S1 (ISSUE-396 investigation), tasks 3d and 3e, on a single-process loopback server of the BASE build (Classic), kit contexts (beta cookie in memory,
// beacons answered 204 locally, /search?q= aborted; /search with no q does not log). Light theme (nothing stored), no database write.
//   3d  /search, /search?scope=aflw, /, /aflw at 360, 390, 430: every SearchBox input in `.search-form` (placeholder attribute, computed font of the ::placeholder, padding, border,
//       clientWidth, content-box width) and, for EVERY string of the stored sets (settings-stored.json from settings-read.cjs) and of the code defaults (DEFAULT_AFL_PLACEHOLDERS /
//       DEFAULT_AFLW_PLACEHOLDERS read from src/lib/site-settings.ts of the workspace), the rendered text width by canvas measureText AND by a hidden span with identical font
//       properties (letter-spacing included), so the two methods cross-check. fits = text width <= content-box width; margin = content width - text width. The animated text is
//       never measured: the strings are measured directly (reducedMotion is set as well so the typewriter does not interfere with the DOM read).
//   3e  /players at 360, 390, 430, 834: the details panel state, `.table-wrap` clientWidth/scrollWidth, the first column (header and first-row cell) rect and computed styles,
//       page-level overflow, what is visible at maximum horizontal scroll (every first-row cell's visible share of the wrap), after expanding every closed <details> too.
// Outputs <out>/mobile-3d.json|txt and <out>/mobile-3e.json|txt; PNG frames to <out>/frames/ (never committed).
// Usage: node probe-classic-mobile.cjs <workspace-repo> <base-url 127.0.0.1:389x> <settings-stored.json> <out-dir>
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { kitContext } = require('./lib-telemetry.cjs');

const [repo, base, settingsFile, out] = process.argv.slice(2);
if (!repo || !base || !settingsFile || !out) { console.error('usage: node probe-classic-mobile.cjs <repo> <base-url> <settings-stored.json> <out-dir>'); process.exit(4); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function codeDefaults() {
  const src = fs.readFileSync(path.join(repo, 'src', 'lib', 'site-settings.ts'), 'utf8');
  const take = (name) => { const m = src.match(new RegExp(`export const ${name}: string\\[\\] = (\\[[\\s\\S]*?\\n\\]);`)); if (!m) throw new Error(`cannot find ${name}`); return new Function(`return ${m[1]}`)(); };
  return { afl: take('DEFAULT_AFL_PLACEHOLDERS'), aflw: take('DEFAULT_AFLW_PLACEHOLDERS') };
}

// in-page: measure the inputs and the given strings
const measureInputs = async (sets) => {
  await document.fonts.ready;
  const inputs = [...document.querySelectorAll('.search-form input:not([type=hidden])')];
  const canvas = document.createElement('canvas').getContext('2d');
  return inputs.map((input, index) => {
    const cs = getComputedStyle(input); const ph = getComputedStyle(input, '::placeholder');
    const px = (v) => Number.parseFloat(v) || 0;
    const rect = input.getBoundingClientRect();
    const font = { style: ph.fontStyle, weight: ph.fontWeight, size: ph.fontSize, family: ph.fontFamily, letterSpacing: ph.letterSpacing, textIndent: cs.textIndent, textTransform: ph.textTransform };
    const padL = px(cs.paddingLeft); const padR = px(cs.paddingRight);
    const content = input.clientWidth - padL - padR;
    const span = document.createElement('span');
    span.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font-style:${font.style};font-weight:${font.weight};font-size:${font.size};font-family:${font.family};letter-spacing:${font.letterSpacing}`;
    document.body.appendChild(span);
    canvas.font = `${font.style} ${font.weight} ${font.size} ${font.family}`;
    const measure = (s) => { span.textContent = s; const sw = span.getBoundingClientRect().width; const cw = canvas.measureText(s).width + (px(font.letterSpacing) * [...s].length); return { span: Math.round(sw * 10) / 10, canvas: Math.round(cw * 10) / 10 }; };
    const res = {};
    for (const [label, list] of Object.entries(sets)) res[label] = list.map((s) => { const w = measure(s); return { text: s, spanW: w.span, canvasW: w.canvas, fits: w.span <= content, marginPx: Math.round((content - w.span) * 10) / 10 }; });
    const live = measure(input.getAttribute('placeholder') || '');
    span.remove();
    const form = input.closest('form');
    return {
      index, name: input.getAttribute('name'), type: input.getAttribute('type'), role: input.getAttribute('role'), placeholderAttr: input.getAttribute('placeholder'), livePlaceholderSpanW: live.span,
      rect: [Math.round(rect.width * 10) / 10, Math.round(rect.height * 10) / 10], clientWidth: input.clientWidth, paddingL: padL, paddingR: padR, borderL: px(cs.borderLeftWidth), borderR: px(cs.borderRightWidth),
      contentWidth: Math.round(content * 10) / 10, boxSizing: cs.boxSizing, font, inputFont: { size: cs.fontSize, family: cs.fontFamily, weight: cs.fontWeight },
      formWidth: form ? Math.round(form.getBoundingClientRect().width) : null, inHeader: !!input.closest('header'), scope: form && form.querySelector('input[name=scope]') ? form.querySelector('input[name=scope]').value : null,
      sets: res,
    };
  });
};

const measureTable = () => {
  const wrap = document.querySelector('main#main .table-wrap'); if (!wrap) return { found: false };
  const table = wrap.querySelector('table'); const wr = wrap.getBoundingClientRect(); const wcs = getComputedStyle(wrap);
  const row = table.querySelector('tbody tr'); const cells = row ? [...row.children] : []; const heads = [...table.querySelectorAll('thead th')];
  const r1 = (n) => Math.round(n * 10) / 10;
  const info = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.textContent || '').trim().slice(0, 24), left: r1(r.left - wr.left), width: r1(r.width), position: cs.position, minWidth: cs.minWidth, whiteSpace: cs.whiteSpace, overflow: cs.overflowX }; };
  const visible = (el) => { const r = el.getBoundingClientRect(); const l = Math.max(r.left, wr.left); const rr = Math.min(r.right, wr.right); return r1(Math.max(0, rr - l) / r.width); };
  const details = [...document.querySelectorAll('main#main details')].map((d) => ({ open: d.open, summary: ((d.querySelector('summary') || {}).textContent || '').trim().slice(0, 40) }));
  const doc = document.documentElement;
  return {
    found: true, details, wrap: { clientWidth: wrap.clientWidth, scrollWidth: wrap.scrollWidth, overflowX: wcs.overflowX, scrollLeft: wrap.scrollLeft, canScroll: wrap.scrollWidth > wrap.clientWidth + 1, left: r1(wr.left), width: r1(wr.width) },
    table: { scrollWidth: table.scrollWidth, width: r1(table.getBoundingClientRect().width) }, page: { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth, overflows: doc.scrollWidth > doc.clientWidth + 1 },
    headerCells: heads.map((h) => ({ ...info(h), visibleShare: visible(h) })), firstRowCells: cells.map((c) => ({ ...info(c), visibleShare: visible(c) })),
    firstColumnStickyOrPinned: cells[0] ? getComputedStyle(cells[0]).position === 'sticky' : null,
  };
};

(async () => {
  const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
  fs.mkdirSync(path.join(out, 'frames'), { recursive: true });
  const stored = JSON.parse(fs.readFileSync(settingsFile, 'utf8')).settings;
  const defs = codeDefaults();
  const sets = {
    afl: { storedAfl: stored['search.placeholders_afl'].value, defaultAfl: defs.afl },
    aflw: { storedAflw: stored['search.placeholders_aflw'].value, defaultAflw: defs.aflw },
  };
  const browser = await chromium.launch();
  const t3d = []; const j3d = []; const t3e = []; const j3e = [];
  const say = (arr, l) => { arr.push(l); console.log(l); };

  // 3d
  for (const route of ['/search', '/search?scope=aflw', '/', '/aflw']) for (const width of [360, 390, 430]) {
    const ctx = await kitContext(browser, repo, base, { viewport: { width, height: 800 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(base + route, { waitUntil: 'load', timeout: 60000 });
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await sleep(1200);
    const both = route.includes('aflw') && route !== '/search' ? { ...sets.aflw } : { ...sets.afl };
    // /search?scope=aflw and /aflw use the AFLW sets; the other routes the AFL sets; the opposite set is added for the cross-check
    const all = { ...both, ...(route.includes('aflw') ? { storedAfl: sets.afl.storedAfl } : { storedAflw: sets.aflw.storedAflw }) };
    const inputs = await page.evaluate(measureInputs, all);
    await page.screenshot({ path: path.join(out, 'frames', `3d-${route.replace(/[^a-z0-9]+/gi, '_')}-${width}.png`) });
    j3d.push({ route, width, inputs, aborted: ctx.kitAborted, beacons: ctx.kitBeacons.length });
    for (const i of inputs) {
      say(t3d, `3d ${route} ${width}px input#${i.index} (${i.inHeader ? 'header' : 'body'}, scope ${i.scope}): content ${i.contentWidth}px (client ${i.clientWidth}, pad ${i.paddingL}+${i.paddingR}) font ${i.font.size} ${i.font.weight} ${i.font.family.split(',')[0]} ls ${i.font.letterSpacing}; attr "${i.placeholderAttr}" ${i.livePlaceholderSpanW}px`);
      for (const [label, list] of Object.entries(i.sets)) for (const s of list) say(t3d, `    ${label} ${s.fits ? 'FITS ' : 'CLIPS'} span ${s.spanW} canvas ${s.canvasW} margin ${s.marginPx} | ${s.text}`);
    }
    await ctx.close();
  }

  // 3e
  for (const width of [360, 390, 430, 834]) {
    const ctx = await kitContext(browser, repo, base, { viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(`${base}/players`, { waitUntil: 'load', timeout: 60000 });
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await sleep(800);
    const entry = { width, default: await page.evaluate(measureTable) };
    await page.screenshot({ path: path.join(out, 'frames', `3e-players-${width}-default.png`), fullPage: false });
    // maximum horizontal scroll
    await page.evaluate(() => { const w = document.querySelector('main#main .table-wrap'); if (w) w.scrollLeft = w.scrollWidth; });
    await sleep(300);
    entry.atMaxScroll = await page.evaluate(measureTable);
    await page.screenshot({ path: path.join(out, 'frames', `3e-players-${width}-maxscroll.png`), fullPage: false });
    // expand every closed <details>, scroll back, re-measure at left and at max
    const expanded = await page.evaluate(() => { let n = 0; for (const d of document.querySelectorAll('main#main details:not([open])')) { d.open = true; n += 1; } const w = document.querySelector('main#main .table-wrap'); if (w) w.scrollLeft = 0; return n; });
    await sleep(300);
    entry.expandedClosedDetails = expanded; entry.expandedLeft = await page.evaluate(measureTable);
    await page.evaluate(() => { const w = document.querySelector('main#main .table-wrap'); if (w) w.scrollLeft = w.scrollWidth; });
    await sleep(300);
    entry.expandedMax = await page.evaluate(measureTable);
    await page.screenshot({ path: path.join(out, 'frames', `3e-players-${width}-expanded-maxscroll.png`), fullPage: false });
    j3e.push(entry);
    for (const k of ['default', 'atMaxScroll', 'expandedLeft', 'expandedMax']) {
      const m = entry[k];
      if (!m.found) { say(t3e, `3e ${width}px ${k}: no table`); continue; }
      say(t3e, `3e ${width}px ${k}: details ${JSON.stringify(m.details)} wrap client ${m.wrap.clientWidth} scroll ${m.wrap.scrollWidth} scrollLeft ${m.wrap.scrollLeft} canScroll ${m.wrap.canScroll}; page overflows ${m.page.overflows} (${m.page.scrollWidth}/${m.page.clientWidth}); first col th "${m.headerCells[0].text}" w ${m.headerCells[0].width} left ${m.headerCells[0].left} pos ${m.headerCells[0].position} vis ${m.headerCells[0].visibleShare}; td "${m.firstRowCells[0].text}" w ${m.firstRowCells[0].width} pos ${m.firstRowCells[0].position} vis ${m.firstRowCells[0].visibleShare}; visible cells: ${m.firstRowCells.map((c, n) => `${m.headerCells[n] ? m.headerCells[n].text : n}:${c.visibleShare}`).join(' ')}`);
    }
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(out, 'mobile-3d.json'), JSON.stringify({ at: new Date().toISOString(), base, results: j3d }, null, 1));
  fs.writeFileSync(path.join(out, 'mobile-3d.txt'), `${t3d.join('\n')}\n`);
  fs.writeFileSync(path.join(out, 'mobile-3e.json'), JSON.stringify({ at: new Date().toISOString(), base, results: j3e }, null, 1));
  fs.writeFileSync(path.join(out, 'mobile-3e.txt'), `${t3e.join('\n')}\n`);
  console.log('DONE mobile 3d/3e');
})().catch((e) => { console.error('FAILED', e && e.stack ? e.stack.split('\n').slice(0, 5).join(' | ') : e); process.exit(1); });
