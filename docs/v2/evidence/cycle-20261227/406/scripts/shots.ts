// Screenshots of the two destructive confirmations just opened by keyboard. Run from the repository root:
//   npx tsx docs/v2/evidence/cycle-20261227/406/scripts/shots.ts
import { chromium } from '@playwright/test';

import { componentPage } from '../../../../../../tests/admin-components/bundle';

async function main() {
  const browser = await chromium.launch();
  const html = componentPage('page.tsx');
  for (const width of [390, 1440]) for (const theme of ['light', 'dark']) for (const [name, opener] of [['clear', 'Clear search telemetry'], ['delete', 'Delete match']]) {
    const page = await browser.newPage({ viewport: { width, height: 640 } });
    await page.setContent(html);
    await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
    await page.getByRole('button', { name: opener }).focus();
    await page.keyboard.press('Enter');
    await page.locator(`#${name}`).screenshot({ path: `docs/v2/evidence/cycle-20261227/406/shots/${name}-${width}-${theme}.png` });
    console.log(name, width, theme, await page.evaluate(() => [document.activeElement!.tagName, getComputedStyle(document.activeElement!).outline,
      document.documentElement.scrollWidth <= innerWidth]));
    await page.close();
  }
  await browser.close();
}
void main();
