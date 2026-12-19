// deploy | S5b H4 global error chunk rewrite probe
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// Shared-fixes run, S5b(a) check 3 (ISSUE-399 / 401): exercises src/app/global-error.tsx on a loopback build WITHOUT code changes. The root layout's client component
// ThemeToggle (a client chunk imported by src/app/layout.tsx) is made to throw at render by a Playwright page.route that rewrites ONE served chunk: the literal
// `className:"theme-toggle"` becomes an immediately-invoked throw (evaluated inside the component's render). The chunk is identified from the served HTML of ROUTE.
// Per theme (stored dark, stored light, none + OS dark, none + OS light) x width (390, 1440): the global-error document (own html), data-theme, body background, Tab to the
// actions with their focus ring, then PERSISTENT retry (3 pointer clicks, Try again with the chunk still rewritten): RSC requests per click, document requests, frame
// navigations, beacons; 10 s idle. Transient recovery is covered by unit tests, not here. Kit contexts only (beacons answered locally, /search?q= aborted).
// Usage: node s5b-global-error.cjs <label> <workspace> <base-url> <out-dir>
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { kitContext } = require('./lib-telemetry.cjs');

const [label, ws, base, out] = process.argv.slice(2);
if (!label || !ws || !base || !out) { console.error('usage: node s5b-global-error.cjs <label> <workspace> <base-url> <out-dir>'); process.exit(4); }
const repo = path.join(ws, 'repo');
const ROUTE = '/about';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const WIDTHS = [390, 1440];
const THEMES = [
  { key: 'stored-dark', stored: 'dark', os: 'light', expect: 'dark' }, { key: 'stored-light', stored: 'light', os: 'dark', expect: 'light' },
  { key: 'none-osdark', stored: null, os: 'dark', expect: 'dark' }, { key: 'none-oslight', stored: null, os: 'light', expect: 'light' },
];
const NEEDLE = 'className:"theme-toggle"';
const THROW = 'className:(()=>{throw new Error("sf-injected-root-layout-failure")})()';

const snap = () => {
  const attrs = Object.fromEntries([...document.documentElement.attributes].map((a) => [a.name, a.value]));
  const cs = getComputedStyle(document.body); const m = cs.backgroundColor.match(/[\d.]+/g) || []; const [r, g, b] = m.map(Number);
  const e = document.activeElement; let fv = null; try { fv = e.matches(':focus-visible'); } catch { /* old */ }
  const ecs = e ? getComputedStyle(e) : null;
  return {
    htmlAttrs: attrs, dataTheme: attrs['data-theme'] || null, title: document.title, bodyBg: cs.backgroundColor, luma: Math.round(((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255) * 1000) / 1000,
    h1: [...document.querySelectorAll('h1')].map((h) => h.textContent.trim()), hasSiteHeader: !!document.querySelector('header,.site-header,nav'), hasGeMain: !!document.querySelector('.ge-main'),
    styleTags: document.querySelectorAll('style').length, linkedCss: document.querySelectorAll('link[rel=stylesheet]').length, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 200),
    buttons: [...document.querySelectorAll('button')].map((x) => x.textContent.trim()), links: [...document.querySelectorAll('a')].map((x) => `${x.getAttribute('href')}|${x.textContent.trim()}`),
    active: e && e !== document.body ? { tag: e.tagName.toLowerCase(), text: (e.textContent || '').trim().slice(0, 24), fv, outline: `${ecs.outlineStyle} ${ecs.outlineWidth} ${ecs.outlineColor} off ${ecs.outlineOffset}`, shadow: ecs.boxShadow === 'none' ? null : ecs.boxShadow.slice(0, 40) } : { tag: 'body' },
  };
};

