// deploy | Measures search placeholder cycle and rendered visibility per width
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// Shared-fixes run, S5b(b) worker H5, ISSUE-396 placeholders (check 3) and reduced motion (check 9), on ONE loopback server (kit context: beta cookie in memory,
// /api/health-event answered 204 locally, /search?q= aborted, and here also /api/search/* aborted and recorded). Nothing is typed into any box; the placeholders
// are observed and measured only. Chromium only (WebKit is not installed on the host).
//   cycle pass   (motion as the browser default): a MutationObserver on every search input's `placeholder` attribute for up to 120 s or one full cycle (first string
//                seen again after another full string). The FULL strings shown are the observed attribute values equal to a stored candidate (settings-stored.json);
//                values that are only a prefix of a candidate are typing frames. Every newly shown full string is screenshotted on the live input and judged below.
//   static pass  (reducedMotion: 'reduce'): the attribute is observed for 10 s (must stay the first string), then EVERY candidate string is put on the input
//                in turn (DOM attribute only) and judged below, so each string has a verdict even if the cycle dropped it.
//   widths       canvas measureText on the computed ::placeholder font (the hidden-span cross-check read a 13px font on this build, so it is recorded as spanW but not used)
//   judgement    truncated = the placeholder ends in an ellipsis (screenshot with the field's own text-overflow differs from one with `text-overflow: clip`)
//                OR the ink of the clip render is narrower than the canvas text width minus 3 px. Arithmetic columns: text width <= content box (no reserve)
//                and <= content box - 16 (Chromium's hidden clear-button strip, ISSUE-388 F-M7-01).
// Usage: node probe-h5-placeholders.cjs <repo> <base-url 127.0.0.1:389x> <label> <settings-stored.json> <out-dir>
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { kitContext } = require('./lib-telemetry.cjs');

const [repo, base, label, settingsFile, out] = process.argv.slice(2);
if (!repo || !base || !label || !settingsFile || !out) { console.error('usage: node probe-h5-placeholders.cjs <repo> <base-url> <label> <settings-stored.json> <out-dir>'); process.exit(4); }
const req = createRequire(path.join(repo, 'package.json'));
const { chromium } = req('@playwright/test');
const { PNG } = req('pngjs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const WIDTHS = process.env.H5_WIDTHS ? process.env.H5_WIDTHS.split(',').map(Number) : [360, 390, 430, 760, 834, 1440];
const ROUTES = [['/', 'afl'], ['/search', 'afl'], ['/aflw', 'aflw']];
const SEL = 'form[action="/search"] input[type=search], form.search-box-form input[type=search]';
const ELL_PX = 20;
const MAX_CYCLE_MS = Number(process.env.H5_MAX_CYCLE_MS || 120000);
const r1 = (n) => Math.round(n * 10) / 10;
const key = (route) => (route === '/' ? 'home' : route.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, ''));

async function mkctx(browser, opts, sink) {
  const ctx = await kitContext(browser, repo, base, opts);
  await ctx.route(/\/api\/(search|suggest)|autocomplete/, (route) => { sink.push(route.request().url().replace(/\?.*$/, '?<redacted>')); return route.abort('blockedbyclient'); });
  return ctx;
}

