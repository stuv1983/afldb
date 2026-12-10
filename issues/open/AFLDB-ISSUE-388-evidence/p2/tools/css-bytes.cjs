'use strict';
// ISSUE-388 P1a: stylesheet bytes of `/` for cand and base (plan 5.1 "added stylesheet bytes"), the baseline's
// css-bytes.json method: the stylesheets `/` links, gzip bytes as transferred and decoded bytes. Loopback only.
// Usage: node css-bytes.cjs <cand-repo> <cand-base-url> <base-repo> <base-base-url> <out.json>
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

function readEnv(file) {
  const env = {};
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#') || !t.includes('=')) continue;
    const i = t.indexOf('=');
    let v = t.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    env[t.slice(0, i).trim()] = v;
  }
  return env;
}
function betaCookie(env) {
  const claim = { v: 1, kind: 'beta', sub: 'probe', exp: Math.floor(Date.now() / 1000) + 3600, epoch: Number(env.AFLDB_BETA_EPOCH || 1) };
  const payload = Buffer.from(JSON.stringify(claim));
  return `${payload.toString('base64url')}.${crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(payload).digest('base64url')}`;
}
function get(url, headers) {
  const u = new URL(url);
  if (u.hostname !== '127.0.0.1' && u.hostname !== 'localhost') throw new Error(`refuse non-loopback ${u.hostname}`);
  return new Promise((resolve, reject) => {
    http.get(u, { headers, agent: false }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    }).on('error', reject);
  });
}
async function measure(repo, base) {
  const env = readEnv(path.join(repo, '.env'));
  const home = await get(`${base}/`, { cookie: `afldb_beta=${betaCookie(env)}; afldb_consent=declined`, accept: 'text/html' });
  if (home.status !== 200) throw new Error(`${base}/ status ${home.status}`);
  const hrefs = [...home.body.toString('utf8').matchAll(/<link[^>]+rel="stylesheet"[^>]*href="([^"]+)"|<link[^>]+href="([^"]+)"[^>]*rel="stylesheet"/g)]
    .map((m) => m[1] ?? m[2]);
  const sheets = [];
  for (const href of [...new Set(hrefs)]) {
    const r = await get(new URL(href, base).toString(), { 'accept-encoding': 'gzip' });
    const enc = r.headers['content-encoding'] ?? null;
    const decoded = enc === 'gzip' ? zlib.gunzipSync(r.body) : r.body;
    sheets.push({ href: href.replace(/\/_next\/static\/.*\//, '/_next/static/[hashed]/'), status: r.status, encoding: enc,
      transferredBytes: r.body.length, decodedBytes: decoded.length, decodedSha256: crypto.createHash('sha256').update(decoded).digest('hex') });
  }
  return { base, sheets, totalTransferred: sheets.reduce((s, x) => s + x.transferredBytes, 0), totalDecoded: sheets.reduce((s, x) => s + x.decodedBytes, 0) };
}
(async () => {
  const [candRepo, candBase, baseRepo, baseBase, out] = process.argv.slice(2);
  const cand = await measure(candRepo, candBase);
  const base = await measure(baseRepo, baseBase);
  const res = { at: new Date().toISOString(), cand, base, addedTransferred: cand.totalTransferred - base.totalTransferred, addedDecoded: cand.totalDecoded - base.totalDecoded };
  fs.writeFileSync(out, JSON.stringify(res, null, 2));
  console.log(`css: cand ${cand.sheets.length} sheet(s) ${cand.totalTransferred}/${cand.totalDecoded}; base ${base.sheets.length} sheet(s) ${base.totalTransferred}/${base.totalDecoded}; added ${res.addedTransferred} transferred, ${res.addedDecoded} decoded`);
})().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
