// Cycle 20261222 visual capture against a production build: every page, desktop and mobile; screenshots plus the
// rendered career years/status text. Usage: node vis-capture.mjs <design> <pages.json> <outDir> <baseUrl>
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const require = createRequire(process.cwd() + '/');
const { chromium } = require('playwright-core');
const [design, pagesFile, outDir, base] = process.argv.slice(2);
const pages = JSON.parse(readFileSync(pagesFile, 'utf8'));
mkdirSync(outDir, { recursive: true });
const VIEWPORTS = { desktop: { width: 1280, height: 800 }, mobile: { width: 390, height: 844 } };
const browser = await chromium.launch();
const out = [];
try {
  for (const [vpName, viewport] of Object.entries(VIEWPORTS)) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    for (const [category, path] of Object.entries(pages)) {
      errors.length = 0;
      const res = await page.goto(`${base}${path}`, { waitUntil: 'networkidle', timeout: 180000 });
      const read = async (sel) => page.$$eval(sel, (els) => els.map((e) => ({ text: e.textContent, kind: e.getAttribute('data-career-status') })));
      const years = await read('[data-career-years]');
      const status = await read('[data-career-status]');
      const body = await page.locator('main').innerText().catch(() => '');
      const forbidden = /\b(retired|delisted|currently listed or drafted)\b/i.test(body);
      const notice = (body.match(/(This player is listed with[^\n]*|No senior VFL\/AFL match is recorded[^\n]*)/) || [null])[0];
      const designAttr = await page.evaluate(() => document.querySelector('[data-site-design]')?.getAttribute('data-site-design') ?? 'none(classic shell)');
      const title = await page.title();
      const file = `${design}-${vpName}-${category}.png`;
      await page.screenshot({ path: `${outDir}/${file}`, fullPage: false });
      out.push({ design, viewport: vpName, category, path, http: res?.status() ?? null, title, designAttr, years, status, notice, forbidden, pageErrors: [...errors], file });
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
writeFileSync(`${outDir}/${design}.json`, JSON.stringify(out, null, 2));
console.log(JSON.stringify(out.filter((r) => r.viewport === 'desktop').map((r) => [r.category, r.http, r.designAttr, r.years.map((y) => y.text), r.status.map((s) => `${s.kind}:${s.text}`), r.forbidden, r.pageErrors.length])));
