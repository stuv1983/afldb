// deploy | ISSUE-388 P6 error-boundary fault-injection pass and base comparison
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P6 (E1-early pilot 15 Dec 2026; extended at S3 for E6 under owner decision OD-2 (F-E1e-01): keyboard accessibility of "Try again", correct keyboard and pointer
// activation, behaviour equal to Classic under identical forced-error conditions, and a precise record of the recovery demonstrated; plan PLAN-issue388-p6-execution.md
// P6-I-3 (b), E6; R22-388-06, R22-388-26).
// Drives ONE loopback build server started with `serve.sh start <workspace> <port> --fault` (run.sh phase `fault`: DATABASE_URL, AFLDB_AUTH_DATABASE_URL and
// AFLDB_IMPORT_DATABASE_URL overridden in the PROCESS environment to a closed loopback port), so every force-dynamic AFLW page throws while rendering and the root error
// boundary (src/app/error.tsx, unchanged) renders. For each route x scheme (light: no stored theme; dark: localStorage afldb-theme=dark before load) at each width it records:
//   status, x-nextjs-cache, whether main#main .empty exists and whether it is the DIRECT child of main#main and inside .site-design, the h1, the digest line, html[data-theme],
//   the body background, the console inventory (type + first 160 chars, digests and origins masked), page errors, the /api/health-event beacon payload(s) (intercepted and
//   answered 204 here, so nothing reaches the server) and "Try again" keyboard focusability (Tab reaches it and :focus-visible matches).
//   Then THREE activations, each on a FRESH context and load: `click` (pointer), `enter` and `space` (reached by Tab first). Each records PRECISELY: every request the page
//   sends in 4 s after the activation (method, url, type, rsc), whether the DOCUMENT or the page's RSC payload was re-requested, the number of main-frame navigations, the
//   beacons added and their payloads, whether the boundary is shown again (and whether it is the same boundary: same h1), and where focus is afterwards (element, inside the
//   boundary, still the "Try again" button, :focus-visible). A frame PNG goes to <out>/frames/ (images are copied to reports/ui-evidence, never committed).
// Outputs per build (named so S4a can archive them): <out>/fault-pilot-<label>.json and <out>/fault-pilot-<label>.txt (one line per frame and per activation, then the checks).
// CHECKS per frame (a failed check is printed as CHECK-FAIL and counted): HTTP 500; the boundary present with h1 and both actions; a design build: the boundary is
//   `main#main > .empty` inside .site-design; the base build: no .site-design wrapper; the beacon is eventType PAGE_CRASH with route = the path and detail = "digest: <digest>",
//   nothing else (no error.message, no stack); "Try again" reached by Tab with :focus-visible; click, Enter and Space each leave the boundary shown again with no page error.
// COMPARISON: `node fault-pilot.cjs --compare <base.json> <design.json> <out.txt>` compares every behavioural measure frame by frame (placement and styling measures are declared
//   not compared); a DESIGN-ONLY difference is printed FINDING, an equal measure counts as INFO. Exit 0 always (the verdict is the file).
// Sends x-afldb-run-tag afldb-issue388-p6 on every request; the AFLW routes are non-logging; the beacon never leaves the browser. Writes nothing to any database.
// Prints no secret: the beta cookie is derived in memory from the workspace .env and never printed.
// Usage: node fault-pilot.cjs <workspace-repo> <base-url> <label> <out-dir> [--routes /a,/b] [--widths 1440,390,360]
//        node fault-pilot.cjs --compare <base.json> <design.json> <out.txt>
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { readEnv, betaCookie, RUN_TAG, RUN_TAG_HEADER } = require('./lib-telemetry.cjs');

const argv = process.argv.slice(2);
const flag = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const mask = (s) => String(s).replace(/[0-9a-f]{6,}/gi, '<digest>').replace(/https?:\/\/(127\.0\.0\.1|localhost):\d+/g, '<origin>');
const MODES = ['click', 'enter', 'space'];
// placement and styling measures: a design legitimately differs (the boundary form of the plan, section 1), so they are recorded, not compared
const NOT_COMPARED = new Set(['emptyDirectChild', 'emptyParents', 'insideDesignWrapper', 'designWrapper', 'dsPage', 'mainClass', 'mainOutline', 'dataTheme', 'bodyBg', 'emptyColor', 'frame', 'xNextjsCache']);

const inPage = () => {
  const main = document.querySelector('main#main');
  // Classic wraps page content (main#main > .container > .empty), so the boundary is found anywhere under main#main and `emptyDirectChild` (the design-frame form) is recorded separately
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
const focusInfo = () => {
  const a = document.activeElement; const e = document.querySelector('main#main .empty');
  return {
    tag: a ? a.tagName.toLowerCase() : null, text: a ? (a.textContent || '').trim().slice(0, 30) : '',
    isBody: !a || a === document.body || a === document.documentElement, insideBoundary: !!(a && e && e.contains(a)),
    isTryAgain: !!(a && /^Try again$/.test((a.textContent || '').trim())), focusVisible: !!(a && a.matches && a.matches(':focus-visible')),
  };
};

// ---- comparison mode (pure: reads two JSON files) ---------------------------------------------------------------------------------------------------------
if (argv[0] === '--compare') {
  const [, aFile, bFile, outFile] = argv;
  const base = JSON.parse(fs.readFileSync(aFile, 'utf8')); const design = JSON.parse(fs.readFileSync(bFile, 'utf8'));
  const key = (r) => `${r.width}|${r.scheme}|${r.route}`;
  const baseBy = new Map(base.results.map((r) => [key(r), r])); const lines = []; let findings = 0; let equal = 0; let missing = 0;
  const flat = (r) => {
    const m = { status: r.status, ...Object.fromEntries(Object.entries(r.dom).filter(([k]) => !NOT_COMPARED.has(k) && k !== 'scroll' && k !== 'title').map(([k, v]) => [`dom.${k}`, v])),
      'overflow.page': r.dom.scroll.html[0] <= r.dom.scroll.html[1] + 0.5 && r.dom.scroll.body[0] <= r.dom.scroll.body[1] + 0.5,
      'keyboard.reached': r.keyboard.reached, 'keyboard.focusVisible': r.keyboard.focusVisible, beaconCount: r.beaconCount,
      'beacon.payload': r.beacons.map((b) => ({ eventType: b && b.eventType, route: b && b.route, detail: b && b.detail, keys: b ? Object.keys(b).sort() : [] })),
      console: r.console.map(mask), pageErrors: r.pageErrors.map(mask) };
    for (const mode of MODES) {
      const a = r.activations && r.activations[mode]; if (!a) continue;
      m[`${mode}.requests`] = a.requests.map((q) => `${q.method} ${mask(q.url)} ${q.type}${q.rsc ? ' rsc' : ''}`); m[`${mode}.documentRerequested`] = a.documentRerequested; m[`${mode}.navigations`] = a.navigations;
      m[`${mode}.beaconsAdded`] = a.beaconsAdded; m[`${mode}.boundaryShownAgain`] = a.boundaryShownAgain; m[`${mode}.focusAfter`] = a.focusAfter; m[`${mode}.pageErrors`] = a.pageErrors.map(mask);
    }
    return m;
  };
  for (const r of design.results) {
    const b = baseBy.get(key(r));
    if (!b) { lines.push(`MISSING ${key(r)}: no base frame`); missing += 1; continue; }
    const fa = flat(b); const fb = flat(r);
    for (const k of [...new Set([...Object.keys(fa), ...Object.keys(fb)])]) {
      if (JSON.stringify(fa[k]) === JSON.stringify(fb[k])) { equal += 1; continue; }
      findings += 1; lines.push(`FINDING ${key(r)} ${k}: base ${JSON.stringify(fa[k])} | design ${JSON.stringify(fb[k])}`);
    }
  }
  lines.push(`COMPARE ${design.label} vs ${base.label}: ${design.results.length} frames, ${equal} measures equal (INFO), ${findings} design-only difference(s) (FINDING), ${missing} frame(s) without a base frame`);
  fs.writeFileSync(outFile, `${lines.join('\n')}\n`); console.log(lines.slice(-1)[0]);
  process.exit(0);
}

const [repo, url, label, out] = argv;
const ROUTES = (flag('--routes') || '/aflw/clubs,/aflw/seasons,/aflw/venues').split(',');
const WIDTHS = (flag('--widths') || '1440').split(',').map(Number);
const u = new URL(url);
if (!['127.0.0.1', 'localhost'].includes(u.hostname) || !/^389[0-9]$/.test(u.port)) { console.error(`REFUSE ${url} (loopback 3890-3899 only)`); process.exit(4); }

(async () => {
  const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
  const env = readEnv(path.join(repo, '.env'));
  fs.mkdirSync(path.join(out, 'frames'), { recursive: true });
  const browser = await chromium.launch();
  const results = []; const txt = []; let failed = 0;
  const say = (line) => { txt.push(line); console.log(line); };
  const check = (frame, ok, what) => { if (!ok) { failed += 1; say(`CHECK-FAIL ${frame}: ${what}`); } };

  /** A fresh context and load of one frame (every request carries the run tag; the beacon is intercepted and answered 204). */
  async function load(width, scheme, route) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, extraHTTPHeaders: { [RUN_TAG_HEADER]: RUN_TAG } });
    await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url }, { name: 'afldb_consent', value: 'declined', url }]);
    if (scheme === 'dark') await ctx.addInitScript(() => { try { localStorage.setItem('afldb-theme', 'dark'); } catch { /* ignore */ } });
    const page = await ctx.newPage();
    const f = { ctx, page, consoleMsgs: [], pageErrors: [], beacons: [], requests: [], navs: 0, resp: null };
    page.on('console', (m) => f.consoleMsgs.push(`${m.type()}: ${m.text().slice(0, 160)}`));
    page.on('pageerror', (e) => f.pageErrors.push(String(e && e.message).slice(0, 160)));
    page.on('request', (r) => f.requests.push({ t: Date.now(), method: r.method(), url: r.url().replace(url, ''), type: r.resourceType(), rsc: !!r.headers().rsc }));
    page.on('framenavigated', (fr) => { if (fr === page.mainFrame()) f.navs += 1; });
    await page.route('**/api/health-event', async (r) => {
      let body = r.request().postData();
      try { body = JSON.parse(body); } catch { /* keep text */ }
      if (body && typeof body.detail === 'string') body.detail = body.detail.replace(/[0-9a-f]{6,}/gi, '<digest>');
      f.beacons.push(body);
      await r.fulfill({ status: 204, body: '' });
    });
    f.resp = await page.goto(url + route, { waitUntil: 'load', timeout: 60000 });
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(800);
    return f;
  }
  const tabToTryAgain = async (page) => {
    for (let tabs = 1; tabs <= 60; tabs += 1) {
      await page.keyboard.press('Tab');
      const f = await page.evaluate(() => { const a = document.activeElement; return { t: a ? (a.textContent || '').trim() : '', fv: !!(a && a.matches(':focus-visible')) }; });
      if (/^Try again$/.test(f.t)) return { reached: true, focusVisible: f.fv, tabs };
    }
    return { reached: false, focusVisible: false, tabs: 60 };
  };

  for (const width of WIDTHS) {
    for (const scheme of ['light', 'dark']) {
      for (const route of ROUTES) {
        const name = `${label}-${width}-${scheme}-${route.replace(/[^a-z0-9]+/gi, '_')}`;
        const f = await load(width, scheme, route);
        const before = await f.page.evaluate(inPage);
        const keyboard = before.tryAgain ? await tabToTryAgain(f.page) : { reached: false, focusVisible: false, tabs: 0 };
        await f.page.screenshot({ path: path.join(out, 'frames', `${name}.png`), fullPage: true });
        const status = f.resp ? f.resp.status() : null;
        const frame = { label, width, scheme, route, status, xNextjsCache: f.resp ? f.resp.headers()['x-nextjs-cache'] || null : null, dom: before, keyboard, beacons: f.beacons.slice(0, 3), beaconCount: f.beacons.length,
          console: f.consoleMsgs.slice(0, 20), consoleCount: f.consoleMsgs.length, pageErrors: f.pageErrors.slice(0, 10), frame: `${name}.png`, activations: {} };
        await f.ctx.close();
        // the three activations, each on a fresh context and load
        for (const mode of MODES) {
          const g = await load(width, scheme, route);
          const a = { mode, available: false };
          const b0 = await g.page.evaluate(inPage);
          if (b0.tryAgain) {
            a.available = true;
            if (mode !== 'click') a.tab = await tabToTryAgain(g.page);
            const n0 = g.requests.length; const bc0 = g.beacons.length; const nav0 = g.navs; const mark = Date.now(); const err0 = g.pageErrors.length;
            if (mode === 'click') await g.page.getByRole('button', { name: 'Try again' }).click();
            else await g.page.keyboard.press(mode === 'enter' ? 'Enter' : 'Space');
            await g.page.waitForTimeout(4000);
            const after = await g.page.evaluate(inPage);
            const reqs = g.requests.slice(n0).filter((r) => r.t >= mark);
            a.requests = reqs.map(({ method, url: ru, type, rsc }) => ({ method, url: ru, type, rsc }));
            a.documentRerequested = reqs.some((r) => r.type === 'document' || (r.rsc && r.url.split('?')[0] === route));
            a.navigations = g.navs - nav0; a.beaconsAdded = g.beacons.length - bc0; a.beaconPayloads = g.beacons.slice(bc0).slice(0, 3);
            a.boundaryShownAgain = after.emptyPresent && after.h1 === b0.h1; a.focusAfter = await g.page.evaluate(focusInfo); a.pageErrors = g.pageErrors.slice(err0, err0 + 5);
            await g.page.screenshot({ path: path.join(out, 'frames', `${name}-after-${mode}.png`), fullPage: true });
          } else { a.requests = []; a.pageErrors = []; }
          frame.activations[mode] = a;
          await g.ctx.close();
        }
        frame.retry = frame.activations.click.available ? { requestsAfterClick: frame.activations.click.requests, boundaryStillShown: frame.activations.click.boundaryShownAgain, beaconsTotal: frame.beaconCount + frame.activations.click.beaconsAdded } : null;
        results.push(frame);
        // checks
        const id = `${name}`;
        check(id, status === 500, `HTTP ${status}, expected 500`);
        check(id, before.emptyPresent && !!before.h1 && before.tryAgain && !!before.secondaryLink, 'the boundary (h1, Try again, the secondary action) is not complete');
        if (/^(base|cand)/.test(label)) check(id, before.designWrapper === null, 'the base build shows a .site-design wrapper');
        else check(id, before.emptyDirectChild && before.insideDesignWrapper, `the boundary is not main#main > .empty inside .site-design (parents ${before.emptyParents.join(' < ')})`);
        const bx = f.beacons[0];
        check(id, f.beacons.length >= 1 && bx && bx.eventType === 'PAGE_CRASH' && bx.route === route && /^digest: <digest>$/.test(String(bx.detail)) && !('message' in bx) && !('error' in bx),
          `beacon payload ${JSON.stringify(bx)} is not { eventType PAGE_CRASH, route ${route}, detail "digest: <digest>" } without error.message`);
        check(id, keyboard.reached && keyboard.focusVisible, `"Try again" reached by Tab ${keyboard.reached} with :focus-visible ${keyboard.focusVisible}`);
        for (const mode of MODES) {
          const a = frame.activations[mode];
          check(id, a.available && a.boundaryShownAgain && a.pageErrors.length === 0, `${mode}: boundary shown again ${a.boundaryShownAgain}, page errors ${a.pageErrors.length}`);
        }
        say(`${name}: status ${status} empty ${before.emptyPresent}/direct ${before.emptyDirectChild} inWrapper ${before.insideDesignWrapper} h1 "${before.h1}" theme ${before.dataTheme} beacons ${f.beacons.length} focus ${keyboard.reached}/${keyboard.focusVisible} console ${f.consoleMsgs.length} pageErrors ${f.pageErrors.length}`);
        for (const mode of MODES) {
          const a = frame.activations[mode];
          say(`  ${mode}: requests ${a.requests.length} [${a.requests.map((q) => `${q.method} ${mask(q.url)}`).join('; ')}] documentRerequested ${a.documentRerequested} navigations ${a.navigations} beaconsAdded ${a.beaconsAdded} boundaryAgain ${a.boundaryShownAgain} focus ${a.focusAfter ? `${a.focusAfter.tag} "${a.focusAfter.text}" boundary ${a.focusAfter.insideBoundary} tryAgain ${a.focusAfter.isTryAgain} visible ${a.focusAfter.focusVisible} body ${a.focusAfter.isBody}` : '-'}`);
        }
      }
    }
  }
  await browser.close();
  say(`FAULT-PILOT ${label}: ${results.length} frames, ${failed} check failure(s)`);
  fs.writeFileSync(path.join(out, `fault-pilot-${label}.json`), JSON.stringify({ label, url, at: new Date().toISOString(), checkFailures: failed, results }, null, 1));
  fs.writeFileSync(path.join(out, `fault-pilot-${label}.txt`), `${txt.join('\n')}\n`);
})().catch((e) => { console.error('FAILED', e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e); process.exit(1); });
