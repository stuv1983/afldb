// deploy | ISSUE-388 scroll region cue inventory across public routes
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

'use strict';
// Every public route, one instance per page id, read-only: each sideways scroll region whose content is wider than its window, and which cue the reader gets:
// shade (a background gradient on the scroller), pinned (a sticky cell in a body row), focusable (tabindex 0). Measures and reports; no grade.
// usage: node region-cue.cjs <repo> <base-url> <label> <out.json> [--widths 360,390,760,834,1440]
const fs = require('node:fs'); const path = require('node:path'); const { createRequire } = require('node:module');
const { makeTarget, readEnv, betaCookie, gotoSettled } = require('./lib-telemetry.cjs'); const { pick } = require('./routes.cjs');
const [repo, url, label, out] = process.argv.slice(2); const i = process.argv.indexOf('--widths'); const widths = (i > 0 ? process.argv[i + 1] : '360,390,760,834,1440').split(',').map(Number);
if (!out) { console.error('usage: region-cue.cjs <repo> <base-url> <label> <out.json>'); process.exit(2); }
const seen = new Set(); const routes = pick('all-nolog').filter((r) => !r.redirect && !/^\/(admin|beta|api)(\/|$)/.test(r.path) && !/404|unmatched/.test(r.name)).filter((r) => { const k = r.pageId || r.name; if (seen.has(k)) return false; seen.add(k); return true; });
const read = () => { const rows = []; for (const e of document.querySelectorAll('main *, footer *')) { const s = getComputedStyle(e); if (!/auto|scroll/.test(s.overflowX) || e.scrollWidth - e.clientWidth < 2 || e.clientWidth < 40) continue; const t = e.querySelector('table');
  rows.push({ label: e.getAttribute('aria-label') || (t && t.caption && t.caption.innerText) || `${e.tagName}.${e.className}`.slice(0, 60), table: !!t, win: e.clientWidth, hidden: e.scrollWidth - e.clientWidth, shade: /gradient/.test(s.backgroundImage), pinned: !!t && [...t.querySelectorAll('tbody tr')].slice(0, 12).some((r) => [...r.cells].some((c) => getComputedStyle(c).position === 'sticky')), focusable: e.tabIndex === 0 }); } return rows; };
(async () => { const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test'); const browser = await chromium.launch(); const target = makeTarget({ base: url, runTag: 'afldb-issue388-p6', tool: 'region-cue' }); const rows = [];
  for (const width of widths) { const ctx = await target.newContext(browser, { viewport: { width, height: 900 } }); await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(readEnv(path.join(repo, '.env')), 6 * 3600), url }]); const page = await ctx.newPage(); page.setDefaultNavigationTimeout(300000);
    for (const r of routes) { const resp = await gotoSettled(page, url + r.path); for (const x of await page.evaluate(read)) rows.push({ route: r.name, path: r.path, width, status: resp.status(), ...x }); } await ctx.close(); }
  await browser.close(); fs.writeFileSync(out, JSON.stringify({ label, url, routes: routes.length, widths, rows }, null, 1), { mode: 0o600 }); const t = rows.filter((r) => r.table);
  console.log(`REGION-CUE ${label}: ${routes.length} routes x ${widths.length}; ${t.length} scrolling table regions; shade ${t.filter((r) => r.shade).length}; pinned ${t.filter((r) => r.pinned).length}; neither ${t.filter((r) => !r.shade && !r.pinned).length}; not focusable ${t.filter((r) => !r.focusable).length}`);
})().catch((e) => { console.error(e); process.exit(3); });
