// Stream F (c24): back/forward probe for the club filter (one design served on loopback).
// Usage (cwd = checkout): node history-probe.mjs <baseUrl>
// Submits the filter form, goes back, then forward, under two wait strategies, and records the URL and history length
// at each step, so a forward that does not happen can be told apart from a page that drops its forward entry.
import { createRequire } from 'node:module';

const { chromium } = createRequire(`${process.cwd()}/package.json`)('@playwright/test');
const base = process.argv[2];
const browser = await chromium.launch();
const out = [];
try {
  for (const wait of ['networkidle', 'load']) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const step = async (label) => out.push({ wait, label, url: page.url().replace(base, ''), historyLength: await page.evaluate(() => history.length) });
    await page.goto(`${base}/seasons/2027/fixtures`, { waitUntil: 'networkidle', timeout: 120000 });
    await page.getByRole('button', { name: 'Decline' }).first().click({ timeout: 1500 }).catch(() => {});
    await step('loaded');
    await page.selectOption('#fx-club-select', 'richmond');
    await Promise.all([page.waitForURL(/club=richmond/), page.getByRole('button', { name: 'Show fixture' }).click()]);
    await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
    await step('submitted');
    await page.goBack({ waitUntil: wait, timeout: 120000 });
    await step('back');
    if (wait === 'load') await page.waitForTimeout(0);
    await page.goForward({ waitUntil: wait, timeout: 120000 });
    await step('forward');
    await page.waitForTimeout(3000);
    await step('forward+3s');
    if (!/club=richmond/.test(page.url())) {
      await page.goForward({ waitUntil: 'networkidle', timeout: 120000 }).catch(() => {});
      await step('forward again');
    }
    await context.close();
  }
} finally {
  await browser.close();
  for (const r of out) console.log(JSON.stringify(r));
}
