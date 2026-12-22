// Find elements that overflow the viewport horizontally. Usage: node probe.mjs <url> <width>
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.cwd()}/package.json`)('@playwright/test');
const [url, width] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: Number(width), height: 800 } });
await p.goto(url, { waitUntil: 'networkidle' });
console.log(JSON.stringify(await p.evaluate(() => {
  const vw = document.documentElement.clientWidth;
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (r.right > vw + 0.5 && r.width > 0) {
      // skip descendants of a scroll container that clips them
      let clipped = false;
      for (let a = el.parentElement; a; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.overflowX === 'auto' || cs.overflowX === 'scroll' || cs.overflowX === 'hidden' || cs.overflowX === 'clip') { clipped = true; break; }
      }
      if (!clipped || ['absolute','fixed'].includes(getComputedStyle(el).position)) out.push({ tag: el.tagName, cls: el.className?.toString().slice(0, 60), id: el.id, right: Math.round(r.right), pos: getComputedStyle(el).position, w: Math.round(r.width), text: (el.textContent || '').trim().slice(0, 50) });
    }
  }
  return { vw, scrollWidth: document.documentElement.scrollWidth, out: out.slice(0, 12) };
})));
await b.close();
