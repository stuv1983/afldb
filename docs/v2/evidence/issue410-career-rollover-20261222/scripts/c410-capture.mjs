// AFLDB-ISSUE-410 visual capture: one design's dev server, every slug, desktop and mobile; screenshots plus the
// rendered career years/status text. Usage: node capture.mjs <design> <slugs.json> <outDir> <baseUrl>
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const require = createRequire(process.cwd() + '/');
const { chromium } = require('playwright-core');
const [design, slugsFile, outDir, base] = process.argv.slice(2);
const slugs = JSON.parse(readFileSync(slugsFile, 'utf8'));
mkdirSync(outDir, { recursive: true });
const VIEWPORTS = { desktop: { width: 1280, height: 800 }, mobile: { width: 390, height: 844 } };
const browser = await chromium.launch();
const out = [];
try {
  for (const [vpName, viewport] of Object.entries(VIEWPORTS)) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    for (const [category, slug] of Object.entries(slugs)) {
      const res = await page.goto(`${base}/players/${slug}`, { waitUntil: 'networkidle', timeout: 180000 });
      const read = async (sel) => page.$$eval(sel, (els) => els.map((e) => ({ text: e.textContent, kind: e.getAttribute('data-career-status') })));
      const years = await read('[data-career-years]');
      const status = await read('[data-career-status]');
      const body = await page.locator('main').innerText().catch(() => '');
      const forbidden = /retired|delisted|currently listed or drafted/i.test(body);
      const notice = (body.match(/(This player is listed with[^\n]*|No senior VFL\/AFL match is recorded[^\n]*)/) || [null])[0];
      const file = `${design}-${vpName}-${category}.png`;
      await page.screenshot({ path: `${outDir}/${file}`, fullPage: false });
      out.push({ design, viewport: vpName, category, slug, http: res?.status() ?? null, years, status, notice, forbidden, file });
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
writeFileSync(`${outDir}/${design}.json`, JSON.stringify(out, null, 2));
console.log(JSON.stringify(out.filter((r) => r.viewport === 'desktop').map((r) => [r.category, r.http, r.years.map((y) => y.text), r.status.map((s) => `${s.kind}:${s.text}`), r.forbidden])));
