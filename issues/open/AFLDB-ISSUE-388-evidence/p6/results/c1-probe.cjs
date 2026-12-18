'use strict';
// ISSUE-388 P6 C1 (owner 18 Dec 2026): before/after measure of the Stats Desk scroll cue on the tables the targeted investigation named.
// READ-ONLY: page loads only, run tag afldb-issue388-p6, no /search page, loopback build only. Run once against the build before C1 and
// once against the build after it; nothing is injected into the page except a style that makes the table text transparent while a
// shade is measured (removed straight after).
// usage: node c1-probe.cjs <kit-dir> <repo> <base-url> <out-dir> <label>
// For each case: window, hidden px, text cut at scroll 0 (furthest glyph past the window), and the shade the region's own background
// paints at each edge (max over the 14 px strip of |pixel with background - pixel without background|, mean of RGB, 0-255), at scroll 0 and at max.
const fs = require('node:fs'); const path = require('node:path'); const { createRequire } = require('node:module');
const [K, repo, url, out, label] = process.argv.slice(2);
if (!label) { console.error('usage: c1-probe.cjs <kit> <repo> <url> <out> <label>'); process.exit(2); }
const { makeTarget, readEnv, betaCookie, gotoSettled, isLoggingSearch } = require(path.join(K, 'lib-telemetry.cjs'));
fs.mkdirSync(out, { recursive: true });
const rq = createRequire(path.join(repo, 'package.json'));
const sharp = rq('sharp');
const STD = [360, 390, 760, 761, 834, 1024, 1440];
// [id, path, data-ds-table (or a prefix ending in *), widths, screenshot at 1024]
const CASES = [
  ['sf', '/seasons/2026', 'matches-semi-final', [...STD, 1100], true],
  ['qf', '/seasons/2026', 'matches-qualifying-final', STD, true],
  ['ef', '/seasons/2026', 'matches-elimination-final', STD, true],
  ['gf', '/seasons/2026', 'matches-grand-final', STD, true],
  ['pf', '/seasons/2026', 'matches-preliminary-final', [1024], true],
  ['rounds-2026', '/seasons/2026', 'matches-*', [1024], false],
  ['rounds-2010', '/seasons/2010', 'matches-*', [1024], false],
  ['qf-1983', '/seasons/1983', 'matches-qualifying-final', [1024], false],
  ['pf-1983', '/seasons/1983', 'matches-preliminary-final', [1024], false],
  ['pf-1964', '/seasons/1964', 'matches-preliminary-final', [1024], false],
  ['venue-vp', '/venues/Victoria-Park/matches', 'match-history', [1024], true],
  ['seasons', '/seasons', 'seasons', STD, true],
  ['periods-4866', '/matches/4866', 'periods', STD, true],
  ['periods-16491', '/matches/16491', 'periods', [1024], false],
  ['families', '/records/family', 'families', [1024], false],
  ['season-leaders', '/records/most-goals-in-a-season', 'season', [834, 1024], false],
  ['vote-count', '/brownlow/2026', 'vote-count', [1024], false],
];
function LIB() {
  const isReg = (e) => { const s = getComputedStyle(e); return /auto|scroll/.test(s.overflowX) && e.clientWidth >= 40 && e.querySelector('table') && e.getClientRects().length; };
  const ink = (c) => { const g = document.createRange(); let r = -Infinity; const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.data.trim() || n.parentElement.closest('.visually-hidden,[hidden]')) continue; g.selectNodeContents(n); for (const b of g.getClientRects()) if (b.width > 0) r = Math.max(r, b.right); } return r === -Infinity ? null : r; };
  const regions = (t) => { const blocks = t.endsWith('*') ? [...document.querySelectorAll(`[data-ds-table^="${t.slice(0, -1)}"]`)] : [...document.querySelectorAll(`[data-ds-table="${t}"]`)]; return blocks.map((b) => [b, isReg(b) ? b : [...b.querySelectorAll('*')].find(isReg)]).filter(([, e]) => e); };
  const measure = (e) => { e.scrollLeft = 0; const t = e.querySelector('table'); const b = e.getBoundingClientRect(); const Rr = b.left + e.clientLeft + e.clientWidth; let cut = 0; for (const r of t.rows) for (const c of r.cells) { if (c.getBoundingClientRect().right <= Rr + 0.6) continue; const x = ink(c); if (x !== null) cut = Math.max(cut, x - Rr); } return { win: e.clientWidth, over: e.scrollWidth - e.clientWidth, cut: Math.round(Math.max(0, cut) * 10) / 10 }; };
  return { regions, measure };
}
const HIDE_TEXT = '[data-c1] table, [data-c1] table * { color: transparent !important; text-decoration-color: transparent !important; }';
async function shade(page, side, pos) {
  const b = await page.evaluate((pos) => { const e = document.querySelector('[data-c1]'); e.scrollIntoView({ block: 'start' }); window.scrollBy(0, -120); e.scrollLeft = pos === 'max' ? e.scrollWidth : 0; const r = e.getBoundingClientRect(); return { x: r.left + e.clientLeft, y: r.top, w: e.clientWidth, h: r.height }; }, pos);
  await page.waitForTimeout(60);
  const W = 14; const clip = { x: Math.round(side === 'right' ? b.x + b.w - W : b.x), y: Math.round(Math.max(0, b.y) + Math.min(60, b.h / 2)), width: W, height: 2 };
  const grab = async () => sharp(await page.screenshot({ clip })).removeAlpha().raw().toBuffer();
  const a = await grab(); await page.evaluate(() => document.querySelector('[data-c1]').style.setProperty('background-image', 'none', 'important')); const c = await grab(); await page.evaluate(() => document.querySelector('[data-c1]').style.removeProperty('background-image'));
  let m = 0; for (let px = 0; px < W; px += 1) { const i = px * 3; m = Math.max(m, Math.round((Math.abs(a[i] - c[i]) + Math.abs(a[i + 1] - c[i + 1]) + Math.abs(a[i + 2] - c[i + 2])) / 3)); }
  return m;
}
(async () => {
  const { chromium } = rq('@playwright/test');
  const env = readEnv(path.join(repo, '.env'));
  const target = makeTarget({ base: url, runTag: 'afldb-issue388-p6', tool: 'c1-probe', build: label });
  const browser = await chromium.launch();
  const res = { label, url, at: new Date().toISOString(), rows: [] };
  for (const scheme of ['light', 'dark']) {
    const ctx = await target.newContext(browser, { viewport: { width: 1024, height: 900 }, deviceScaleFactor: 1, colorScheme: scheme });
    await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3 * 3600), url }, { name: 'afldb_consent', value: 'declined', url }]);
    await ctx.addInitScript((s) => { try { localStorage.setItem('afldb-theme', s); } catch { /* none */ } }, scheme);
    const page = await ctx.newPage(); page.setDefaultNavigationTimeout(300000);
    let loaded = null;
    for (const [id, p, t, widths, shot] of CASES) {
      for (const w of widths) {
        if (isLoggingSearch(p)) throw new Error('logging path');
        if (!loaded || loaded.p !== p || loaded.w !== w) {
          await page.setViewportSize({ width: w, height: 900 });
          const resp = await gotoSettled(page, url + p);
          await page.evaluate(() => document.fonts.ready.then(() => true));
          await page.evaluate(() => { document.querySelectorAll('main details').forEach((d) => { d.open = true; }); });
          await page.waitForTimeout(250);
          await page.evaluate(`window.__c1 = (${LIB.toString()})(); 0`);
          loaded = { p, w, status: resp ? resp.status() : 0, design: await page.evaluate(() => document.querySelector('[data-site-design]')?.getAttribute('data-site-design') || 'classic') };
        }
        const n = await page.evaluate((t) => window.__c1.regions(t).length, t);
        if (!n) { res.rows.push({ id, p, t, w, scheme, status: loaded.status, note: 'no region' }); continue; }
        for (let k = 0; k < n; k += 1) {
          const tbl = await page.evaluate(([t, k]) => { document.querySelectorAll('[data-c1]').forEach((e) => e.removeAttribute('data-c1')); const [b, e] = window.__c1.regions(t)[k]; e.setAttribute('data-c1', '1'); return b.getAttribute('data-ds-table'); }, [t, k]);
          const m = await page.evaluate(() => window.__c1.measure(document.querySelector('[data-c1]')));
          const rec = { id, p, t: tbl, w, scheme, status: loaded.status, design: loaded.design, ...m };
          if (shot && w === 1024 && k === 0) {
            await page.evaluate(() => { const e = document.querySelector('[data-c1]'); e.scrollLeft = 0; e.scrollIntoView({ block: 'center' }); });
            const clip = await page.evaluate(() => { const r = document.querySelector('[data-c1]').getBoundingClientRect(); const x = Math.max(0, r.left - 4); return { x, y: Math.max(0, r.top - 4), width: Math.min(innerWidth - x, r.width + 8), height: Math.min(r.height + 8, 320, innerHeight - Math.max(0, r.top - 4)) }; });
            rec.shot = `${id}-1024-${scheme}-${label}.png`; await page.screenshot({ path: path.join(out, rec.shot), clip });
          }
          await page.addStyleTag({ content: HIDE_TEXT }).then((h) => h.evaluate((s) => { s.id = 'c1-hide'; }));
          rec.r0 = await shade(page, 'right', 'start'); rec.l0 = await shade(page, 'left', 'start');
          rec.rMax = await shade(page, 'right', 'max'); rec.lMax = await shade(page, 'left', 'max');
          await page.evaluate(() => { document.getElementById('c1-hide')?.remove(); document.querySelector('[data-c1]').scrollLeft = 0; });
          res.rows.push(rec);
        }
        const last = res.rows.filter((r) => r.id === id && r.w === w && r.scheme === scheme);
        console.log(scheme, id, w, last.length > 1 ? `${last.length} tables, over>=1 ${last.filter((r) => r.over >= 1).length}, cut ${last.filter((r) => r.cut > 0.5).length}, weak r0<40 with over>=1 ${last.filter((r) => r.over >= 1 && r.r0 < 40).length}` : JSON.stringify(last[0]));
      }
    }
    await ctx.close();
  }
  await browser.close();
  res.report = target.report();
  fs.writeFileSync(path.join(out, `c1-probe-${label}.json`), JSON.stringify(res, null, 1), { mode: 0o600 });
  console.log('DONE', label, 'rows', res.rows.length, 'logging', res.report.logging, 'refused', (res.report.refused || []).length);
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
