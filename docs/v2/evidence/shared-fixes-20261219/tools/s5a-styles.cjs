// deploy | computed style capture and compare of unaffected Classic tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// Shared-fixes run, S5a (A-5): computed styles and boxes of the Classic tables of the BASE and CANDIDATE builds (two single-process loopback servers, Classic from the database
// selection), at 360, 390, 834 and 1440 CSS px, emulated colour scheme light and dark, reduced motion, in the kit's browser contexts (beta cookie in memory, beacons answered 204
// locally, any /search?q= aborted). The compare is the ISSUE-388 kit's compare-styles idea (every selector x property, exact string equality) over:
//   per route: the first 4 <table> elements; for each table: the table, its wrapper (.table-wrap or the parent), first thead th, first tbody row first cell, first tbody row last
//   cell, and (for the pinned-column check) the first cell of the last tbody row. 41 properties (box, position, sticky, overflow, colour, border, padding, font, text, shadow) and
//   the border-box rect. Document scrollWidth and the count of tables are compared as well.
// Routes: unaffected Classic table pages (must be EQUAL on every width and scheme) plus /players as a POSITIVE CONTROL (approved to differ: ISSUE-396 pin), so a tool that cannot
// see a difference cannot pass. A route is `expectDiff` only for the control.
// Usage: node s5a-styles.cjs <workspace-repo> <base-url> <cand-url> <out-prefix>   (writes <out-prefix>.json and <out-prefix>.txt)
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { kitContext } = require('./lib-telemetry.cjs');

const [repo, baseUrl, candUrl, outPrefix] = process.argv.slice(2);
if (!repo || !baseUrl || !candUrl || !outPrefix) { console.error('usage: node s5a-styles.cjs <repo> <base-url> <cand-url> <out-prefix>'); process.exit(4); }
const ROUTES = [
  ['seasons-index', '/seasons'], ['season-1964', '/seasons/1964'], ['club-fitzroy', '/clubs/fitzroy'], ['venues', '/venues'], ['coaches', '/coaches'],
  ['records-most-goals', '/records/most-goals'], ['brownlow-2003', '/brownlow/2003'], ['player-jack-dyer', '/players/jack-dyer-6244'], ['match-16726', '/matches/16726'],
  ['draft-1986', '/draft/1986'], ['hall-of-fame', '/hall-of-fame'], ['aflw-clubs', '/aflw/clubs'], ['compare-modern', '/players/compare?a=2604&b=10244'],
  ['match-search-filtered', '/match-search?search=1&season_min=2000&season_max=2005&margin_max=10'],
  ['players-CONTROL', '/players', true],
];
const WIDTHS = [360, 390, 834, 1440];
const SCHEMES = ['light', 'dark'];
const PROPS = ['display', 'position', 'left', 'right', 'top', 'zIndex', 'width', 'minWidth', 'maxWidth', 'height', 'overflowX', 'overflowY', 'backgroundColor', 'backgroundImage', 'color',
  'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor', 'borderCollapse', 'tableLayout',
  'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight',
  'letterSpacing', 'textAlign', 'textTransform', 'verticalAlign', 'whiteSpace', 'boxShadow', 'opacity', 'textDecorationLine'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// in-page capture
const capture = async (props) => {
  await document.fonts.ready;
  const r1 = (n) => Math.round(n * 10) / 10;
  const snap = (el) => {
    if (!el) return null;
    const cs = getComputedStyle(el); const rc = el.getBoundingClientRect();
    const o = { rect: [r1(rc.x + scrollX), r1(rc.y + scrollY), r1(rc.width), r1(rc.height)] };
    for (const p of props) o[p] = cs[p];
    return o;
  };
  const out = { tables: [], tableCount: document.querySelectorAll('table').length, scrollWidth: document.documentElement.scrollWidth, dataTheme: document.documentElement.getAttribute('data-theme') };
  [...document.querySelectorAll('table')].slice(0, 4).forEach((t, i) => {
    const wrap = t.closest('.table-wrap') || t.parentElement;
    const lastRow = [...t.querySelectorAll('tbody tr')].pop();
    out.tables.push({ i, table: snap(t), wrap: snap(wrap), wrapClass: wrap ? wrap.className : null, th: snap(t.querySelector('thead th')), firstCell: snap(t.querySelector('tbody tr > :first-child')),
      lastCell: snap(t.querySelector('tbody tr > :last-child')), lastRowFirstCell: snap(lastRow ? lastRow.firstElementChild : null) });
  });
  return out;
};

function diffSnap(a, b, where, outList) {
  if (!a || !b) { if ((a ?? null) !== (b ?? null)) outList.push({ where, left: a ? 'present' : 'absent', right: b ? 'present' : 'absent' }); return; }
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) outList.push({ where, prop: k, base: a[k], cand: b[k] });
  }
}

