'use strict';
// S7 (brief 118, R3 item 3, ad hoc): /aflw repeat requests on one loopback build: x-nextjs-cache must be HIT or STALE on the repeats and Cache-Control must not carry private or no-store
// (the same verdict as deploy/release.mjs cachingVerdict). Three anonymous GETs, one second apart, through the kit target (run tag header, pacer, ledger, loopback only). No body is written.
// Usage: node s7-adhoc-aflw-cache.cjs <kit-dir> <repo> <base-url> <label> <out.json>      (AFLDB_P5_TELEMETRY_DIR required)
const path = require('node:path');
const fs = require('node:fs');
const [K, repo, url, label, out] = process.argv.slice(2);
if (!K || !repo || !url || !label || !out) { console.error('usage: node s7-adhoc-aflw-cache.cjs <kit> <repo> <url> <label> <out.json>'); process.exit(2); }
const { makeTarget, readEnv, betaCookie } = require(path.join(K, 'lib-telemetry.cjs'));
const verdict = ({ cache, cacheControl }) => {
  const state = String(cache ?? '').trim().toUpperCase();
  if (state === '') return { ok: false, reason: 'x-nextjs-cache missing' };
  if (state !== 'HIT' && state !== 'STALE') return { ok: false, reason: `x-nextjs-cache ${state}, expected HIT or STALE` };
  if (/\b(private|no-store)\b/i.test(cacheControl ?? '')) return { ok: false, reason: `Cache-Control "${cacheControl}" forbids a shared cache` };
  return { ok: true, reason: state };
};
(async () => {
  const env = readEnv(path.join(repo, '.env'));
  const cookie = `afldb_beta=${betaCookie(env)}; afldb_consent=declined`;
  const t = makeTarget({ cls: 'loopback', base: url, build: label, tool: 's7-aflw-cache', telemetryDir: process.env.AFLDB_P5_TELEMETRY_DIR });
  const reads = [];
  for (let i = 1; i <= 3; i += 1) {
    const r = await t.get('/aflw', { cookie });
    reads.push({ n: i, status: r.status, cache: r.headers['x-nextjs-cache'] ?? null, cacheControl: r.headers['cache-control'] ?? null, worker: r.headers['x-afldb-worker'] ?? null });
    await new Promise((res) => setTimeout(res, 1000));
  }
  const repeats = reads.slice(1).map((r) => ({ n: r.n, ...verdict({ cache: r.cache, cacheControl: r.cacheControl }) }));
  const ok = reads.every((r) => r.status === 200) && repeats.every((r) => r.ok);
  const res = { label, base: url, path: '/aflw', reads, repeats, verdict: ok ? 'PASS' : 'FAIL' };
  fs.writeFileSync(out, `${JSON.stringify(res, null, 2)}\n`);
  console.log(`${label} /aflw ${res.verdict}: ${reads.map((r) => `#${r.n} ${r.status} ${r.cache ?? '-'} [${r.cacheControl ?? '-'}]`).join(' | ')}`);
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error('FAILED', e && e.message); process.exit(3); });
