// deploy | measures error and not-found frames theme nav console
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// Shared-fixes run, S1 (ISSUE-399 / ISSUE-401 investigation), tasks 3b and 3c. Drives ONE single-process loopback server of the BASE build
// (fault-server.cjs), optionally behind fault-proxy.cjs, with kit browser contexts (lib-telemetry.cjs kitContext: beta cookie in memory, /api/health-event answered 204
// locally, any /search?q= aborted). Writes nothing to any database.
//   stage error     proxy `refuse` (every database read fails): routes /aflw/clubs and /clubs (both force-dynamic), widths 390 and 1440, stored theme dark and none.
//                   Per frame: (1) the SERVED document by a plain request (status, whether the root is `<html id="__next_error__">`, the html tag, the primary nav and
//                   tab bar links with aria-current, the first h1); (2) the page load with an init script that records, with timestamps, every html attribute change, every
//                   replacement of the html element, DOMContentLoaded/load and every console call; (3) the settled DOM (html attributes, data-theme, nav links, h1, boundary);
//                   (4) a click on "Try again" with the fault still on: every request for 4 s (method, url, RSC header, resource type, status), navigations, the DOM after;
//                   (5) the proxy switched to `forward`, a click on "Try again" again: every request, and whether the page recovered; (6) a plain request in `forward`
//                   proving the fault is gone for a fresh load.
//   stage notfound  proxy `forward`: /players/zz-no-such-player-sf, /aflw/players/zz-no-such (route-level notFound()), /zz-not-a-page-sf, /aflw/zz-not-a-page (unmatched),
//                   widths 390 and 1440, stored theme dark and none: steps (1)-(3) only.
// Outputs: <out>/<stage>.json and <out>/<stage>.txt, PNG frames to <out>/frames/ (never committed).
// Usage: node probe-error-frames.cjs <workspace-repo> <base-url 127.0.0.1:389x> <proxy-control-file> <out-dir> error|notfound
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { kitContext } = require('./lib-telemetry.cjs');

