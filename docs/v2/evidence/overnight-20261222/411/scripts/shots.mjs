// AFLDB-ISSUE-411 Stream D: screenshots, layout and keyboard checks for one built design served on loopback.
// Usage (cwd = the checkout): node shots.mjs <baseUrl> <design> <outDir> <clubSlug>
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(`${process.cwd()}/package.json`)('@playwright/test');
const [base, design, outDir, clubSlug] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });

const WIDTHS = [360, 390, 430, 768, 1024, 1440];
const SCHEMES = ['light', 'dark'];
const heightFor = (w) => (w < 768 ? 800 : 900);
const VIEWS = [
  { name: 'fixtures', path: '/seasons/2027/fixtures' },
  { name: 'round-4', path: '/seasons/2027/fixtures#round-4' },
  { name: 'club-panel', path: `/clubs/${clubSlug}`, scrollTo: 'h2:text-is("Upcoming fixtures")' },
  { name: 'empty', path: '/seasons/2026/fixtures' },
  { name: 'season-link', path: '/seasons/2027', scrollTo: '[data-fx-season-link], a[href="/seasons/2027/fixtures"]' },
];

const results = { design, base, layout: [], keyboard: null, content: [] };

/** Decline the search-telemetry consent banner (once per context) so it does not cover the page. */
async function dismissConsent(page) {
  const decline = page.getByRole('button', { name: 'Decline' });
  if (await decline.count()) { await decline.first().click(); await page.waitForTimeout(100); }
}
const browser = await chromium.launch();
try {
  for (const scheme of SCHEMES) {
    for (const width of WIDTHS) {
      const context = await browser.newContext({
        viewport: { width, height: heightFor(width) }, colorScheme: scheme, reducedMotion: 'reduce',
      });
      const page = await context.newPage();
      for (const view of VIEWS) {
        const response = await page.goto(base + view.path, { waitUntil: 'networkidle' });
        // A hash-only change on the same document is a same-document navigation: no response object, not a failure.
        const status = response?.status() ?? (view.path.includes('#') ? 'same-document' : 0);
        await dismissConsent(page);
        if (view.scrollTo) {
          const target = page.locator(view.scrollTo).first();
          if (await target.count()) {
            await target.evaluate((el) => { el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -88); });
          }
        }
        await page.waitForTimeout(150);
        const metrics = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
          bodyScrollWidth: document.body.scrollWidth,
          dataTheme: document.documentElement.dataset.theme ?? null,
          dsPage: document.querySelector('[data-ds-page]')?.getAttribute('data-ds-page') ?? null,
          siteDesign: document.querySelector('[data-site-design]')?.getAttribute('data-site-design') ?? 'classic',
          hash: location.hash,
        }));
        const ok = metrics.scrollWidth <= metrics.clientWidth && metrics.bodyScrollWidth <= metrics.clientWidth;
        results.layout.push({ view: view.name, width, scheme, status, ...metrics, noHorizontalScroll: ok });
        await page.screenshot({ path: `${outDir}/${design}__${view.name}__${width}__${scheme}.png` });
      }
      await context.close();
    }
  }

  // Content facts at one width (the same rows in every design are proven by the unit parity suite).
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.goto(`${base}/seasons/2027/fixtures`, { waitUntil: 'networkidle' });
    await dismissConsent(page);
    const text = await page.locator('body').innerText();
    results.content.push({
      h1: await page.locator('h1').allInnerTexts(),
      hasRecorded: /Fixture as recorded 1 Dec 2026/.test(text),
      hasLocalTime: /local time/.test(text),
      hasDateTbc: /Date TBC/.test(text),
      hasVenueTbc: /Venue TBC/.test(text),
      hasCancelledReason: /Cancelled \(Venue unavailable/.test(text),
      hasVoid: /Entered in error/.test(text),
      hasMidnight: /12:00 am/.test(text),
      hasLabel: /Winner of PF1/.test(text),
      playedLinks: await page.locator('a[href^="/matches/"]').count(),
      roundLinks: await page.locator('nav[aria-label="Rounds"] a').count(),
      tables: await page.locator('table').count(),
    });

    // Keyboard pass: Tab from the top until a round link is focused; it must show a visible focus indicator, and
    // Enter must move to its round.
    await page.goto(`${base}/seasons/2027/fixtures`, { waitUntil: 'networkidle' });
    const focused = [];
    let roundLink = null;
    for (let i = 0; i < 80; i += 1) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el) return null;
        const cs = getComputedStyle(el);
        return {
          tag: el.tagName, href: el.getAttribute('href'), text: (el.textContent ?? '').trim().slice(0, 40),
          inRounds: Boolean(el.closest('nav[aria-label="Rounds"]')),
          outline: `${cs.outlineStyle} ${cs.outlineWidth}`, boxShadow: cs.boxShadow,
        };
      });
      focused.push(info);
      if (info?.inRounds && info.href === '#round-4') { roundLink = info; break; }
    }
    let hashAfterEnter = null;
    let targetTop = null;
    if (roundLink) {
      await page.keyboard.press('Enter');
      await page.waitForTimeout(300);
      hashAfterEnter = await page.evaluate(() => location.hash);
      targetTop = await page.evaluate(() => document.getElementById('round-4')?.getBoundingClientRect().top ?? null);
      await page.screenshot({ path: `${outDir}/${design}__keyboard-round-4__1440__light.png` });
    }
    results.keyboard = {
      tabsToRoundLink: roundLink ? focused.length : null,
      roundLink,
      visibleFocus: roundLink ? (roundLink.outline !== 'none 0px' || roundLink.boxShadow !== 'none') : false,
      hashAfterEnter,
      targetTop,
      firstFocused: focused.slice(0, 6),
    };
    await context.close();
  }
} finally {
  await browser.close();
}
writeFileSync(`${outDir}/${design}__checks.json`, `${JSON.stringify(results, null, 2)}\n`);
const bad = results.layout.filter((r) => !r.noHorizontalScroll || ((r.status !== 200 && r.status !== 'same-document') && !(r.view === 'empty' && r.status === 200)));
console.log(JSON.stringify({
  design, shots: results.layout.length, horizontalScrollFailures: results.layout.filter((r) => !r.noHorizontalScroll).length,
  non200: results.layout.filter((r) => (r.status !== 200 && r.status !== 'same-document')).map((r) => `${r.view}@${r.width}:${r.status}`),
  designMismatch: results.layout.filter((r) => r.siteDesign !== design).length,
  keyboard: { tabs: results.keyboard.tabsToRoundLink, visibleFocus: results.keyboard.visibleFocus, hash: results.keyboard.hashAfterEnter },
  content: results.content[0],
  bad: bad.length,
}));
