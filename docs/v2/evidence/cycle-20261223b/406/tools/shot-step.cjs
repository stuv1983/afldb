// Stream A: capture the viewport after N Tab (or Shift+Tab) presses on one route, for before/after evidence.
// usage: node shot-step.cjs <repo> <baseURL> <out.png> <route> <width> <fwd|rev> <steps> [--engine firefox] [--height 800]
//        [--theme light|dark] [--admin-dir <dir>] [--at <css>] [--focus <css>] [--consent declined|none] [--hover <css>]
//        Loopback ports 3750-3759 only. --consent none leaves the banner unanswered; --hover points at the first match.
//        --at scrolls the first match to the viewport centre (steps -1: no key press); --focus presses Tab once (keyboard
//        modality) and then focuses the first match, for a :focus-visible capture of one control.
'use strict';
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto'); const { createRequire } = require('node:module');
const argv = process.argv.slice(2); const [repo, base, out, route, width, dir, steps] = argv;
const flag = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const u = new URL(base); if (!['127.0.0.1', 'localhost'].includes(u.hostname) || !/^375\d$/.test(u.port)) { console.error('REFUSE'); process.exit(4); }
const rq = createRequire(path.join(repo, 'package.json'));
function totp(secret) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, '');
  const bytes = []; let bits = 0; let value = 0;
  for (const c of clean) { value = (value << 5) | A.indexOf(c); bits += 5; if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 0xff); bits -= 8; } }
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const d = crypto.createHmac('sha1', Buffer.from(bytes)).update(msg).digest(); const o = d[d.length - 1] & 0x0f;
  return String((d.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, '0');
}
(async () => {
  const eng = rq('@playwright/test')[flag('--engine', 'firefox')]; const b = await eng.launch();
  const ctx = await b.newContext({ viewport: { width: Number(width), height: Number(flag('--height', '800')) }, colorScheme: flag('--theme', 'light'), deviceScaleFactor: 1 });
  if (flag('--consent', 'declined') === 'declined') await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]);
  await ctx.addInitScript((t) => { try { localStorage.setItem('afldb-theme', t); } catch { /* none */ } }, flag('--theme', 'light'));
  const p = await ctx.newPage(); const admin = flag('--admin-dir');
  if (admin) {
    await p.goto(`${base}/admin/login`);
    await p.fill('input[name=email]', fs.readFileSync(path.join(admin, 'email'), 'utf8').trim());
    await p.fill('input[name=password]', fs.readFileSync(path.join(admin, 'password'), 'utf8').trim());
    await p.fill('input[name=totp]', totp(fs.readFileSync(path.join(admin, 'totp'), 'utf8').trim()));
    await p.click('button[type=submit]'); await p.waitForURL((x) => !x.pathname.startsWith('/admin/login'), { timeout: 20000 });
  }
  await p.goto(`${base}${route}`, { waitUntil: 'load' }); await p.waitForTimeout(700); await p.mouse.move(1, 1);
  const at = flag('--at'); const fsel = flag('--focus');
  if (at) await p.evaluate((q) => document.querySelector(q)?.scrollIntoView({ block: 'center' }), at);
  if (fsel) { await p.keyboard.press('Tab'); await p.evaluate((q) => document.querySelector(q)?.focus(), fsel); }
  for (let k = 0; k <= Number(steps); k += 1) { await p.keyboard.press(dir === 'fwd' ? 'Tab' : 'Shift+Tab'); await p.waitForTimeout(120); }
  const hov = flag('--hover'); if (hov) await p.hover(hov);
  await p.waitForTimeout(300);
  const f = await p.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); return { tag: a.tagName, text: (a.innerText || '').trim().slice(0, 40), top: Math.round(r.top), bottom: Math.round(r.bottom), y: Math.round(scrollY) }; });
  fs.mkdirSync(path.dirname(out), { recursive: true }); await p.screenshot({ path: out });
  console.log(JSON.stringify({ out: path.basename(out), version: b.version(), ...f })); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
