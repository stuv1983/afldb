// deploy | ISSUE-388 pairwise build compare of hydrated headers and computed styles
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P6 (execution plan 16.4): two loopback builds side by side in a browser. Measures and reports; fixes nothing.
// usage: node pair-probe.cjs header|styles <repo> <new-url> <old-url> <out.json> [--widths 390,1440]
// header  one instance per page id outside AFLW and /search: the hydrated [data-ds-header] outerHTML (useId values replaced) is equal, no hydration error on either side (carry-forward proof, part 2)
// (properties are sorted by name: Chromium lists custom properties in no fixed order)
// styles  the E1 set (p6e1, non-logging): every element of <body>, in document order, has the same tag, class and full computed style, light and dark (Classic candidate against base)
const fs = require('node:fs'); const path = require('node:path'); const { createRequire } = require('node:module');
const { pick } = require('./routes.cjs'); const { makeTarget, readEnv, betaCookie, gotoSettled, isLoggingSearch } = require('./lib-telemetry.cjs');
const argv = process.argv.slice(2); const [mode, repo, newUrl, oldUrl, out] = argv; const wi = argv.indexOf('--widths'); const widths = (wi >= 0 ? argv[wi + 1] : '390,1440').split(',').map(Number);
if (!['header', 'styles'].includes(mode) || !out) { console.error('usage: pair-probe.cjs header|styles <repo> <new-url> <old-url> <out.json>'); process.exit(2); }
const isPage = (r) => !isLoggingSearch(r.path) && (r.expect === undefined || r.expect === 200 || r.expect === 404);
const routes = mode === 'styles' ? pick('p6e1').filter(isPage) : (() => { const seen = new Set(); return pick('all-nolog').filter(isPage).filter((r) => !/^\/(aflw|search|beta|admin)(\/|\?|$)/.test(r.path)).filter((r) => { const k = r.pageId || r.name; if (seen.has(k)) return false; seen.add(k); return true; }); })();
const inPage = (m) => {
  if (m === 'header') { const h = document.querySelector('[data-ds-header]'); return h ? [h.outerHTML.replace(/_[Rr]_[\w-]*_/g, 'ID')] : null; }
  return [...document.body.querySelectorAll('*')].filter((e) => !['SCRIPT', 'STYLE', 'TEMPLATE'].includes(e.tagName)).map((e) => { const s = getComputedStyle(e); let t = `${e.tagName}.${e.getAttribute('class') || ''}|`; for (const p of [...s].sort()) t += `${p}:${s.getPropertyValue(p)};`; return t; });
};
(async () => {
  const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test'); const browser = await chromium.launch(); const cookie = (u) => ({ name: 'afldb_beta', value: betaCookie(readEnv(path.join(repo, '.env')), 6 * 3600), url: u }); const rows = []; let bad = 0;
  for (const scheme of mode === 'styles' ? ['light', 'dark'] : ['light']) for (const width of widths) { const side = {};
    for (const [k, u] of [['new', newUrl], ['old', oldUrl]]) { const t = makeTarget({ base: u, runTag: 'afldb-issue388-p6', tool: 'pair-probe' }); const ctx = await t.newContext(browser, { viewport: { width, height: 900 } }); await ctx.addCookies([cookie(u)]); await ctx.addInitScript((x) => { try { localStorage.setItem('afldb-theme', x); } catch {} }, scheme); const page = await ctx.newPage(); const errs = []; page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); }); page.on('pageerror', (e) => errs.push(String(e).slice(0, 160))); side[k] = { ctx, page, errs, u }; }
    for (const r of routes) { const got = {}; for (const k of ['new', 'old']) { const s = side[k]; s.errs.length = 0; const resp = await gotoSettled(s.page, s.u + r.path); got[k] = { status: resp.status(), v: await s.page.evaluate(inPage, mode), hyd: s.errs.filter((e) => /#4(18|19|23|25)|hydrat/i.test(e)).length }; }
      const a = got.new.v || []; const b = got.old.v || []; const diff = []; for (let i = 0; i < Math.max(a.length, b.length); i += 1) if (a[i] !== b[i]) diff.push(i); const ok = got.new.status === got.old.status && a.length > 0 && a.length === b.length && diff.length === 0 && (r.name === 'aflw-unmatched-segment' || got.new.hyd === 0); if (!ok) { bad += 1; const i = diff[0]; const pa = (a[i] || '').split(';'); const pb = (b[i] || '').split(';'); const j = pa.findIndex((x, n) => x !== pb[n]); console.log(`DIFF ${mode} ${r.name} ${width} ${scheme} status ${got.new.status}/${got.old.status} items ${a.length}/${b.length} differing ${diff.length} hydration ${got.new.hyd}/${got.old.hyd} first: ${(a[i] || '').slice(0, 60)} :: ${(pa[j] || '').slice(0, 120)} <> ${(pb[j] || '').slice(0, 120)}`); }
      rows.push({ route: r.name, path: r.path, width, scheme, ok, items: [a.length, b.length], differing: diff.length, hydration: [got.new.hyd, got.old.hyd] }); }
    for (const k of ['new', 'old']) await side[k].ctx.close(); }
  await browser.close(); fs.writeFileSync(out, JSON.stringify({ mode, newUrl, oldUrl, rows }, null, 1), { mode: 0o600 }); console.log(`PAIR-PROBE ${mode}: ${routes.length} routes, ${rows.length} comparisons, ${bad} different`); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(3); });
