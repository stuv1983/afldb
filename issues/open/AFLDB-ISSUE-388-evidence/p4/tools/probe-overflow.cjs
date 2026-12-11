// deploy | ISSUE-388 P4 diagnostic naming elements that scroll the page sideways
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P4 (copied 11 Dec 2026 from p3/tools/probe-overflow.cjs, itself from p2; plan E3 "0 pages scrolling sideways", E9): names the
// elements that make a page scroll sideways. For each route and width it loads the page (consent declined as in the P4 captures,
// beta cookie, loopback only) and reports document scrollWidth vs innerWidth plus the widest offenders: tag, data-ds-* attributes,
// class, the right edge, and the chain of ancestors up to <body> with their computed overflow-x, display and min-width, so the
// first ancestor that fails to contain the table is visible. Read-only: GET requests only, no sign-in.
// With no <width:route> specs it probes every P4 route instance and every profile instance of routes.cjs (group p4all; the 404
// states included, redirects excluded) at 390, 834 and 1440.
// Exit 1 when any probed page has documentElement.scrollWidth > innerWidth.
// Usage: node probe-overflow.cjs <repo-with-playwright> <url> <out.json> [<width:route> ...]
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const { pick } = require('./routes.cjs');
const [repo, url, out, ...given] = process.argv.slice(2);
const specs = given.length ? given
  : [390, 834, 1440].flatMap((w) => pick('p4all').filter((r) => !r.noCapture).map((r) => `${w}:${r.path}`));
const { chromium } = createRequire(path.join(repo, 'package.json'))('@playwright/test');
const env = Object.fromEntries(fs.readFileSync(path.join(repo, '.env'), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && l[0] !== '#' && l.includes('='))
  .map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')]; }));
(async () => {
  const browser = await chromium.launch();
  const res = {};
  for (const spec of specs) {
    const i = spec.indexOf(':'); const width = Number(spec.slice(0, i)); const route = spec.slice(i + 1);
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, extraHTTPHeaders: { 'x-afldb-run-tag': 'afldb-issue388-p4' } });
    const claim = Buffer.from(JSON.stringify({ v: 1, kind: 'beta', sub: 'probe', exp: Math.floor(Date.now() / 1000) + 3600, epoch: Number(env.AFLDB_BETA_EPOCH || 1) }));
    await ctx.addCookies([
      { name: 'afldb_beta', value: `${claim.toString('base64url')}.${crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(claim).digest().toString('base64url')}`, url },
      { name: 'afldb_consent', value: 'declined', url },
    ]);
    await ctx.route('**/*', (r) => { const h = new URL(r.request().url()).hostname; return h === '127.0.0.1' || h === 'localhost' ? r.continue() : r.abort(); });
    const page = await ctx.newPage();
    await page.goto(url + route, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    res[`${width}|${route}`] = await page.evaluate(() => {
      const iw = window.innerWidth;
      const desc = (el) => {
        const cs = getComputedStyle(el);
        const ds = [...el.attributes].filter((a) => a.name.startsWith('data-ds') || a.name === 'data-site-design').map((a) => `${a.name}=${a.value}`.slice(0, 60));
        return { tag: el.tagName.toLowerCase(), cls: String(el.className || '').slice(0, 80), ds,
          w: Math.round(el.getBoundingClientRect().width), right: Math.round(el.getBoundingClientRect().right),
          ox: cs.overflowX, display: cs.display, minW: cs.minWidth, maxW: cs.maxWidth, pos: cs.position };
      };
      const all = [...document.body.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > iw + 0.5 && e.getBoundingClientRect().width > 0);
      // keep only elements no clipping ancestor contains within the viewport (a clipping ancestor that itself extends past the viewport does not help)
      // An absolutely positioned element is NOT clipped by a scroll container that is not its containing block (the classic escape: sr-only text or a tooltip inside a table scroller).
      const escapes = all.filter((e) => { const abs = getComputedStyle(e).position === 'absolute'; let seenPos = false; let p = e.parentElement; while (p && p !== document.documentElement) { const cs = getComputedStyle(p); const ox = cs.overflowX; const clipper = ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip'; if (clipper && p.getBoundingClientRect().right <= iw + 0.5 && !(abs && !seenPos && cs.position === 'static')) return false; if (cs.position !== 'static') seenPos = true; p = p.parentElement; } return true; });
      const depth = (e) => { let n = 0; for (let p = e; p && p !== document.body; p = p.parentElement) n += 1; return n; };
      escapes.sort((a, b) => depth(a) - depth(b) || b.getBoundingClientRect().right - a.getBoundingClientRect().right); // shallowest first: the container that fails to contain
      const top = escapes.slice(0, 4).map((e) => {
        const chain = []; let p = e; while (p && p !== document.body) { chain.push(desc(p)); p = p.parentElement; }
        return { el: desc(e), chain: chain.slice(1, 9) };
      });
      // second list: boxes inside the viewport whose own scrollable content (text, nowrap runs, tables without a clip) runs past it
      const content = [...document.body.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
        return r.width > 0 && cs.overflowX === 'visible' && r.left + e.scrollWidth > iw + 0.5 && e.scrollWidth > e.clientWidth + 1; });
      content.sort((a, b) => depth(a) - depth(b));
      const contentTop = content.slice(0, 4).map((e) => {
        const chain = []; let p = e; while (p && p !== document.body) { chain.push(desc(p)); p = p.parentElement; }
        return { el: desc(e), scrollWidth: e.scrollWidth, clientWidth: e.clientWidth, chain: chain.slice(1, 9) };
      });
      return { contentOverflowCount: content.length, contentTop, innerWidth: iw, scrollWidth: document.documentElement.scrollWidth, bodyScrollWidth: document.body.scrollWidth, escapeCount: escapes.length, top };
    });
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(out, JSON.stringify(res, null, 1));
  for (const [k, v] of Object.entries(res)) console.log(k, `scrollWidth=${v.scrollWidth}/${v.innerWidth}`, `escapes=${v.escapeCount}`, v.top[0] ? `first=${v.top[0].el.tag}[${v.top[0].el.ds.join(' ')}] right=${v.top[0].el.right}` : '',
    v.contentTop[0] ? `content(${v.contentOverflowCount})=${v.contentTop[0].el.tag}[${v.contentTop[0].el.ds.join(' ')}] w=${v.contentTop[0].el.w} scrollW=${v.contentTop[0].scrollWidth} chain=${v.contentTop[0].chain.slice(0, 3).map((c) => `${c.tag}.${c.cls.split(' ')[0]}[${c.ds.join(' ')}]ox=${c.ox}/${c.display}`).join(' < ')}` : '');
  const sideways = Object.entries(res).filter(([, v]) => v.scrollWidth > v.innerWidth).map(([k]) => k);
  console.log(`probe-overflow: ${Object.keys(res).length} page loads, ${sideways.length} scroll sideways${sideways.length ? `: ${sideways.slice(0, 12).join(', ')}` : ''}`);
  process.exit(sideways.length ? 1 : 0);
})().catch((e) => { console.error('FAILED', e && e.stack); process.exit(1); });
