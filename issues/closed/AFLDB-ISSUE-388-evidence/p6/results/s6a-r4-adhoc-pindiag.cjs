'use strict';
// S6a R4 ad hoc diagnostic (worker, brief 108, 16 Dec 2026; GET-only through the kit's lib-telemetry context): why does the pinned cookie name still split at 709b5ea8?
// Reads, for the /privacy cookie pin cells and their <code> children at 360 and 1440 light: the computed overflow-wrap, word-break, hyphens, white-space, widths, and the natural one-line width of the name.
// Usage: node s6ar4-adhoc-pindiag.cjs <kit-dir> <repo-with-playwright> <base-url> <out.json>   AFLDB_P5_TELEMETRY_DIR required.
const fs = require('node:fs'); const path = require('node:path'); const { createRequire } = require('node:module');
const [kit, repo, url, outFile] = process.argv.slice(2);
const { makeTarget, readEnv, betaCookie, gotoSettled } = require(path.join(kit, 'lib-telemetry.cjs'));
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
const env = readEnv(path.join(repo, '.env'));
const target = makeTarget({ cls: 'loopback', base: url, build: 'fr', tool: 's6ar4-pindiag', telemetryDir: process.env.AFLDB_P5_TELEMETRY_DIR });
const read = () => {
  const R2 = (n) => Math.round(n * 100) / 100; const out = [];
  for (const td of document.querySelectorAll('.ds-p6-cookies td[data-ds-pin]')) {
    const row = {}; const grab = (el) => { const cs = getComputedStyle(el); return { tag: el.tagName.toLowerCase(), overflowWrap: cs.overflowWrap, wordBreak: cs.wordBreak, hyphens: cs.hyphens, whiteSpace: cs.whiteSpace, display: cs.display, width: R2(el.getBoundingClientRect().width), minWidth: cs.minWidth, maxWidth: cs.maxWidth, fontWeight: cs.fontWeight, fontSize: cs.fontSize, fontFamily: cs.fontFamily.slice(0, 60) }; };
    row.td = grab(td); const code = td.querySelector('code'); row.code = code ? grab(code) : null;
    const probe = document.createElement('span'); const cs = getComputedStyle(code || td);
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;left:-9999px;top:0'; probe.style.font = cs.font; probe.style.letterSpacing = cs.letterSpacing; probe.textContent = (td.textContent || '').trim(); document.body.appendChild(probe);
    row.naturalOneLineWidth = R2(probe.getBoundingClientRect().width); probe.remove();
    const pad = parseFloat(getComputedStyle(td).paddingLeft) + parseFloat(getComputedStyle(td).paddingRight); row.cellPaddingX = pad; row.text = (td.textContent || '').trim();
    row.table = { width: R2(td.closest('table').getBoundingClientRect().width), tableLayout: getComputedStyle(td.closest('table')).tableLayout, minWidth: getComputedStyle(td.closest('table')).minWidth };
    out.push(row);
  }
  return out;
};
(async () => {
  const browser = await chromium.launch(); const J = { url, startedAt: new Date().toISOString(), records: [] };
  for (const w of [360, 1440]) {
    const ctx = await target.newContext(browser, { viewport: { width: w, height: w <= 480 ? 780 : 900 }, deviceScaleFactor: 1 });
    await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url }, { name: 'afldb_consent', value: 'declined', url }]);
    const page = await ctx.newPage(); await gotoSettled(page, url + '/privacy'); await page.waitForTimeout(300);
    J.records.push({ width: w, rows: await page.evaluate(read) }); await ctx.close();
  }
  await browser.close(); J.finishedAt = new Date().toISOString(); fs.writeFileSync(outFile, JSON.stringify(J, null, 1));
  for (const r of J.records) for (const x of r.rows) console.log(`${r.width} ${x.text}: td ow=${x.td.overflowWrap} wb=${x.td.wordBreak} w=${x.td.width} min=${x.td.minWidth} max=${x.td.maxWidth}; code ow=${x.code && x.code.overflowWrap} wb=${x.code && x.code.wordBreak} display=${x.code && x.code.display} w=${x.code && x.code.width}; natural ${x.naturalOneLineWidth}px padX ${x.cellPaddingX}; table ${x.table.width} ${x.table.tableLayout} min ${x.table.minWidth}`);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
