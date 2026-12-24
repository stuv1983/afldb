// Stream data (c24b): full-page screenshots and the text of rows naming a term, on a loopback app only.
//   node data-shots.cjs <baseUrl> <outdir> <label> <path=term>...     (NODE_PATH = a checkout's node_modules)
const { chromium } = require('@playwright/test'); const fs = require('node:fs'); const path = require('node:path');
const [base, out, label, ...items] = process.argv.slice(2);
if (!/^http:\/\/127\.0\.0\.1:38(1[5-9]|2[0-4])$/.test(base)) throw new Error('loopback stream port required');
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch(); let bad = 0;
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    const c = await b.newContext({ viewport: { width: w, height: h } }); let off = 0;
    await c.route((u) => u.hostname !== '127.0.0.1', (r) => { off += 1; return r.abort(); });
    for (const it of items) {
      const [p, term] = it.split('='); const pg = await c.newPage(); const errs = [];
      pg.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 120))); pg.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));
      const r = await pg.goto(base + p, { waitUntil: 'load' }); await pg.waitForTimeout(400);
      const over = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      const rows = await pg.evaluate((t) => [...document.querySelectorAll('tr, dl, .stat, [class*=stat-grid]')].filter((e) => e.innerText.includes(t)).slice(0, 3).map((e) => e.innerText.replace(/\s+/g, ' ').slice(0, 220)), term);
      const f = `${label}-${p.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '')}-${w}.png`;
      await pg.screenshot({ path: path.join(out, f), fullPage: false });
      if (r.status() !== 200 || over > 0 || errs.length) bad += 1;
      console.log(`${w} ${p} status=${r.status()} overflow=${over} consoleErrors=${errs.length} | ${rows.join(' || ') || `(no row with "${term}")`}`); errs.forEach((e) => console.log('   ' + e));
      await pg.close();
    }
    console.log(`${w} off-host requests=${off}`); await c.close();
  }
  await b.close(); console.log(bad ? `SHOTS-ISSUES ${bad}` : 'SHOTS-OK');
})();
