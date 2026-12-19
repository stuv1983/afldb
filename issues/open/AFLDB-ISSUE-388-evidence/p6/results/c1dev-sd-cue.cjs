'use strict';
// ISSUE-388 P6 C1 on DEV (owner window of 19 Dec 2026): the Stats Desk edge shade measured through a SIGNED-IN Draft Mode preview on the DEV
// cluster (http://localhost:3100, release 8cac2953a4a6-lGt3nUklaZtsbW2xsln5s, Classic live). Same cases, LIB, text-hiding style and 14 px shade
// measure as c1-probe.cjs (whose `after` run on the loopback C1 SD build is the reference), so the rows compare one to one.
// READ-ONLY toward the site: page loads only, run tag afldb-issue388-p6, cluster target class (refuses and aborts any logging /search), no /search
// page. Differences from c1-probe.cjs: sign-in with admin 21 from the 0600 secret files + the preview started through the real settings control
// (as isr-proof.cjs does); one load per (path, width); every load must carry the preview banner and data-site-design="stats-desk"; the dark pass
// reuses the signed-in cookies in memory only (nothing written); viewport screenshots of the Semi Final at 360/1024/1440.
// usage: node c1dev-sd-cue.cjs <kit-dir> <repo> <secret-dir> <out-dir>
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto'); const { createRequire } = require('node:module');
const [K, repo, S, out] = process.argv.slice(2);
if (!out) { console.error('usage: c1dev-sd-cue.cjs <kit> <repo> <secret-dir> <out>'); process.exit(2); }
const { makeTarget, gotoSettled, isLoggingSearch } = require(path.join(K, 'lib-telemetry.cjs'));
const BASE = 'http://localhost:3100'; const DESIGN = 'stats-desk'; const label = 'dev-8cac2953';
fs.mkdirSync(out, { recursive: true, mode: 0o700 });
const rq = createRequire(path.join(repo, 'package.json'));
const sharp = rq('sharp');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const STD = [360, 390, 760, 761, 834, 1024, 1440];
const CASES = [
  ['sf', '/seasons/2026', 'matches-semi-final', [...STD, 1100], true],
  ['qf', '/seasons/2026', 'matches-qualifying-final', STD, true],
  ['ef', '/seasons/2026', 'matches-elimination-final', STD, true],
  ['gf', '/seasons/2026', 'matches-grand-final', STD, true],
  ['pf', '/seasons/2026', 'matches-preliminary-final', [1024], true],
  ['rounds-2026', '/seasons/2026', 'matches-*', [1024], false],
  ['rounds-2010', '/seasons/2010', 'matches-*', [1024], false],
  ['qf-1983', '/seasons/1983', 'matches-qualifying-final', [1024], false],
  ['pf-1983', '/seasons/1983', 'matches-preliminary-final', [1024], false],
  ['pf-1964', '/seasons/1964', 'matches-preliminary-final', [1024], false],
  ['venue-vp', '/venues/Victoria-Park/matches', 'match-history', [1024], true],
  ['seasons', '/seasons', 'seasons', STD, true],
  ['periods-4866', '/matches/4866', 'periods', STD, true],
  ['periods-16491', '/matches/16491', 'periods', [1024], false],
  ['families', '/records/family', 'families', [1024], false],
  ['season-leaders', '/records/most-goals-in-a-season', 'season', [834, 1024], false],
  ['vote-count', '/brownlow/2026', 'vote-count', [1024], false],
];
function LIB() {
  const isReg = (e) => { const s = getComputedStyle(e); return /auto|scroll/.test(s.overflowX) && e.clientWidth >= 40 && e.querySelector('table') && e.getClientRects().length; };
  const ink = (c) => { const g = document.createRange(); let r = -Infinity; const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.data.trim() || n.parentElement.closest('.visually-hidden,[hidden]')) continue; g.selectNodeContents(n); for (const b of g.getClientRects()) if (b.width > 0) r = Math.max(r, b.right); } return r === -Infinity ? null : r; };
  const regions = (t) => { const blocks = t.endsWith('*') ? [...document.querySelectorAll(`[data-ds-table^="${t.slice(0, -1)}"]`)] : [...document.querySelectorAll(`[data-ds-table="${t}"]`)]; return blocks.map((b) => [b, isReg(b) ? b : [...b.querySelectorAll('*')].find(isReg)]).filter(([, e]) => e); };
  const measure = (e) => { e.scrollLeft = 0; const t = e.querySelector('table'); const b = e.getBoundingClientRect(); const Rr = b.left + e.clientLeft + e.clientWidth; let cut = 0; for (const r of t.rows) for (const c of r.cells) { if (c.getBoundingClientRect().right <= Rr + 0.6) continue; const x = ink(c); if (x !== null) cut = Math.max(cut, x - Rr); } return { win: e.clientWidth, over: e.scrollWidth - e.clientWidth, cut: Math.round(Math.max(0, cut) * 10) / 10 }; };
  return { regions, measure };
}
const HIDE_TEXT = '[data-c1] table, [data-c1] table * { color: transparent !important; text-decoration-color: transparent !important; }';
async function shade(page, side, pos) {
  const b = await page.evaluate((pos) => { const e = document.querySelector('[data-c1]'); e.scrollIntoView({ block: 'start' }); window.scrollBy(0, -120); e.scrollLeft = pos === 'max' ? e.scrollWidth : 0; const r = e.getBoundingClientRect(); return { x: r.left + e.clientLeft, y: r.top, w: e.clientWidth, h: r.height }; }, pos);
  await page.waitForTimeout(60);
  const W = 14; const clip = { x: Math.round(side === 'right' ? b.x + b.w - W : b.x), y: Math.round(Math.max(0, b.y) + Math.min(60, b.h / 2)), width: W, height: 2 };
  const grab = async () => sharp(await page.screenshot({ clip })).removeAlpha().raw().toBuffer();
  const a = await grab(); await page.evaluate(() => document.querySelector('[data-c1]').style.setProperty('background-image', 'none', 'important')); const c = await grab(); await page.evaluate(() => document.querySelector('[data-c1]').style.removeProperty('background-image'));
  let m = 0; for (let px = 0; px < W; px += 1) { const i = px * 3; m = Math.max(m, Math.round((Math.abs(a[i] - c[i]) + Math.abs(a[i + 1] - c[i + 1]) + Math.abs(a[i + 2] - c[i + 2])) / 3)); }
  return m;
}
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function totp(secret, counter) {
  const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, '');
  const bytes = []; let bits = 0; let value = 0;
  for (const ch of clean) { value = (value << 5) | B32.indexOf(ch); bits += 5; if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 0xff); bits -= 8; } }
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(counter));
  const d = crypto.createHmac('sha1', Buffer.from(bytes)).update(msg).digest();
  const o = d[d.length - 1] & 0x0f;
  return String((d.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, '0');
}
// One load per (path, width), in CASES order of first appearance.
const LOADS = [];
for (const [id, p, t, widths, shot] of CASES) for (const w of widths) {
  let L = LOADS.find((x) => x.p === p && x.w === w); if (!L) { L = { p, w, cases: [] }; LOADS.push(L); }
  L.cases.push({ id, t, shot });
}
(async () => {
  const { chromium } = rq('@playwright/test');
  const target = makeTarget({ cls: 'cluster', base: BASE, build: 'dev-cluster', tool: 'c1dev-sd-cue', telemetryDir: process.env.AFLDB_P5_TELEMETRY_DIR, runTag: 'afldb-issue388-p6' });
  const browser = await chromium.launch();
  const res = { label, url: BASE, design: DESIGN, browser: browser.version(), at: new Date().toISOString(), loads: [], rows: [], shots: [] };
  // Sign in (fresh TOTP step) and start the preview through the real control, light scheme.
  await sleep(30000 - (Date.now() % 30000) + 1500);
  const ctxL = await target.newContext(browser, { viewport: { width: 1024, height: 900 }, deviceScaleFactor: 1, colorScheme: 'light' });
  await ctxL.addCookies([{ name: 'afldb_consent', value: 'declined', url: BASE }]);
  await ctxL.addInitScript(() => { try { localStorage.setItem('afldb-theme', 'light'); } catch { /* none */ } });
  const lp = await ctxL.newPage(); lp.setDefaultNavigationTimeout(300000);
  await lp.goto(`${BASE}/admin/login`, { waitUntil: 'load' });
  await lp.fill('input[name=email]', fs.readFileSync(path.join(S, 'admin.email'), 'utf8').trim());
  await lp.fill('input[name=password]', fs.readFileSync(path.join(S, 'admin.secret'), 'utf8').trim());
  await lp.fill('input[name=totp]', totp(fs.readFileSync(path.join(S, 'admin.totp'), 'utf8').trim(), Math.floor(Date.now() / 30000)));
  await Promise.all([lp.waitForURL((u) => new URL(u).pathname === '/admin', { timeout: 60000 }), lp.click('button[type=submit]')]);
  await lp.goto(`${BASE}/admin/settings`, { waitUntil: 'load' });
  await Promise.all([lp.waitForURL((u) => new URL(u).pathname === '/', { timeout: 60000 }), lp.click(`[data-preview-start="${DESIGN}"]`)]);
  await lp.waitForLoadState('load');
  res.previewStart = { at: new Date().toISOString(), banner: await lp.locator('[data-preview-banner="active"]').count(), design: await lp.locator(`[data-site-design="${DESIGN}"]`).count() };
  const state = await ctxL.storageState(); // in memory only; never written
  await lp.close();
  const ctxD = await target.newContext(browser, { viewport: { width: 1024, height: 900 }, deviceScaleFactor: 1, colorScheme: 'dark', storageState: { cookies: state.cookies, origins: [] } });
  await ctxD.addInitScript(() => { try { localStorage.setItem('afldb-theme', 'dark'); } catch { /* none */ } });
  let fail = 0;
  for (const [scheme, ctx] of [['light', ctxL], ['dark', ctxD]]) {
    const page = await ctx.newPage(); page.setDefaultNavigationTimeout(300000);
    for (const L of LOADS) {
      if (isLoggingSearch(L.p)) throw new Error('logging path');
      await page.setViewportSize({ width: L.w, height: 900 });
      const resp = await gotoSettled(page, BASE + L.p);
      await page.evaluate(() => document.fonts.ready.then(() => true));
      await page.evaluate(() => { document.querySelectorAll('main details').forEach((d) => { d.open = true; }); });
      await page.waitForTimeout(250);
      await page.evaluate(`window.__c1 = (${LIB.toString()})(); 0`);
      const wit = await page.evaluate(() => ({ design: document.querySelector('[data-site-design]')?.getAttribute('data-site-design') || 'classic', banner: document.querySelectorAll('[data-preview-banner="active"]').length, pageId: document.querySelector('[data-ds-page]')?.getAttribute('data-ds-page') || null, theme: document.documentElement.getAttribute('data-theme') }));
      const load = { p: L.p, w: L.w, scheme, status: resp ? resp.status() : 0, worker: resp ? resp.headers()['x-afldb-worker'] ?? null : null, build: resp ? resp.headers()['x-afldb-build'] ?? null : null, cacheControl: resp ? resp.headers()['cache-control'] ?? null : null, ...wit };
      load.ok = load.status === 200 && load.design === DESIGN && load.banner > 0 && /no-store/.test(load.cacheControl || '');
      if (!load.ok) fail += 1;
      res.loads.push(load);
      for (const { id, t, shot } of L.cases) {
        const n = await page.evaluate((t) => window.__c1.regions(t).length, t);
        if (!n) { res.rows.push({ id, p: L.p, t, w: L.w, scheme, status: load.status, note: 'no region' }); continue; }
        for (let k = 0; k < n; k += 1) {
          const tbl = await page.evaluate(([t, k]) => { document.querySelectorAll('[data-c1]').forEach((e) => e.removeAttribute('data-c1')); const [b, e] = window.__c1.regions(t)[k]; e.setAttribute('data-c1', '1'); return b.getAttribute('data-ds-table'); }, [t, k]);
          const m = await page.evaluate(() => window.__c1.measure(document.querySelector('[data-c1]')));
          const rec = { id, p: L.p, t: tbl, w: L.w, scheme, status: load.status, design: load.design, ...m };
          if (shot && L.w === 1024 && k === 0) {
            await page.evaluate(() => { const e = document.querySelector('[data-c1]'); e.scrollLeft = 0; e.scrollIntoView({ block: 'center' }); });
            const clip = await page.evaluate(() => { const r = document.querySelector('[data-c1]').getBoundingClientRect(); const x = Math.max(0, r.left - 4); return { x, y: Math.max(0, r.top - 4), width: Math.min(innerWidth - x, r.width + 8), height: Math.min(r.height + 8, 320, innerHeight - Math.max(0, r.top - 4)) }; });
            rec.shot = `${id}-1024-${scheme}-${label}.png`; await page.screenshot({ path: path.join(out, rec.shot), clip });
          }
          if (id === 'sf' && k === 0 && [360, 1024, 1440].includes(L.w)) {
            await page.evaluate(() => { const e = document.querySelector('[data-c1]'); e.scrollLeft = 0; e.scrollIntoView({ block: 'center' }); });
            const f = `viewport-sf-${L.w}-${scheme}-${label}.png`; await page.screenshot({ path: path.join(out, f) }); res.shots.push(f);
            if (m.over >= 1) {
              await page.evaluate(() => { const e = document.querySelector('[data-c1]'); e.scrollLeft = e.scrollWidth; });
              await page.waitForTimeout(150);
              const g = `viewport-sf-${L.w}-${scheme}-scrolled-${label}.png`; await page.screenshot({ path: path.join(out, g) }); res.shots.push(g);
              await page.evaluate(() => { document.querySelector('[data-c1]').scrollLeft = 0; });
            }
          }
          await page.addStyleTag({ content: HIDE_TEXT }).then((h) => h.evaluate((s) => { s.id = 'c1-hide'; }));
          rec.r0 = await shade(page, 'right', 'start'); rec.l0 = await shade(page, 'left', 'start');
          rec.rMax = await shade(page, 'right', 'max'); rec.lMax = await shade(page, 'left', 'max');
          await page.evaluate(() => { document.getElementById('c1-hide')?.remove(); document.querySelector('[data-c1]').scrollLeft = 0; });
          res.rows.push(rec);
        }
      }
      console.log(scheme, L.p, L.w, `status ${load.status} worker ${load.worker} design ${load.design} banner ${load.banner} ${load.ok ? 'OK' : 'WITNESS FAIL'}`);
    }
    await page.close();
  }
  await ctxL.close(); await ctxD.close();
  await browser.close();
  res.report = target.report();
  const R = res.rows.filter((r) => !r.note);
  res.summary = { loads: res.loads.length, loadWitnessFail: fail, rows: R.length, overflowing: R.filter((r) => r.over >= 1).length,
    textCut: R.filter((r) => r.cut > 0.5).length, textCutUnderWeakShade: R.filter((r) => r.cut > 0.5 && r.r0 < 40).length,
    weakShadeOverflowing: R.filter((r) => r.over >= 1 && r.r0 < 40).map((r) => `${r.scheme} ${r.p} ${r.t} ${r.w} over ${r.over} r0 ${r.r0}`),
    fitPainted: R.filter((r) => r.over < 1 && (r.r0 > 0 || r.l0 > 0 || r.rMax > 0 || r.lMax > 0)).length,
    leftAtStart: R.filter((r) => r.l0 > 0).length, rightAtMax: R.filter((r) => r.rMax > 0).length,
    logging: res.report.logging, refused: (res.report.refused || []).length, aborts: (res.report.aborts || []).length };
  fs.writeFileSync(path.join(out, `c1dev-sd-cue-${label}.json`), JSON.stringify(res, null, 1), { mode: 0o600 });
  console.log('SUMMARY', JSON.stringify(res.summary));
  console.log(fail === 0 ? 'DONE: every load carried the Stats Desk preview witness' : `FAILED: ${fail} load(s) without the preview witness`);
  process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
