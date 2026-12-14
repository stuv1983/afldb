// deploy | ISSUE-388 P6 error-boundary fault-injection pilot browser probe
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P6 (new, 15 Dec 2026; plan PLAN-issue388-p6-execution.md P6-I-3 (b), E6, stage E1-early; R22-388-06, R22-388-26).
// Drives ONE loopback build server that was started with DATABASE_URL, AFLDB_AUTH_DATABASE_URL and AFLDB_IMPORT_DATABASE_URL all
// overridden in the PROCESS environment to a closed loopback port (fault-serve in run.sh / serve.sh with FAULT=1), so every
// force-dynamic AFLW page throws while rendering and the root error boundary (src/app/error.tsx, unchanged) renders.
// For each route x scheme (light: no stored theme; dark: localStorage afldb-theme=dark before load) at each width it records:
//   status, x-nextjs-cache, whether main#main > .empty exists and sits inside .site-design (design wrapper), the h1, the digest line,
//   html[data-theme], body background, the console inventory (type + first 160 chars), page errors, the /api/health-event beacon
//   payload(s) (intercepted and answered 204 here, so nothing reaches the server), "Try again" keyboard focusability (Tab order reaches
//   it and :focus-visible matches) and, after a click, every request the page sends in 4 s (the re-request question) and whether the
//   boundary is still shown. A full-page PNG per frame goes to <out>/frames/ (images are copied to reports/ui-evidence, never committed).
// Sends x-afldb-run-tag afldb-issue388-p6 on every request; the AFLW routes are non-logging; the beacon never leaves the browser.
// Writes nothing to any database. Prints no secret: the beta cookie is derived in memory from the workspace .env and never printed.
// Usage: node fault-pilot.cjs <workspace-repo> <base-url> <label> <out-dir> [--routes /a,/b] [--widths 1440,390,360]
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { readEnv, betaCookie, RUN_TAG, RUN_TAG_HEADER } = require('./lib-telemetry.cjs');

const argv = process.argv.slice(2);
const [repo, url, label, out] = argv;
const flag = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const ROUTES = (flag('--routes') || '/aflw/clubs,/aflw/seasons,/aflw/venues').split(',');
const WIDTHS = (flag('--widths') || '1440').split(',').map(Number);
const u = new URL(url);
if (!['127.0.0.1', 'localhost'].includes(u.hostname) || !/^389[0-9]$/.test(u.port)) { console.error(`REFUSE ${url} (loopback 3890-3899 only)`); process.exit(4); }

const inPage = () => {
  const main = document.querySelector('main#main');
  // E1-early correction (15 Dec): Classic wraps page content (main#main > .container > .empty), so the boundary is found anywhere
  // under main#main and `emptyDirectChild` (the design-frame form, plan section 1) is recorded separately with the parent chain.
  const empty = document.querySelector('main#main .empty');
  const h1 = document.querySelector('main#main h1');
  const ref = empty ? empty.querySelector('.empty-reference') : null;
  const btn = empty ? [...empty.querySelectorAll('button')].find((b) => /Try again/.test(b.textContent || '')) : null;
  const link = empty ? empty.querySelector('a.btn-secondary') : null;
  const cs = (el) => (el ? getComputedStyle(el) : null);
  const chain = [];
  for (let el = empty ? empty.parentElement : null; el && el !== document.body; el = el.parentElement) {
    chain.push(`${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${el.className && typeof el.className === 'string' ? `.${el.className.trim().split(/\s+/).join('.')}` : ''}`);
    if (el === main) break;
  }
  return {
    title: document.title,
    mainPresent: !!main,
    mainClass: main ? main.className : null,
    emptyPresent: !!empty,
    emptyDirectChild: !!document.querySelector('main#main > .empty'),
    emptyParents: chain,
    mainOutline: main ? [...main.children].map((c) => `${c.tagName.toLowerCase()}.${String(c.className).trim().split(/\s+/).join('.')}`).slice(0, 6) : null,
    insideDesignWrapper: !!(empty && empty.closest('.site-design')),
    designWrapper: document.querySelector('.site-design') ? document.querySelector('.site-design').className : null,
    dsPage: document.querySelector('[data-ds-page]') ? document.querySelector('[data-ds-page]').getAttribute('data-ds-page') : null,
    h1: h1 ? h1.textContent.trim() : null,
    digestLine: ref ? ref.textContent.trim().replace(/[0-9a-f]{6,}/gi, '<digest>') : null,
    tryAgain: !!btn,
    secondaryLink: link ? { text: link.textContent.trim(), href: link.getAttribute('href') } : null,
    dataTheme: document.documentElement.dataset.theme || null,
    bodyBg: cs(document.body) ? cs(document.body).backgroundColor : null,
    emptyColor: cs(empty) ? cs(empty).color : null,
    scroll: { html: [document.documentElement.scrollWidth, document.documentElement.clientWidth], body: [document.body.scrollWidth, document.body.clientWidth] },
  };
};

