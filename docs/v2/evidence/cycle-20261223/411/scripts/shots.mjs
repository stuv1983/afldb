// Stream X (ISSUE-411): screenshots + layout/content checks for one built design served on loopback.
// Usage (cwd = checkout): node shots.mjs <baseUrl> <design> <outDir> <viewsJson>
// viewsJson: [{name, path, scrollTo?, widths:[...], dark?:[...widths]}]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(`${process.cwd()}/package.json`)('@playwright/test');
const [base, design, outDir, viewsFile] = process.argv.slice(2);
const VIEWS = JSON.parse(readFileSync(viewsFile, 'utf8'));
mkdirSync(outDir, { recursive: true });
const heightFor = (w) => (w < 768 ? 800 : 900);
const results = { design, base, layout: [] };

async function dismissConsent(page) {
  const decline = page.getByRole('button', { name: 'Decline' });
  if (await decline.count()) { await decline.first().click(); await page.waitForTimeout(100); }
}

const browser = await chromium.launch();
try {
  const jobs = [];
  for (const v of VIEWS) {
    for (const w of v.widths) jobs.push({ v, w, scheme: 'light' });
    for (const w of v.dark ?? []) jobs.push({ v, w, scheme: 'dark' });
  }
  for (const { v, w, scheme } of jobs) {
    const context = await browser.newContext({ viewport: { width: w, height: heightFor(w) }, colorScheme: scheme, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const [pathOnly, hash] = v.path.split('#');
    const response = await page.goto(base + pathOnly, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Decline' }).first().click({ timeout: 2500 }).catch(() => {});
    if (hash) {
      await page.evaluate((h) => { location.hash = h; }, hash);
      await page.waitForTimeout(250);
    }
    if (v.scrollTo) {
      const target = page.locator(v.scrollTo).first();
      if (await target.count()) await target.evaluate((el) => { el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -88); });
    }
    if (v.scrollTableRight) {
      await page.evaluate((sel) => {
        const sec = document.querySelector(sel);
        const wrap = sec?.querySelector('table')?.parentElement;
        if (wrap) wrap.scrollLeft = wrap.scrollWidth;
      }, v.scrollTableRight);
    }
    await page.waitForTimeout(200);
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      bodyScrollWidth: document.body.scrollWidth,
      siteDesign: document.querySelector('[data-site-design]')?.getAttribute('data-site-design') ?? 'classic',
      hash: location.hash,
      h1: document.querySelector('h1')?.textContent?.trim() ?? null,
    }));
    const file = `${design}__${v.name}__${w}__${scheme}.png`;
    await page.screenshot({ path: `${outDir}/${file}` });
    results.layout.push({
      file, view: v.name, path: v.path, width: w, scheme, status: response?.status() ?? 0, ...metrics,
      noHorizontalScroll: metrics.scrollWidth <= metrics.clientWidth && metrics.bodyScrollWidth <= metrics.clientWidth,
    });
    await context.close();
  }
} finally {
  await browser.close();
}
writeFileSync(`${outDir}/${design}__shots.json`, `${JSON.stringify(results, null, 1)}\n`);
console.log(JSON.stringify({
  design, shots: results.layout.length,
  hscroll: results.layout.filter((r) => !r.noHorizontalScroll).map((r) => r.file),
  non200: results.layout.filter((r) => r.status !== 200).map((r) => `${r.file}:${r.status}`),
  designMismatch: results.layout.filter((r) => r.siteDesign !== design).map((r) => r.file),
}));
