// Stream A (cycle 24 Dec 2026, c24): exact visible strip of the focus targets a walk marked "covered" (no visible sample point).
// The walk (a-probe.cjs) samples 24 points per target; a target taller than the free band between the fixed or sticky
// chrome can have a visible strip that no sample lands in. For each such row this loads the same route at the same size,
// scrolls down (so a sticky header is in its stuck place), measures the fixed/sticky chrome at the top and bottom edges,
// and reports how many pixels of the target's recorded box lie in the free band. SC 2.4.11 fails only at 0 px.
// usage: node strip-check.cjs <repo-with-playwright> <baseURL> <walk.json> [--engine firefox] [--height 568]
'use strict';
const path = require('node:path'); const { createRequire } = require('node:module');
const [repo, base, walk] = process.argv.slice(2);
const flag = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
if (!/^http:\/\/127\.0\.0\.1:38(2[5-9]|3\d)$/.test(base)) { console.error('refusing: base must be http://127.0.0.1:3825-3839'); process.exit(2); }
const d = require(path.resolve(walk)); const engine = flag('--engine', d.engine); const H = Number(flag('--height', '800'));
const rows = d.rows.filter((r) => r.covered && !r.inChrome);
(async () => {
  const pw = createRequire(path.join(repo, 'package.json'))('@playwright/test'); const browser = await pw[engine].launch();
  const cache = {}; const out = [];
  for (const r of rows) {
    const key = `${r.route}@${r.width}`;
    if (!cache[key]) {
      const ctx = await browser.newContext({ viewport: { width: r.width, height: H } });
      if (d.consent === 'declined') await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]);
      const p = await ctx.newPage(); await p.goto(`${base}${r.route}`); await p.waitForTimeout(500);
      await p.evaluate(() => window.scrollTo(0, 400)); await p.waitForTimeout(300);
      cache[key] = await p.evaluate(() => {
        const vh = innerHeight; let top = 0; let bottom = vh; const bars = [];
        for (const el of document.querySelectorAll('body *')) {
          const cs = getComputedStyle(el); if (cs.position !== 'fixed' && cs.position !== 'sticky') continue;
          const b = el.getBoundingClientRect(); if (b.width < innerWidth * 0.6 || b.height < 8 || cs.visibility === 'hidden' || cs.display === 'none') continue;
          if (b.top <= 1 && b.bottom < vh / 2) { top = Math.max(top, b.bottom); bars.push(`${el.tagName.toLowerCase()}.${[...el.classList][0] || ''} top ${Math.round(b.bottom)}`); }
          else if (b.bottom > vh / 2 && b.top > vh / 3 && b.top < vh) { /* the tab bar, and the consent banner lifted above it */ bottom = Math.min(bottom, b.top); bars.push(`${el.tagName.toLowerCase()}.${[...el.classList][0] || ''} bottom ${Math.round(b.top)}`); }
        }
        return { top, bottom, bars };
      });
      await ctx.close();
    }
    const band = cache[key]; const strip = Math.max(0, Math.min(r.bottom, band.bottom) - Math.max(r.top, band.top));
    out.push({ route: r.route, width: r.width, dir: r.dir, step: r.step, text: (r.text || '').slice(0, 40), top: r.top, bottom: r.bottom, band: [band.top, band.bottom], strip: Math.round(strip), bars: band.bars });
  }
  await browser.close();
  for (const o of out) console.log(JSON.stringify(o));
  console.log(`${path.basename(walk)} ${engine}: covered rows ${rows.length}; with a visible strip ${out.filter((o) => o.strip > 0).length}; wholly hidden ${out.filter((o) => o.strip === 0).length}`);
})();
