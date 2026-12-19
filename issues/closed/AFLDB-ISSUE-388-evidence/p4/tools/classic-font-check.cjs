// deploy | ISSUE-388 P4 check that Classic pages never request design fonts
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// F-001 check (copied 11 Dec 2026 from p3/tools/classic-font-check.cjs, itself from P2; plan E1 "no design font request"): a Classic
// page never requests a design font file. The design files are identified by content: every .next/static/media file whose SHA-256
// equals a committed file under src/lib/fonts/site-design/. Then every public and anonymous Classic route is loaded (1440 and 390,
// consent unanswered, beta cookie, loopback only), text at every weight is given time to settle (document.fonts.ready), and
// every font request is recorded. Also reports which families/weights Classic text asks for and which loaded faces serve them.
// Exit 1 if any design file is requested. ISSUE-388 P4: the route list is the P1/P2 list plus every route instance of
// routes.cjs (the P4, P3 and P2 instances, the 404 states included, redirects excluded: the browser follows a redirect to a route
// already in the list).
// Usage: node classic-font-check.cjs <repo-with-playwright> <url> <build-repo> <out.json>   (FONT_DIR overrides the font folder)
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const { pick } = require('./routes.cjs');
const [repo, url, br, out] = process.argv.slice(2);
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
// `/search?q=zzqxv` of the P2 list is DROPPED: no P4 pass uses /search (plan 15 "expected tagged-row count is 0"; untagged DB writes are
// excluded), and the requests below also carry the run tag, so any row an unexpected render logs is tagged and counted.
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
const env = Object.fromEntries(fs.readFileSync(path.join(br, '.env'), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && l[0] !== '#' && l.includes('='))
  .map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')]; }));
(async () => {
  const browser = await chromium.launch();
  const res = { buildId: fs.readFileSync(path.join(br, '.next/BUILD_ID'), 'utf8').trim(), routes: ROUTES.length, designMediaFiles: [...designMedia].sort(), pages: {}, violations: [] };
  for (const width of [1440, 390]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, extraHTTPHeaders: { 'x-afldb-run-tag': 'afldb-issue388-p4' } });
    const claim = Buffer.from(JSON.stringify({ v: 1, kind: 'beta', sub: 'probe', exp: Math.floor(Date.now() / 1000) + 3600, epoch: Number(env.AFLDB_BETA_EPOCH || 1) }));
    await ctx.addCookies([{ name: 'afldb_beta', value: `${claim.toString('base64url')}.${crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(claim).digest().toString('base64url')}`, url }]);
    await ctx.route('**/*', (r) => { const h = new URL(r.request().url()).hostname; return h === '127.0.0.1' || h === 'localhost' ? r.continue() : r.abort(); });
    const page = await ctx.newPage();
    for (const route of ROUTES) {
      const files = new Set();
      const onReq = (r) => { const u = new URL(r.url()); if (u.pathname.startsWith('/_next/static/media/')) files.add(path.basename(u.pathname)); };
      page.on('request', onReq);
      const resp = await page.goto(url + route, { waitUntil: 'networkidle' });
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
  fs.writeFileSync(out, JSON.stringify(res, null, 1));
  const asked = {}; for (const p of Object.values(res.pages)) for (const [k, n] of Object.entries(p.asked)) asked[k] = (asked[k] || 0) + n;
  const loaded = [...new Set(Object.values(res.pages).flatMap((p) => p.loaded))].sort();
  console.log(JSON.stringify({ buildId: res.buildId, routes: res.routes, designMediaFiles: res.designMediaFiles.length, pages: Object.keys(res.pages).length,
    themes: [...new Set(Object.values(res.pages).map((p) => p.theme))], asked, loaded, violations: res.violations }, null, 1));
  process.exit(res.violations.length ? 1 : 0);
})().catch((e) => { console.error('FAILED', e && e.stack); process.exit(1); });
