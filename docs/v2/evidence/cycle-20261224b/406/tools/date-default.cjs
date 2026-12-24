// Stream 406 (c24b): the edge the browser gives a date field, against each Classic surface, with the repository's own
// globals.css loaded in a blank page (no server). Reads the computed border and fill; ratios are WCAG contrast.
// usage: node date-default.cjs <repo> [engine,...]
'use strict';
const fs = require('node:fs'); const path = require('node:path'); const { createRequire } = require('node:module');
const repo = process.argv[2]; const engines = (process.argv[3] || 'chromium,firefox').split(',');
const css = fs.readFileSync(path.join(repo, 'src/styles/globals.css'), 'utf8').replace(/@import[^;]+;/g, '');
const lum = (c) => { const [r, g, b] = c.map((x) => { const v = x / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const x = lum(a); const y = lum(b); return Math.round((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) * 100) / 100; };
(async () => {
  const pw = createRequire(path.join(repo, 'package.json'))('@playwright/test');
  for (const e of engines) {
    const b = await pw[e].launch();
    for (const theme of ['light', 'dark']) {
      const p = await (await b.newContext({ colorScheme: theme })).newPage();
      await p.setContent(`<!doctype html><html data-theme="${theme}"><style>${css}</style><body>${['--bg', '--bg-subtle', '--bg-raised', '--bg-hover'].map((s) => `<div data-s="${s}" style="background:var(${s});padding:20px"><input type="date"><input type="text"></div>`).join('')}`);
      const rows = await p.evaluate(() => {
        const cv = document.createElement('canvas'); cv.width = cv.height = 1; const g = cv.getContext('2d', { willReadFrequently: true });
        const rgb = (c) => { g.clearRect(0, 0, 1, 1); g.fillStyle = c; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3); };
        return [...document.querySelectorAll('[data-s]')].map((d) => { const f = (i) => { const s = getComputedStyle(i); return { border: `${s.borderTopWidth} ${s.borderTopStyle}`, edge: rgb(s.borderTopColor), fill: rgb(s.backgroundColor), text: rgb(s.color), h: i.getBoundingClientRect().height }; }; return { s: d.dataset.s, bg: rgb(getComputedStyle(d).backgroundColor), date: f(d.children[0]), text: f(d.children[1]) }; });
      });
      for (const r of rows) console.log(`${e} ${b.version()} ${theme} ${r.s}: date border ${r.date.border} edge ${ratio(r.date.edge, r.bg)} fill ${ratio(r.date.fill, r.bg)} text ${ratio(r.date.text, r.date.fill)} h ${r.date.h} | text field edge ${ratio(r.text.edge, r.bg)} h ${r.text.h}`);
    }
    await b.close();
  }
})().catch((x) => { console.error(x); process.exit(1); });
