// deploy | ISSUE-388 P5 diagnostic naming elements that scroll the page sideways
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P5 (adapted 12 Dec 2026 from p4/tools/probe-overflow.cjs, itself from p2; plan E3 "0 pages scrolling sideways", E9, R11-388-17 volume
// reduction 2): names the elements that make a page scroll sideways. For each route and width it loads the page (consent declined, beta
// cookie, loopback only) and reports document scrollWidth vs innerWidth plus the widest offenders: tag, data-ds-* attributes, class, the
// right edge, and the chain of ancestors up to <body> with their computed overflow-x, display and min-width. Read-only: GET requests only.
// P5 changes:
//   * HOW IT RUNS WITHOUT A SECOND LOGGING LOAD. The measurement is the exported function `probeInPage` (self-contained, for page.evaluate).
//     The Playwright capture spec calls it inside the page load it already makes for each instance and width, so a logging /search
//     instance is loaded once per capture, not once more for the probe:
//         const { probeInPage, overflows } = require(`${process.env.AFLDB_KIT_DIR}/probe-overflow.cjs`);
//         const m = await page.evaluate(probeInPage);  expect(overflows(m)).toBe(false);
//     The standalone CLI probes the NON-logging instances only (group p5all minus logging). A logging instance is listed under
//     `measuredInCapture` and is probed standalone only with --include-logging (one paced, ledgered load each).
//   * (E1-early F-003) a /search route is navigated with waitUntil 'load' + document.fonts.ready + a fixed settle of at most 1 s (lib-telemetry gotoSettled), never networkidle.
//   * A /search instance is asserted to be in its EXPECTED STATE first (search-states.cjs); a page in the wrong state is a failure whatever its width.
//   * every context is a lib-telemetry browser context: run-tag header, paced logging loads, health beacons answered locally (204) and counted,
//     foreign origins and other ports blocked; on --cls cluster a logging /search request is aborted and recorded.
// Exit 1 when any probed page has documentElement.scrollWidth > innerWidth or is in the wrong state.
// Usage: node probe-overflow.cjs <repo-with-playwright> <url> <out.json> [--cls loopback|cluster] [--group p5all] [--include-logging] [--build <label>] [<width:route> ...]
//        AFLDB_P5_TELEMETRY_DIR names the pacer/ledger directory (required).
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { pick } = require('./routes.cjs');
const { makeTarget, readEnv, betaCookie, gotoSettled } = require('./lib-telemetry.cjs');
const { assertDom, needsState } = require('./search-states.cjs');

// Runs in the page. Must stay self-contained (no closure over module scope).
function probeInPage() {
  const iw = window.innerWidth;
  const desc = (el) => {
    const cs = getComputedStyle(el);
    const ds = [...el.attributes].filter((a) => a.name.startsWith('data-ds') || a.name === 'data-site-design').map((a) => `${a.name}=${a.value}`.slice(0, 60));
    return { tag: el.tagName.toLowerCase(), cls: String(el.className || '').slice(0, 80), ds,
      w: Math.round(el.getBoundingClientRect().width), right: Math.round(el.getBoundingClientRect().right),
      ox: cs.overflowX, display: cs.display, minW: cs.minWidth, maxW: cs.maxWidth, pos: cs.position };
  };
  const all = [...document.body.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > iw + 0.5 && e.getBoundingClientRect().width > 0);
  // keep only elements no clipping ancestor contains within the viewport (a clipping ancestor that itself extends past the viewport does not help).
  // An absolutely positioned element is NOT clipped by a scroll container that is not its containing block (the classic escape: sr-only text or a tooltip inside a table scroller).
  const escapes = all.filter((e) => { const abs = getComputedStyle(e).position === 'absolute'; let seenPos = false; let p = e.parentElement; while (p && p !== document.documentElement) { const cs = getComputedStyle(p); const ox = cs.overflowX; const clipper = ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip'; if (clipper && p.getBoundingClientRect().right <= iw + 0.5 && !(abs && !seenPos && cs.position === 'static')) return false; if (cs.position !== 'static') seenPos = true; p = p.parentElement; } return true; });
  const depth = (e) => { let n = 0; for (let p = e; p && p !== document.body; p = p.parentElement) n += 1; return n; };
  escapes.sort((a, b) => depth(a) - depth(b) || b.getBoundingClientRect().right - a.getBoundingClientRect().right); // shallowest first: the container that fails to contain
  const top = escapes.slice(0, 4).map((e) => {
    const chain = []; let p = e; while (p && p !== document.body) { chain.push(desc(p)); p = p.parentElement; }
    return { el: desc(e), chain: chain.slice(1, 9) };
  });
  // second list: boxes inside the viewport whose own scrollable content (text, nowrap runs, tables without a clip) runs past it
  const content = [...document.body.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
    return r.width > 0 && cs.overflowX === 'visible' && r.left + e.scrollWidth > iw + 0.5 && e.scrollWidth > e.clientWidth + 1; });
  content.sort((a, b) => depth(a) - depth(b));
  const contentTop = content.slice(0, 4).map((e) => {
    const chain = []; let p = e; while (p && p !== document.body) { chain.push(desc(p)); p = p.parentElement; }
    return { el: desc(e), scrollWidth: e.scrollWidth, clientWidth: e.clientWidth, chain: chain.slice(1, 9) };
  });
  return { contentOverflowCount: content.length, contentTop, innerWidth: iw, scrollWidth: document.documentElement.scrollWidth, bodyScrollWidth: document.body.scrollWidth, escapeCount: escapes.length, top };
}
const overflows = (m) => m.scrollWidth > m.innerWidth;
module.exports = { probeInPage, overflows };

if (require.main === module) {
  const argv = process.argv.slice(2);
  const [repo, url, out] = argv;
  const flag = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
  const given = argv.slice(3).filter((a, i, arr) => /^\d+:\//.test(a));
  const group = flag('--group') || 'p5all';
  const includeLogging = argv.includes('--include-logging');
  const cls = flag('--cls') || 'loopback';
  const candidates = pick(group).filter((r) => !r.noCapture && !(cls === 'cluster' && r.logging));
  const probed = candidates.filter((r) => includeLogging || !r.logging);
  const measuredInCapture = candidates.filter((r) => r.logging && !includeLogging).map((r) => r.name);
  const specs = given.length ? given : [390, 834, 1440].flatMap((w) => probed.map((r) => `${w}:${r.path}`));
  const routeOf = (p) => candidates.find((r) => r.path === p) || { path: p, expect: 200 };
  const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
  const env = readEnv(path.join(repo, '.env'));
  const target = makeTarget({ cls, base: url, build: flag('--build') || 'probe', tool: 'probe-overflow', telemetryDir: process.env.AFLDB_P5_TELEMETRY_DIR });
  (async () => {
    const browser = await chromium.launch();
    const res = {};
    const wrongState = [];
    const widths = [...new Set(specs.map((s) => Number(s.slice(0, s.indexOf(':')))))];
    for (const width of widths) {
      const ctx = await target.newContext(browser, { viewport: { width, height: 900 } });
      await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url }, { name: 'afldb_consent', value: 'declined', url }]);
      for (const spec of specs.filter((s) => s.startsWith(`${width}:`))) {
        const route = spec.slice(spec.indexOf(':') + 1);
        const page = await ctx.newPage();
        const resp = await gotoSettled(page, url + route);   // F-003: /search = load + document.fonts.ready + fixed settle; other routes networkidle
        await page.waitForTimeout(500);
        const r = routeOf(route);
        const state = needsState(r) ? await assertDom(page, r.state, { status: resp ? resp.status() : undefined, strict: false }) : null;
        if (state && !state.ok) wrongState.push(`${width}|${route}: ${state.problems.join('; ')}`);
        res[`${width}|${route}`] = { ...(await page.evaluate(probeInPage)), status: resp ? resp.status() : null, state };
        await page.close();
      }
      await ctx.close();
    }
    await browser.close();
    const report = target.report();
    fs.writeFileSync(out, JSON.stringify({ measuredInCapture, telemetry: report, wrongState, pages: res }, null, 1));
    for (const [k, v] of Object.entries(res)) console.log(k, `scrollWidth=${v.scrollWidth}/${v.innerWidth}`, `escapes=${v.escapeCount}`, v.top[0] ? `first=${v.top[0].el.tag}[${v.top[0].el.ds.join(' ')}] right=${v.top[0].el.right}` : '',
      v.contentTop[0] ? `content(${v.contentOverflowCount})=${v.contentTop[0].el.tag}[${v.contentTop[0].el.ds.join(' ')}] w=${v.contentTop[0].el.w} scrollW=${v.contentTop[0].scrollWidth}` : '',
      v.state ? (v.state.ok ? `state=ok(${v.state.kind})` : `STATE-FAIL ${v.state.problems.join('; ')}`) : '');
    const sideways = Object.entries(res).filter(([, v]) => overflows(v)).map(([k]) => k);
    console.log(`probe-overflow: ${Object.keys(res).length} page loads, ${sideways.length} scroll sideways${sideways.length ? `: ${sideways.slice(0, 12).join(', ')}` : ''}; `
      + `${wrongState.length} in the wrong state; ${measuredInCapture.length} logging instances measured inside the capture; beacons swallowed ${report.beacons}; blocked ${report.blocked.length}; aborts ${report.aborts.length}`);
    process.exit(sideways.length || wrongState.length ? 1 : 0);
  })().catch((e) => { console.error('FAILED', e && e.stack); process.exit(1); });
}
