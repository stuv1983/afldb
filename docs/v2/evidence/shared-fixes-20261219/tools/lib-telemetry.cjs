// deploy | slim run kit module: tag, env reader, beta cookie, beacon sink
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// Shared-fixes run, 19 Dec 2026 (adapted from issues/closed/AFLDB-ISSUE-388-evidence/p6/tools/lib-telemetry.cjs, slimmed: this run never loads
// /search?q=, so the pacer and the ledger are not carried; the REFUSAL is: isLoggingSearch is checked before every request a kit context sends).
//   RUN_TAG        afldb-shared-fixes-20261219 (x-afldb-run-tag on every request; the servers are started with AFLDB_NL_RUN_TAG unset, so no row is written anyway)
//   kitContext     a Playwright context that (a) sends the run tag, (b) carries the beta cookie derived in memory from the workspace .env (never printed),
//                  (c) answers /api/health-event locally with 204 and records the swallowed payloads on `ctx.kitBeacons`, (d) ABORTS any request whose URL
//                  isLoggingSearch() matches (a /search?q= of 2+ characters, scope not aflw) and records it on `ctx.kitAborted`.
// Usage: node lib-telemetry.cjs --self-test     pure checks, no network, no database
const fs = require('node:fs');
const crypto = require('node:crypto');

const RUN_TAG = 'afldb-shared-fixes-20261219';
const RUN_TAG_HEADER = 'x-afldb-run-tag';
const MIN_Q = 2; // src/search/constants.ts MIN_QUERY_LENGTH

const parse = (u) => new URL(u, 'http://loopback.invalid');
// path /search, the trimmed (first 100 characters of) q at least 2 characters, scope not exactly `aflw`. Conservative: any qualifying q counts.
function isLoggingSearch(url) {
  let u;
  try { u = parse(url); } catch { return true; }
  if (u.pathname.replace(/\/+$/, '') !== '/search') return false;
  const scopes = u.searchParams.getAll('scope');
  if (scopes.length === 1 && scopes[0] === 'aflw') return false;
  return u.searchParams.getAll('q').some((q) => q.slice(0, 100).trim().length >= MIN_Q);
}
const isBeacon = (url) => { try { return parse(url).pathname === '/api/health-event'; } catch { return false; } };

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
function betaCookie(env, ttlSec = 6 * 3600) {
  const claim = { v: 1, kind: 'beta', sub: 'probe', exp: Math.floor(Date.now() / 1000) + ttlSec, epoch: Number(env.AFLDB_BETA_EPOCH || 1) };
  const payload = Buffer.from(JSON.stringify(claim));
  return `${payload.toString('base64url')}.${crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(payload).digest('base64url')}`;
}

/** Distinct database host:port targets among the three server DSNs, in first-seen order, with the keys that use each (never printed by the kit). */
const DSN_KEYS = ['DATABASE_URL', 'AFLDB_AUTH_DATABASE_URL', 'AFLDB_IMPORT_DATABASE_URL'];
function dsnGroups(env) {
  const groups = [];
  for (const k of DSN_KEYS) {
    if (!env[k]) throw new Error(`REFUSE: ${k} is not set in the workspace .env`);
    const u = new URL(env[k]);
    const host = u.hostname.replace(/^\[|\]$/g, ''); const port = Number(u.port || 5432);
    let g = groups.find((x) => x.host === host && x.port === port);
    if (!g) { g = { host, port, keys: [] }; groups.push(g); }
    g.keys.push(k);
  }
  return groups;
}

const LOOPBACK = /^http:\/\/127\.0\.0\.1:389[0-9]$/;
/** A loopback-only browser context; refuses any base URL outside 127.0.0.1:3890-3899. */
async function kitContext(browser, repo, base, ctxOpts = {}) {
  if (!LOOPBACK.test(base)) throw new Error(`REFUSE ${base} (loopback 127.0.0.1:3890-3899 only)`);
  const env = readEnv(`${repo}/.env`);
  const ctx = await browser.newContext({ ...ctxOpts, extraHTTPHeaders: { [RUN_TAG_HEADER]: RUN_TAG } });
  await ctx.addCookies([{ name: 'afldb_beta', value: betaCookie(env, 3600), url: base }, { name: 'afldb_consent', value: 'declined', url: base }]);
  ctx.kitBeacons = []; ctx.kitAborted = [];
  await ctx.route('**/*', async (route) => {
    const req = route.request(); const url = req.url();
    if (isBeacon(url)) {
      let body = req.postData(); try { body = JSON.parse(body); } catch { /* keep text */ }
      ctx.kitBeacons.push({ at: Date.now(), body });
      return route.fulfill({ status: 204, body: '' });
    }
    if (isLoggingSearch(url)) { ctx.kitAborted.push(url); return route.abort('blockedbyclient'); }
    return route.continue();
  });
  return ctx;
}

module.exports = { RUN_TAG, RUN_TAG_HEADER, DSN_KEYS, dsnGroups, isLoggingSearch, isBeacon, readEnv, betaCookie, kitContext };

if (require.main === module && process.argv[2] === '--self-test') {
  const assert = require('node:assert/strict');
  for (const [u, e] of [['/search', false], ['/search?q=a', false], ['/search?q=ab', true], ['/search?q=ab&scope=aflw', false], ['/search?scope=afl&q=%20abc', true], ['/players', false]]) {
    assert.equal(isLoggingSearch(u), e, u);
  }
  assert.equal(isBeacon('http://127.0.0.1:3891/api/health-event'), true);
  const env = { AFLDB_SESSION_SECRET: 'x', AFLDB_BETA_EPOCH: '1' };
  assert.match(betaCookie(env), /^[\w-]+\.[\w-]+$/);
  console.log('lib-telemetry self-test: PASS (logging-search classifier, beacon classifier, cookie shape)');
}
