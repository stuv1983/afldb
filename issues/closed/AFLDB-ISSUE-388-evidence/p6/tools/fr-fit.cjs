// deploy | ISSUE-388 P5 Footy Record desktop table fit probe at 1440
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P5 (adapted 12 Dec 2026 from p4/tools/fr-fit.cjs, itself from p3/tools/fr-fit.cjs and p2/tools/p2f11-fr.cjs; plan E9, lesson P2-F11): on a
// loopback build, for each route, load it at the given widths (default 1440; consent declined, beta cookie, loopback only) and for
// EVERY table region ([data-ds-table] wrapper holding a [data-ds-scroll] region, or a bare [data-ds-scroll]) measure whether the
// table fits its container: region.scrollWidth <= region.clientWidth. Also reports page-level overflow (documentElement.scrollWidth
// vs innerWidth), the table width, and whether every header cell sits inside the region. Per-table JSON; read-only GET requests.
// Gate: a table that does NOT fit at a width >= 1000 (the FR desktop condition) or a page that scrolls sideways at any width is a
// failure (exit 1). Fits at narrower widths are recorded, not gated (a named scroll region is the I-6 rule there).
// Default routes: the P5 instances (group p5all) that carry a design body (the 404 and redirect states carry none), minus any compare page.
// P5: every context is a lib-telemetry loopback context (run-tag header, beacons answered locally and counted, foreign origins blocked, a logging
// /search load paced and ledgered under AFLDB_P5_TELEMETRY_DIR; AFLDB_P5_PASS_ID and AFLDB_P5_PLANNED_LOADS set the budget). The loopback class refuses a
// base outside 127.0.0.1:3890-3899.
// E1-early F-003: a /search route is navigated with waitUntil 'load' + document.fonts.ready + a fixed settle of at most 1 s (lib-telemetry gotoSettled).
// Usage: node fr-fit.cjs <repo-with-playwright> <build-repo-with-.env> <base-url> <out.json> [--routes /a,/b] [--widths 1440,834,390]
//                        [--design footy-record]
//   --design: refuse a page whose [data-site-design] is not that design (guards against measuring a Classic answer)
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const { pick } = require('./routes.cjs');
const { makeTarget, readEnv, betaCookie, gotoSettled } = require('./lib-telemetry.cjs');

const argv = process.argv.slice(2);
const [PW, BUILD, BASE, OUT] = argv;
const opt = (name) => { const i = argv.indexOf(name); return i > 3 ? argv[i + 1] : null; };
const { chromium } = createRequire(path.join(PW, 'package.json'))('@playwright/test');
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(BASE)) throw new Error('refuse non-loopback');
const TARGET = makeTarget({ cls: 'loopback', base: BASE, build: path.basename(path.dirname(BUILD)), tool: 'fr-fit' });
const WIDTHS = (opt('--widths') || '1440').split(',').map(Number);
const DESIGN = opt('--design');
const ROUTES = opt('--routes')
  ? opt('--routes').split(',')
  : pick('p5all').filter((r) => r.pageId && !/compare$/.test(r.pageId)).map((r) => r.path);

const env = readEnv(path.join(BUILD, '.env'));

// Runs in the page: one record per table region.
function measure() {
  const doc = document.documentElement;
  const out = { finalPath: location.pathname, scrollWidth: doc.scrollWidth, innerWidth: window.innerWidth,
    design: document.querySelector('[data-site-design]')?.getAttribute('data-site-design') ?? null,
    pageId: document.querySelector('[data-ds-page]')?.getAttribute('data-ds-page') ?? null, tables: [] };
  const seen = new Set();
  const record = (name, region) => {
    if (!region || seen.has(region)) return;
    seen.add(region);
    const rr = region.getBoundingClientRect();
    const table = region.querySelector('table');
    out.tables.push({
      name,
      region: { scrollWidth: region.scrollWidth, clientWidth: region.clientWidth, left: Math.round(rr.left), right: Math.round(rr.right),
        fits: region.scrollWidth <= region.clientWidth },
      tableWidth: table ? Math.round(table.getBoundingClientRect().width * 10) / 10 : null,
      headersInside: [...region.querySelectorAll('thead th')].map((th) => {
        const r = th.getBoundingClientRect();
        return r.right <= rr.right + 0.5 && r.left >= rr.left - 0.5;
      }),
    });
  };
  for (const w of document.querySelectorAll('[data-ds-table]')) {
    record(w.getAttribute('data-ds-table') || 'unnamed', w.matches('[data-ds-scroll]') ? w : w.querySelector('[data-ds-scroll]'));
  }
  let n = 0;
  for (const r of document.querySelectorAll('[data-ds-scroll]')) record(`unnamed-${(n += 1)}`, r);
  return out;
}

(async () => {
  const browser = await chromium.launch();
  const result = { at: new Date().toISOString(), base: BASE, widths: WIDTHS, expectDesign: DESIGN, blocked: [], pages: {}, failures: [] };
  for (const width of WIDTHS) {
    const ctx = await TARGET.newContext(browser, { viewport: { width, height: 900 } });
    await ctx.addCookies([
      { name: 'afldb_beta', value: betaCookie(env), url: BASE },
      { name: 'afldb_consent', value: 'declined', url: BASE },
    ]);
    for (const p of ROUTES) {
      const page = await ctx.newPage();
      const resp = await gotoSettled(page, BASE + p);   // F-003: /search = load + document.fonts.ready + fixed settle; other routes networkidle
      const m = await page.evaluate(measure);
      m.status = resp ? resp.status() : null;
      m.pageOverflow = m.scrollWidth > m.innerWidth;
      const key = `${width}|${p}`;
      result.pages[key] = m;
      if (DESIGN && m.design !== DESIGN) result.failures.push({ page: key, problem: `design is ${m.design}, expected ${DESIGN}` });
      if (m.pageOverflow) result.failures.push({ page: key, problem: `page scrolls sideways ${m.scrollWidth}/${m.innerWidth}` });
      if (width >= 1000) for (const t of m.tables) if (!t.region.fits) result.failures.push({ page: key, problem: `table ${t.name} does not fit ${t.region.scrollWidth}/${t.region.clientWidth}` });
      await page.close();
    }
    await ctx.close();
  }
  await browser.close();
  result.telemetry = TARGET.report();
  result.blocked = result.telemetry.blocked;
  fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
  for (const [k, m] of Object.entries(result.pages)) {
    console.log(k, 'status', m.status, 'page', `${m.scrollWidth}/${m.innerWidth}`, 'design', m.design, 'id', m.pageId, 'tables', m.tables.length,
      m.tables.map((t) => `${t.name}:${t.region.scrollWidth}/${t.region.clientWidth}${t.region.fits ? ' fits' : ' NOFIT'}`).join(' '));
  }
  console.log(`logging loads ${result.telemetry.logging}; beacons swallowed ${result.telemetry.beacons}; blocked ${result.blocked.length}; failures ${result.failures.length}${result.failures.length ? `: ${JSON.stringify(result.failures.slice(0, 10))}` : ''}`);
  process.exit(result.failures.length ? 1 : 0);
})().catch((e) => { console.error(String((e && e.message) || e)); process.exit(1); });
