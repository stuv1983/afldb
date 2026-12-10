'use strict';
// Side-by-side render (headless Chromium, no network: faces loaded from bytes) of the same text in the replaced
// Google file and the self-hosted file, with measured widths; one PNG per pair. Usage:
// node hint-view.cjs <repo-with-playwright> <out-dir> <label>|<old-file>|<new-file>|<weight>|<sizes csv>|<text> ...
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const [repo, outDir, ...specs] = process.argv.slice(2);
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 900, height: 600 }, deviceScaleFactor: 1 })).newPage();
  await page.route('**/*', (r) => r.abort());
  fs.mkdirSync(outDir, { recursive: true });
  const results = [];
  for (const spec of specs) {
    const [label, oldFile, newFile, weight, sizes, text] = spec.split('|');
    const r = await page.evaluate(async ({ o, n, weight, sizes, text }) => {
      document.body.innerHTML = ''; document.body.style.cssText = 'margin:16px;background:#fff;color:#111';
      const add = async (name, b64) => { const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const ff = new FontFace(name, bytes.buffer, { weight }); await ff.load(); document.fonts.add(ff); };
      await add('OLDF', o); await add('NEWF', n);
      const out = [];
      for (const s of sizes.split(',')) for (const fam of ['OLDF', 'NEWF']) {
        const d = document.createElement('div'); d.style.cssText = `font-family:'${fam}';font-weight:${weight};font-size:${s}px;line-height:1.4;white-space:nowrap`;
        const span = document.createElement('span'); span.textContent = text; d.appendChild(span);
        const tag = document.createElement('span'); tag.style.cssText = 'font:11px monospace;color:#888;margin-left:12px'; d.appendChild(tag);
        document.body.appendChild(d);
        const w = Math.round(span.getBoundingClientRect().width * 100) / 100; tag.textContent = `${fam === 'OLDF' ? 'Google' : 'self-hosted'} ${s}px ${w}px`;
        out.push({ face: fam, size: Number(s), width: w });
      }
      return out;
    }, { o: fs.readFileSync(oldFile).toString('base64'), n: fs.readFileSync(newFile).toString('base64'), weight, sizes, text });
    const png = path.join(outDir, `${label}.png`);
    await page.screenshot({ path: png, fullPage: true });
    results.push({ label, weight, text, png: path.basename(png), widths: r });
  }
  await browser.close();
  fs.writeFileSync(path.join(outDir, 'hint-view.json'), JSON.stringify(results, null, 1));
  for (const x of results) console.log(x.label, x.widths.map((w) => `${w.face}@${w.size}=${w.width}`).join(' '));
})().catch((e) => { console.error('FAILED', e && e.stack); process.exit(1); });
