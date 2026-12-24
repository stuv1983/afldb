// Stream 406 (c24b): one image per owner residual (the decision table in README section 5), from one isolated build.
// usage: node residual-shots.cjs <repo> <baseURL> <shotsDir> --design classic|footy-record|club-archive [--engine firefox] [--admin-dir <dir>]
'use strict';
const path = require('node:path'); const fs = require('node:fs'); const crypto = require('node:crypto'); const { createRequire } = require('node:module');
const [repo, base, shots] = process.argv.slice(2);
const flag = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
if (!/^http:\/\/127\.0\.0\.1:38(2[5-9]|3\d)$/.test(base)) { console.error('refusing: base must be http://127.0.0.1:3825-3839'); process.exit(2); }
const design = flag('--design', 'classic'); const engine = flag('--engine', 'firefox'); const ADMIN = flag('--admin-dir'); fs.mkdirSync(shots, { recursive: true });
function totp(secret) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = 0; let value = 0; const bytes = [];
  for (const c of secret.toUpperCase().replace(/[^A-Z2-7]/g, '')) { value = (value << 5) | A.indexOf(c); bits += 5; if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 0xff); bits -= 8; } }
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const d = crypto.createHmac('sha1', Buffer.from(bytes)).update(msg).digest(); const o = d[d.length - 1] & 0x0f;
  return String((d.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, '0');
}
(async () => {
  const b = await createRequire(path.join(repo, 'package.json'))('@playwright/test')[engine].launch();
  const open = async (w, h, dpr = 1, theme = 'light') => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, colorScheme: theme }); await c.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]); await c.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* none */ } }, theme); return c.newPage(); };
  const go = async (p, r) => { await p.goto(base + r, { waitUntil: 'load', timeout: 60000 }); await p.waitForTimeout(600); await p.mouse.move(1, 1); };
  const f = (n) => path.join(shots, `${n}.png`); const log = (n, o) => console.log(n, JSON.stringify(o));
  const tabTo = async (p, test, max = 200, key = 'Tab') => { for (let i = 1; i <= max; i += 1) { await p.keyboard.press(key); await p.waitForTimeout(90); if (await p.evaluate(test)) return i; } return 0; };
  const around = async (p, sel, name, pad = 24) => { const box = await p.locator(sel).first().boundingBox(); const v = p.viewportSize(); await p.screenshot({ path: f(name), clip: { x: Math.max(0, box.x - pad), y: Math.max(0, box.y - pad), width: Math.min(v.width - Math.max(0, box.x - pad), box.width + 2 * pad), height: Math.min(v.height - Math.max(0, box.y - pad), box.height + 2 * pad) } }); };
  if (design === 'classic') {
    let p = await open(390, 800); await go(p, '/players');
    const s = await tabTo(p, () => { const a = document.activeElement; return a.getBoundingClientRect().height > innerHeight / 2 && a !== document.body; });
    log('R1', { step: s, box: await p.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return { cls: document.activeElement.className, top: Math.round(r.top), h: Math.round(r.height) }; }) }); await p.screenshot({ path: f('R1-classic-players-390-tall-region') });
    p = await open(1440, 800, 2); await go(p, '/players'); const th = p.locator('th[aria-sort], th:has([aria-hidden])').first(); if (await th.count()) { const box = await p.locator('thead').first().boundingBox(); await p.locator('thead').first().scrollIntoViewIfNeeded(); const b2 = await p.locator('thead').first().boundingBox(); await p.screenshot({ path: f('J1-classic-sort-glyph'), clip: { x: b2.x, y: Math.max(0, b2.y - 6), width: Math.min(700, box.width), height: b2.height + 60 } }); log('J1', {}); }
    // J7: a line of faint text next to muted text, found by computed colour on real pages
    for (const r of ['/', '/players', '/records', '/seasons/2026', '/coaches']) {
      p = await open(1440, 900, 2); await go(p, r);
      const hit = await p.evaluate(() => { const probe = (v) => { const d = document.createElement('i'); d.style.color = `var(${v})`; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; }; const F = probe('--text-faint'); const M = probe('--text-muted'); const own = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 3); const all = [...document.querySelectorAll('main *, footer *')].filter((e) => own(e) && e.getClientRects().length); const fa = all.filter((e) => getComputedStyle(e).color === F); const mu = all.filter((e) => getComputedStyle(e).color === M); let best = null; for (const x of fa) for (const y of mu) { const q = x.getBoundingClientRect(); const z = y.getBoundingClientRect(); const d = Math.abs(q.top - z.top) + Math.abs(q.left - z.left) / 3; if (!best || d < best.d) best = { d, top: Math.min(q.top, z.top) + scrollY, bottom: Math.max(q.bottom, z.bottom) + scrollY, left: Math.min(q.left, z.left), right: Math.max(q.right, z.right), faint: x.innerText.slice(0, 30), muted: y.innerText.slice(0, 30), F, M }; } return best; });
      if (hit && hit.d < 120) { await p.screenshot({ path: f('J7-classic-faint-beside-muted'), fullPage: true, clip: { x: Math.max(0, hit.left - 20), y: Math.max(0, hit.top - 20), width: Math.min(900, hit.right - hit.left + 40), height: hit.bottom - hit.top + 40 } }); log('J7', { route: r, ...hit }); break; }
    }
    if (ADMIN) {
      const rd = (n) => fs.readFileSync(path.join(ADMIN, n), 'utf8').trim(); p = await open(390, 800); await go(p, '/admin/login'); await p.fill('input[name=email]', rd('email')); await p.fill('input[name=password]', rd('password')); await p.fill('input[name=totp]', totp(rd('totp'))); await p.click('button[type=submit]'); await p.waitForURL((x) => !x.pathname.startsWith('/admin/login')); await go(p, '/admin');
      const step = await tabTo(p, () => document.activeElement.matches('.table-wrap[role=region]')); const before = await p.evaluate(() => document.activeElement.scrollLeft); for (let i = 0; i < 4; i += 1) await p.keyboard.press('ArrowRight'); await p.waitForTimeout(500);
      log('C5', { step, label: await p.evaluate(() => document.activeElement.getAttribute('aria-label')), before, after: await p.evaluate(() => document.activeElement.scrollLeft) }); await p.screenshot({ path: f('C5-admin-recent-activity-390'), mask: [p.locator('td:has-text("@")'), p.locator('.admin-nav-who'), p.locator('main p:has-text("Signed in as")')] });
    }
  }
  if (design === 'footy-record') {
    let p = await open(320, 568, 2); await go(p, '/seasons/2026');
    const n = await p.evaluate(() => { const l = [...document.querySelectorAll('main td a, main th a')].filter((a) => /Western Bulldogs/.test(a.innerText)); for (const a of l) { const c = a.closest('td,th'); const r = a.getBoundingClientRect(); const q = c.getBoundingClientRect(); if (r.right > q.right + 1 || a.scrollWidth > c.clientWidth) { a.id = 'r8'; return { link: Math.round(r.width), cell: Math.round(q.width) }; } } if (l[0]) l[0].id = 'r8'; return { links: l.length }; });
    await p.locator('#r8').focus(); await p.waitForTimeout(400); log('R8', n); await p.screenshot({ path: f('R8-footy-record-seasons-2026-320') });
    p = await open(1440, 800, 2); await go(p, '/'); const s = await tabTo(p, () => document.activeElement.matches('.ds-fr-more-button'), 60); log('J2', { step: s }); if (s) await around(p, '.ds-fr-more-button', 'J2-footy-record-more-ring');
  }
  if (design === 'club-archive') { const p = await open(390, 800, 2); await go(p, '/'); log('J4', await p.evaluate(() => [...document.querySelectorAll('header input')].map((i) => ({ ph: i.placeholder, label: i.labels?.[0]?.innerText })))); await p.screenshot({ path: f('J4-club-archive-header-search-390'), clip: { x: 0, y: 0, width: 390, height: 320 } }); }
  await b.close();
})().catch((e) => { console.error(String(e).slice(0, 500)); process.exit(1); });
