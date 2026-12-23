// Stream F (c23b): contact sheets for reviewing screenshots (cwd = checkout).
// Usage: node sheet.mjs <screensDir> <outDir> <design>
// One sheet per group: desktop images 2 per row at half size, mobile images 4 per row; file name under each image.
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(`${process.cwd()}/package.json`)('@playwright/test');
const [dir, out, design] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const files = readdirSync(dir).filter((f) => f.startsWith(`${design}-`) && f.endsWith('.png')).sort();
const desktop = files.filter((f) => /-1440-/.test(f));
const mobile = files.filter((f) => /-390-/.test(f));
const chunks = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1480, height: 1000 } });
let k = 0;
for (const [list, per, width] of [[desktop, 4, 720], [mobile, 8, 360]]) {
  for (const group of chunks(list, per)) {
    const cells = group.map((f) => `<figure><img src="data:image/png;base64,${readFileSync(`${dir}/${f}`).toString('base64')}" style="width:${width}px"><figcaption>${f}</figcaption></figure>`).join('');
    await page.setContent(`<html><body style="margin:8px;font:12px sans-serif;background:#888"><div style="display:flex;flex-wrap:wrap;gap:8px">${cells}</div></body></html>`);
    await page.waitForTimeout(100);
    k += 1;
    await page.screenshot({ path: `${out}/${design}-sheet-${String(k).padStart(2, '0')}.png`, fullPage: true });
  }
}
await browser.close();
console.log(`${design}: ${files.length} images, ${k} sheets`);
