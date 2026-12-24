// Stream 406 (c24b), J2: contrast of a keyboard focus ring on each of its four sides, read from screenshot pixels.
// For every control of Footy Record's section bar (and its phone menu) the page is photographed with the ring and with the
// ring switched off. On each side, at 15 points, the ring pixel is compared with (a) the pixel it covers, (b) the pixel
// just outside the ring and (c) the pixel just inside it. It also counts text pixels the ring paints over.
// usage: node ring-sides.cjs <repo> <baseURL> <out.json> [--engine firefox|chromium] [--widths 1440,...] [--themes light,dark]
//        [--routes /,...] [--forced] [--css "<rule body for the More button>"] [--shot <png> (More button) [--shot-state open]] [--rest <dir> (header with nothing focused)]
'use strict';
const path = require('node:path'); const fs = require('node:fs'); const { createRequire } = require('node:module');
const [repo, base, out] = process.argv.slice(2);
const flag = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
if (!/^http:\/\/127\.0\.0\.1:38(2[5-9]|3\d)$/.test(base)) { console.error('refusing: base must be http://127.0.0.1:3825-3839'); process.exit(2); }
const engine = flag('--engine', 'firefox'); const widths = flag('--widths', '1440').split(',').map(Number); const themes = flag('--themes', 'light,dark').split(',');
const routes = flag('--routes', '/').split(','); const forced = process.argv.includes('--forced'); const css = flag('--css'); const shot = flag('--shot'); const rest = flag('--rest'); const DPR = 2;
(async () => {
  const b = await createRequire(path.join(repo, 'package.json'))('@playwright/test')[engine].launch();
  const lab = await (await b.newContext()).newPage(); await lab.setContent('<canvas></canvas>');
  const compare = (f, u, g) => lab.evaluate(async ({ f: F, u: U, g: G }) => {
    const px = async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, i.width, i.height).data; return (a, z) => { const X = Math.round(a * G.dpr); const Y = Math.round(z * G.dpr); if (X < 0 || Y < 0 || X >= i.width || Y >= i.height) return null; const o = (Y * i.width + X) * 4; return [d[o], d[o + 1], d[o + 2]]; }; };
    const pf = await px(F); const pu = await px(U);
    const lum = (c) => { const [r, g, z] = c.map((v) => { const q = v / 255; return q <= 0.04045 ? q / 12.92 : ((q + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * z; };
    const cr = (m, n) => { if (!m || !n) return null; const p = lum(m); const q = lum(n); return Math.round(((Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05)) * 100) / 100; };
    const { l, t, r, b: bt, off, w } = G; const mid = off + w / 2; const outer = off + w + 1.5; const inner = off - 1.5; const res = {};
    const line = { top: (k, d) => [l + (r - l) * k, t - d], bottom: (k, d) => [l + (r - l) * k, bt + d], left: (k, d) => [l - d, t + (bt - t) * k], right: (k, d) => [r + d, t + (bt - t) * k] };
    const hx = (c) => (c ? `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}` : null);
    for (const side of Object.keys(line)) {
      const o = { under: [], outside: [], inside: [] }; const seen = new Set(); let drawn = 0;
      for (let i = 0; i < 15; i += 1) { const len = side === 'top' || side === 'bottom' ? r - l : bt - t; const m = 11 / len; const k = m + ((1 - 2 * m) * i) / 14; /* 11px from each corner: clear of the ring's own other sides */ const at = (d) => line[side](k, d); const ring = pf(...at(mid)); const und = pu(...at(mid)); if (!ring || !und) continue; if (hx(ring) !== hx(und)) drawn += 1; o.under.push(cr(ring, und)); o.outside.push(cr(ring, pf(...at(outer)))); o.inside.push(cr(ring, pf(...at(inner)))); seen.add(`${hx(ring)} on ${hx(und)}, outside ${hx(pf(...at(outer)))}`); }
      const min = (a) => (a.length ? Math.min(...a.filter((v) => v !== null)) : null);
      res[side] = { points: o.under.length, drawn, under: min(o.under), outside: min(o.outside), inside: min(o.inside), seen: [...seen].slice(0, 4) };
    }
    // the control's own text or caret pixels (unlike the bar fill, sampled at the control's corner) that lie beneath the ring band
    let text = 0; const bar = pu(l + 1, t + 1); const s = 1 / G.dpr;
    for (let y = t - off - w; y < bt + off + w; y += s) for (let x = l - off - w; x < r + off + w; x += s) { const din = Math.min(x - l, r - x, y - t, bt - y); const d = -din; if (d < off || d >= off + w || x < l || x > r || y < t || y > bt) continue; const c = pu(x, y); if (c && bar && cr(c, bar) > 1.5) text += 1; }
    return { sides: res, textPixelsUnderRing: text };
  }, { f, u, g });
  const rows = []; let shotDone = false;
  for (const theme of themes) for (const width of widths) for (const route of routes) {
    const ctx = await b.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: DPR, colorScheme: theme, forcedColors: forced ? 'active' : 'none' });
    await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]);
    await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* none */ } }, theme);
    const p = await ctx.newPage(); await p.goto(base + route, { waitUntil: 'load', timeout: 60000 }); await p.waitForTimeout(600); await p.mouse.move(1, 1);
    if (css) await p.addStyleTag({ content: `.site-design.ds-root.ds-footy-record[data-site-design="footy-record"] .ds-fr-bar .ds-fr-more-button{${css}}` });
    if (rest) await p.locator('.ds-fr-header').screenshot({ path: path.join(rest, `rest-${engine}-${theme}-${width}${forced ? '-forced' : ''}.png`) });
    await p.keyboard.press('Tab');
    const bar = await p.evaluate(() => { const e = document.querySelector('.ds-fr-bar'); return e && getComputedStyle(e).display !== 'none'; });
    const menu = await p.evaluate(() => { const e = document.querySelector('.ds-fr-menu-button'); return e && getComputedStyle(e).display !== 'none'; });
    const one = async (sel, name, state) => {
      const g = await p.evaluate((s) => { const e = document.querySelector(s); if (!e || !e.getClientRects().length) return null; e.focus({ focusVisible: true }); const c = getComputedStyle(e); const r = e.getBoundingClientRect(); const q = document.querySelector('.ds-fr-bar').getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, off: parseFloat(c.outlineOffset), w: c.outlineStyle === 'none' ? 0 : parseFloat(c.outlineWidth), color: c.outlineColor, fv: e.matches(':focus-visible'), text: (e.innerText || '').trim(), bar: [q.top, q.bottom] }; }, sel);
      if (!g) return;
      await p.waitForTimeout(150); const f = (await p.screenshot()).toString('base64'); const st = await p.addStyleTag({ content: '*{outline-style:none !important}' }); await p.waitForTimeout(60); const u = (await p.screenshot()).toString('base64'); await st.evaluate((n) => n.remove());
      const m = await compare(f, u, { ...g, dpr: DPR }); rows.push({ theme, width, route, name, state, forced, text: g.text, focusVisible: g.fv, ring: `${g.w}px offset ${g.off}px ${g.color}`, box: [g.l, g.t, g.r, g.b].map((v) => Math.round(v * 10) / 10), bar: g.bar, ...m });
      if (shot && !shotDone && name === 'more' && state === flag('--shot-state', 'closed')) { shotDone = true; const x = Math.max(0, g.l - 180); await p.screenshot({ path: shot, clip: { x, y: Math.max(0, g.t - 40), width: Math.min(width - x, 420), height: state === 'open' ? 260 : 130 } }); }
    };
    if (bar) {
      const n = await p.locator('.ds-fr-bar > ul > li > a').count();
      for (let i = 1; i <= n; i += 1) await one(`.ds-fr-bar > ul > li:nth-child(${i}) > a`, 'bar-link', 'closed');
      await one('.ds-fr-more-button', 'more', 'closed');
      if (await p.locator('.ds-fr-more-button').count()) { await p.locator('.ds-fr-more-button').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(150); await one('.ds-fr-more-button', 'more', 'open'); const k = await p.locator('.ds-fr-more-panel a').count(); for (let i = 1; i <= k; i += 1) await one(`.ds-fr-more-panel li:nth-child(${i}) a`, 'panel-link', 'open'); }
    }
    if (menu) { await one('.ds-fr-menu-button', 'menu-button', 'closed'); await p.locator('.ds-fr-menu-button').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(150); await one('.ds-fr-menu-button', 'menu-button', 'open'); await p.evaluate(() => document.querySelectorAll('.ds-fr-menu a').forEach((a, i) => { a.dataset.k = String(i); })); const k = await p.locator('.ds-fr-menu a').count(); for (const i of [0, 1, k - 1]) await one(`.ds-fr-menu a[data-k="${i}"]`, 'menu-link', 'open'); }
    if (!bar) rows.push({ theme, width, route, name: 'more', state: 'not shown at this width' });
    await ctx.close();
  }
  fs.writeFileSync(out, JSON.stringify({ engine, version: b.version(), platform: process.platform, css: css || null, rows }, null, 1));
  console.log(`${engine} ${b.version()} ${process.platform}${css ? ` with "${css}"` : ''}`);
  for (const r of rows) { if (!r.sides) { console.log(`${r.theme} ${r.width} ${r.route} ${r.name}: ${r.state}`); continue; } const s = (k) => `${k} ${r.sides[k].under}/${r.sides[k].outside}/${r.sides[k].inside}`; console.log(`${r.theme} ${r.width} ${r.route} ${r.name} ${r.state} "${r.text}" ring ${r.ring} box ${r.box} bar ${r.bar}: ${['top', 'bottom', 'left', 'right'].map(s).join(' | ')} textUnder ${r.textPixelsUnderRing}`); }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