// ---- in-page functions (self-contained) ----
const inventory = async ({ sel, strings }) => {
  await document.fonts.ready;
  const px = (v) => Number.parseFloat(v) || 0;
  const canvas = document.createElement('canvas').getContext('2d');
  const span = document.createElement('span'); document.body.appendChild(span);
  const inputs = [...document.querySelectorAll(sel)].filter((i) => i.getBoundingClientRect().width > 0);
  const res = inputs.map((input, index) => {
    input.setAttribute('data-h5-i', String(index));
    const cs = getComputedStyle(input); const ph = getComputedStyle(input, '::placeholder');
    const font = { style: ph.fontStyle, weight: ph.fontWeight, size: ph.fontSize, family: ph.fontFamily, letterSpacing: ph.letterSpacing };
    span.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font-style:${font.style};font-weight:${font.weight};font-size:${font.size};font-family:${font.family};letter-spacing:${font.letterSpacing}`;
    canvas.font = `${font.style} ${font.weight} ${font.size} ${font.family}`;
    const measure = (s) => { span.textContent = s; const sw = span.getBoundingClientRect().width; return { text: s, spanW: Math.round(sw * 10) / 10, canvasW: Math.round((canvas.measureText(s).width + px(font.letterSpacing) * [...s].length) * 10) / 10 }; };
    const padL = px(cs.paddingLeft); const padR = px(cs.paddingRight);
    const content = input.clientWidth - padL - padR;
    const form = input.closest('form'); const btn = form && form.querySelector('button');
    const ir = input.getBoundingClientRect(); const br = btn ? btn.getBoundingClientRect() : null; const fr = form ? form.getBoundingClientRect() : null;
    let cancelDisplay = null; try { cancelDisplay = getComputedStyle(input, '::-webkit-search-cancel-button').display; } catch { cancelDisplay = 'n/a'; }
    const hidden = form ? form.querySelector('input[name=scope]') : null;
    return {
      index, name: input.getAttribute('name'), placeholderAttr: input.getAttribute('placeholder'), inHeader: !!input.closest('header, [data-ds-header], nav'), scope: hidden ? hidden.value : null,
      formClass: form ? form.className : null, rect: [ir.left, ir.top, ir.width, ir.height].map((n) => Math.round(n * 10) / 10), formRect: fr ? [fr.left, fr.top, fr.width, fr.height].map((n) => Math.round(n * 10) / 10) : null,
      buttonRect: br ? [br.left, br.top, br.width, br.height].map((n) => Math.round(n * 10) / 10) : null, flexDirection: form ? getComputedStyle(form).flexDirection : null,
      stacked: br ? br.top >= ir.bottom - 1 : null, clientWidth: input.clientWidth, padL, padR, borderL: px(cs.borderLeftWidth), borderR: px(cs.borderRightWidth),
      content: Math.round(content * 10) / 10, boxSizing: cs.boxSizing, textOverflow: cs.textOverflow, cancelDisplay, phColor: ph.color, font, measured: strings.map(measure),
    };
  });
  span.remove();
  return res;
};
const measureStrings = ({ i, strings }) => {
  const input = document.querySelector(`input[data-h5-i="${i}"]`); const ph = getComputedStyle(input, '::placeholder');
  const canvas = document.createElement('canvas').getContext('2d'); canvas.font = `${ph.fontStyle} ${ph.fontWeight} ${ph.fontSize} ${ph.fontFamily}`;
  const ls = Number.parseFloat(ph.letterSpacing) || 0;
  return strings.map((s) => ({ text: s, canvasW: Math.round((canvas.measureText(s).width + ls * [...s].length) * 10) / 10 }));
};
const installObserver = ({ sel, cands }) => {
  const inputs = [...document.querySelectorAll(sel)].filter((i) => i.getBoundingClientRect().width > 0);
  window.__h5 = inputs.map((input) => {
    const rec = { vals: {}, changes: 0, E: [], last: null, order: [] };
    const note = (v) => { rec.changes += 1; rec.last = v; if (!(v in rec.vals)) rec.order.push(v); rec.vals[v] = (rec.vals[v] || 0) + 1; if (cands.includes(v) && rec.E[rec.E.length - 1] !== v) rec.E.push(v); };
    note(input.getAttribute('placeholder'));
    new MutationObserver(() => note(input.getAttribute('placeholder'))).observe(input, { attributes: true, attributeFilter: ['placeholder'] });
    return rec;
  });
};
const readObserver = () => window.__h5.map((r) => ({ changes: r.changes, last: r.last, E: r.E.slice(), vals: r.vals, order: r.order.slice() }));

// ---- pixel judgement ----
function decode(buf) { return PNG.sync.read(buf); }
function diffCount(a, b) {
  if (a.width !== b.width || a.height !== b.height) return -1;
  let n = 0;
  for (let i = 0; i < a.data.length; i += 4) if (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 8) n += 1;
  return n;
}
function ink(png, g) {
  const { width: W, height: H, data } = png; const at = (x, y) => { const k = (y * W + x) * 4; return [data[k], data[k + 1], data[k + 2]]; };
  const bgx = Math.min(W - 1, Math.max(1, Math.round(g.borderL + Math.max(2, g.padL / 2)))); const bg = at(bgx, Math.round(H / 2));
  const y0 = Math.round(H * 0.22); const y1 = Math.round(H * 0.78); const xa = Math.round(g.borderL) + 1; const xb = W - Math.round(g.borderR) - 2;
  let xl = -1; let xr = -1;
  for (let x = xa; x <= xb; x += 1) for (let y = y0; y <= y1; y += 1) { const p = at(x, y); if (Math.abs(p[0] - bg[0]) + Math.abs(p[1] - bg[1]) + Math.abs(p[2] - bg[2]) > 60) { if (xl < 0) xl = x; xr = x; break; } }
  return { xl, xr, inkW: xl < 0 ? 0 : xr - xl + 1, contentRight: W - g.borderR - g.padR, rightGap: xl < 0 ? null : r1(W - g.borderR - g.padR - (xr + 1)) };
}
const judge = (bufA, bufB, g, canvasW) => {
  const A = decode(bufA); const B = decode(bufB); const ell = diffCount(A, B); const iA = ink(A, g); const iB = ink(B, g);
  const clipNarrower = iB.inkW < canvasW - 3;
  const ellipsisDrawn = ell < 0 || ell > ELL_PX; // 2-pixel differences between two live screenshots are compositor noise; a drawn ellipsis changes 90+ pixels
  return { ellipsisDrawn, diffPixels: ell, inkW: iA.inkW, inkWclip: iB.inkW, inkRightGap: iA.rightGap, clipNarrower, truncated: ellipsisDrawn || clipNarrower, borderline: Math.abs(canvasW - iB.inkW) <= 6 };
};

// ---- page helpers ----
async function shotPair(page, i) {
  const loc = page.locator(`input[data-h5-i="${i}"]`);
  const before = await loc.getAttribute('placeholder');
  const A = await loc.screenshot({ animations: 'disabled' });
  await loc.evaluate((el) => { el.style.textOverflow = 'clip'; });
  const B = await loc.screenshot({ animations: 'disabled' });
  await loc.evaluate((el) => { el.style.textOverflow = ''; });
  const after = await loc.getAttribute('placeholder');
  return { A, B, stable: before === after, value: before };
}
async function saveForm(page, i, file) {
  const loc = page.locator(`input[data-h5-i="${i}"]`); await loc.scrollIntoViewIfNeeded();
  const r = await page.evaluate((n) => { const f = document.querySelector(`input[data-h5-i="${n}"]`).closest('form').getBoundingClientRect(); return { x: f.left, y: f.top, w: f.width, h: f.height, vw: window.innerWidth, vh: window.innerHeight }; }, i);
  const x = Math.max(0, r.x - 8); const y = Math.max(0, r.y - 10);
  await page.screenshot({ path: file, clip: { x, y, width: Math.min(r.vw - x, r.w + 16), height: Math.min(r.vh - y, r.h + 20) } });
}
async function load(ctx, route) {
  const page = await ctx.newPage();
  await page.goto(base + route, { waitUntil: 'load', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  return page;
}

// ---- cells ----
async function cycleCell(browser, route, width, cands, frames, aborted) {
  const ctx = await mkctx(browser, { viewport: { width, height: 900 } }, aborted); const page = await load(ctx, route);
  await page.evaluate(installObserver, { sel: SEL, cands });
  const inv = await page.evaluate(inventory, { sel: SEL, strings: cands });
  const state = inv.map(() => ({ live: {}, longest: 0 }));
  const t0 = Date.now(); let reason = 'timeout';
  while (Date.now() - t0 < MAX_CYCLE_MS) {
    const obs = await page.evaluate(readObserver);
    let allDone = true;
    for (let i = 0; i < obs.length; i += 1) {
      const o = obs[i]; const s = state[i];
      const own = !cands.includes(o.last) && !cands.some((c) => c.startsWith(o.last)) && o.last !== 'Search…';
      if ((cands.includes(o.last) || own) && !(o.last in s.live)) {
        s.live[o.last] = null; // reserve
        try {
          const sp = await shotPair(page, i);
          if (sp.stable && sp.value === o.last) {
            const m = inv[i].measured.find((x) => x.text === o.last) || (await page.evaluate(measureStrings, { i, strings: [o.last] }))[0];
            s.live[o.last] = { ...judge(sp.A, sp.B, inv[i], m.canvasW), ms: Date.now() - t0 };
            if (m.canvasW > s.longest) { s.longest = m.canvasW; await saveForm(page, i, path.join(frames, `ph-${key(route)}-${width}-live-longest-in${i}.png`)); }
          } else delete s.live[o.last]; // raced, retry on the next sighting
        } catch (e) { delete s.live[o.last]; }
      }
      const done = (o.E.length >= 2 && o.E[o.E.length - 1] === cands[0] && o.E.some((x) => x !== cands[0])) || (Date.now() - t0 > 20000 && o.changes <= 1);
      if (!done) allDone = false;
    }
    if (allDone) { reason = 'cycle complete'; break; }
    await sleep(250);
  }
  const obs = await page.evaluate(readObserver);
  const inputs = inv.map((g, i) => {
    const o = obs[i]; const extra = Object.keys(o.vals).filter((v) => !cands.includes(v) && !cands.some((c) => c.startsWith(v)));
    const ownShown = Object.keys(state[i].live).filter((v) => !cands.includes(v));
    return { index: i, inHeader: g.inHeader, scope: g.scope, shown: o.E, ownShown, cycleComplete: reason === 'cycle complete', changes: o.changes, otherValues: extra, live: state[i].live };
  });
  await ctx.close();
  return { inv, inputs, reason, ms: Date.now() - t0 };
}

async function staticCell(browser, route, width, cands, frames, aborted) {
  const ctx = await mkctx(browser, { viewport: { width, height: 900 }, reducedMotion: 'reduce' }, aborted); const page = await load(ctx, route);
  await sleep(1200);
  await page.evaluate(installObserver, { sel: SEL, cands });
  const inv = await page.evaluate(inventory, { sel: SEL, strings: cands });
  for (let i = 0; i < inv.length; i += 1) await saveForm(page, i, path.join(frames, `ph-${key(route)}-${width}-static-first-in${i}.png`));
  await sleep(10000);
  const obs = await page.evaluate(readObserver);
  const inputs = [];
  for (let i = 0; i < inv.length; i += 1) {
    const staticValues = Object.keys(obs[i].vals); const perString = [];
    const ownText = inv[i].placeholderAttr; const ownIsCand = cands.includes(ownText); let own = null;
    if (!ownIsCand) { const m = (await page.evaluate(measureStrings, { i, strings: [ownText] }))[0]; const sp = await shotPair(page, i); own = { text: ownText, canvasW: m.canvasW, fitsNoReserve: m.canvasW <= inv[i].content, fitsReserve16: m.canvasW <= inv[i].content - 16, marginPx: r1(inv[i].content - m.canvasW), ...judge(sp.A, sp.B, inv[i], m.canvasW) }; }
    for (const m of inv[i].measured) {
      await page.locator(`input[data-h5-i="${i}"]`).evaluate((el, s) => el.setAttribute('placeholder', s), m.text);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const sp = await shotPair(page, i);
      perString.push({ text: m.text, spanW: m.spanW, canvasW: m.canvasW, fitsNoReserve: m.canvasW <= inv[i].content, fitsReserve16: m.canvasW <= inv[i].content - 16, marginPx: r1(inv[i].content - m.canvasW), ...judge(sp.A, sp.B, inv[i], m.canvasW) });
    }
    inputs.push({ index: i, staticValues, staticChanges: obs[i].changes, staysFirst: staticValues.length === 1 && staticValues[0] === inv[i].placeholderAttr, ownIsCandidate: ownIsCand, own, perString });
  }
  await ctx.close();
  return { inv, inputs };
}

(async () => {
  const stored = JSON.parse(fs.readFileSync(settingsFile, 'utf8')).settings;
  const sets = { afl: stored['search.placeholders_afl'].value, aflw: stored['search.placeholders_aflw'].value };
  fs.mkdirSync(path.join(out, 'frames'), { recursive: true }); const frames = path.join(out, 'frames');
  const browser = await chromium.launch(); const aborted = []; const cells = []; const lines = [];
  const say = (l) => { lines.push(l); console.log(l); };
  for (const [route, setName] of ROUTES) {
    const cands = sets[setName];
    const jobs = [];
    for (const width of WIDTHS) {
      jobs.push(cycleCell(browser, route, width, cands, frames, aborted).then((r) => ({ kind: 'cycle', width, r })).catch((e) => ({ kind: 'cycle', width, error: String(e && e.message || e).slice(0, 300) })));
      jobs.push(staticCell(browser, route, width, cands, frames, aborted).then((r) => ({ kind: 'static', width, r })).catch((e) => ({ kind: 'static', width, error: String(e && e.message || e).slice(0, 300) })));
    }
    const done = await Promise.all(jobs);
    for (const width of WIDTHS) {
      const cy = done.find((d) => d.kind === 'cycle' && d.width === width); const st = done.find((d) => d.kind === 'static' && d.width === width);
      cells.push({ label, route, width, set: setName, candidates: cands.length, cycle: cy, static: st });
      if (cy.error || st.error) { say(`ph ${label} ${route} ${width}: ERROR ${cy.error || ''} ${st.error || ''}`); continue; }
      cy.r.inv.forEach((g, i) => {
        const sIn = st.r.inputs[i]; const cIn = cy.r.inputs[i];
        const verdict = (text) => { const p = sIn && sIn.perString.find((x) => x.text === text); const lv = cIn.live[text]; return { p, lv }; };
        say(`ph ${label} ${route} ${width}px in#${i} (${g.inHeader ? 'header' : 'body'}, scope ${g.scope}) form "${g.formClass}" flex ${g.flexDirection} stacked ${g.stacked} input ${JSON.stringify(g.rect)} button ${JSON.stringify(g.buttonRect)} content ${g.content}px textOverflow ${g.textOverflow} cancelBtn ${g.cancelDisplay}`);
        say(`   cycle: ${cy.r.reason} in ${Math.round(cy.r.ms / 1000)}s; full strings shown (${cIn.shown.length}): ${cIn.shown.map((s) => cands.indexOf(s)).join(',')}; typing/other values not in the list: ${JSON.stringify(cIn.otherValues).slice(0, 200)}`);
        for (const s of cIn.shown) {
          const { p, lv } = verdict(s);
          say(`   SHOWN #${cands.indexOf(s)} width ${p ? p.canvasW : '?'} (content ${g.content}; no-reserve ${p ? p.fitsNoReserve : '?'} reserve16 ${p ? p.fitsReserve16 : '?'}) live ${lv ? (lv.truncated ? 'TRUNCATED' : 'WHOLE') + ` ink ${lv.inkW}/${lv.inkWclip} ell ${lv.ellipsisDrawn} gap ${lv.inkRightGap}` : 'no-live-shot'} | static ${p ? (p.truncated ? 'TRUNCATED' : 'WHOLE') : '?'}${cands.indexOf(s) === 0 ? ' (first string)' : ''}`);
        }
        for (const v of cIn.ownShown) { const lv = cIn.live[v]; say(`   OWN STRING (not from the stored list) "${v}" width ${sIn && sIn.own ? sIn.own.canvasW : '?'} (content ${g.content}) live ${lv ? (lv.truncated ? 'TRUNCATED' : 'WHOLE') + ` ink ${lv.inkW}/${lv.inkWclip} ell ${lv.ellipsisDrawn} gap ${lv.inkRightGap}` : 'no-live-shot'} | static ${sIn && sIn.own ? (sIn.own.truncated ? 'TRUNCATED' : 'WHOLE') : '?'}`); }
        const notShown = cands.filter((c) => !cIn.shown.includes(c));
        say(`   not shown in the cycle: ${notShown.map((s) => { const p = sIn && sIn.perString.find((x) => x.text === s); return `#${cands.indexOf(s)}(${p ? p.canvasW : '?'}px ${p && p.truncated ? 'would truncate' : 'would fit'})`; }).join(' ')}`);
        say(`   static (reduced motion) 10s: values ${sIn ? sIn.staticValues.length : '?'} changes ${sIn ? sIn.staticChanges : '?'} staysFirst ${sIn ? sIn.staysFirst : '?'}; displayed string ${sIn ? (((sIn.own || sIn.perString[0]).truncated) ? 'TRUNCATED(ellipsis ' + (sIn.own || sIn.perString[0]).ellipsisDrawn + ')' : 'WHOLE') : '?'}`);
      });
    }
  }
  await browser.close();
  fs.writeFileSync(path.join(out, 'ph.json'), JSON.stringify({ at: new Date().toISOString(), label, base, aborted, cells }, null, 1));
  fs.writeFileSync(path.join(out, 'ph.txt'), `${lines.join('\n')}\naborted api search/suggest requests: ${aborted.length}\n`);
  console.log(`DONE placeholders ${label}; aborted api search requests ${aborted.length}`);
})().catch((e) => { console.error('FAILED', e && e.stack ? e.stack.split('\n').slice(0, 6).join(' | ') : e); process.exit(1); });
