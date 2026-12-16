'use strict';
// S4v R1 ad hoc fix probe (worker, brief 76, 16 Dec 2026; outside the kit, GET-only, through the kit's lib-telemetry context).
// Measures (1) the AFLW team-sheet player pin on aflw-match (stats-desk.css F-S4v-sd-360-v03-1) and (2) the Seasons / Span cell of aflw-venues / aflw-players
// (F-S4v-sd-360-v04-1). Usage: node s4r1-fix-probe.cjs <kit-dir> <repo-with-playwright-and-sharp> <base-url> <out.json>   AFLDB_P5_TELEMETRY_DIR required.
const fs = require('node:fs'); const path = require('node:path'); const { createRequire } = require('node:module');
const [kit, repo, url, outFile] = process.argv.slice(2);
const { makeTarget, readEnv, betaCookie, gotoSettled } = require(path.join(kit, 'lib-telemetry.cjs'));
const rq = createRequire(path.join(repo, 'package.json'));
const { chromium } = rq('@playwright/test'); const sharp = rq('sharp');
const env = readEnv(path.join(repo, '.env'));
const target = makeTarget({ cls: 'loopback', base: url, build: 'sd', tool: 's4r1-fix-probe', telemetryDir: process.env.AFLDB_P5_TELEMETRY_DIR });
const WIDTHS = [360, 390, 760, 761, 834, 1440]; const SCHEMES = ['light', 'dark'];
const vpFor = (w) => (w === 390 ? { width: 390, height: 844 } : { width: w, height: w <= 480 ? 780 : 900 });
const MATCH = ['/aflw/matches/2017-gf-brl-ade', '/aflw/matches/2025-GF-kan-brl', '/aflw/matches/7-1-gee-ric', '/aflw/matches/2017-6-col-gws'];
const SPAN = ['/aflw/venues', '/aflw/players', '/aflw/players?club=mel&games_min=50'];
const R2 = (n) => Math.round(n * 100) / 100;
const lin = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const cr = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

