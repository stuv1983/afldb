'use strict';
// S6b (brief 122, E7 on the DEV cluster, ad hoc): /aflw repeat requests on the DEV cluster (:3100): x-nextjs-cache must be HIT or STALE on the repeats and Cache-Control must not
// carry private or no-store (the same verdict as deploy/release.mjs cachingVerdict). Adapted from p6/results/s7-adhoc-s7-adhoc-aflw-cache.cjs: class cluster, more reads so each of the 4
// workers answers at least one repeat. Anonymous GETs two seconds apart through the kit target (run tag header, pacer, ledger, cluster class never sends a logging /search URL).
// /aflw is not a logging route. No body is written. Usage: node s6b-aflw-cache.cjs <kit-dir> <repo> <out.json>      (AFLDB_P5_TELEMETRY_DIR required)
const path = require('node:path');
const fs = require('node:fs');
const [K, repo, out] = process.argv.slice(2);
if (!K || !repo || !out) { console.error('usage: node s6b-aflw-cache.cjs <kit> <repo> <out.json>'); process.exit(2); }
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
  const t = makeTarget({ cls: 'cluster', base: 'http://localhost:3100', build: 'dev-s6b', tool: 's6b-aflw-cache', telemetryDir: process.env.AFLDB_P5_TELEMETRY_DIR });
  const reads = [];
  for (let i = 1; i <= 16; i += 1) {
    const r = await t.get('/aflw', { cookie });
    reads.push({ n: i, status: r.status, cache: r.headers['x-nextjs-cache'] ?? null, cacheControl: r.headers['cache-control'] ?? null, worker: r.headers['x-afldb-worker'] ?? null });
    await new Promise((res) => setTimeout(res, 2000));
  }
  // a read is a "repeat" when its worker has already answered an earlier read
  const seen = new Set();
  const repeats = [];
  for (const r of reads) {
    if (seen.has(r.worker)) repeats.push({ n: r.n, worker: r.worker, ...verdict({ cache: r.cache, cacheControl: r.cacheControl }) });
    seen.add(r.worker);
  }
  const workers = [...seen].sort();
  const ok = reads.every((r) => r.status === 200) && repeats.length > 0 && repeats.every((r) => r.ok);
  const res = { base: 'http://localhost:3100', path: '/aflw', workers, reads, repeats, verdict: ok ? 'PASS' : 'FAIL' };
  fs.writeFileSync(out, `${JSON.stringify(res, null, 2)}\n`);
  console.log(`/aflw cluster ${res.verdict}: workers [${workers.join(',')}]; ${reads.length} reads; ${repeats.length} repeats, all HIT/STALE without private/no-store: ${repeats.every((r) => r.ok)}`);
  console.log(reads.map((r) => `#${r.n} w${r.worker} ${r.status} ${r.cache ?? '-'} [${r.cacheControl ?? '-'}]`).join('\n'));
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error('FAILED', e && e.message); process.exit(3); });
