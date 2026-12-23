// Stream F debug: client navigation from a club page's panel link to ?club= (loopback build). cwd = checkout.
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.cwd()}/package.json`)('@playwright/test');
const base = process.argv[2];
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const reqs = [];
page.on('request', (r) => { if (r.url().includes('fixtures')) reqs.push(`${r.method()} ${r.url().replace(base, '')} rsc=${r.headers()['rsc'] ?? ''}`); });
page.on('response', async (r) => { if (r.url().includes('fixtures')) reqs.push(`  <- ${r.status()} ${r.headers()['content-type'] ?? ''} ${r.headers()['x-nextjs-cache'] ?? ''} ${r.headers()['x-nextjs-rewritten-path'] ?? ''}`); });
page.on('console', (m) => reqs.push(`console ${m.type()}: ${m.text().slice(0, 200)}`));
await page.goto(base + '/clubs/richmond', { waitUntil: 'networkidle' });
const link = page.getByRole('link', { name: /Richmond’s full 2027 fixture/ }).first();
if (process.argv[3] === 'scroll') { await link.evaluate((el) => el.scrollIntoView({ block: 'center' })); await page.waitForTimeout(2000); }
await Promise.all([page.waitForURL(/club=richmond/), link.click()]);
await page.waitForLoadState('networkidle');
await page.waitForTimeout(1500);
console.log('url', page.url());
console.log('h1', await page.locator('h1').first().textContent());
console.log('status', await page.locator('[data-fx-filter-status]').count(), await page.locator('main [data-fx-state]').count());
console.log(reqs.join('\n'));
await page.reload({ waitUntil: 'networkidle' });
console.log('after reload h1', await page.locator('h1').first().textContent(), await page.locator('[data-fx-filter-status]').count());
await browser.close();
