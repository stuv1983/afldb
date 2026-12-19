// deploy | S5b H4 fault injection measures retry recovery and requests
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// Shared-fixes run, S5b(a) check 1 (ISSUE-399): drives ONE loopback server of a candidate build, started behind fault-proxy.cjs, with kit browser contexts
// (lib-telemetry.cjs kitContext: beta cookie in memory, /api/health-event answered 204 locally, /search?q= aborted). Nothing is written to any database.
// Per route x width: PERSISTENT (proxy refuse; 3 pointer clicks, 3 Enter, 3 Space on "Try again"; per click: RSC requests, other requests, document navigations,
// PAGE_CRASH beacons, timings, focus after, visible-focus computed style, boundary text leak check; then 10 s idle) then TRANSIENT (proxy forward, ONE click: content
// replaces the boundary, one RSC request for the current URL, no document reload, URL unchanged). An ISR witness (/seasons/1964, revalidate 3600) is read before and
// after the whole run: response headers, body sha256 and the mtime of its prerender files on disk (host side), which must not change.
// Usage: node s5b-fault.cjs <label> <workspace> <base-url 127.0.0.1:389x> <proxy-control-file> <out-dir>
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const { kitContext } = require('./lib-telemetry.cjs');

const [label, ws, base, control, out] = process.argv.slice(2);
if (!label || !ws || !base || !control || !out) { console.error('usage: node s5b-fault.cjs <label> <workspace> <base-url> <control-file> <out-dir>'); process.exit(4); }
const repo = path.join(ws, 'repo');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ROUTES = ['/aflw/clubs', '/clubs'];
const WIDTHS = [390, 1440];
const WITNESS = '/seasons/1964';
const LEAK = /(postgres|ECONN|ECONNREFUSED|connection|SELECT |INSERT |at \w+ \(|\/mnt\/|node_modules|password|127\.0\.0\.1|localhost|stack|\.js:\d+|Error:)/i;

async function setMode(mode) {
  fs.writeFileSync(control, `${mode}\n`);
  for (let i = 0; i < 40; i += 1) {
    try { if (JSON.parse(fs.readFileSync(`${control}.stats.json`, 'utf8')).mode === mode) break; } catch { /* not yet */ }
    await sleep(100);
  }
  await sleep(400);
}

// in-page snapshot of the boundary and of the focused element
const pageSnap = () => {
  const el = document.activeElement;
  const cs = el ? getComputedStyle(el) : null;
  const r = el ? el.getBoundingClientRect() : null;
  const active = el ? {
    tag: el.tagName.toLowerCase(), id: el.id || null, cls: (el.className && String(el.className)) || null, text: (el.textContent || '').trim().slice(0, 40),
    tabindex: el.getAttribute('tabindex'), isBody: el === document.body || el === document.documentElement,
    focusVisible: (() => { try { return el.matches(':focus-visible'); } catch { return null; } })(),
    outline: cs ? `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor} offset ${cs.outlineOffset}` : null, boxShadow: cs ? cs.boxShadow : null,
    inViewport: r ? r.top >= 0 && r.bottom <= window.innerHeight && r.width > 0 : null,
  } : null;
  const empty = document.querySelector('.empty');
  const main = document.querySelector('main#main') || document.querySelector('main') || document.body;
  const btn = [...document.querySelectorAll('button')].find((b) => /Try again/.test(b.textContent || ''));
  const h1 = document.querySelector('h1');
  return {
    url: location.pathname + location.search, h1: h1 ? h1.textContent.trim() : null, tryAgain: !!btn, boundaryText: empty ? empty.innerText : null,
    mainTextHead: main.innerText.slice(0, 160), active,
    liveRegions: [...document.querySelectorAll('[role=status],[role=alert],[aria-live]')].map((n) => `${n.tagName.toLowerCase()}[${n.getAttribute('role') || n.getAttribute('aria-live')}]:${(n.textContent || '').trim().slice(0, 60)}`),
    hrefOk: document.readyState,
  };
};

const installObserver = () => {
  window.__sfm = { t0: null, firstMutation: null, h1Replaced: null };
  const h1 = document.querySelector('h1'); window.__sfOldH1 = h1; window.__sfOldBtn = [...document.querySelectorAll('button')].find((b) => /Try again/.test(b.textContent || '')) || null;
  new MutationObserver(() => {
    const now = performance.timeOrigin + performance.now();
    if (window.__sfm.firstMutation === null) window.__sfm.firstMutation = now;
    const h = document.querySelector('h1');
    if (window.__sfm.h1Replaced === null && h !== window.__sfOldH1) window.__sfm.h1Replaced = now;
  }).observe(document.documentElement, { childList: true, subtree: true });
};

async function witness(ctx, tag) {
  const resp = await ctx.request.get(base + WITNESS, { failOnStatusCode: false });
  const body = await resp.body();
  const h = resp.headers();
  const dir = path.join(ws, 'repo', '.next', 'standalone', '.next', 'server', 'app');
  const files = [];
  try { for (const f of fs.readdirSync(path.join(dir, 'seasons'))) if (f.startsWith('1964')) { const s = fs.statSync(path.join(dir, 'seasons', f)); files.push({ f, mtimeMs: s.mtimeMs, size: s.size }); } } catch { /* none */ }
  return { tag, status: resp.status(), xNextjsCache: h['x-nextjs-cache'] || null, cacheControl: h['cache-control'] || null, etag: h.etag || null, age: h.age || null,
    bodySha256: crypto.createHash('sha256').update(body).digest('hex').slice(0, 16), bytes: body.length, prerenderFiles: files };
}

(async () => {
  const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
  fs.mkdirSync(path.join(out, 'frames-h4'), { recursive: true });
  const browser = await chromium.launch();
  const txt = []; const say = (l) => { txt.push(l); console.log(l); };
  const results = []; const consoleClasses = {}; const entryOf = new WeakMap();
  await setMode('forward');
  const wctx = await kitContext(browser, repo, base, {});
  let warmN = 0; for (; warmN < 4; warmN += 1) { const w0 = await witness(wctx, 'warm'); await sleep(4000); if (w0.xNextjsCache === 'HIT') break; }
  const witBefore = await witness(wctx, 'before'); witBefore.warmRounds = warmN + 1;
  say(`${label}: ISR witness ${WITNESS} before: status ${witBefore.status} x-nextjs-cache ${witBefore.xNextjsCache} cache-control "${witBefore.cacheControl}" etag ${witBefore.etag} body ${witBefore.bodySha256} files ${JSON.stringify(witBefore.prerenderFiles)}`);
  await wctx.close();

  for (const route of ROUTES) for (const width of WIDTHS) {
    const id = `${label}${route.replace(/[^a-z0-9]+/gi, '_')}-${width}`;
    await setMode('refuse');
    const ctx = await kitContext(browser, repo, base, { viewport: { width, height: 900 } });
    const page = await ctx.newPage();
    const reqs = []; const resps = []; let navs = 0; const cons = []; const perrs = [];
    page.on('request', (r) => { const h = r.headers(); const e = { t: Date.now(), method: r.method(), url: r.url().replace(base, ''), rsc: h.rsc === '1', prefetch: !!h['next-router-prefetch'], type: r.resourceType(), state: 'pending' }; reqs.push(e); entryOf.set(r, e); });
    page.on('requestfinished', (r) => { const e = entryOf.get(r); if (e) e.state = 'finished'; });
    page.on('requestfailed', (r) => { const e = entryOf.get(r); if (e) e.state = 'failed'; });
    page.on('response', (r) => resps.push({ t: Date.now(), url: r.url().replace(base, ''), status: r.status(), rsc: (r.request().headers().rsc === '1') }));
    page.on('framenavigated', (fr) => { if (fr === page.mainFrame()) navs += 1; });
    page.on('console', (m) => { const k = `${m.type()}: ${m.text().replace(/https?:\/\/(127\.0\.0\.1|localhost):\d+/g, '<origin>').slice(0, 90)}`; cons.push(k); consoleClasses[k] = (consoleClasses[k] || 0) + 1; });
    page.on('pageerror', (e) => perrs.push(String(e && e.message).slice(0, 200)));
    const frame = { id, label, route, width, persistent: { clicks: [] } };
    const resp = await page.goto(base + route, { waitUntil: 'load', timeout: 60000 });
    frame.load = { status: resp ? resp.status() : null };
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await sleep(1200);
    frame.initial = await page.evaluate(pageSnap);
    frame.initialBeacons = ctx.kitBeacons.length;
    await page.screenshot({ path: path.join(out, 'frames-h4', `${id}-fault-initial.png`), fullPage: true });
    say(`${id}: load status ${frame.load.status}; boundary h1 "${frame.initial.h1}" tryAgain ${frame.initial.tryAgain}; beacons at load ${frame.initialBeacons}`);
    if (!frame.initial.tryAgain) { frame.persistent.error = 'no Try again button'; results.push(frame); await ctx.close(); continue; }
    await page.evaluate(() => { window.__sfWindowMarker = `m${Math.random()}`; });
    frame.marker0 = await page.evaluate(() => window.__sfWindowMarker);
    const hrefMarkerBefore = await page.evaluate(() => ({ navEntries: performance.getEntriesByType('navigation').length, timeOrigin: performance.timeOrigin, histLen: history.length }));

    const hows = ['pointer', 'pointer', 'pointer', 'enter', 'enter', 'enter', 'space', 'space', 'space'];
    for (let i = 0; i < hows.length; i += 1) {
      const how = hows[i];
      const n0 = reqs.length; const r0 = resps.length; const navs0 = navs; const b0 = ctx.kitBeacons.length; const c0 = cons.length;
      await page.evaluate(installObserver);
      const tab = [];
      if (how !== 'pointer') {
        for (let k = 0; k < 8; k += 1) {
          const a = await page.evaluate(() => { const e = document.activeElement; return e ? `${e.tagName.toLowerCase()}:${(e.textContent || '').trim().slice(0, 18)}` : 'none'; });
          if (a.startsWith('button:Try again')) break;
          await page.keyboard.press('Tab'); tab.push(a);
        }
        const fa = await page.evaluate(() => { const e = document.activeElement; return e ? `${e.tagName.toLowerCase()}:${(e.textContent || '').trim().slice(0, 18)}` : 'none'; });
        tab.push(fa);
      }
      const t0 = Date.now();
      if (how === 'pointer') await page.getByRole('button', { name: 'Try again' }).click();
      else await page.keyboard.press(how === 'enter' ? 'Enter' : 'Space');
      await sleep(3000);
      const win = reqs.slice(n0).filter((r) => r.t >= t0 - 5);
      const rwin = resps.slice(r0).filter((r) => r.t >= t0 - 5);
      const rsc = win.filter((r) => r.rsc && !r.prefetch);
      const mut = await page.evaluate(() => window.__sfm);
      const snap = await page.evaluate(pageSnap);
      const beacons = ctx.kitBeacons.slice(b0);
      const rscResp = rwin.filter((r) => r.rsc && rsc.some((q) => q.url === r.url));
      const c = {
        i: i + 1, how, tabPath: how === 'pointer' ? null : tab,
        rscRequests: rsc.length, rscDetail: rsc.map((r) => `${r.method} ${r.url}`), prefetchRsc: win.filter((r) => r.prefetch).length,
        otherRequests: win.filter((r) => !r.rsc && !r.prefetch && !/\/api\/health-event/.test(r.url)).map((r) => `${r.method} ${r.url} ${r.type}`),
        documentRequests: win.filter((r) => r.type === 'document').length, frameNavigations: navs - navs0,
        beacons: beacons.length, beaconBodies: beacons.map((b) => b.body && b.body.eventType + ' ' + String(b.body.detail || '').slice(0, 40)),
        rscStatuses: rscResp.map((r) => r.status), rscStatesAt3s: rsc.map((r) => r.state), msToRscResponse: rscResp.length ? rscResp[0].t - t0 : null, msToBeacon: beacons.length ? beacons[0].at - t0 : null,
        msToFirstDomMutation: mut && mut.firstMutation ? Math.round(mut.firstMutation - t0) : null, msToH1Replaced: mut && mut.h1Replaced ? Math.round(mut.h1Replaced - t0) : null,
        consoleNew: cons.slice(c0), after: snap,
      };
      frame.persistent.clicks.push(c);
      say(`  click ${c.i} (${how}): RSC ${c.rscRequests} [${c.rscDetail.join('; ')}] statuses [${c.rscStatuses}] state@3s [${c.rscStatesAt3s}] other [${c.otherRequests.join('; ')}] doc requests ${c.documentRequests} frame navs ${c.frameNavigations} beacons ${c.beacons} | ms to rsc ${c.msToRscResponse}, beacon ${c.msToBeacon}, first DOM mutation ${c.msToFirstDomMutation}, h1 replaced ${c.msToH1Replaced} | boundary kept ${snap.tryAgain} h1 "${snap.h1}" | active ${JSON.stringify(snap.active && { tag: snap.active.tag, text: snap.active.text, fv: snap.active.focusVisible, outline: snap.active.outline, shadow: snap.active.boxShadow && snap.active.boxShadow.slice(0, 50), inView: snap.active.inViewport })}${c.tabPath ? ` tab ${JSON.stringify(c.tabPath)}` : ''}`);
      if (i === 0) await page.screenshot({ path: path.join(out, 'frames-h4', `${id}-fault-after-click1.png`), fullPage: true });
    }
    // idle 10 s after the last click
    const nI = reqs.length; const bI = ctx.kitBeacons.length; const tI = Date.now();
    await sleep(10000);
    const idleReqs = reqs.slice(nI).filter((r) => r.t >= tI);
    frame.persistent.idle10s = { requests: idleReqs.map((r) => `${r.method} ${r.url} ${r.type}`), beacons: ctx.kitBeacons.length - bI, rscNonPrefetch: idleReqs.filter((r) => r.rsc && !r.prefetch).length, prefetch: idleReqs.filter((r) => r.prefetch).length, documents: idleReqs.filter((r) => r.type === 'document').length, healthBeacons: idleReqs.filter((r) => /api\/health-event/.test(r.url)).length, pendingRetryRequestsAtIdleStart: reqs.filter((r) => r.rsc && !r.prefetch && r.t < tI && r.state === 'pending').length };
    say(`  idle 10 s: requests ${frame.persistent.idle10s.requests.length} ${JSON.stringify(frame.persistent.idle10s.requests)} beacons ${frame.persistent.idle10s.beacons} | by class: RSC non-prefetch ${frame.persistent.idle10s.rscNonPrefetch}, prefetch ${frame.persistent.idle10s.prefetch}, documents ${frame.persistent.idle10s.documents}, health beacons ${frame.persistent.idle10s.healthBeacons}; retry streams still pending at idle start ${frame.persistent.idle10s.pendingRetryRequestsAtIdleStart}`);
    const last = frame.persistent.clicks[frame.persistent.clicks.length - 1].after;
    frame.persistent.leak = { boundaryText: last.boundaryText, leaked: last.boundaryText ? (last.boundaryText.match(LEAK) || [null])[0] : 'no .empty', hasReferenceOnly: /Reference: \S+/.test(last.boundaryText || '') };
    frame.persistent.markerSurvived = (await page.evaluate(() => window.__sfWindowMarker)) === frame.marker0;
    frame.persistent.navEntries = { before: hrefMarkerBefore, after: await page.evaluate(() => ({ navEntries: performance.getEntriesByType('navigation').length, timeOrigin: performance.timeOrigin, histLen: history.length })) };
    say(`  boundary text: ${JSON.stringify(last.boundaryText)} leak match: ${frame.persistent.leak.leaked}; window marker survived ${frame.persistent.markerSurvived}; nav entries ${JSON.stringify(frame.persistent.navEntries)}`);
    await page.screenshot({ path: path.join(out, 'frames-h4', `${id}-fault-after-9-clicks.png`), fullPage: true });

    // CLEAR PROBE (no click): the fault clears while the persistent page still holds its pending retry streams; does the boundary clear by itself?
    const nClr = reqs.length; const tClr = Date.now();
    const inflightBefore = reqs.filter((r) => r.rsc && !r.prefetch && r.state === 'pending').length;
    await setMode('forward');
    let goneMs = null;
    for (let k = 0; k < 24; k += 1) { if (!(await page.evaluate(() => !![...document.querySelectorAll('button')].find((b) => /Try again/.test(b.textContent || ''))))) { goneMs = Date.now() - tClr; break; } await sleep(250); }
    frame.clearProbe = { pendingRetryRequestsBeforeClear: inflightBefore, boundaryClearedWithoutClick: goneMs !== null, msAfterSwitch: goneMs, newRscNonPrefetchRequests: reqs.slice(nClr).filter((r) => r.rsc && !r.prefetch).length, newPrefetchRequests: reqs.slice(nClr).filter((r) => r.prefetch).length, h1Now: await page.evaluate(() => (document.querySelector('h1') || {}).textContent || null) };
    say(`  CLEAR PROBE (persistent page, no click): pending non-prefetch RSC requests before the switch ${inflightBefore}; boundary cleared by itself ${frame.clearProbe.boundaryClearedWithoutClick} after ${goneMs} ms; new RSC non-prefetch requests ${frame.clearProbe.newRscNonPrefetchRequests}; h1 now "${frame.clearProbe.h1Now}"`);
    frame.pageErrors = perrs; frame.consoleAll = cons; frame.beaconsSwallowedTotal = ctx.kitBeacons.length; frame.aborted = ctx.kitAborted;
    await ctx.close();

    // TRANSIENT on a FRESH page (no pending retries): boundary from the served 500, fault cleared, ONE click
    await setMode('refuse');
    const ctx2 = await kitContext(browser, repo, base, { viewport: { width, height: 900 } });
    const page2 = await ctx2.newPage();
    const reqs2 = []; const resps2 = []; let navs2 = 0; const cons2 = []; const perrs2 = [];
    page2.on('request', (r) => { const h = r.headers(); const e = { t: Date.now(), method: r.method(), url: r.url().replace(base, ''), rsc: h.rsc === '1', prefetch: !!h['next-router-prefetch'], type: r.resourceType(), state: 'pending' }; reqs2.push(e); entryOf.set(r, e); });
    page2.on('requestfinished', (r) => { const e = entryOf.get(r); if (e) e.state = 'finished'; });
    page2.on('requestfailed', (r) => { const e = entryOf.get(r); if (e) e.state = 'failed'; });
    page2.on('response', (r) => resps2.push({ t: Date.now(), url: r.url().replace(base, ''), status: r.status() }));
    page2.on('framenavigated', (fr) => { if (fr === page2.mainFrame()) navs2 += 1; });
    page2.on('console', (m) => { const k = `${m.type()}: ${m.text().replace(/https?:\/\/(127\.0\.0\.1|localhost):\d+/g, '<origin>').slice(0, 90)}`; cons2.push(k); consoleClasses[k] = (consoleClasses[k] || 0) + 1; });
    page2.on('pageerror', (e) => perrs2.push(String(e && e.message).slice(0, 200)));
    await page2.goto(base + route, { waitUntil: 'load', timeout: 60000 });
    await page2.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await sleep(1500);
    await page2.evaluate(() => { window.__sfWindowMarker = `t${Math.random()}`; });
    const marker2 = await page2.evaluate(() => window.__sfWindowMarker);
    const before2 = await page2.evaluate(pageSnap);
    const navBefore2 = await page2.evaluate(() => ({ navEntries: performance.getEntriesByType('navigation').length, timeOrigin: performance.timeOrigin, histLen: history.length, href: location.href }));
    await page2.screenshot({ path: path.join(out, 'frames-h4', `${id}-fault-transient-before.png`), fullPage: true });
    await setMode('forward');
    await sleep(1500);
    const stillBoundary = await page2.evaluate(pageSnap);
    await page2.evaluate(installObserver);
    const n0 = reqs2.length; const r0 = resps2.length; const navs0 = navs2; const b0 = ctx2.kitBeacons.length; const c0 = cons2.length; const t0 = Date.now();
    await page2.getByRole('button', { name: 'Try again' }).click({ timeout: 10000 });
    await sleep(5000);
    const win = reqs2.slice(n0).filter((r) => r.t >= t0 - 5); const rwin = resps2.slice(r0).filter((r) => r.t >= t0 - 5);
    const snap = await page2.evaluate(pageSnap); const mut = await page2.evaluate(() => window.__sfm);
    const rscCur = win.filter((r) => r.rsc && !r.prefetch);
    const navAfter2 = await page2.evaluate(() => ({ navEntries: performance.getEntriesByType('navigation').length, timeOrigin: performance.timeOrigin, histLen: history.length, href: location.href }));
    const t = frame.transient = {
      boundaryPresentBeforeClickAfterClear: stillBoundary.tryAgain, urlBefore: navBefore2.href.replace(base, ''), urlAfter: snap.url, urlUnchanged: navBefore2.href.replace(base, '') === snap.url,
      rscRequestsNonPrefetch: rscCur.length, rscDetail: rscCur.map((r) => `${r.method} ${r.url}`), rscStates: rscCur.map((r) => r.state), prefetchRsc: win.filter((r) => r.prefetch).length, prefetchDetail: win.filter((r) => r.prefetch).map((r) => r.url),
      otherRequests: win.filter((r) => !r.rsc && !r.prefetch && !/\/api\/health-event/.test(r.url)).map((r) => `${r.method} ${r.url} ${r.type}`),
      rscStatuses: rwin.filter((r) => rscCur.some((q) => q.url === r.url)).map((r) => r.status), documentRequests: win.filter((r) => r.type === 'document').length, frameNavigations: navs2 - navs0, beacons: ctx2.kitBeacons.length - b0,
      markerSurvived: (await page2.evaluate(() => window.__sfWindowMarker)) === marker2, navBefore: navBefore2, navAfter: navAfter2, navEntriesUnchanged: JSON.stringify({ ...navBefore2, href: 0 }) === JSON.stringify({ ...navAfter2, href: 0 }),
      boundaryGone: !snap.tryAgain && !/Something went wrong/.test(snap.h1 || ''), h1After: snap.h1, mainTextHead: snap.mainTextHead,
      msToH1Replaced: mut && mut.h1Replaced ? Math.round(mut.h1Replaced - t0) : null, consoleNew: cons2.slice(c0), active: snap.active,
    };
    say(`  TRANSIENT (fresh page): boundary still shown after the fault cleared and before the click ${t.boundaryPresentBeforeClickAfterClear}; click -> recovered ${t.boundaryGone} h1 "${t.h1After}" url unchanged ${t.urlUnchanged} (${t.urlBefore}) | RSC non-prefetch ${t.rscRequestsNonPrefetch} [${t.rscDetail.join('; ')}] states [${t.rscStates}] statuses [${t.rscStatuses}] prefetch RSC ${t.prefetchRsc} other [${t.otherRequests.join('; ')}] doc requests ${t.documentRequests} frame navs ${t.frameNavigations} beacons ${t.beacons} | marker survived ${t.markerSurvived} nav entries before ${JSON.stringify(t.navBefore)} after ${JSON.stringify(t.navAfter)} unchanged ${t.navEntriesUnchanged} | ms to h1 replaced ${t.msToH1Replaced}`);
    await page2.screenshot({ path: path.join(out, 'frames-h4', `${id}-fault-recovered.png`), fullPage: true });
    frame.transientConsole = cons2; frame.transientPageErrors = perrs2;
    results.push(frame);
    await ctx2.close();
  }

  await setMode('forward');
  const actx = await kitContext(browser, repo, base, {});
  const witAfter = await witness(actx, 'after'); await actx.close();
  const same = witBefore.bodySha256 === witAfter.bodySha256 && JSON.stringify(witBefore.prerenderFiles) === JSON.stringify(witAfter.prerenderFiles);
  say(`${label}: ISR witness after: status ${witAfter.status} x-nextjs-cache ${witAfter.xNextjsCache} etag ${witAfter.etag} body ${witAfter.bodySha256} files ${JSON.stringify(witAfter.prerenderFiles)}; unchanged (body hash and prerender file mtimes/sizes) ${same}`);
  await browser.close();
  const stats = (() => { try { return JSON.parse(fs.readFileSync(`${control}.stats.json`, 'utf8')); } catch { return null; } })();
  fs.writeFileSync(path.join(out, `s5b-fault-${label}.json`), JSON.stringify({ label, base, at: new Date().toISOString(), witness: { before: witBefore, after: witAfter, unchanged: same }, consoleClasses, proxyStats: stats, results }, null, 1));
  fs.writeFileSync(path.join(out, `s5b-fault-${label}.txt`), `${txt.join('\n')}\n`);
  console.log(`DONE ${label}: ${results.length} frames`);
})().catch((e) => { console.error('FAILED', e && e.stack ? e.stack.split('\n').slice(0, 6).join(' | ') : e); process.exit(1); });
