// Stream X: sample the darkest pixels of image regions (to compare link vs text colour in a screenshot)
// Usage (cwd = checkout): node pix.mjs <png> x0,y0,x1,y1 [...]
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.cwd()}/package.json`)('@playwright/test');
const [png, ...boxes] = process.argv.slice(2);
const b = await chromium.launch(); const p = await b.newPage();
const data = `data:image/png;base64,${readFileSync(png).toString('base64')}`;
const out = await p.evaluate(async ({ data, boxes }) => {
  const img = new Image(); img.src = data; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  return boxes.map((s) => { const [x0, y0, x1, y1] = s.split(',').map(Number);
    const d = g.getImageData(x0, y0, x1 - x0, y1 - y0).data; const px = [];
    for (let i = 0; i < d.length; i += 4) px.push([d[i], d[i + 1], d[i + 2]]);
    px.sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]));
    return { box: s, darkest: px.slice(0, 5).map((q) => `rgb(${q.join(',')})`) }; });
}, { data, boxes });
console.log(JSON.stringify(out)); await b.close();
