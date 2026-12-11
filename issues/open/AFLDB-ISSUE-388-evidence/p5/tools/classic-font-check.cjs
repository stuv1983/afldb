// deploy | ISSUE-388 P5 check that Classic pages never request design fonts
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// F-001 check (adapted 12 Dec 2026 from p4/tools/classic-font-check.cjs, itself from P3 and P2; plan E1 "no design font request"): a Classic
// page never requests a design font file. The design files are identified by content: every .next/static/media file whose SHA-256
// equals a committed file under src/lib/fonts/site-design/. Then every public and anonymous Classic route is loaded (1440 and 390,
// consent unanswered, beta cookie, loopback only), text at every weight is given time to settle (document.fonts.ready), and
// every font request is recorded. Also reports which families/weights Classic text asks for and which loaded faces serve them.
// Exit 1 if any design file is requested. The route list is the P1/P2 list plus every route instance of routes.cjs (the P5, P4, P3 and P2
// instances, the 404 states included, redirects excluded: the browser follows a redirect to a route already in the list).
// ISSUE-388 P5: every browser context is a lib-telemetry loopback context (run-tag header, beacons answered locally and counted, foreign origins
// blocked, a logging /search load paced and ledgered under AFLDB_P5_TELEMETRY_DIR, AFLDB_P5_PASS_ID and AFLDB_P5_PLANNED_LOADS). The logging
// instances in the list are loaded once per width (two loads each); the planned-load count for the pass must say so.
// E1-early F-003: a /search route navigates with waitUntil 'load', awaits document.fonts.ready and a fixed settle (lib-telemetry gotoSettled); a Next prefetch of a
// link on the page stays pending there, so networkidle never arrives. Every other route keeps networkidle.
// Usage: node classic-font-check.cjs <repo-with-playwright> <url> <build-repo> <out.json>   (FONT_DIR overrides the font folder)
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const { pick } = require('./routes.cjs');
const { makeTarget, readEnv, betaCookie, gotoSettled } = require('./lib-telemetry.cjs');
const [repo, url, br, out] = process.argv.slice(2);
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
const ROUTES = [...new Set(['/', '/players/jack-dyer-6244', '/clubs/fitzroy', '/seasons/1964', '/about', '/privacy',
  '/afldb-design-check-404', '/aflw', '/beta', '/admin/login',
  ...pick('all').filter((r) => !r.noCapture).map((r) => r.path)])];
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const fontDir = process.env.FONT_DIR || path.join(br, 'src/lib/fonts/site-design'); // base builds have no design fonts: pass the candidate's
const committed = new Set();
for (const sub of fs.readdirSync(fontDir, { withFileTypes: true })) if (sub.isDirectory())
  for (const f of fs.readdirSync(path.join(fontDir, sub.name))) if (f.endsWith('.woff2')) committed.add(sha(path.join(fontDir, sub.name, f)));
const mediaDir = path.join(br, '.next/static/media');
const designMedia = new Set(fs.readdirSync(mediaDir).filter((f) => committed.has(sha(path.join(mediaDir, f)))));
const env = readEnv(path.join(br, '.env'));
(async () => {
  const target = makeTarget({ cls: 'loopback', base: url, build: path.basename(path.dirname(br)), tool: 'classic-font-check' });
  const browser = await chromium.launch();
  const res = { buildId: fs.readFileSync(path.join(br, '.next/BUILD_ID'), 'utf8').trim(), routes: ROUTES.length, designMediaFiles: [...designMedia].sort(), pages: {}, violations: [] };
  for (const width of [1440, 390]) {
    const ctx = await target.newContext(browser, { viewport: { width, height: 900 } });
    await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env), url }]);
    const page = await ctx.newPage();
    for (const route of ROUTES) {
      const files = new Set();
      const onReq = (r) => { const u = new URL(r.url()); if (u.pathname.startsWith('/_next/static/media/')) files.add(path.basename(u.pathname)); };
      page.on('request', onReq);
      const resp = await gotoSettled(page, url + route);   // F-003: /search routes use load + document.fonts.ready + a fixed settle (networkidle never arrives there)
      const info = await page.evaluate(async () => {
        await document.fonts.ready;
        const asked = {};
        for (const el of document.querySelectorAll('body *')) {
          if (!['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE'].includes(el.tagName) === false) continue;
          if (![...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) continue;
          const cs = getComputedStyle(el); const k = `${cs.fontFamily.split(',')[0].trim().replace(/["']/g, '')}|${cs.fontWeight}|${cs.fontStyle}`;
          asked[k] = (asked[k] || 0) + 1;
        }
        return { design: document.querySelector('.site-design')?.getAttribute('data-site-design') ?? 'classic',
          theme: document.documentElement.dataset.siteTheme ?? null, asked,
          loaded: [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family}|${f.weight}|${f.style}`))].sort() };
      });
      await page.waitForTimeout(300);
      page.off('request', onReq);
      const req = [...files].sort();
      const bad = req.filter((f) => designMedia.has(f));
      res.pages[`${width}|${route}`] = { status: resp ? resp.status() : null, ...info, mediaRequests: req, designFileRequests: bad };
      if (info.design !== 'classic') res.violations.push({ page: `${width}|${route}`, problem: `not Classic: ${info.design}` });
      if (bad.length) res.violations.push({ page: `${width}|${route}`, problem: `design font files requested: ${bad.join(', ')}` });
    }
    await ctx.close();
  }
  await browser.close();
  res.telemetry = target.report();
  fs.writeFileSync(out, JSON.stringify(res, null, 1));
  const asked = {}; for (const p of Object.values(res.pages)) for (const [k, n] of Object.entries(p.asked)) asked[k] = (asked[k] || 0) + n;
  const loaded = [...new Set(Object.values(res.pages).flatMap((p) => p.loaded))].sort();
  console.log(JSON.stringify({ buildId: res.buildId, routes: res.routes, designMediaFiles: res.designMediaFiles.length, pages: Object.keys(res.pages).length,
    themes: [...new Set(Object.values(res.pages).map((p) => p.theme))], asked, loaded, violations: res.violations,
    telemetry: { logging: res.telemetry.logging, beacons: res.telemetry.beacons, blocked: res.telemetry.blocked.length } }, null, 1));
  process.exit(res.violations.length ? 1 : 0);
})().catch((e) => { console.error('FAILED', e && e.stack); process.exit(1); });
