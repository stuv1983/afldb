'use strict';
// S6b post-deploy smoke (brief 94 step 6 as amended by 122, 16 Dec 2026): anonymous Classic loads of /aflw, its nine child route families, /about and /privacy at 390 and 1440, light scheme,
// on the DEV cluster through the kit's cluster target (a logging /search is refused and aborted, beacons swallowed). Adapted from p5/results/dev2-smoke.cjs.
// Saves frames, reports status, page overflow, h1 (against the E7 seo-compare capture of the same release; the step 0 JSON was overwritten, see F-S6b-01) and data-ds-page / .site-design counts.
// Usage: node s6b-smoke.cjs <repo> <base-url> <out-dir> <seo-compare.json>     (AFLDB_KIT_DIR and AFLDB_P5_TELEMETRY_DIR required)
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const K = process.env.AFLDB_KIT_DIR;
const { makeTarget, readEnv, betaCookie, gotoSettled } = require(`${K}/lib-telemetry.cjs`);
const { probeInPage, overflows } = require(`${K}/probe-overflow.cjs`);
const [repo, url, outDir, seoFile] = process.argv.slice(2);
const inst = JSON.parse(fs.readFileSync(path.join(K, 'instances.json'), 'utf8'));
const byName = Object.fromEntries(inst.p6_routes.map((r) => [r.name, r.path]));
const NAMES = ['aflw-home', 'aflw-seasons', 'aflw-season-2017', 'aflw-clubs', 'aflw-club-mel', 'aflw-match-2017-gf', 'aflw-players', 'aflw-player-long-career', 'aflw-ms-default', 'aflw-venues', 'about', 'privacy'];
const ROUTES = NAMES.map((n) => { if (!byName[n]) throw new Error(`route ${n} is not in instances.json`); return [n, byName[n]]; });
const norm = (s) => String(s).replace(/\s+/g, ' ').trim();
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
  const env = readEnv(path.join(repo, '.env'));
  const ref = JSON.parse(fs.readFileSync(seoFile, 'utf8'));
  const refBy = Object.fromEntries(ref.results.map((r) => [r.route, r]));
  const target = makeTarget({ cls: 'cluster', base: url, build: 'dev-s6b-smoke', tool: 's6b-smoke', telemetryDir: process.env.AFLDB_P5_TELEMETRY_DIR });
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
      const siteDesign = await page.evaluate(() => document.querySelectorAll('.site-design').length);
      const file = `${width}-${name}.png`;
      await page.screenshot({ path: path.join(outDir, file), fullPage: true });
      const want = refBy[name] && refBy[name].classic ? refBy[name].classic.h1 : undefined;
      const got = h1s.map(norm);
      const wantArr = Array.isArray(want) ? want.map(norm) : want == null ? [] : [norm(want)];
      rows.push({ width, name, route, status: resp ? resp.status() : null, scrollWidth: m.scrollWidth, innerWidth: m.innerWidth, overflow: overflows(m), h1: got, h1Ref: wantArr, h1Equal: JSON.stringify(got) === JSON.stringify(wantArr), h1Present: got.length > 0, dsPage, siteDesign, frame: file });
      await page.close();
    }
    await ctx.close();
  }
  await browser.close();
  const report = target.report();
  fs.writeFileSync(path.join(outDir, 'smoke.json'), JSON.stringify({ at: new Date().toISOString(), telemetry: report, rows }, null, 1));
  for (const r of rows) console.log(`${r.width}|${r.route} status=${r.status} scrollWidth=${r.scrollWidth}/${r.innerWidth} overflow=${r.overflow} h1=${JSON.stringify(r.h1)} h1Equal=${r.h1Equal} dsPage=${r.dsPage} siteDesign=${r.siteDesign}`);
  const over = rows.filter((r) => r.overflow).length; const noH1 = rows.filter((r) => !r.h1Present).length; const neq = rows.filter((r) => !r.h1Equal).length;
  const ds = rows.filter((r) => r.dsPage || r.siteDesign).length; const bad = rows.filter((r) => r.status !== 200).length;
  console.log(`smoke: ${rows.length} loads, non-200 ${bad}, overflow ${over}, no h1 ${noH1}, h1 differs from reference ${neq}, data-ds-page or .site-design ${ds}; beacons ${report.beacons}, logging ${report.logging}, aborts ${report.aborts.length}, refused ${report.refused.length}, blocked ${report.blocked.length}`);
  process.exit(over || noH1 || neq || ds || bad ? 1 : 0);
})().catch((e) => { console.error('FAILED', e && e.stack); process.exit(1); });
