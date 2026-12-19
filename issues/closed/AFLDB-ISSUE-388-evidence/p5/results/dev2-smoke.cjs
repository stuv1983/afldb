'use strict';
// N11 post-deploy smoke (14 Dec 2026): anonymous Classic loads of the eight P5 routes at 390 and 1440, light scheme, on the DEV cluster
// through the kit's cluster target (a logging /search is refused, beacons swallowed). Saves frames, reports overflow, h1 and status.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const K = process.env.AFLDB_KIT_DIR;
const { makeTarget, readEnv, betaCookie, gotoSettled } = require(`${K}/lib-telemetry.cjs`);
const { probeInPage, overflows } = require(`${K}/probe-overflow.cjs`);
const [repo, url, outDir, preSeo] = process.argv.slice(2);
const ROUTES = [
  ['search-none', '/search'],
  ['qm-bare-404', '/search/qualifying-matches'],
  ['ms-examples', '/match-search'],
  ['players-default', '/players'],
  ['compare-pick', '/players/compare'],
  ['match-16726-bv-full', '/matches/16726'],
  ['venue-mcg-p1', '/venues/melbourne-cricket-ground/matches'],
  ['grid-default', '/grid-solver'],
];
const norm = (s) => String(s).replace(/\s+/g, ' ').trim();
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
  const env = readEnv(path.join(repo, '.env'));
  const pre = JSON.parse(fs.readFileSync(preSeo, 'utf8'));
  const preBy = Object.fromEntries(pre.results.map((r) => [r.route, r]));
  const target = makeTarget({ cls: 'cluster', base: url, build: 'dev-smoke', tool: 'n11-smoke', telemetryDir: process.env.AFLDB_P5_TELEMETRY_DIR });
  const browser = await chromium.launch();
  const rows = [];
  for (const width of [390, 1440]) {
    const ctx = await target.newContext(browser, { viewport: { width, height: 900 }, colorScheme: 'light' });
    await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url }, { name: 'afldb_consent', value: 'declined', url }]);
    for (const [name, route] of ROUTES) {
      const page = await ctx.newPage();
      const resp = await gotoSettled(page, url + route);
      await page.waitForTimeout(500);
      const m = await page.evaluate(probeInPage);
      const h1s = await page.evaluate(() => [...document.querySelectorAll('h1')].map((e) => e.textContent));
      const dsPage = await page.evaluate(() => document.querySelectorAll('[data-ds-page]').length);
      const file = `${width}-${name}.png`;
      await page.screenshot({ path: path.join(outDir, file), fullPage: true });
      const want = preBy[name] && preBy[name].classic ? preBy[name].classic.h1 : undefined;
      const got = h1s.map(norm);
      const wantArr = Array.isArray(want) ? want.map(norm) : want == null ? [] : [norm(want)];
      const h1Equal = JSON.stringify(got) === JSON.stringify(wantArr);
      rows.push({ width, name, route, status: resp ? resp.status() : null, scrollWidth: m.scrollWidth, innerWidth: m.innerWidth, overflow: overflows(m), h1: got, h1Pre: wantArr, h1Equal, h1Present: got.length > 0, dsPage, frame: file });
      await page.close();
    }
    await ctx.close();
  }
  await browser.close();
  const report = target.report();
  fs.writeFileSync(path.join(outDir, 'smoke.json'), JSON.stringify({ at: new Date().toISOString(), telemetry: report, rows }, null, 1));
  for (const r of rows) console.log(`${r.width}|${r.route} status=${r.status} scrollWidth=${r.scrollWidth}/${r.innerWidth} overflow=${r.overflow} h1=${JSON.stringify(r.h1)} h1Equal=${r.h1Equal} dsPage=${r.dsPage}`);
  const over = rows.filter((r) => r.overflow).length; const noH1 = rows.filter((r) => !r.h1Present).length; const neq = rows.filter((r) => !r.h1Equal).length; const ds = rows.filter((r) => r.dsPage).length;
  console.log(`smoke: ${rows.length} loads, overflow ${over}, no h1 ${noH1}, h1 differs from step 0 ${neq}, data-ds-page ${ds}; beacons ${report.beacons}, logging ${report.logging}, aborts ${report.aborts.length}, refused ${report.refused.length}, blocked ${report.blocked.length}`);
  process.exit(over || noH1 || neq || ds ? 1 : 0);
})().catch((e) => { console.error('FAILED', e && e.stack); process.exit(1); });
