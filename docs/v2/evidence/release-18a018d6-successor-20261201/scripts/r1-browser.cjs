// D4 AMENDED FORM (2 Dec 2026; owner amended D4: CAND a21eeb05; PREPARED, NOT RUN, NOT APPROVED). Predecessor: this file at SREV4
// f83c19cc (the 1 Dec D4 form, byte-identical to docs/v2/evidence/release-17822b29-20261124/scripts/r1-browser.cjs).
// Executable changes: the origin and a NEW output directory are REQUIRED arguments; R1_BROWSER_BASE and R1_BROWSER_OUT are withdrawn
// (set at all, they are refused), and with the live origin R1_BROWSER_COOKIE, R1_HEADLESS and R1_PLAYWRIGHT are refused too, so a
// shell left over from a rehearsal can neither point the live command at a stub nor reuse its settings; the output directory is
// created non-recursively before the browser starts and an existing one is refused (earlier screenshots are never mixed in or
// overwritten); --print-config prints the resolved configuration and exits before creating anything or starting a browser.
// CAND5 RE-PIN FORM (8 Dec 2026; owner decision D-R1: CAND 24a21815 replaces a21eeb05; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 3ba4f3ea. Changes: comments name 24a21815; no code change.
// CAND-M RE-PIN FORM (22 Dec 2026; owner decision D-R1b: CAND 3439bb3f replaces 24a21815; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 0da4fe66. Changes: comments name 3439bb3f; no code change.
// Release 3439bb3f, block B: signed-in browser observations (Visual Evidence Mandate). WORKSTATION, the owner present.
// Read-only GETs through the public edge. Headed Chromium opens /beta; the OWNER signs in there (beta sign-in); the runner polls
// until /brownlow/2026 answers 200 without a redirect, copies that session into fresh desktop (1280x800) and mobile (390x844)
// contexts, and checks, per viewport:
//   /brownlow/2026  HTTP 200, not bounced to /beta (pathname test: ERRATA of the 13 Nov runner), document title exact, robots meta
//                   "noindex, nofollow", "Won by Nick Daicos with 47 votes", 14 visible "Recorded ineligible" badges, no horizontal
//                   overflow, no rendered error text
//   /seasons/2026   HTTP 200, not bounced, title exact, robots meta, no overflow, no rendered error text
//   /brownlow/2099  HTTP 404 with the title "Page not found | AFLDB" (genuine not-found control)
//   each UNACCEPTED year from P1 (argument): HTTP 404 with the not-found title (ISSUE-367 live control; omitted when "none")
// plus no page errors and no console errors per viewport; then an anonymous context proves the beta gate still redirects
// /brownlow/2026 and /seasons/2026 (307 to /beta?from=...). Screenshots and result.json go to OUT; the session is discarded.
// Run (workstation, a Node 22 by full path; Playwright from the primary checkout's install), only as RUNBOOK section 4 prints it:
//   "/c/Program Files/nodejs/node.exe" "$SUCC4/r1-browser.cjs" https://beta.afldb.com <NEW OUTPUT DIR> <UNACCEPTED_YEARS|none> [--print-config]
// Output: VERDICT PASS n/n | VERDICT FAIL; tool failure prints STOP and exits 2 => record VISUAL: UNVERIFIED (never a silent pass).
// Rehearsal form: the origin argument http://127.0.0.1:<port>; only then may R1_BROWSER_COOKIE (pre-minted cookie instead of the
// owner's sign-in), R1_HEADLESS=1 and R1_PLAYWRIGHT (module path) be set.
'use strict';
const fs = require('fs'), path = require('path');
const LIVE = 'https://beta.afldb.com';
const stop = (m) => { console.error('STOP ' + m + '; no browser was started'); process.exit(2); };
for (const v of ['R1_BROWSER_BASE', 'R1_BROWSER_OUT']) if (v in process.env) stop(v + ' is set in this environment (that seam is withdrawn): open a new shell');
const args = process.argv.slice(2);
const printOnly = args.length === 4 && args[3] === '--print-config';
if (!(args.length === 3 || printOnly)) stop('usage: node r1-browser.cjs <origin> <new output dir> <UNACCEPTED_YEARS|none> [--print-config]');
const [BASE, outArg, unaccArg] = args;
const LOCAL = /^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(BASE);
if (BASE !== LIVE && !LOCAL) stop('origin ' + JSON.stringify(BASE) + ' is neither ' + LIVE + ' nor a loopback rehearsal stub');
if (!LOCAL) for (const v of ['R1_BROWSER_COOKIE', 'R1_HEADLESS', 'R1_PLAYWRIGHT']) if (v in process.env) stop(v + ' is set: rehearsal settings are refused with the live origin');
if (!/^(none|\d{4}(,\d{4})*)$/.test(unaccArg || '')) stop('UNACCEPTED_YEARS must be none or a comma list of years');
const UNACC = unaccArg === 'none' ? [] : unaccArg.split(',');
const OUT = path.resolve(outArg);
const PW = process.env.R1_PLAYWRIGHT || 'D:/dev/afldb/node_modules/@playwright/test';
let pwPath; try { pwPath = require.resolve(PW); } catch { pwPath = 'NOT FOUND'; }
console.log('BROWSER CONFIG origin=' + BASE + ' mode=' + (LOCAL ? 'rehearsal' : 'live') + ' out=' + OUT + ' unaccepted=' + unaccArg + ' playwright=' + pwPath
  + ' headless=' + (LOCAL && process.env.R1_HEADLESS ? 'yes' : 'no') + ' cookie-seam=' + (LOCAL && process.env.R1_BROWSER_COOKIE ? 'yes' : 'no'));
