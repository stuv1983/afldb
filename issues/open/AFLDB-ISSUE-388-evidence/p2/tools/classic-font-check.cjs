'use strict';
// F-001 check: a Classic page never requests a design font file. The design files are identified by content: every
// .next/static/media file whose SHA-256 equals a committed file under src/lib/fonts/site-design/. Then every public
// and anonymous Classic route is loaded (1440 and 390, consent unanswered, beta cookie, loopback only), text at every
// weight is given time to settle (document.fonts.ready), and every font request is recorded. Also reports which
// families/weights Classic text asks for and which loaded faces serve them. Exit 1 if any design file is requested.
// Usage: node classic-font-check.cjs <repo-with-playwright> <url> <build-repo> <out.json>
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const [repo, url, br, out] = process.argv.slice(2);
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
const ROUTES = ['/', '/players/jack-dyer-6244', '/clubs/fitzroy', '/seasons/1964', '/search?q=zzqxv', '/about', '/privacy',
  '/afldb-design-check-404', '/aflw', '/beta', '/admin/login',
  // ISSUE-388 P2 instances (plan 12.5)
  '/players/martin-leslie-9175', '/players/jack-dyer-6244/matches', '/players/martin-leslie-9175/matches', '/draft', '/draft/1986', '/draft/1996'];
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
  const res = { buildId: fs.readFileSync(path.join(br, '.next/BUILD_ID'), 'utf8').trim(), designMediaFiles: [...designMedia].sort(), pages: {}, violations: [] };
  for (const width of [1440, 390]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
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
  console.log(JSON.stringify({ buildId: res.buildId, designMediaFiles: res.designMediaFiles.length, pages: Object.keys(res.pages).length,
    themes: [...new Set(Object.values(res.pages).map((p) => p.theme))], asked, loaded, violations: res.violations }, null, 1));
  process.exit(res.violations.length ? 1 : 0);
})().catch((e) => { console.error('FAILED', e && e.stack); process.exit(1); });
