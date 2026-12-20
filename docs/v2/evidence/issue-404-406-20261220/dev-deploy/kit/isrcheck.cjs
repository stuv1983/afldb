// ISSUE-404 S8: read-only cross-worker check of ISR pages on the DEV service (loopback 3100). Every request uses a FRESH TCP connection
// (agent:false) so node:cluster spreads them over the workers; records worker, x-nextjs-cache and whether the expected text is present.
// usage: node isrcheck.cjs <env-file> <checks.json> <out.json> [--reps 12]
// checks.json: [{ "path": "/coaches", "want": ["text", ...], "notWant": ["text", ...] }]
'use strict';
const fs = require('node:fs'); const http = require('node:http'); const crypto = require('node:crypto');
const [envFile, checksFile, outFile] = process.argv.slice(2);
const argv = process.argv.slice(2); const flag = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const REPS = Number(flag('--reps', '12'));
const env = {}; for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) { const t = line.trim(); if (!t || t[0] === '#' || !t.includes('=')) continue; const i = t.indexOf('='); let v = t.slice(i + 1).trim(); if (/^["'].*["']$/.test(v)) v = v.slice(1, -1); env[t.slice(0, i).trim()] = v; }
const p = Buffer.from(JSON.stringify({ v: 1, kind: 'beta', sub: 'i404-isrcheck', exp: Math.floor(Date.now() / 1000) + 3600, epoch: Number(env.AFLDB_BETA_EPOCH || 1) }));
const cookie = `afldb_beta=${p.toString('base64url')}.${crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(p).digest('base64url')}; afldb_consent=declined`;
const decode = (s) => s.replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/<!-- -->/g, '');
const get = (path) => new Promise((res) => {
  const req = http.request({ host: '127.0.0.1', port: 3100, path, method: 'GET', agent: false, headers: { cookie, connection: 'close' } }, (r) => {
    let b = ''; r.setEncoding('utf8'); r.on('data', (d) => { b += d; }); r.on('end', () => res({ status: r.statusCode, worker: r.headers['x-afldb-worker'] || '', build: r.headers['x-afldb-build'] || '', cache: r.headers['x-nextjs-cache'] || '', location: r.headers.location || '', body: decode(b) }));
  });
  req.on('error', (e) => res({ status: 0, error: String(e) })); req.setTimeout(60000, () => req.destroy(new Error('timeout'))); req.end();
});
(async () => {
  const checks = JSON.parse(fs.readFileSync(checksFile, 'utf8')); const out = { at: new Date().toISOString(), reps: REPS, results: [] };
  for (const c of checks) {
    const rows = [];
    for (let i = 0; i < REPS; i += 1) {
      const r = await get(c.path);
      rows.push({ status: r.status, worker: r.worker, build: r.build, cache: r.cache, location: r.location, want: (c.want || []).map((w) => r.body ? r.body.includes(w) : false), notWant: (c.notWant || []).map((w) => r.body ? r.body.includes(w) : false) });
    }
    const workers = [...new Set(rows.map((r) => r.worker))].sort();
    const okRows = rows.filter((r) => r.status === 200 && r.want.every(Boolean) && !r.notWant.some(Boolean));
    const res = { path: c.path, workers, statuses: [...new Set(rows.map((r) => r.status))], caches: rows.map((r) => `${r.worker}:${r.cache}`).join(' '), good: okRows.length, of: rows.length, goodWorkers: [...new Set(okRows.map((r) => r.worker))].sort() };
    out.results.push({ ...res, rows });
    console.log(`${okRows.length === rows.length ? 'ALLGOOD' : 'MIXED  '} ${c.path} good ${okRows.length}/${rows.length} workers ${workers.join(',')} goodWorkers ${res.goodWorkers.join(',')} cache ${res.caches}`);
  }
  fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