const [repo, base, control, out, stage] = process.argv.slice(2);
if (!repo || !base || !control || !out || !['error', 'notfound'].includes(stage)) { console.error('usage: node probe-error-frames.cjs <repo> <base-url> <control-file> <out-dir> error|notfound'); process.exit(4); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ROUTES = stage === 'error' ? ['/aflw/clubs', '/clubs'] : ['/players/zz-no-such-player-sf', '/aflw/players/zz-no-such', '/zz-not-a-page-sf', '/aflw/zz-not-a-page'];
const WIDTHS = [390, 1440];
const THEMES = ['dark', 'none'];

async function setMode(mode) {
  fs.writeFileSync(control, `${mode}\n`);
  for (let i = 0; i < 40; i += 1) {
    try { if (JSON.parse(fs.readFileSync(`${control}.stats.json`, 'utf8')).mode === mode) break; } catch { /* not yet */ }
    await sleep(100);
  }
  await sleep(400);
}

// ---- the page-side recorder (init script) ----------------------------------------------------------------------------------------------------------------
const initRecorder = () => {
  const log = (window.__sfLog = []);
  const rec = (kind, extra) => log.push({ t: Math.round(performance.now() * 10) / 10, kind, rs: document.readyState, ...extra });
  const attrs = (el) => Object.fromEntries([...el.attributes].map((a) => [a.name, a.value]));
  let seen = null;
  const attach = () => {
    const el = document.documentElement;
    if (!el || el === seen) return;
    rec(seen ? 'html-replaced' : 'html-seen', { attrs: attrs(el) });
    seen = el;
    new MutationObserver((ms) => { for (const m of ms) rec('html-attr', { attr: m.attributeName, old: m.oldValue, now: el.getAttribute(m.attributeName) }); })
      .observe(el, { attributes: true, attributeOldValue: true });
  };
  attach();
  new MutationObserver(attach).observe(document, { childList: true });
  const ev = (name) => rec('event', { name, theme: document.documentElement ? document.documentElement.getAttribute('data-theme') : 'no-html' });
  document.addEventListener('readystatechange', () => ev('readystatechange'));
  document.addEventListener('DOMContentLoaded', () => ev('DOMContentLoaded'));
  window.addEventListener('load', () => ev('load'));
  for (const k of ['error', 'warn', 'log']) {
    const orig = console[k].bind(console);
    console[k] = (...a) => { rec('console', { k, text: String(a[0]).slice(0, 110) }); orig(...a); };
  }
};

// ---- the settled-DOM snapshot ------------------------------------------------------------------------------------------------------------------------------
const snapshot = () => {
  const attrs = Object.fromEntries([...document.documentElement.attributes].map((a) => [a.name, a.value]));
  const links = (sel) => { const n = document.querySelector(sel); return n ? [...n.querySelectorAll('a')].map((a) => `${a.getAttribute('href')}${a.getAttribute('aria-current') ? ' [current]' : ''}`) : null; };
  const empty = document.querySelector('main#main .empty') || document.querySelector('.empty');
  const h1 = document.querySelector('h1');
  const btn = [...document.querySelectorAll('button')].find((b) => /Try again/.test(b.textContent || ''));
  return {
    title: document.title, htmlAttrs: attrs, dataTheme: attrs['data-theme'] || null, htmlId: attrs.id || null,
    nav: links('nav.site-nav'), tabBar: links('nav.tab-bar'), h1: h1 ? h1.textContent.trim() : null, hasEmpty: !!empty,
    emptyLinks: empty ? [...empty.querySelectorAll('a')].map((a) => `${a.getAttribute('href')}|${a.textContent.trim()}`) : [], tryAgain: !!btn,
    bodyBg: getComputedStyle(document.body).backgroundColor, bodyColor: getComputedStyle(document.body).color,
    activeTag: document.activeElement ? document.activeElement.tagName.toLowerCase() : null,
    scroll: [document.documentElement.scrollWidth, document.documentElement.clientWidth],
  };
};

// ---- the SERVED document (plain request: no JavaScript runs) ---------------------------------------------------------------------------------------
function analyseServed(status, html) {
  const htmlTag = (html.match(/<html[^>]*>/) || [''])[0];
  const links = (re) => { const m = html.match(re); return m ? [...m[0].matchAll(/<a\b([^>]*)>/g)].map((x) => { const h = (x[1].match(/href="([^"]*)"/) || [])[1]; return `${h}${/aria-current="page"/.test(x[1]) ? ' [current]' : ''}`; }) : null; };
  const h1 = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1];
  return {
    status, bytes: html.length, htmlTag, isNextError: /id="__next_error__"/.test(htmlTag), dataThemeInServedTag: /data-theme=/.test(htmlTag),
    nav: links(/<nav class="site-nav"[\s\S]*?<\/nav>/), tabBar: links(/<nav class="tab-bar"[\s\S]*?<\/nav>/),
    h1: h1 ? h1.replace(/<[^>]+>/g, '').trim() : null, hasSiteHeader: /class="site-header"/.test(html),
    hasEmpty: /class="empty"/.test(html), hasTryAgain: /Try again/.test(html),
  };
}

(async () => {
  const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
  fs.mkdirSync(path.join(out, 'frames'), { recursive: true });
  const browser = await chromium.launch();
  const results = []; const txt = [];
  const say = (l) => { txt.push(l); console.log(l); };

  for (const route of ROUTES) for (const width of WIDTHS) for (const theme of THEMES) {
    const id = `${stage}${route.replace(/[^a-z0-9]+/gi, '_')}-${width}-${theme}`;
    await setMode(stage === 'error' ? 'refuse' : 'forward');
    const ctx = await kitContext(browser, repo, base, { viewport: { width, height: 900 } });
    if (theme === 'dark') await ctx.addInitScript(() => { try { localStorage.setItem('afldb-theme', 'dark'); } catch { /* ignore */ } });
    await ctx.addInitScript(initRecorder);
    const frame = { id, route, width, theme, stage };
    // (1) served document
    const raw = await ctx.request.get(base + route, { failOnStatusCode: false, maxRedirects: 0 });
    frame.served = analyseServed(raw.status(), await raw.text());
    // (2) page load
    const page = await ctx.newPage();
    const consoleMsgs = []; const pageErrors = []; const reqs = []; const resps = []; let navs = 0;
    page.on('console', (m) => consoleMsgs.push({ type: m.type(), text: m.text().replace(/https?:\/\/(127\.0\.0\.1|localhost):\d+/g, '<origin>').slice(0, 700) }));
    page.on('pageerror', (e) => pageErrors.push(String(e && e.message).slice(0, 300)));
    page.on('request', (r) => reqs.push({ t: Date.now(), method: r.method(), url: r.url().replace(base, ''), rsc: r.headers().rsc || null, type: r.resourceType() }));
    page.on('response', (r) => resps.push({ t: Date.now(), url: r.url().replace(base, ''), status: r.status() }));
    page.on('framenavigated', (fr) => { if (fr === page.mainFrame()) navs += 1; });
    const resp = await page.goto(base + route, { waitUntil: 'load', timeout: 60000 });
    frame.load = { status: resp ? resp.status() : null, navsAtLoad: navs };
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await sleep(1200);
    frame.timeline = await page.evaluate(() => window.__sfLog);
    frame.dom = await page.evaluate(snapshot);
    frame.console = consoleMsgs; frame.pageErrors = pageErrors;
    await page.screenshot({ path: path.join(out, 'frames', `${id}.png`), fullPage: true });
    say(`${id}: served ${frame.served.status} nextError=${frame.served.isNextError} servedNav=${JSON.stringify(frame.served.nav && frame.served.nav.slice(0, 3))} | dom theme=${frame.dom.dataTheme} htmlId=${frame.dom.htmlId} nav=${JSON.stringify(frame.dom.nav && frame.dom.nav.slice(0, 3))} h1="${frame.dom.h1}" console=${consoleMsgs.length}`);
    // (4)-(6) retry behaviour
    if (stage === 'error' && frame.dom.tryAgain) {
      const attempt = async (name) => {
        const n0 = reqs.length; const r0 = resps.length; const nav0 = navs; const mark = Date.now(); const c0 = consoleMsgs.length;
        await page.getByRole('button', { name: 'Try again' }).click();
        await sleep(4000);
        const dom = await page.evaluate(snapshot);
        return { name, requests: reqs.slice(n0).filter((r) => r.t >= mark).map(({ method, url, rsc, type }) => ({ method, url, rsc, type })),
          responses: resps.slice(r0).filter((r) => r.t >= mark).map(({ url, status }) => ({ url, status })), navigations: navs - nav0, consoleAfter: consoleMsgs.slice(c0), dom };
      };
      frame.clickRefused = await attempt('click with the fault still on');
      await page.screenshot({ path: path.join(out, 'frames', `${id}-after-click-refused.png`), fullPage: true });
      await setMode('forward');
      const ok = await ctx.request.get(base + route, { failOnStatusCode: false });
      frame.freshLoadInForward = { status: ok.status() };
      frame.clickForward = await attempt('click after the fault cleared');
      frame.recoveredAfterForwardClick = !frame.clickForward.dom.tryAgain && !!frame.clickForward.dom.h1 && !/Something went wrong/.test(frame.clickForward.dom.h1);
      await page.screenshot({ path: path.join(out, 'frames', `${id}-after-click-forward.png`), fullPage: true });
      for (const k of ['clickRefused', 'clickForward']) {
        const a = frame[k];
        say(`  ${a.name}: requests ${a.requests.length} [${a.requests.map((q) => `${q.method} ${q.url}${q.rsc ? ' RSC' : ''} ${q.type}`).join('; ')}] statuses [${a.responses.map((q) => q.status).join(',')}] navigations ${a.navigations} -> h1 "${a.dom.h1}" tryAgain ${a.dom.tryAgain}`);
      }
      say(`  fresh plain request in forward: ${frame.freshLoadInForward.status}; recovered after the forward click: ${frame.recoveredAfterForwardClick}`);
    }
    frame.beaconsSwallowed = ctx.kitBeacons.map((b) => b.body); frame.aborted = ctx.kitAborted;
    results.push(frame);
    await ctx.close();
  }
  await browser.close();
  await setMode('forward');
  fs.writeFileSync(path.join(out, `${stage}.json`), JSON.stringify({ stage, base, at: new Date().toISOString(), results }, null, 1));
  fs.writeFileSync(path.join(out, `${stage}.txt`), `${txt.join('\n')}\n`);
  console.log(`DONE ${stage}: ${results.length} frames`);
})().catch((e) => { console.error('FAILED', e && e.stack ? e.stack.split('\n').slice(0, 5).join(' | ') : e); process.exit(1); });