(async () => {
  const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
  fs.mkdirSync(path.join(out, 'frames-h4'), { recursive: true });
  const browser = await chromium.launch();
  const txt = []; const say = (l) => { txt.push(l); console.log(l); };
  const results = [];
  // identify the chunk
  const pre = await kitContext(browser, repo, base, {});
  const html = await (await pre.request.get(base + ROUTE)).text();
  const cands = [...new Set([...html.matchAll(/\/_next\/static\/[^"'\\\s<>]+?\.js/g)].map((m) => m[0]))];
  let target = null; const scan = [];
  for (const c of cands) {
    const body = await (await pre.request.get(base + c)).text();
    const has = body.includes(NEEDLE); scan.push({ chunk: c, bytes: body.length, hasNeedle: has, hasSwitchText: body.includes('Switch to dark mode') });
    if (has && !target) target = c;
  }
  await pre.close();
  say(`${label}: ${ROUTE} references ${cands.length} script chunks; chunks carrying ${NEEDLE}: ${scan.filter((s) => s.hasNeedle).map((s) => s.chunk).join(', ') || 'NONE'}; chosen ${target}`);
  if (!target) { fs.writeFileSync(path.join(out, `s5b-global-error-${label}.txt`), `${txt.join('\n')}\nNO CHUNK\n`); await browser.close(); process.exit(2); }

  for (const width of WIDTHS) for (const th of THEMES) {
    const id = `${label}-global-error-${width}-${th.key}`;
    const ctx = await kitContext(browser, repo, base, { viewport: { width, height: 900 }, colorScheme: th.os });
    if (th.stored) await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* ignore */ } }, th.stored);
    const page = await ctx.newPage();
    let rewrites = 0;
    await page.route(`**${target}`, async (route) => { const r = await route.fetch(); const body = (await r.text()).split(NEEDLE).join(THROW); rewrites += 1; await route.fulfill({ response: r, body }); });
    const reqs = []; const resps = []; const cons = []; const perrs = []; let navs = 0;
    page.on('request', (r) => { const h = r.headers(); reqs.push({ t: Date.now(), method: r.method(), url: r.url().replace(base, ''), rsc: h.rsc === '1', prefetch: !!h['next-router-prefetch'], type: r.resourceType() }); });
    page.on('response', (r) => resps.push({ t: Date.now(), url: r.url().replace(base, ''), status: r.status() }));
    page.on('framenavigated', (fr) => { if (fr === page.mainFrame()) navs += 1; });
    page.on('console', (m) => cons.push(`${m.type()}: ${m.text().replace(/https?:\/\/(127\.0\.0\.1|localhost):\d+/g, '<origin>').replace(/\d{6,}/g, 'N').slice(0, 100)}`));
    page.on('pageerror', (e) => perrs.push(String(e && e.message).slice(0, 120)));
    const f = { id, width, theme: th.key, route: ROUTE, chunk: target };
    const resp = await page.goto(base + ROUTE, { waitUntil: 'load', timeout: 60000 });
    f.status = resp ? resp.status() : null; f.rewrites = rewrites;
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await sleep(1800);
    f.dom = await page.evaluate(snap);
    f.verdict = { globalErrorDocument: f.dom.hasGeMain && /Something went wrong/.test(f.dom.h1.join('|')), noSiteHeader: !f.dom.hasSiteHeader, themeOk: (f.dom.luma < 0.35 ? 'dark' : 'light') === th.expect, dataThemeOk: th.stored ? f.dom.dataTheme === th.stored : f.dom.dataTheme === null };
    // Tab to the actions
    const stops = [];
    for (let k = 0; k < 6; k += 1) { await page.keyboard.press('Tab'); const s = await page.evaluate(snap); stops.push(s.active); if (s.active.text === 'Search AFLDB') break; }
    f.tab = stops;
    f.tabRing = stops.filter((s) => s.text === 'Try again' || s.text === 'Search AFLDB').map((s) => ({ text: s.text, fv: s.fv, outline: s.outline, ring: s.fv === true && s.outline && !/^none/.test(s.outline) }));
    if (width === 390 || th.key !== 'none-osdark') await page.screenshot({ path: path.join(out, 'frames-h4', `${id}.png`), fullPage: true });
    say(`${id}: status ${f.status} rewrites ${rewrites} globalErrorDocument ${f.verdict.globalErrorDocument} siteHeaderAbsent ${f.verdict.noSiteHeader} title "${f.dom.title}" html ${JSON.stringify(f.dom.htmlAttrs)} data-theme ${f.dom.dataTheme} bg ${f.dom.bodyBg} luma ${f.dom.luma} (expect ${th.expect}: ${f.verdict.themeOk ? 'OK' : 'WRONG'}, data-theme ${f.verdict.dataThemeOk ? 'OK' : 'MISMATCH'}) style tags ${f.dom.styleTags} linked css ${f.dom.linkedCss} buttons ${JSON.stringify(f.dom.buttons)} links ${JSON.stringify(f.dom.links)} tab ${JSON.stringify(f.tabRing)} console ${JSON.stringify(cons)} pageerrors ${JSON.stringify(perrs)}`);
    // persistent retry (first theme at each width only for the click series keeps the run short: stored-dark and none-oslight)
    if (th.key === 'stored-dark' || th.key === 'none-oslight') {
      f.clicks = [];
      for (let i = 0; i < 3; i += 1) {
        const n0 = reqs.length; const r0 = resps.length; const navs0 = navs; const b0 = ctx.kitBeacons.length; const t0 = Date.now();
        await page.getByRole('button', { name: 'Try again' }).click({ timeout: 10000 });
        await sleep(3500);
        const win = reqs.slice(n0).filter((r) => r.t >= t0 - 5); const rsc = win.filter((r) => r.rsc && !r.prefetch);
        const s = await page.evaluate(snap);
        const c = { i: i + 1, rscRequests: rsc.length, rscDetail: rsc.map((r) => `${r.method} ${r.url}`), rscStatuses: resps.slice(r0).filter((r) => rsc.some((q) => q.url === r.url)).map((r) => r.status), otherRequests: win.filter((r) => !r.rsc && !/\/api\/health-event/.test(r.url)).map((r) => `${r.method} ${r.url} ${r.type}`), documentRequests: win.filter((r) => r.type === 'document').length, frameNavigations: navs - navs0, beacons: ctx.kitBeacons.length - b0, stillGlobalError: s.hasGeMain, dataTheme: s.dataTheme, luma: s.luma, active: s.active };
        f.clicks.push(c);
        say(`  click ${c.i}: RSC ${c.rscRequests} [${c.rscDetail.join('; ')}] statuses [${c.rscStatuses}] other [${c.otherRequests.join('; ')}] doc requests ${c.documentRequests} frame navs ${c.frameNavigations} beacons ${c.beacons} stillGlobalError ${c.stillGlobalError} data-theme ${c.dataTheme} active ${JSON.stringify(c.active)}`);
      }
      const nI = reqs.length; const tI = Date.now(); await sleep(10000);
      f.idle10s = reqs.slice(nI).filter((r) => r.t >= tI).map((r) => `${r.method} ${r.url} ${r.type}`);
      say(`  idle 10 s: requests ${f.idle10s.length} ${JSON.stringify(f.idle10s)}`);
      await page.screenshot({ path: path.join(out, 'frames-h4', `${id}-after-clicks.png`), fullPage: true });
    }
    f.beacons = ctx.kitBeacons.map((b) => (b.body && b.body.eventType ? `${b.body.eventType} ${String(b.body.detail || '').slice(0, 40)}` : String(b.body).slice(0, 40)));
    f.console = cons; f.pageErrors = perrs;
    results.push(f);
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(out, `s5b-global-error-${label}.json`), JSON.stringify({ label, base, at: new Date().toISOString(), scan, target, results }, null, 1));
  fs.writeFileSync(path.join(out, `s5b-global-error-${label}.txt`), `${txt.join('\n')}\n`);
  console.log(`DONE ${label}: ${results.length} frames`);
})().catch((e) => { console.error('FAILED', e && e.stack ? e.stack.split('\n').slice(0, 6).join(' | ') : e); process.exit(1); });
