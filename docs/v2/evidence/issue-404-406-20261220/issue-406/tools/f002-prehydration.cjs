// ISSUE-406 F-002-INFO: pre-hydration .focus() on pinned-table controls, JS chunks blocked so the reveal island never attaches.
// usage: node f002-prehydration.cjs <repo> <env> <port> <out.json> <label> --routes a,b --width 390 [--css "<css text>"] [--css-file f]
'use strict';
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto'); const { createRequire } = require('node:module');
const argv = process.argv.slice(2); const [repo, envFile, port, outFile, label] = argv; const flag = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
if (!/^389\d$/.test(String(port))) { console.error('REFUSE port'); process.exit(4); }
const url = `http://127.0.0.1:${port}`; const rq = createRequire(path.join(repo, 'package.json'));
const env = {}; for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) { const t = line.trim(); if (!t || t[0] === '#' || !t.includes('=')) continue; const i = t.indexOf('='); let v = t.slice(i + 1).trim(); if (/^["'].*["']$/.test(v)) v = v.slice(1, -1); env[t.slice(0, i).trim()] = v; }
const claim = { v: 1, kind: 'beta', sub: 'probe', exp: Math.floor(Date.now() / 1000) + 6 * 3600, epoch: Number(env.AFLDB_BETA_EPOCH || 1) }; const pl = Buffer.from(JSON.stringify(claim)); const beta = `${pl.toString('base64url')}.${crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(pl).digest('base64url')}`;
const routes = flag('--routes', '/aflw/seasons/2017,/clubs/western-bulldogs,/players').split(','); const W = Number(flag('--width', '390')); const SAMP = Number(flag('--sample', '60'));
const extraCss = flag('--css-file') ? fs.readFileSync(flag('--css-file'), 'utf8') : (flag('--css') || '');
const block = flag('--block', '1') === '1';
(async () => {
  const { chromium } = rq('@playwright/test'); const browser = await chromium.launch(); const res = { label, version: browser.version(), width: W, block, css: !!extraCss, rows: [] };
  for (const p of routes) {
    const ctx = await browser.newContext({ viewport: { width: W, height: 900 } });
    await ctx.addCookies([{ name: 'afldb_beta', value: beta, url }, { name: 'afldb_consent', value: 'declined', url }]);
    if (block) await ctx.route(/\/_next\/static\/chunks\/.*\.js/, (r) => r.abort());
    const page = await ctx.newPage(); await page.goto(url + p, { waitUntil: 'load' }); await page.waitForTimeout(500);
    if (extraCss) await page.addStyleTag({ content: extraCss });
    const r = await page.evaluate(async ({ SAMP }) => {
      const frames = () => new Promise((rs) => requestAnimationFrame(() => requestAnimationFrame(rs)));
      const regs = [...document.querySelectorAll('main *')].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowX) && e.clientWidth >= 40 && e.querySelector('table') && e.getClientRects().length && e.scrollWidth - e.clientWidth > 2);
      const out = { regions: regs.length, tested: 0, fails: 0, examples: [], hydrated: !!document.querySelector('[data-reactroot]') };
      document.querySelectorAll('main details').forEach((d) => { d.open = true; });
      for (const e of regs) {
        let all = [...e.querySelectorAll('a[href],button,input,select,summary,[tabindex]')].filter((x) => x.tabIndex >= 0 && x.getClientRects().length && !x.closest('[hidden]'));
        if (all.length > SAMP) { const step = all.length / SAMP; all = Array.from({ length: SAMP }, (_, k) => all[Math.floor(k * step)]); }
        e.scrollIntoView({ block: 'center' });
        for (const start of ['0', 'max']) for (const x of all) {
          e.scrollLeft = start === 'max' ? e.scrollWidth : 0; if (document.activeElement) document.activeElement.blur(); x.focus(); await frames(); out.tested += 1;
          const b = e.getBoundingClientRect(); const L = b.left + e.clientLeft; const Rr = L + e.clientWidth; const xb = x.getClientRects()[0]; const cx = xb.left + xb.width / 2; const cy = xb.top + xb.height / 2; const cell = x.closest('th,td'); let why = '';
          if (cx < L || cx > Rr) why = 'outside'; else if (cy >= 0 && cy <= innerHeight) { const h = document.elementFromPoint(Math.min(Math.max(cx, 0), innerWidth - 1), cy); if (!h || !(x === h || x.contains(h) || (cell && h.closest('th,td') === cell))) why = 'covered by ' + (h ? h.tagName + (h.closest('th,td') && getComputedStyle(h.closest('th,td')).position === 'sticky' ? '(sticky)' : '') : 'nothing'); }
          if (why) { out.fails += 1; if (out.examples.length < 4) out.examples.push({ start, text: (x.innerText || '').trim().slice(0, 18), why }); }
        }
        e.scrollLeft = 0;
      }
      return out;
    }, { SAMP });
    res.rows.push({ route: p, ...r }); await ctx.close();
  }
  await browser.close(); fs.writeFileSync(outFile, JSON.stringify(res)); console.log(JSON.stringify(res.rows.map((r) => ({ route: r.route, regions: r.regions, tested: r.tested, fails: r.fails, ex: r.examples.slice(0, 2) }))));
})().catch((e) => { console.error(e); process.exit(1); });
