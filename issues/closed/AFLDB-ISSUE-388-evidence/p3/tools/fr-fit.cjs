// deploy | ISSUE-388 P3 Footy Record desktop table fit probe at 1440
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P3 (generalised 11 Dec 2026 from p2/tools/p2f11-fr.cjs; plan P3-I-9, E5, lesson P2-F11): on a loopback build, for each
// route, load it at the given widths (default 1440; consent declined, beta cookie, loopback only) and for EVERY table region
// ([data-ds-table] wrapper holding a [data-ds-scroll] region, or a bare [data-ds-scroll]) measure whether the table fits its
// container: region.scrollWidth <= region.clientWidth. Also reports page-level overflow (documentElement.scrollWidth vs
// innerWidth), the table width, and whether every header cell sits inside the region. Per-table JSON; read-only GET requests.
// Gate: a table that does NOT fit at a width >= 1000 (the FR desktop condition) or a page that scrolls sideways at any width is a
// failure (exit 1). Fits at narrower widths are recorded, not gated (a named scroll region is the I-6 rule there).
// Default routes: the P3 routes that carry a design body, minus the two compare pages (their tables are the shared Classic view,
// declared I-6 exception; their E5 is "no page-level sideways scroll", which this tool still gates through pageOverflow).
// Usage: node fr-fit.cjs <repo-with-playwright> <build-repo-with-.env> <base-url> <out.json> [--routes /a,/b] [--widths 1440,834,390]
//                        [--design footy-record]
//   --design: refuse a page whose [data-site-design] is not that design (guards against measuring a Classic answer)
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const { pick } = require('./routes.cjs');

const argv = process.argv.slice(2);
const [PW, BUILD, BASE, OUT] = argv;
const opt = (name) => { const i = argv.indexOf(name); return i > 3 ? argv[i + 1] : null; };
const { chromium } = createRequire(path.join(PW, 'package.json'))('@playwright/test');
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(BASE)) throw new Error('refuse non-loopback');
const WIDTHS = (opt('--widths') || '1440').split(',').map(Number);
const DESIGN = opt('--design');
const ROUTES = opt('--routes')
  ? opt('--routes').split(',')
  : pick('p3').filter((r) => r.pageId && !/compare$/.test(r.pageId)).map((r) => r.path);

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
const env = readEnv(path.join(BUILD, '.env'));
const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function betaCookie() {
  const claim = { v: 1, kind: 'beta', sub: 'probe', exp: Math.floor(Date.now() / 1000) + 6 * 3600, epoch: Number(env.AFLDB_BETA_EPOCH || 1) };
  const payload = Buffer.from(JSON.stringify(claim));
  return `${b64u(payload)}.${b64u(crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(payload).digest())}`;
}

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
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, extraHTTPHeaders: { 'x-afldb-run-tag': 'afldb-issue388-p3' } });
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
    for (const p of ROUTES) {
      const page = await ctx.newPage();
      const resp = await page.goto(BASE + p, { waitUntil: 'networkidle' });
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
  fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
  for (const [k, m] of Object.entries(result.pages)) {
    console.log(k, 'status', m.status, 'page', `${m.scrollWidth}/${m.innerWidth}`, 'design', m.design, 'id', m.pageId, 'tables', m.tables.length,
      m.tables.map((t) => `${t.name}:${t.region.scrollWidth}/${t.region.clientWidth}${t.region.fits ? ' fits' : ' NOFIT'}`).join(' '));
  }
  console.log(`blocked ${result.blocked.length}; failures ${result.failures.length}${result.failures.length ? `: ${JSON.stringify(result.failures.slice(0, 10))}` : ''}`);
  process.exit(result.failures.length ? 1 : 0);
})().catch((e) => { console.error(String((e && e.message) || e)); process.exit(1); });
