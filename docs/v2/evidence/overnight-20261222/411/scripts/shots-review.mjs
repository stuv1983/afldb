// AFLDB-ISSUE-411 Stream D, review RD (M-1, L-1): recapture only the views those fixes change: round 4 of the 2027
// fixture (an administrator's cancellation with its reason, a provider cancellation and a provider abandonment) and
// its status cells, at 390 and 1440, light and dark. Usage (cwd = the checkout):
//   node shots-review.mjs <baseUrl> <design> <outDir>
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(`${process.cwd()}/package.json`)('@playwright/test');
const [base, design, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });

const results = { design, base, views: [], content: null };
async function dismissConsent(page) {
  const decline = page.getByRole('button', { name: 'Decline' });
  if (await decline.count()) { await decline.first().click(); await page.waitForTimeout(100); }
}

const browser = await chromium.launch();
try {
  for (const scheme of ['light', 'dark']) {
    for (const width of [390, 1440]) {
      const context = await browser.newContext({
        viewport: { width, height: width < 768 ? 800 : 900 }, colorScheme: scheme, reducedMotion: 'reduce',
      });
      const page = await context.newPage();
      const response = await page.goto(`${base}/seasons/2027/fixtures`, { waitUntil: 'networkidle' });
      await dismissConsent(page);
      const section = page.locator('#round-4');
      await section.evaluate((el) => { el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -16); });
      await page.waitForTimeout(150);
      const prefix = `${outDir}/${design}__review-round-4`;
      await page.screenshot({ path: `${prefix}__${width}__${scheme}.png` });
      // The status column: scroll every horizontally scrolling box inside the round to its right edge (Classic's
      // table scrolls at narrow widths, review L-4), then capture the round itself.
      const scrolled = await section.evaluate((root) => {
        let n = 0;
        for (const el of [root, ...root.querySelectorAll('*')]) {
          if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible') {
            el.scrollLeft = el.scrollWidth; n += 1;
          }
        }
        return n;
      });
      await page.waitForTimeout(100);
      await section.screenshot({ path: `${prefix}-status__${width}__${scheme}.png` });
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth,
        siteDesign: document.querySelector('[data-site-design]')?.getAttribute('data-site-design') ?? 'classic',
      }));
      results.views.push({ width, scheme, status: response?.status() ?? 0, scrolledBoxes: scrolled, ...metrics,
        noHorizontalScroll: metrics.scrollWidth <= metrics.clientWidth });
      await context.close();
    }
  }
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${base}/seasons/2027/fixtures`, { waitUntil: 'networkidle' });
  const body = await page.locator('body').innerText();
  const round = await page.locator('#round-4').innerText();
  const html = await page.content();
  results.content = {
    adminReasonShown: /Cancelled \(Venue unavailable \(synthetic test row\)\)/.test(round),
    cancelledWords: (round.match(/\bCancelled\b/g) ?? []).length,
    abandonedShown: /\bAbandoned\b/.test(round),
    providerTextInBody: /AFL API|provider match|CD_M2027/.test(body),
    providerTextInHtml: /AFL API status|provider match|CD_M2027/.test(html),
    resultRecorded: (body.match(/Result recorded/g) ?? []).length,
  };
  await context.close();
} finally {
  await browser.close();
}
writeFileSync(`${outDir}/${design}__review-checks.json`, `${JSON.stringify(results, null, 2)}\n`);
console.log(JSON.stringify({ design, views: results.views.map((v) => `${v.width}/${v.scheme}:${v.status}:${v.siteDesign}:${v.noHorizontalScroll}:${v.scrolledBoxes}`), content: results.content }));