(async () => {
  const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
  const env = readEnv(path.join(repo, '.env'));
  fs.mkdirSync(path.join(out, 'frames'), { recursive: true });
  const browser = await chromium.launch();
  const results = [];
  for (const width of WIDTHS) {
    for (const scheme of ['light', 'dark']) {
      for (const route of ROUTES) {
        const ctx = await browser.newContext({ viewport: { width, height: 900 }, extraHTTPHeaders: { [RUN_TAG_HEADER]: RUN_TAG } });
        await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url }, { name: 'afldb_consent', value: 'declined', url }]);
        if (scheme === 'dark') await ctx.addInitScript(() => { try { localStorage.setItem('afldb-theme', 'dark'); } catch { /* ignore */ } });
        const page = await ctx.newPage();
        const consoleMsgs = []; const pageErrors = []; const beacons = []; const requests = [];
        page.on('console', (m) => consoleMsgs.push(`${m.type()}: ${m.text().slice(0, 160)}`));
        page.on('pageerror', (e) => pageErrors.push(String(e && e.message).slice(0, 160)));
        page.on('request', (r) => requests.push({ t: Date.now(), method: r.method(), url: r.url().replace(url, ''), type: r.resourceType(), rsc: !!r.headers()['rsc'] }));
        await page.route('**/api/health-event', async (r) => {
          let body = r.request().postData();
          try { body = JSON.parse(body); } catch { /* keep text */ }
          if (body && typeof body.detail === 'string') body.detail = body.detail.replace(/[0-9a-f]{6,}/gi, '<digest>');
          beacons.push(body);
          await r.fulfill({ status: 204, body: '' });
        });
        const resp = await page.goto(url + route, { waitUntil: 'load', timeout: 60000 });
        await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
        await page.waitForTimeout(800);
        const before = await page.evaluate(inPage);
        // keyboard: Tab until "Try again" is focused (max 60 presses), then :focus-visible must match
        let tabs = 0; let focus = { reached: false, focusVisible: false };
        if (before.tryAgain) {
          for (tabs = 1; tabs <= 60; tabs += 1) {
            await page.keyboard.press('Tab');
            const f = await page.evaluate(() => { const a = document.activeElement; return { t: a ? (a.textContent || '').trim() : '', fv: !!(a && a.matches(':focus-visible')) }; });
            if (/^Try again$/.test(f.t)) { focus = { reached: true, focusVisible: f.fv }; break; }
          }
        }
        const name = `${label}-${width}-${scheme}-${route.replace(/[^a-z0-9]+/gi, '_')}`;
        await page.screenshot({ path: path.join(out, 'frames', `${name}.png`), fullPage: true });
        let retry = null;
        if (before.tryAgain) {
          const mark = Date.now(); const n0 = requests.length;
          await page.getByRole('button', { name: 'Try again' }).click();
          await page.waitForTimeout(4000);
          const after = await page.evaluate(inPage);
          retry = { requestsAfterClick: requests.slice(n0).filter((r) => r.t >= mark).map(({ method, url: ru, type, rsc }) => ({ method, url: ru, type, rsc })),
            boundaryStillShown: after.emptyPresent && after.h1 === before.h1, beaconsTotal: beacons.length };
          await page.screenshot({ path: path.join(out, 'frames', `${name}-after-retry.png`), fullPage: true });
        }
        results.push({ label, width, scheme, route, status: resp ? resp.status() : null, xNextjsCache: resp ? resp.headers()['x-nextjs-cache'] || null : null,
          dom: before, keyboard: { ...focus, tabs }, beacons: beacons.slice(0, 3), beaconCount: beacons.length, retry,
          console: consoleMsgs.slice(0, 20), consoleCount: consoleMsgs.length, pageErrors: pageErrors.slice(0, 10), frame: `${name}.png` });
        console.log(`${name}: status ${resp ? resp.status() : '-'} empty ${before.emptyPresent}/direct ${before.emptyDirectChild} inWrapper ${before.insideDesignWrapper} h1 "${before.h1}" theme ${before.dataTheme}`
          + ` beacons ${beacons.length} focus ${focus.reached}/${focus.focusVisible} retryReq ${retry ? retry.requestsAfterClick.length : '-'} console ${consoleMsgs.length} pageErrors ${pageErrors.length}`);
        await ctx.close();
      }
    }
  }
  await browser.close();
  fs.writeFileSync(path.join(out, `fault-pilot-${label}.json`), JSON.stringify({ label, url, at: new Date().toISOString(), results }, null, 1));
})().catch((e) => { console.error('FAILED', e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e); process.exit(1); });
