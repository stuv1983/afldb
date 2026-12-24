// Stream 406 (c24b), review RA24-02: the before/after image pair for amendment C3 (viewport-edge reveal) in Firefox.
// Walks a route by keyboard and finds the first step whose focused control (no taller than half the viewport, not in fixed
// or block-sticky chrome) is partly past the top or bottom of the viewport; or replays a given step. Same steps on both builds.
// usage: node c3-pair.cjs <repo> <baseURL> <out.png> --route /draft --width 1440 --dir fwd|rev [--step N] [--max 80]
'use strict';
const path = require('node:path'); const { createRequire } = require('node:module');
const [repo, base, file] = process.argv.slice(2);
const flag = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
if (!/^http:\/\/127\.0\.0\.1:38(2[5-9]|3\d)$/.test(base)) { console.error('refusing: base must be http://127.0.0.1:3825-3839'); process.exit(2); }
const H = 800; const W = Number(flag('--width', '1440')); const key = flag('--dir', 'fwd') === 'fwd' ? 'Tab' : 'Shift+Tab'; const want = Number(flag('--step', '0'));
(async () => {
  const b = await createRequire(path.join(repo, 'package.json'))('@playwright/test').firefox.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]);
  const p = await ctx.newPage(); await p.goto(base + flag('--route', '/draft'), { waitUntil: 'load' }); await p.waitForTimeout(700); await p.mouse.move(1, 1);
  for (let i = 1; i <= Number(flag('--max', '80')); i += 1) {
    await p.keyboard.press(key); await p.waitForTimeout(140);
    const s = await p.evaluate(() => { const a = document.activeElement; if (!a || a === document.body) return null; const r = a.getBoundingClientRect(); let own = false; for (let n = a; n && n !== document.documentElement; n = n.parentElement) { const c = getComputedStyle(n); if (c.position === 'fixed' || (c.position === 'sticky' && (c.top !== 'auto' || c.bottom !== 'auto'))) own = true; } return { text: (a.innerText || a.tagName).trim().replace(/\s+/g, ' ').slice(0, 40), top: Math.round(r.top * 10) / 10, bottom: Math.round(r.bottom * 10) / 10, own }; });
    if (!s) continue;
    const partly = !s.own && s.bottom - s.top <= H / 2 && s.bottom > 0 && s.top < H && (s.top < 0 || s.bottom > H);
    if (want ? i === want : partly) { await p.screenshot({ path: file }); console.log(JSON.stringify({ firefox: b.version(), platform: process.platform, route: flag('--route', '/draft'), width: W, key, step: i, partlyOffViewport: partly, ...s })); break; }
    if (i === Number(flag('--max', '80'))) console.log('no partly off-viewport step');
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