(async () => {
  const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
  const browser = await chromium.launch();
  const results = []; const lines = [];
  const sides = { base: baseUrl, cand: candUrl };
  for (const [name, route, control] of ROUTES) {
    for (const width of WIDTHS) {
      for (const scheme of SCHEMES) {
        const got = {};
        for (const [side, url] of Object.entries(sides)) {
          const ctx = await kitContext(browser, repo, url, { viewport: { width, height: 900 }, reducedMotion: 'reduce', colorScheme: scheme });
          try {
            const page = await ctx.newPage();
            const resp = await page.goto(url + route, { waitUntil: 'load', timeout: 60000 });
            await page.evaluate(() => document.fonts.ready.then(() => true));
            await sleep(500);
            got[side] = { status: resp.status(), ...(await page.evaluate(capture, PROPS)) };
          } finally { await ctx.close(); }
        }
        const diffs = [];
        if (got.base.status !== got.cand.status) diffs.push({ where: 'status', base: got.base.status, cand: got.cand.status });
        if (got.base.tableCount !== got.cand.tableCount) diffs.push({ where: 'tableCount', base: got.base.tableCount, cand: got.cand.tableCount });
        if (got.base.scrollWidth !== got.cand.scrollWidth) diffs.push({ where: 'scrollWidth', base: got.base.scrollWidth, cand: got.cand.scrollWidth });
        if (got.base.dataTheme !== got.cand.dataTheme) diffs.push({ where: 'dataTheme', base: got.base.dataTheme, cand: got.cand.dataTheme });
        for (let i = 0; i < Math.max(got.base.tables.length, got.cand.tables.length); i += 1) {
          const tb = got.base.tables[i]; const tc = got.cand.tables[i];
          if (!tb || !tc) { diffs.push({ where: `table${i}`, left: tb ? 'present' : 'absent', right: tc ? 'present' : 'absent' }); continue; }
          if (tb.wrapClass !== tc.wrapClass) diffs.push({ where: `table${i}.wrapClass`, base: tb.wrapClass, cand: tc.wrapClass });
          for (const part of ['table', 'wrap', 'th', 'firstCell', 'lastCell', 'lastRowFirstCell']) diffSnap(tb[part], tc[part], `table${i}.${part}`, diffs);
        }
        const rec = { name, route, width, scheme, control: !!control, status: `${got.base.status}/${got.cand.status}`, tables: got.base.tableCount, equal: diffs.length === 0, diffCount: diffs.length, diffs: diffs.slice(0, 40) };
        results.push(rec);
        lines.push(`${rec.equal ? 'EQUAL    ' : 'DIFFERENT'} ${name.padEnd(22)} ${String(width).padStart(4)} ${scheme.padEnd(5)} status ${rec.status} tables ${rec.tables}${rec.equal ? '' : ` diffs ${rec.diffCount}: ${diffs.slice(0, 4).map((d) => `${d.where}${d.prop ? `.${d.prop}` : ''} ${JSON.stringify(d.base ?? d.left)}->${JSON.stringify(d.cand ?? d.right)}`).join('; ').slice(0, 400)}`}`);
      }
    }
  }
  await browser.close();
  const nonControl = results.filter((r) => !r.control);
  const summary = { compared: nonControl.length, equal: nonControl.filter((r) => r.equal).length, differing: nonControl.filter((r) => !r.equal).map((r) => `${r.name}@${r.width}/${r.scheme}`),
    controlDifferences: results.filter((r) => r.control).map((r) => `${r.width}/${r.scheme}: ${r.equal ? 'EQUAL (control saw no difference)' : `${r.diffCount} diffs`}`) };
  fs.writeFileSync(`${outPrefix}.json`, JSON.stringify({ summary, widths: WIDTHS, schemes: SCHEMES, props: PROPS, results }, null, 2));
  lines.push('', `s5a-styles: ${summary.equal}/${summary.compared} unaffected (route, width, scheme) combinations equal; differing: ${summary.differing.length ? summary.differing.join(', ') : 'none'}`,
    `positive control /players: ${summary.controlDifferences.join(' | ')}`);
  fs.writeFileSync(`${outPrefix}.txt`, lines.join('\n') + '\n');
  console.log(lines.slice(-2).join('\n'));
})().catch((e) => { console.error('FAILED', e && e.stack || e); process.exit(1); });
