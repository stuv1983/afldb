'use strict';
// ISSUE-388 P6 final (19 Dec 2026), checks D (item 4) and E (listeners): a plain Playwright load of the unmatched URL and of a few non-logging pages
// with console capture, plus the document-level focusin/pointerdown listener counts (CDP DOMDebugger). Loopback only, GET page loads, no /search URL,
// no server action. Usage: node final-pw.cjs <kit> <repo> <port> <label> <out.json>
const fs = require('node:fs'); const path = require('node:path');
const [kit, repo, port, label, outFile] = process.argv.slice(2);
const { chromium } = require(path.join(repo, 'node_modules', 'playwright-core'));
const { makeTarget, readEnv, betaCookie } = require(path.join(kit, 'lib-telemetry.cjs'));
const env = readEnv(path.join(repo, '.env'));
const base = `http://127.0.0.1:${port}`;
const target = makeTarget({ cls: 'loopback', base, build: `pw-${label}`, tool: 'final-pw', telemetryDir: process.env.AFLDB_P5_TELEMETRY_DIR });
const PAGES = [['unmatched', '/afldb-design-check-404'], ['season-1964', '/seasons/1964'], ['club-fitzroy', '/clubs/fitzroy'], ['brownlow-2003', '/brownlow/2003']];
const HYDRATION = /hydrat|did not match|Minified React error #(418|423|425|422|419)|server rendered HTML/i;
(async () => {
  const browser = await chromium.launch();
  const rep = { label, base, pages: [], pass: true };
  for (const width of [1440, 390]) {
    const ctx = await target.newContext(browser, { viewport: { width, height: 900 } });
    await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url: base }, { name: 'afldb_consent', value: 'declined', url: base }]);
    for (const [name, p] of PAGES) {
      const page = await ctx.newPage(); const msgs = []; const errs = [];
      page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) msgs.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
      page.on('pageerror', (e) => errs.push(String(e.message).slice(0, 300)));
      const resp = await page.goto(base + p, { waitUntil: 'networkidle' });
      await page.waitForTimeout(800);
      const info = await page.evaluate(() => ({ design: [...new Set([...document.querySelectorAll('[data-site-design]')].map((e) => e.getAttribute('data-site-design')))], dsPage: document.querySelector('[data-ds-page]')?.getAttribute('data-ds-page') || null,
        dsRoot: document.querySelectorAll('.ds-root').length, h1: document.querySelector('h1')?.textContent?.trim().slice(0, 80) || null, title: document.title }));
      const cdp = await ctx.newCDPSession(page);
      const { result } = await cdp.send('Runtime.evaluate', { expression: 'document' });
      const { listeners } = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId });
      const count = (t) => listeners.filter((l) => l.type === t).length;
      const hydr = [...msgs, ...errs].filter((m) => HYDRATION.test(m));
      const rec = { page: name, path: p, width, status: resp.status(), ...info, documentListeners: { focusin: count('focusin'), pointerdown: count('pointerdown'), total: listeners.length },
        consoleErrorsWarnings: msgs.length, pageErrors: errs.length, hydrationErrors: hydr, messages: [...msgs, ...errs].slice(0, 6) };
      rep.pages.push(rec); if (hydr.length || errs.length) rep.pass = false;
      console.log(`${label} ${String(width).padStart(4)} ${name.padEnd(14)} status ${rec.status} design ${JSON.stringify(info.design)} ds-page ${info.dsPage} ds-root ${info.dsRoot} listeners focusin ${rec.documentListeners.focusin} pointerdown ${rec.documentListeners.pointerdown} total ${rec.documentListeners.total}; console err/warn ${msgs.length}, pageerrors ${errs.length}, hydration ${hydr.length}`);
      await page.close();
    }
    await ctx.close();
  }
  await browser.close();
  rep.targetReport = target.report ? target.report() : null;
  fs.writeFileSync(outFile, JSON.stringify(rep, null, 1));
  console.log(`PW ${label}: ${rep.pass ? 'PASS (no hydration error, no page error)' : 'FAIL'}`);
  process.exit(rep.pass ? 0 : 1);
})().catch((e) => { console.error(`FAILED ${e.stack || e.message}`); process.exit(2); });
