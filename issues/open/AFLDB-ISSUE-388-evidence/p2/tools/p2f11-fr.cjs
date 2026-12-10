// deploy | ISSUE-388 P2-F11 measurement: Footy Record draft picks table fit at 1440/834/390 on a loopback build
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');

const CAND = process.argv[2];   // candidate repo (Playwright resolved from here)
const FR = process.argv[3];     // FR build repo (its .env mints the beta cookie)
const BASE = process.argv[4];   // http://127.0.0.1:3893
const OUT = process.argv[5];
const req = createRequire(path.join(CAND, 'package.json'));
const { chromium } = req('@playwright/test');
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(BASE)) throw new Error('refuse non-loopback');

function readEnv(file) {
  const env = {};
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#') || !t.includes('=')) continue;
    const i = t.indexOf('=');
    let v = t.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    env[t.slice(0, i).trim()] = v;
  }
  return env;
}
const env = readEnv(path.join(FR, '.env'));
const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function betaCookie() {
  const claim = { v: 1, kind: 'beta', sub: 'probe', exp: Math.floor(Date.now() / 1000) + 6 * 3600, epoch: Number(env.AFLDB_BETA_EPOCH || 1) };
  const payload = Buffer.from(JSON.stringify(claim));
  return `${b64u(payload)}.${b64u(crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(payload).digest())}`;
}

(async () => {
  const browser = await chromium.launch();
  const result = { at: new Date().toISOString(), base: BASE, blocked: [], widths: {} };
  for (const width of [1440, 834, 390]) {
    result.widths[width] = {};
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, extraHTTPHeaders: { 'x-afldb-run-tag': 'afldb-issue388-p2' } });
    await ctx.addCookies([
      { name: 'afldb_beta', value: betaCookie(), url: BASE },
      { name: 'afldb_consent', value: 'declined', url: BASE },
    ]);
    await ctx.route('**/*', (route) => {
      const h = new URL(route.request().url()).hostname;
      if (h === '127.0.0.1' || h === 'localhost') return route.continue();
      result.blocked.push(route.request().url().replace(/\?.*$/, ''));
      return route.abort();
    });
    for (const p of ['/draft/1986', '/draft/1996']) {
      const page = await ctx.newPage();
      const resp = await page.goto(BASE + p, { waitUntil: 'networkidle' });
      const m = await page.evaluate(() => {
        const doc = document.documentElement;
        const out = { finalPath: location.pathname, scrollWidth: doc.scrollWidth, innerWidth: window.innerWidth };
        const region = document.querySelector('[data-ds-table="picks"] [data-ds-scroll]');
        if (!region) { out.region = null; return out; }
        const rr = region.getBoundingClientRect();
        const table = region.querySelector('table');
        out.region = { scrollWidth: region.scrollWidth, clientWidth: region.clientWidth, left: rr.left, right: rr.right, fits: region.scrollWidth <= region.clientWidth };
        out.tableWidth = table ? table.getBoundingClientRect().width : null;
        out.headers = [...region.querySelectorAll('thead th')].map((th) => {
          const r = th.getBoundingClientRect();
          return { text: (th.textContent || '').trim(), left: Math.round(r.left * 10) / 10, right: Math.round(r.right * 10) / 10, insideRegion: r.right <= rr.right + 0.5 && r.left >= rr.left - 0.5 };
        });
        return out;
      });
      m.status = resp ? resp.status() : null;
      m.pageOverflow = m.scrollWidth > m.innerWidth;
      result.widths[width][p] = m;
      await page.close();
    }
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
  for (const w of Object.keys(result.widths)) for (const p of Object.keys(result.widths[w])) {
    const m = result.widths[w][p];
    console.log(w, p, 'status', m.status, 'path', m.finalPath, 'page', m.scrollWidth + '/' + m.innerWidth, 'region', m.region ? `${m.region.scrollWidth}/${m.region.clientWidth} fits=${m.region.fits}` : 'none',
      'headers inside', m.headers ? m.headers.filter((h) => h.insideRegion).length + '/' + m.headers.length : '-');
  }
  console.log('blocked', result.blocked.length);
})().catch((e) => { console.error(String(e && e.message || e)); process.exit(1); });