if (printOnly) { console.log('BROWSER CONFIG ONLY: nothing was created, no browser was started and nothing was contacted'); process.exit(0); }
try { fs.mkdirSync(OUT); } catch (e) { stop('output directory ' + OUT + ' already exists or cannot be created (' + e.code + '): each run needs a NEW one; the old one is kept as it is'); }
const { chromium } = require(PW);
const T_BROWNLOW = '2026 Brownlow Medal — Winner, Votes & Leaderboard | AFLDB';
const T_SEASON = '2026 AFL Season — Ladder, Results & Finals | AFLDB';
const T_404 = 'Page not found | AFLDB';
const checks = []; let browser;
const check = (name, ok, detail = '') => { checks.push({ name, ok: !!ok, detail }); console.log((ok ? 'PASS ' : 'FAIL ') + name + ' ' + detail); };
const bounced = (page) => new URL(page.url()).pathname === '/beta';
(async () => {
  browser = await chromium.launch({ headless: !!process.env.R1_HEADLESS });
  let state;
  if (LOCAL && process.env.R1_BROWSER_COOKIE) {
    const [name, ...rest] = process.env.R1_BROWSER_COOKIE.split('=');
    state = { cookies: [{ name, value: rest.join('='), domain: '127.0.0.1', path: '/', expires: -1, httpOnly: true, secure: false, sameSite: 'Lax' }], origins: [] };
    console.log('AUTHENTICATED (rehearsal cookie)');
  } else {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const signin = await ctx.newPage(); await signin.goto(BASE + '/beta');
    console.log('READY: owner, sign in through /beta in this window. Waiting up to 15 minutes.');
    let ok = false; const until = Date.now() + 15 * 60 * 1000;
    while (Date.now() < until) {
      const r = await ctx.request.get(BASE + '/brownlow/2026', { maxRedirects: 0 });
      if (r.status() === 200) { ok = true; break; }
      await new Promise((res) => setTimeout(res, 3000));
    }
    if (!ok) throw Error('sign-in timed out; session discarded');
    console.log('AUTHENTICATED');
    state = await ctx.storageState(); await ctx.close();
  }
  for (const vp of [{ tag: 'desktop', width: 1280, height: 800 }, { tag: 'mobile', width: 390, height: 844, isMobile: true }]) {
    const c = await browser.newContext({ storageState: state, viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile });
    const page = await c.newPage(); const errors = [], consoleErrors = [];
    // While an EXPECTED 404 page is open, Chromium's own "Failed to load resource ... 404" line for that document is not an error.
    let expect404 = false;
    page.on('pageerror', (e) => errors.push(`${new URL(page.url()).pathname}: ${String(e)}`));
    page.on('console', (m) => {
      if (m.type() !== 'error') return;
      if (expect404 && /Failed to load resource: the server responded with a status of 404/.test(m.text())) return;
      consoleErrors.push(`${new URL(page.url()).pathname}: ${m.text()}`);
    });
    const look = async (p, title, status, shot) => {
      expect404 = status === 404;
      const resp = await page.goto(BASE + p, { waitUntil: 'load' });
      const decline = page.getByRole('button', { name: 'Decline', exact: true }); if (await decline.count()) await decline.click();
      check(`${vp.tag} ${p} HTTP ${status}, not bounced`, resp.status() === status && !bounced(page), `${resp.status()} ${new URL(page.url()).pathname}`);
      const t = await page.title(); check(`${vp.tag} ${p} title`, t === title, t);
      await page.screenshot({ path: path.join(OUT, `${vp.tag}-${shot}.png`), fullPage: false });
      return resp;
    };
    const pageChecks = async (p) => {
      const robots = await page.locator('meta[name="robots"]').getAttribute('content').catch(() => null);
      check(`${vp.tag} ${p} robots meta`, robots === 'noindex, nofollow', String(robots));
      const text = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
      check(`${vp.tag} ${p} no rendered error`, !/Application error|Internal Server Error|Something went wrong/.test(text));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(`${vp.tag} ${p} no horizontal overflow`, overflow <= 1, String(overflow));
      return text;
    };
    await look('/brownlow/2026', T_BROWNLOW, 200, 'brownlow-2026');
    const bt = await pageChecks('/brownlow/2026');
    check(`${vp.tag} /brownlow/2026 winner sentence`, bt.includes('Won by Nick Daicos with 47 votes'));
    const badges = await page.locator('.badge.badge-warn', { hasText: 'Recorded ineligible' }).count();
    check(`${vp.tag} /brownlow/2026 14 ineligible badges`, badges === 14, String(badges));
    await page.screenshot({ path: path.join(OUT, `${vp.tag}-brownlow-2026-full.png`), fullPage: true });
    await look('/seasons/2026', T_SEASON, 200, 'seasons-2026');
    await pageChecks('/seasons/2026');
    await look('/brownlow/2099', T_404, 404, 'brownlow-2099');
    for (const y of UNACC) await look(`/brownlow/${y}`, T_404, 404, `brownlow-${y}`);
    check(`${vp.tag} no page errors`, errors.length === 0, JSON.stringify(errors));
    check(`${vp.tag} no console errors`, consoleErrors.length === 0, JSON.stringify(consoleErrors));
    await c.close();
  }
  const anon = await browser.newContext();
  for (const p of ['/brownlow/2026', '/seasons/2026']) {
    const r = await anon.request.get(BASE + p, { maxRedirects: 0 });
    const loc = r.headers().location || '';
    check('anonymous beta gate preserved ' + p, r.status() === 307 && new URL(loc, BASE).pathname === '/beta' && new URL(loc, BASE).searchParams.get('from') === p, `${r.status()} ${loc}`);
  }
  await anon.close();
  const result = { at: new Date().toISOString(), base: BASE, viewports: ['1280x800', '390x844'], unaccepted: UNACC, checks, verdict: checks.every((x) => x.ok) ? 'PASS' : 'FAIL' };
  fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify(result, null, 2));
  console.log('VERDICT ' + result.verdict + ' ' + checks.filter((x) => x.ok).length + '/' + checks.length + ' (screenshots in ' + OUT + ')');
  await browser.close(); console.log('Browser closed; session discarded.');
  process.exitCode = result.verdict === 'PASS' ? 0 : 1;
})().catch(async (e) => { console.error('STOP ' + String(e) + ' => record VISUAL: UNVERIFIED'); if (browser) await browser.close(); process.exitCode = 2; });