// in the page: team-sheet regions
const teamSheetRead = (el) => {
  const rows = Array.from(el.querySelectorAll('tbody tr')); const row = rows[0]; if (!row) return { found: false };
  const th = row.querySelector('th[scope="row"]'); const first = row.cells[0]; const head = el.querySelector('thead tr') && el.querySelector('thead tr').cells[1];
  window.scrollTo({ top: Math.max(0, window.scrollY + row.getBoundingClientRect().top - window.innerHeight / 2), behavior: 'instant' });
  const box = el.getBoundingClientRect(); const rl = box.left + el.clientLeft; const rr = rl + el.clientWidth;
  const r = th.getBoundingClientRect(); const cs = getComputedStyle(th);
  const rng = document.createRange(); rng.selectNodeContents(th); const rects = Array.from(rng.getClientRects());
  const inkL = rects.length ? Math.min(...rects.map((x) => x.left)) : null; const inkR = rects.length ? Math.max(...rects.map((x) => x.right)) : null;
  const hit = document.elementFromPoint((Math.max(r.left, rl) + Math.min(r.right, rr)) / 2, r.top + Math.min(r.height / 2, 12));
  const allSticky = rows.every((tr) => { const t = tr.querySelector('th[scope="row"]'); return t && getComputedStyle(t).position === 'sticky'; });
  const allLeft = rows.every((tr) => { const t = tr.querySelector('th[scope="row"]'); return t && Math.abs(t.getBoundingClientRect().left - rl) <= 0.5; });
  const hc = head ? getComputedStyle(head) : null;
  return { found: true, rowsN: rows.length, text: (th.textContent || '').trim().slice(0, 40), thSticky: cs.position === 'sticky', thLeftCss: cs.left, thLeft: r.left, thRight: r.right, thTop: r.top, thWidth: r.width,
    regionLeft: rl, regionRight: rr, leftEqualsRegion: Math.abs(r.left - rl) <= 0.5, wholly: r.left >= rl - 0.5 && r.right <= rr + 0.5, hitInside: hit !== null && th.contains(hit),
    inkL, inkR, nameVisible: inkL !== null && inkL >= rl - 0.5 && inkR <= rr + 0.5, nameHasLetters: /[A-Za-z]/.test(th.textContent || ''), allRowsSticky: allSticky, allRowsLeftEqual: allLeft,
    firstCellPos: getComputedStyle(first).position, firstCellText: (first.textContent || '').trim().slice(0, 8), headCell2Sticky: !!hc && hc.position === 'sticky', headCell2Left: head ? head.getBoundingClientRect().left : null,
    clientWidth: el.clientWidth, scrollWidth: el.scrollWidth, scrollLeft: el.scrollLeft, window: rr - r.right };
};
// in the page: Seasons / Span cells (every body row); coordinates in region content space
const spanRead = (el, col) => {
  const rows = Array.from(el.querySelectorAll('tbody tr')); const box = el.getBoundingClientRect(); const rl = box.left + el.clientLeft; const rr = rl + el.clientWidth;
  const out = []; let pinRight = rl;
  const r0 = rows[0]; if (r0) { for (const c of Array.from(r0.cells)) { if (getComputedStyle(c).position === 'sticky') pinRight = Math.max(pinRight, c.getBoundingClientRect().right); else break; } }
  for (const tr of rows) {
    const td = tr.querySelector(`td[data-ds-col="${col}"]`); if (!td) continue;
    const c = td.getBoundingClientRect(); const rng = document.createRange(); rng.selectNodeContents(td); const rects = Array.from(rng.getClientRects()).filter((x) => x.width > 0);
    const inkL = rects.length ? Math.min(...rects.map((x) => x.left)) : null; const inkR = rects.length ? Math.max(...rects.map((x) => x.right)) : null;
    const cs = getComputedStyle(td);
    out.push({ text: (td.textContent || '').trim().slice(0, 40), cl: c.left, cr: c.right, w: c.width, h: c.height, inkL, inkR, inkInsideCell: inkL !== null && inkL >= c.left - 0.5 && inkR <= c.right + 0.5,
      underPin: inkL !== null && inkL < pinRight - 0.5 && c.right > rl, whiteSpace: cs.whiteSpace, lines: rects.length ? new Set(rects.map((x) => Math.round(x.top))).size : 0 });
  }
  return { rl, rr, pinRight, clientWidth: el.clientWidth, scrollWidth: el.scrollWidth, scrollLeft: el.scrollLeft, cells: out };
};
async function px(png, pts) {
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  return pts.map(([x, y]) => { const i = (Math.min(info.height - 1, Math.max(0, y)) * info.width + Math.min(info.width - 1, Math.max(0, x))) * info.channels; return [data[i], data[i + 1], data[i + 2]]; });
}
(async () => {
  const browser = await chromium.launch(); const J = { startedAt: new Date().toISOString(), url, team: [], span: [], notes: [] };
  async function ctxFor(vp, scheme) {
    const ctx = await target.newContext(browser, { viewport: vp, deviceScaleFactor: 1 });
    await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url }, { name: 'afldb_consent', value: 'declined', url }]);
    await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* none */ } }, scheme); return ctx;
  }
  for (const scheme of SCHEMES) for (const w of WIDTHS) {
    const vp = vpFor(w);
    for (const route of MATCH) {
      const ctx = await ctxFor(vp, scheme); const page = await ctx.newPage();
      try {
        const resp = await gotoSettled(page, url + route); await page.waitForTimeout(300);
        const theme = await page.evaluate(() => document.documentElement.dataset.theme);
        const handles = await page.locator('[data-ds-scroll]').elementHandles();
        for (const h of handles) {
          const table = await h.evaluate((el) => (el.closest('[data-ds-table]') || el.querySelector('[data-ds-table]') || { getAttribute: () => '' }).getAttribute('data-ds-table') || '');
          if (!table.startsWith('team-sheet-')) continue;
          const g = await h.evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }));
          const fits = g.sw <= g.cw + 0.5; const max = g.sw - g.cw;
          const stops = fits ? [['start', 0]] : [['start', 0], ['mid', Math.round(max / 2)], ['max', max]];
          const rec = { route, status: resp && resp.status(), width: w, scheme, theme, table, fits, scrollWidth: g.sw, clientWidth: g.cw, stops: [] };
          for (const [stop, x] of stops) {
            await h.evaluate((el, s) => { el.scrollLeft = s; }, x); await page.waitForTimeout(150);
            const id = await h.evaluate(teamSheetRead); const s = { stop, scrollLeft: x, ...id };
            if (!fits && id.found) {
              const png = await page.screenshot({ animations: 'disabled', caret: 'hide' });
              const y = Math.round(id.thTop + 3); const e = Math.round(id.thRight);
              const [left, right, ...edge] = await px(png, [[e - 8, y], [e + 8, y], ...[-3, -2, -1, 0, 1, 2].map((k) => [e + k, y])]);
              const best = Math.max(...edge.map((c) => Math.min(cr(c, left), cr(c, right)))); const sides = cr(left, right);
              s.edgeContrastBest = R2(best); s.edgeContrastSides = R2(sides); s.edgeContrast = R2(Math.max(best, sides));
            }
            rec.stops.push(s);
          }
          J.team.push(rec);
        }
      } catch (e) { J.notes.push(`team ${route} ${w} ${scheme}: ${String(e.message).slice(0, 160)}`); }
      await ctx.close();
    }
    for (const route of SPAN) {
      const col = route.startsWith('/aflw/venues') ? 'seasons' : 'span';
      const ctx = await ctxFor(vp, scheme); const page = await ctx.newPage();
      try {
        const resp = await gotoSettled(page, url + route); await page.waitForTimeout(300);
        const handles = await page.locator('[data-ds-scroll]').elementHandles();
        for (const h of handles) {
          const has = await h.evaluate((el, c) => !!el.querySelector(`td[data-ds-col="${c}"]`), col); if (!has) continue;
          const g = await h.evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth })); const fits = g.sw <= g.cw + 0.5; const max = Math.max(0, g.sw - g.cw);
          const offs = fits ? [0] : [0, Math.round(max / 4), Math.round(max / 2), Math.round(max * 3 / 4), max];
          const rec = { route, status: resp && resp.status(), width: w, scheme, col, fits, scrollWidth: g.sw, clientWidth: g.cw, stops: [] };
          for (const x of offs) {
            await h.evaluate((el, s) => { el.scrollLeft = s; }, x); await page.waitForTimeout(100);
            const r = await h.evaluate(spanRead, col); const c = r.cells;
            const widest = c.reduce((m, k) => Math.max(m, k.w), 0);
            const winW = r.rr - r.pinRight;
            rec.stops.push({ scrollLeft: x, pinRight: R2(r.pinRight), regionLeft: R2(r.rl), regionRight: R2(r.rr), window: R2(winW), rows: c.length, widestCell: R2(widest),
              inkOutsideOwnCell: c.filter((k) => !k.inkInsideCell).length, rowsInkUnderPin: c.filter((k) => k.underPin).length,
              wrappedRows: c.filter((k) => k.lines > 1).length, maxLines: c.reduce((m, k) => Math.max(m, k.lines), 0), whiteSpace: c[0] && c[0].whiteSpace,
              // whole-in-window at THIS offset (cell box inside pinRight..regionRight)
              rowsWholeInWindow: c.filter((k) => k.cl >= r.pinRight - 0.5 && k.cr <= r.rr + 0.5).length,
              rowsClearOfPinAtMax: x === max ? c.filter((k) => k.cl >= r.pinRight - 0.5).length : null });
          }
          // reachable whole: the widest cell fits the window beside the pin
          const last = rec.stops[rec.stops.length - 1]; rec.widestFitsWindow = last.widestCell <= last.window + 0.5;
          J.span.push(rec);
        }
      } catch (e) { J.notes.push(`span ${route} ${w} ${scheme}: ${String(e.message).slice(0, 160)}`); }
      await ctx.close();
    }
  }
  await browser.close(); J.finishedAt = new Date().toISOString(); fs.writeFileSync(outFile, JSON.stringify(J, null, 1)); console.log(`team records ${J.team.length}, span records ${J.span.length}, notes ${J.notes.length}`); for (const n of J.notes.slice(0, 10)) console.log('NOTE', n);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
