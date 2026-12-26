// Stream 406 (cycle 26 Dec 2026), AFLDB-ISSUE-406: shared helpers for the probes in this folder. Loopback ports 3830-3849 only.
'use strict';
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const argv = process.argv.slice(2);
const flag = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
function guardBase(base) { if (!/^http:\/\/127\.0\.0\.1:38(3\d|4\d)$/.test(base)) { console.error('REFUSE: base must be http://127.0.0.1:3830-3849'); process.exit(4); } return base; }
function totp(secret) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = 0; let value = 0; const bytes = [];
  for (const c of secret.toUpperCase().replace(/[^A-Z2-7]/g, '')) { value = (value << 5) | A.indexOf(c); bits += 5; if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 0xff); bits -= 8; } }
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const d = crypto.createHmac('sha1', Buffer.from(bytes)).update(msg).digest(); const o = d[d.length - 1] & 0x0f;
  return String((d.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, '0');
}
const requireFrom = (repo) => createRequire(path.join(path.resolve(repo), 'package.json'));
// Signs the synthetic admin in on the isolated build and returns the storage state. A TOTP code is single-use, so the state is
// cached in the credential folder (0600) and reused while /admin still opens with it.
async function adminState(browser, base, dir) {
  const cache = path.join(dir, `state-${new URL(base).port}.json`); const rd = (f) => fs.readFileSync(path.join(dir, f), 'utf8').trim();
  if (fs.existsSync(cache)) {
    const st = JSON.parse(fs.readFileSync(cache, 'utf8')); const c = await browser.newContext({ storageState: st }); const p = await c.newPage();
    await p.goto(`${base}/admin`); const ok = !new URL(p.url()).pathname.startsWith('/admin/login'); await c.close(); if (ok) return st;
  }
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addCookies([{ name: 'afldb_consent', value: 'declined', url: base }]);
  const p = await ctx.newPage(); await p.goto(`${base}/admin/login`);
  await p.fill('input[name=email]', rd('email')); await p.fill('input[name=password]', rd('password')); await p.fill('input[name=totp]', totp(rd('totp')));
  await p.click('button[type=submit]'); await p.waitForURL((x) => !x.pathname.startsWith('/admin/login'), { timeout: 20000 });
  const st = await ctx.storageState(); await ctx.close(); fs.writeFileSync(cache, JSON.stringify(st), { mode: 0o600 }); return st;
}
const writeJson = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o, null, 1)); };
module.exports = { argv, flag, guardBase, requireFrom, adminState, writeJson, totp };
