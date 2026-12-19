// deploy | ISSUE-388 P6 approved remediation measurement probe with optional CSS injection
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P6 remediation (execution plan section 16.1): measures ONE loopback build on the ten approved items, before and after. Measures and reports; fixes nothing.
// usage: node remed-probe.cjs <repo> <base-url> <out-dir> --design fr|sd|ca|cand [--items a,b] [--widths a,b] [--schemes light,dark] [--inject file.css] [--frames] [--label L]
// Items (per design): ph-draft, ph-home (text placeholders: text area = the painted placeholder box read over CDP in the user-agent shadow tree, as ph-probe does), coach-career, coach-links, venue-records, hof-inductees, venues-index.
// Table items read, at scroll 0, mid and max: region client/scroll width, and for every cell of the named columns the union of its text and badge boxes against the window between the pinned cell and the region edge.
const fs = require('node:fs'); const path = require('node:path'); const { createRequire } = require('node:module');
const { makeTarget, readEnv, betaCookie, gotoSettled } = require('./lib-telemetry.cjs');
const argv = process.argv.slice(2); const [repo, url, outDir] = argv;
const flag = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; }; const csv = (v, d) => (v ? v.split(',').filter(Boolean) : d);
const design = flag('--design'); const FULL = { fr: 'footy-record', sd: 'stats-desk', ca: 'club-archive', cand: 'classic' }[design];
if (!repo || !url || !outDir || !FULL) { console.error('usage: remed-probe.cjs <repo> <base-url> <out-dir> --design fr|sd|ca|cand ...'); process.exit(2); }
const widths = csv(flag('--widths'), ['360', '390', '760', '761', '834', '1440']).map(Number); const schemes = csv(flag('--schemes'), ['light', 'dark']);
const inject = flag('--inject') ? fs.readFileSync(flag('--inject'), 'utf8') : null; const FRAMES = argv.includes('--frames'); const label = flag('--label') || design;
const ITEMS = {
  'ph-draft': { path: '/draft/1986', kind: 'ph', designs: ['fr', 'sd', 'ca', 'cand'], open: true },
  'ph-draft-filtered': { path: '/draft/1986?origin=Claremont', kind: 'ph', designs: ['fr', 'sd', 'ca'], open: true },
  'ph-home': { path: '/', kind: 'ph', designs: ['fr', 'sd', 'ca', 'cand'] },
  'coach-career': { path: '/coaches/compare?a=1&b=3', kind: 'table', designs: ['fr', 'sd', 'ca', 'cand'], region: 'main .grid-compare-container .table-wrap', only: (i) => i < 2, cols: null },
  'coach-links': { path: '/coaches', kind: 'links', designs: ['fr', 'sd', 'ca'], sel: 'main table tbody th a, main table tbody td:first-child a' },
  'venue-records': { path: '/venues/melbourne-cricket-ground', kind: 'table', designs: ['ca'], region: '[data-ds-table="venue-records"] [data-ds-scroll]', cols: [1, 2] },
  'hof-inductees': { path: '/hall-of-fame', kind: 'table', designs: ['ca'], region: '[data-ds-table="all-inductees"] [data-ds-scroll]', cols: [2, 3, 4] },
  'venues-index': { path: '/venues', kind: 'table', designs: ['ca'], region: '[data-ds-table="venues"] [data-ds-scroll]', cols: [1, 2, 3] },
};
const wanted = csv(flag('--items'), Object.keys(ITEMS)); const R2 = (n) => Math.round(n * 100) / 100;
const PAIR = flag('--pair'); if (PAIR) ITEMS['coach-career'].path = `/coaches/compare?${PAIR}`; const VEN = flag('--venue'); if (VEN) ITEMS['venue-records'].path = `/venues/${VEN}`;
async function textArea(cdp, n) { // content width of the placeholder element and the inner editor in the user-agent shadow tree; the smaller one is the text area
  const ev = await cdp.send('Runtime.evaluate', { expression: `document.querySelector('input[data-remed-i="${n}"]')` }); const { node } = await cdp.send('DOM.describeNode', { objectId: ev.result.objectId, pierce: true, depth: -1 });
  const ids = []; const walk = (x, sh, parent) => { const a = {}; const t = x.attributes || []; for (let k = 0; k + 1 < t.length; k += 2) a[t[k]] = t[k + 1]; if (sh) ids.push({ id: x.backendNodeId, a, parent, name: x.localName || x.nodeName }); for (const s of x.shadowRoots || []) walk(s, true, x.backendNodeId); for (const c of x.children || []) walk(c, sh, x.backendNodeId); }; walk(node, false, null);
  const view = ids.find((x) => x.a.id === 'editing-view-port'); const inner = ids.find((x) => x.a.id === 'inner-editor') || (view ? ids.find((x) => x.parent === view.id && x.name !== '#text') : null); const phN = ids.find((x) => x.a.id === 'placeholder' || x.a.pseudo === '-webkit-input-placeholder');
  const w = async (x) => { const { model } = await cdp.send('DOM.getBoxModel', { backendNodeId: x.id }); const q = model.content; return Math.max(q[0], q[2], q[4], q[6]) - Math.min(q[0], q[2], q[4], q[6]); }; if (!inner || !phN) throw new Error('user-agent shadow tree unreadable'); return Math.min(await w(inner), await w(phN));
}
/* in page */
function LIB() {
  const R2 = (n) => Math.round(n * 100) / 100;
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; };
  const rgb = (c) => { const m = c.match(/[\d.]+/g); return m ? m.map(Number) : [0, 0, 0, 0]; };
  const bgOf = (e) => { for (let n = e; n; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor); if (c.length < 4 || c[3] > 0.99) return c; } return [255, 255, 255]; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a); const y = lum(b); return R2((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)); };
  const ink = (cell) => { // union of the text line boxes and of every element box that paints its own border or background (a badge)
    let l = Infinity; let r = -Infinity; const add = (b) => { if (b.width > 0 && b.height > 0) { l = Math.min(l, b.left); r = Math.max(r, b.right); } };
    const w = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.data.trim()) continue; if (n.parentElement.closest('.visually-hidden, [hidden]')) continue; const g = document.createRange(); g.selectNodeContents(n); for (const b of g.getClientRects()) add(b); }
    for (const e of cell.querySelectorAll('*')) { const s = getComputedStyle(e); if (parseFloat(s.borderRightWidth) > 0 && !e.closest('.visually-hidden')) add(e.getBoundingClientRect()); }
    return l === Infinity ? null : [l, r];
  };
  return {
    open: () => { document.querySelectorAll('main details').forEach((d) => { d.open = true; }); },
    page: () => { const d = document.documentElement; return { over: R2(d.scrollWidth - d.clientWidth), design: document.querySelector('[data-site-design]')?.getAttribute('data-site-design') || 'classic', theme: d.dataset.theme }; },
    ph: () => [...document.querySelectorAll('input[placeholder]')].filter((i) => vis(i) && i.type !== 'number' && !i.value).map((i, n) => {
      i.dataset.remedI = String(n); const s = getComputedStyle(i); const c = document.createElement('canvas').getContext('2d'); const p = getComputedStyle(i, '::placeholder'); c.font = `${p.fontStyle} ${p.fontWeight} ${p.fontSize} ${p.fontFamily}`; c.letterSpacing = p.letterSpacing === 'normal' ? '0px' : p.letterSpacing;
      const text = c.measureText(i.placeholder).width; const content = i.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); 
      return { name: i.name || i.id, where: i.closest('[data-ds-search]') ? 'header' : 'page', font: parseFloat(p.fontSize), text: R2(text), content: R2(content), n, string: i.placeholder, box: R2(i.getBoundingClientRect().width), opaque: p.color };
    }),
    links: (sel) => [...document.querySelectorAll(sel)].filter(vis).slice(0, 400).map((a) => { const s = getComputedStyle(a); return { t: a.textContent, deco: s.textDecorationLine, color: s.color, ratio: ratio(rgb(s.color), bgOf(a)) }; }),
    table: (sel, idx, cols, at) => { const g = document.querySelectorAll(sel)[idx]; if (!g) return null; const max = g.scrollWidth - g.clientWidth; g.scrollLeft = at === 'mid' ? Math.round(max / 2) : at === 'max' ? max : 0;
      const b = g.getBoundingClientRect(); const L = b.left + g.clientLeft; const R = L + g.clientWidth; const rows = [...g.querySelectorAll('tr')]; const bad = []; let pinned = null; let n = 0; let narrow = Infinity; const pin = [];
      for (const tr of rows) { const p = [...tr.cells].find((c) => getComputedStyle(c).position === 'sticky'); const pr = p ? p.getBoundingClientRect() : null; if (pr) { pinned = R2(pr.width); pin.push(pr.left >= L - 0.6 && pr.right <= R + 0.6); }
        [...tr.cells].forEach((c, k) => { if (cols && !cols.includes(k + 1)) return; const x = ink(c); if (!x) return; n += 1; const lo = pr && c !== p ? pr.right : L; const ok = x[0] >= lo - 0.6 && x[1] <= R + 0.6; narrow = Math.min(narrow, R - x[1]); if (!ok && bad.length < 400) bad.push({ t: c.textContent.trim().slice(0, 40), col: k + 1, l: R2(x[0] - lo), r: R2(R - x[1]) }); }); }
      return { at, client: g.clientWidth, scroll: g.scrollWidth, left: g.scrollLeft, pinned, pinWhole: pin.every(Boolean), cells: n, cut: bad.length, minRight: R2(narrow), sample: bad.slice(0, 4), tab: g.tabIndex, name: g.getAttribute('aria-label') }; },
    grid: () => [...document.querySelectorAll('main .filter-grid')].map((g) => ({ tracks: getComputedStyle(g).gridTemplateColumns.split(' ').length, over: R2(g.scrollWidth - g.clientWidth), fields: [...g.querySelectorAll('input, select')].map((f) => [f.name, R2(f.getBoundingClientRect().width)]) })),
    others: () => [...document.querySelectorAll('main table')].map((t) => { const b = t.getBoundingClientRect(); const c = t.querySelector('tbody tr') ? t.querySelector('tbody tr').cells[0] : null; const s = c ? getComputedStyle(c) : null; return `${R2(b.width)}x${R2(b.height)} ${s ? `${s.padding} ${s.whiteSpace} ${s.position} ${s.fontSize}` : ''}`; }),
    sort: () => [...document.querySelectorAll('main thead a, main thead button')].map((a) => getComputedStyle(a).textDecorationLine),
    count: (sel) => document.querySelectorAll(sel).length,
  };
}
(async () => {
  fs.mkdirSync(path.join(outDir, 'images'), { recursive: true }); const env = readEnv(path.join(repo, '.env')); const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
  const target = makeTarget({ base: url, runTag: 'afldb-issue388-p6', tool: 'remed-probe', build: design }); const browser = await chromium.launch(); const out = []; let fail = 0; const lines = [];
  const say = (s) => { lines.push(s); console.log(s); };
  for (const item of wanted) { const it = ITEMS[item]; if (!it.designs.includes(design)) continue;
    for (const w of widths) for (const scheme of schemes) {
      const ctx = await target.newContext(browser, { viewport: { width: w, height: w <= 480 ? 780 : 900 }, deviceScaleFactor: 1 });
      await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url }, { name: 'afldb_consent', value: 'declined', url }]); await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* none */ } }, scheme);
      const page = await ctx.newPage(); const errs = []; page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); }); page.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
      const resp = await gotoSettled(page, url + it.path); await page.evaluate(`window.__r = (${LIB.toString()})(); 0`); if (inject) await page.addStyleTag({ content: inject }); await page.evaluate(() => document.fonts.ready.then(() => true)); if (it.open) await page.evaluate(() => window.__r.open()); await page.waitForTimeout(250);
      const row = { item, w, scheme, status: resp && resp.status(), errs, page: await page.evaluate(() => window.__r.page()) }; let ok = true; let msg = '';
      if (it.kind === 'ph') { const cdp = await ctx.newCDPSession(page); await cdp.send('DOM.enable'); await cdp.send('DOM.getDocument', { depth: 0 }); row.grid = await page.evaluate(() => window.__r.grid()); if (row.grid.some((g) => g.over > 0.5)) ok = false; row.ph = await page.evaluate(() => window.__r.ph()); for (const p of row.ph) { if (/rgba\(.*, 0\)$/.test(p.opaque)) { p.na = true; continue; } p.area = R2(await textArea(cdp, p.n)); p.margin = R2(p.area - p.text); p.ok = p.font >= 12 && p.margin >= 4; ok = ok && p.ok; } msg = row.ph.filter((p) => !p.na).map((p) => `${p.where}:${p.name} ${p.margin}${p.ok ? '' : ' FAIL'} (text ${p.text} area ${p.area} font ${p.font})`).join(' | ') + (row.grid.length ? ` grid tracks ${row.grid.map((g) => g.tracks).join('/')}` : ''); }
      row.others = await page.evaluate(() => window.__r.others()); row.sort = (await page.evaluate(() => window.__r.sort())).filter((d) => d !== 'none').length;
      if (it.kind === 'links') { row.links = await page.evaluate((s) => window.__r.links(s), it.sel); const u = row.links.filter((l) => l.deco.includes('underline')).length; const min = Math.min(...row.links.map((l) => l.ratio)); ok = row.links.length > 0 && u === row.links.length && min >= 4.5; msg = `links ${row.links.length} underlined ${u} colour ${row.links[0] && row.links[0].color} min contrast ${min}`; row.links = row.links.slice(0, 3); }
      if (it.kind === 'table') { const n = Math.min(it.only ? 2 : 1, await page.evaluate((s) => window.__r.count(s), it.region)); row.tables = []; if (!n) { ok = false; msg = 'region missing'; }
        for (let i = 0; i < n; i += 1) for (const at of ['start', 'mid', 'max']) { const t = await page.evaluate(([s, k, c, a]) => window.__r.table(s, k, c, a), [it.region, i, it.cols, at]); row.tables.push(t); if (at === 'start' && t.cut) ok = false; if (t.pinned !== null && !t.pinWhole) ok = false; if (at === 'start' || t.scroll > t.client + 0.5) msg += `[${i} ${at} ${t.client}/${t.scroll} pin ${t.pinned} cut ${t.cut}/${t.cells} right ${t.minRight}${t.sample.length && at === 'start' ? ` e.g. "${t.sample[0].t}" ${t.sample[0].r}` : ''}] `;
          if (FRAMES && (at === 'start' || t.scroll > t.client + 0.5)) await page.locator(it.region).nth(i).screenshot({ path: path.join(outDir, 'images', `remed__${FULL}__${item}${n > 1 ? `-${i}` : ''}__${w}__${scheme}__${at}.png`) }); } await page.evaluate(() => document.querySelectorAll('[data-ds-scroll], .table-wrap').forEach((g) => { g.scrollLeft = 0; })); }
      ok = ok && row.page.over <= 0.5 && row.page.design === FULL && !errs.length && row.page.theme === scheme; row.ok = ok; if (!ok) fail += 1; out.push(row);
      if (FRAMES) await page.screenshot({ path: path.join(outDir, 'images', `remed__${FULL}__${item}__${w}__${scheme}__page.png`), fullPage: true });
      say(`${ok ? 'PASS' : 'FAIL'} ${label} ${item} ${w} ${scheme} over ${row.page.over}${errs.length ? ` console ${errs.length}: ${errs[0]}` : ''} ${msg}`); await ctx.close();
    } }
  await browser.close(); say(`REMED-PROBE ${label}: ${out.length} loads, ${fail} failing${inject ? ' (CSS injected)' : ''}; logging loads ${target.report().logging}`);
  fs.writeFileSync(path.join(outDir, `remed-${label}.json`), JSON.stringify({ label, design: FULL, inject: !!inject, rows: out }, null, 1)); fs.writeFileSync(path.join(outDir, `remed-${label}.txt`), `${lines.join('\n')}\n`); process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.error(`FAILED ${e.stack}`); process.exit(3); });
