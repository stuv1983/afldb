// deploy | ISSUE-388 P5 shared telemetry target pacer ledger beacon sink
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P5 (new, 12 Dec 2026; plan 10.2, amendments 15.5, 15.6, 15.11 R11-388-04/-05/-23/-24/-27): the ONE module every kit tool
// that sends a request goes through, because a `/search?q=` render of 2+ characters (not scope=aflw, not rate-limited) writes one
// nl_search_log row and only a server started with AFLDB_NL_RUN_TAG=accept plus the request header x-afldb-run-tag tags it.
//   target class  `loopback` (a disposable build on 127.0.0.1:3890-3899) or `cluster` (the DEV service, localhost:3100). A cluster target
//                 REFUSES, before sending, every URL for which isLoggingSearch(url) is true, and its browser contexts abort the same
//                 requests at the network layer (navigation, form submit, prefetch), recording each abort (R11-388-23).
//   pacer         one per server PORT, shared by every kit process through a lock directory plus a ledger file per port in the telemetry
//                 directory (AFLDB_P5_TELEMETRY_DIR): at most 25 logging loads in any trailing 60 s and at least 2.5 s between logging
//                 loads (R11-388-24). Autocomplete requests (/api/search/autocomplete, reads only) are paced in the same window but are
//                 recorded as kind `autocomplete`, never as logging.
//   rsc-prefetch  (E1-early F-002 ruling) a request that isLoggingSearch matches AND carries an `_rsc` query parameter or the `RSC: 1` / `Next-Router-Prefetch`
//                 request header is Next's client-router prefetch of a /search?q= link: it is ledgered as kind `rsc-prefetch`, still paced (it can still meet the
//                 rate limiter) and still refused/aborted on a cluster target (isLoggingSearch itself is unchanged), but it is NOT counted as logging and
//                 not against the planned-load budget: it wrote no nl_search_log row on the E1-early evidence. Reconciliation compares the database with the
//                 non-prefetch logging lines and reports the prefetch lines apart (search-log-count.cjs). Older ledgers, which wrote these lines as
//                 kind `logging`, are reclassified by URL when summarised.
//   ledger        one `res` line per paced request at reservation (time, port, build label, URL, tool, pass), one `done` line when the
//                 response arrives (status, 0 for a failed request). The orchestrator reconciles the logging count with the database.
//   run tag       x-afldb-run-tag: afldb-issue388-p5 on every request (HTTP readers by header, browser contexts by extraHTTPHeaders).
//   beacon sink   every kit browser context answers /api/health-event locally with 204 and counts the swallowed beacons (R11-388-05).
//   settle        (E1-early F-003 ruling) gotoSettled(page, url): ONE navigation helper for classic-font-check, probe-overflow and fr-fit. A page whose path is
//                 exactly /search (any query) never reaches networkidle (a Next prefetch of its own links stays pending), so it navigates with waitUntil 'load',
//                 awaits document.fonts.ready, then waits a fixed SEARCH_SETTLE_MS (1 s at most). Every other route keeps networkidle.
//   budget        AFLDB_P5_PLANNED_LOADS (+ AFLDB_P5_PASS_ID): a pass whose logging ledger would exceed the plan by more than 10% is refused.
// Usage:  node lib-telemetry.cjs --self-test                         pure checks (temp files only, no network, no database)
//         node lib-telemetry.cjs --ledger-summary <dir> [--pass <id>] [--since <iso>]   counts per port, JSON
// No secret, cookie or DSN is ever written to the ledger or printed.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');

const RUN_TAG = 'afldb-issue388-p5';
const RUN_TAG_HEADER = 'x-afldb-run-tag';
const PACE = Object.freeze({ maxPerWindow: 25, windowMs: 60000, minGapMs: 2500 });
const LOOPBACK_HOSTS = ['127.0.0.1', 'localhost'];
const MIN_Q = 2; // src/search/constants.ts MIN_QUERY_LENGTH

class Refused extends Error {
  constructor(message, code) { super(message); this.name = 'Refused'; this.code = code || 'refused'; }
}

// ---- URL classification ---------------------------------------------------------------------------------------------------------
const parse = (u) => new URL(u, 'http://loopback.invalid');
// One shared function: path /search, the trimmed (first 100 characters of) q at least 2 characters long, scope not exactly `aflw`.
// Deliberately conservative where the server reads only the FIRST value (firstValue): a repeated q counts when ANY value qualifies, and a
// repeated scope is not "exactly aflw" unless it is a single value. Over-counting is safe for the cluster refusal and for the pacer.
function isLoggingSearch(url) {
  let u;
  try { u = parse(url); } catch { return true; }
  if (u.pathname.replace(/\/+$/, '') !== '/search') return false;
  const scopes = u.searchParams.getAll('scope');
  if (scopes.length === 1 && scopes[0] === 'aflw') return false;
  return u.searchParams.getAll('q').some((q) => q.slice(0, 100).trim().length >= MIN_Q);
}
// A client-router prefetch/RSC request: an `_rsc` query parameter, or the RSC / Next-Router-Prefetch request header where the tool can see headers.
function isRscRequest(url, headers) {
  try { if (parse(url).searchParams.has('_rsc')) return true; } catch { return false; }
  const h = headers || {};
  for (const k of Object.keys(h)) {
    const n = k.toLowerCase(); const v = String(h[k]).trim().toLowerCase();
    if (n === 'rsc' && v === '1') return true;
    if (n === 'next-router-prefetch' && v !== '' && v !== '0') return true;
  }
  return false;
}
// The ledger kind of a request: 'rsc-prefetch' for an isLoggingSearch URL that is an RSC/prefetch request, 'logging' for the rest, 'autocomplete', else null.
function ledgerKind(url, headers) {
  if (isLoggingSearch(url)) return isRscRequest(url, headers) ? 'rsc-prefetch' : 'logging';
  return isAutocomplete(url) ? 'autocomplete' : null;
}
const isAutocomplete = (url) => { try { return parse(url).pathname === '/api/search/autocomplete'; } catch { return false; } };
const isBeacon = (url) => { try { return parse(url).pathname === '/api/health-event'; } catch { return false; } };
const pathSearch = (u) => `${u.pathname}${u.search}`;

// ---- small shared helpers (the same code every P2-P4 tool carried inline) ----------------------------------------------------------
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
const systemClock = { now: () => Date.now(), sleep: (ms) => new Promise((r) => setTimeout(r, ms)) };
const realSleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- lock + ledger ----------------------------------------------------------------------------------------------------------------
function telemetryDir(dir) {
  const d = dir || process.env.AFLDB_P5_TELEMETRY_DIR;
  if (!d) throw new Refused('no telemetry directory: set AFLDB_P5_TELEMETRY_DIR (every request is paced and recorded)', 'no-dir');
  fs.mkdirSync(d, { recursive: true, mode: 0o700 });
  return d;
}
const portFiles = (dir, port) => ({ lock: path.join(dir, `port-${port}.lock`), ledger: path.join(dir, `port-${port}.ledger.jsonl`) });
// mkdir is atomic; a lock older than 15 s (the critical section is milliseconds) is treated as abandoned and removed.
async function withLock(lockPath, fn) {
  const started = Date.now();
  for (;;) {
    try { fs.mkdirSync(lockPath, { mode: 0o700 }); break; } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      let age = 0;
      try { age = Date.now() - fs.statSync(lockPath).mtimeMs; } catch { continue; }
      if (age > 15000) { try { fs.rmSync(lockPath, { recursive: true, force: true }); } catch { /* raced */ } continue; }
      if (Date.now() - started > 60000) throw new Refused(`pacer lock ${path.basename(lockPath)} not acquired in 60 s`, 'lock');
      await realSleep(20 + Math.floor(Math.random() * 40));
    }
  }
  try { return await fn(); } finally { try { fs.rmSync(lockPath, { recursive: true, force: true }); } catch { /* gone */ } }
}
function readLedger(file) {
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}
// Reserve a slot: inside the lock, find the earliest time T >= now with T >= last + minGap and, once 25 reservations exist, T >= the 25th
// from the end + 60 s (so no trailing 60 s window holds more than 25); append the reservation; wait until T. Returns the entry.
async function reserve(o, clock = systemClock) {
  const pace = { ...PACE, ...(o.pace || {}) };
  const f = portFiles(o.dir, o.port);
  fs.mkdirSync(o.dir, { recursive: true, mode: 0o700 });
  let entry;
  await withLock(f.lock, async () => {
    const res = readLedger(f.ledger).filter((e) => e.ev === 'res');
    if (o.kind === 'logging' && o.planned > 0) {
      const used = res.filter((e) => e.kind === 'logging' && e.pass === (o.passId || null)).length;
      if (used + 1 > Math.floor(o.planned * 1.1)) {
        throw new Refused(`budget: ${used} logging loads already in pass ${o.passId || '(none)'} against a plan of ${o.planned}; the limit is +10%`, 'budget');
      }
    }
    const times = res.map((e) => e.t).sort((a, b) => a - b);
    const n = times.length;
    let t = clock.now();
    if (n > 0) t = Math.max(t, times[n - 1] + pace.minGapMs);
    if (n >= pace.maxPerWindow) t = Math.max(t, times[n - pace.maxPerWindow] + pace.windowMs);
    entry = { ev: 'res', id: crypto.randomBytes(6).toString('hex'), t, wallAt: new Date(t).toISOString(), port: String(o.port),
      build: o.build || null, tool: o.tool || null, url: o.url, kind: o.kind, pass: o.passId || null };
    fs.appendFileSync(f.ledger, `${JSON.stringify(entry)}\n`, { mode: 0o600 });
  });
  const wait = entry.t - clock.now();
  if (wait > 0) await clock.sleep(wait);
  return entry;
}
function markDone(o, id, status, clock = systemClock) {
  fs.appendFileSync(portFiles(o.dir, o.port).ledger, `${JSON.stringify({ ev: 'done', id, status, at: new Date(clock.now()).toISOString() })}\n`, { mode: 0o600 });
}
// The kind of a ledger line: a stored `logging` line whose URL is an RSC request is a prefetch (older ledgers); every other stored kind stands.
const ledgerKindOf = (e) => (e.kind === 'logging' && isRscRequest(e.url) ? 'rsc-prefetch' : e.kind);
// Counts per port. `answered` = a response arrived (status > 0); `unanswered` = failed or never finished (the database may or may not
// hold a row for it, which is why reconciliation reports the pair).
function summarise(dir, filter = {}) {
  const out = { ports: {}, total: { logging: 0, loggingAnswered: 0, loggingUnanswered: 0, autocomplete: 0, rscPrefetch: 0, rscPrefetchAnswered: 0, rscPrefetchUnanswered: 0 } };
  for (const name of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
    const m = name.match(/^port-(\d+)\.ledger\.jsonl$/);
    if (!m) continue;
    const lines = readLedger(path.join(dir, name));
    const done = new Map(lines.filter((e) => e.ev === 'done').map((e) => [e.id, e.status]));
    // An older ledger wrote a prefetch of /search?q= as kind `logging`: reclassify by URL (ledgerKindOf), never by trusting the old kind.
    const res = lines.filter((e) => e.ev === 'res' && (!filter.pass || e.pass === filter.pass) && (!filter.since || e.wallAt >= filter.since))
      .map((e) => ({ ...e, kind: ledgerKindOf(e) }));
    const logging = res.filter((e) => e.kind === 'logging');
    const answered = logging.filter((e) => done.get(e.id) > 0).length;
    const rsc = res.filter((e) => e.kind === 'rsc-prefetch');
    const rscAnswered = rsc.filter((e) => done.get(e.id) > 0).length;
    const byBuild = {}; const byTool = {};
    for (const e of logging) { byBuild[e.build] = (byBuild[e.build] || 0) + 1; byTool[e.tool] = (byTool[e.tool] || 0) + 1; }
    const p = { logging: logging.length, loggingAnswered: answered, loggingUnanswered: logging.length - answered,
      autocomplete: res.filter((e) => e.kind === 'autocomplete').length, rscPrefetch: rsc.length, rscPrefetchAnswered: rscAnswered, rscPrefetchUnanswered: rsc.length - rscAnswered, byBuild, byTool };
    out.ports[m[1]] = p;
    for (const k of ['logging', 'loggingAnswered', 'loggingUnanswered', 'autocomplete', 'rscPrefetch', 'rscPrefetchAnswered', 'rscPrefetchUnanswered']) out.total[k] += p[k];
  }
  return out;
}

// ---- F-003 settle rule (one helper for every browser tool) --------------------------------------------------------------------------
const SEARCH_SETTLE_MS = 1000; // the fixed settle after load + document.fonts.ready on a /search route: at most 1 s
const isSearchPage = (url) => { try { return parse(url).pathname.replace(/\/+$/, '') === '/search'; } catch { return false; } };
async function gotoSettled(page, url, opt = {}) {
  const search = isSearchPage(url);
  const resp = await page.goto(url, { ...opt, waitUntil: search ? 'load' : 'networkidle' });
  if (search) {
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.waitForTimeout(SEARCH_SETTLE_MS);
  }
  return resp;
}

// ---- build record (AFLDB_BUILD_WORKERS per build; E1 refuses a base/cand pair whose recorded cap differs) ---------------------------------
function readBuildRecord(repo) {
  const f = path.join(repo, '..', 'p5', 'build-record.json'); // <workspace>/repo -> <workspace>/p5/build-record.json (build.sh)
  if (!fs.existsSync(f)) throw new Refused(`no build record ${f}`, 'no-build-record');
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}
function assertSameBuildCap(repoA, repoB) {
  const a = readBuildRecord(repoA); const b = readBuildRecord(repoB);
  if (String(a.buildWorkers) !== String(b.buildWorkers)) {
    throw new Refused(`REFUSE: recorded AFLDB_BUILD_WORKERS differs (${a.label}=${a.buildWorkers}, ${b.label}=${b.buildWorkers}); E1 compares builds made under the same cap`, 'build-cap');
  }
  return { a: { label: a.label, buildWorkers: a.buildWorkers }, b: { label: b.label, buildWorkers: b.buildWorkers } };
}

// ---- the request layer ------------------------------------------------------------------------------------------------------------
function rawGet(u, opt) {
  return new Promise((resolve, reject) => {
    const headers = { accept: opt.accept || 'text/html', ...(opt.headers || {}), ...(opt.cookie ? { cookie: opt.cookie } : {}), [RUN_TAG_HEADER]: RUN_TAG };
    http.get(u, { agent: false, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, location: res.headers.location ?? null, body: Buffer.concat(chunks) }));
    }).on('error', reject);
  });
}
function makeTarget(o) {
  const cls = o.cls || 'loopback';
  if (cls !== 'loopback' && cls !== 'cluster') throw new Refused(`unknown target class ${cls}`, 'class');
  const base = new URL(o.base);
  if (!LOOPBACK_HOSTS.includes(base.hostname)) throw new Refused(`REFUSE non-loopback host ${base.hostname}`, 'host');
  const port = base.port;
  if (cls === 'loopback' && !/^389[0-9]$/.test(port)) throw new Refused(`REFUSE loopback target on port ${port} (3890-3899 only; 3100 and 8090 are never loopback targets)`, 'port');
  if (cls === 'cluster' && port !== '3100') throw new Refused(`REFUSE cluster target on port ${port} (the DEV service is :3100)`, 'port');
  if ((o.runTag || RUN_TAG) !== RUN_TAG) throw new Refused(`REFUSE run tag ${o.runTag}; this kit sends ${RUN_TAG} only`, 'tag');
  const clock = o.clock || systemClock;
  const dir = telemetryDir(o.telemetryDir);
  const passId = o.passId ?? process.env.AFLDB_P5_PASS_ID ?? null;
  const planned = Number(o.planned ?? process.env.AFLDB_P5_PLANNED_LOADS ?? 0) || 0;
  const send = o.send || rawGet;
  const rep = { cls, port, build: o.build || null, tool: o.tool || null, passId, planned, refused: [], aborts: [], blocked: [], beacons: 0, logging: 0, autocomplete: 0, rscPrefetch: 0 };
  const repKey = (kind) => (kind === 'rsc-prefetch' ? 'rscPrefetch' : kind);
  const ctxBase = { dir, port, build: rep.build, tool: rep.tool, passId, planned, pace: o.pace };
  const absolute = (p) => {
    const u = new URL(p, base);
    if (!LOOPBACK_HOSTS.includes(u.hostname) || u.port !== port) throw new Refused(`REFUSE foreign origin ${u.origin}`, 'origin');
    return u;
  };
  // Throws before anything is sent: the cluster never sends a logging /search URL.
  function check(p) {
    const u = absolute(p);
    if (cls === 'cluster' && isLoggingSearch(pathSearch(u))) {
      rep.refused.push({ at: new Date(clock.now()).toISOString(), url: pathSearch(u) });
      throw new Refused(`REFUSE cluster target: ${pathSearch(u)} would write an nl_search_log row`, 'cluster-logging');
    }
    return u;
  }
  async function get(p, opt = {}) {
    const u = check(p);
    const url = pathSearch(u);
    const kind = ledgerKind(url, opt.headers);
    const entry = kind ? await reserve({ ...ctxBase, url, kind }, clock) : null;
    if (kind) rep[repKey(kind)] += 1;
    try {
      const res = await send(u, { ...opt, headers: { ...(opt.headers || {}), [RUN_TAG_HEADER]: RUN_TAG } });
      if (entry) markDone(ctxBase, entry.id, res.status, clock);
      return res;
    } catch (e) { if (entry) markDone(ctxBase, entry.id, 0, clock); throw e; }
  }
  // Browser side: every request of the context is loopback-only (and only this target's port), beacons are swallowed, cluster logging
  // requests are aborted and recorded, logging and autocomplete requests are paced and ledgered.
  const inflight = new Map();
  async function handle(route) {
    const req = route.request();
    const raw = req.url();
    let u;
    try { u = new URL(raw); } catch { return route.abort(); }
    if (['data:', 'blob:', 'about:'].includes(u.protocol)) return route.continue();
    if (!LOOPBACK_HOSTS.includes(u.hostname) || u.port !== port) { rep.blocked.push(raw.replace(/\?.*$/, '')); return route.abort(); }
    if (isBeacon(raw)) { rep.beacons += 1; return route.fulfill({ status: 204, body: '' }); }
    const logging = isLoggingSearch(raw);
    if (cls === 'cluster' && logging) {
      rep.aborts.push({ at: new Date(clock.now()).toISOString(), url: pathSearch(u), method: req.method(), type: req.resourceType(), navigation: req.isNavigationRequest() });
      return route.abort();
    }
    let hdrs = {}; try { hdrs = typeof req.headers === 'function' ? req.headers() : {}; } catch { hdrs = {}; }
    const kind = ledgerKind(raw, hdrs);
    if (kind) {
      let entry;
      try { entry = await reserve({ ...ctxBase, url: pathSearch(u), kind }, clock); } catch (e) {
        rep.refused.push({ at: new Date(clock.now()).toISOString(), url: pathSearch(u), why: e.code || String(e.message) });
        return route.abort();
      }
      rep[repKey(kind)] += 1;
      inflight.set(req, entry);
    }
    return route.continue();
  }
  async function instrument(ctx) {
    await ctx.route('**/*', handle);
    const finish = async (r, failed) => {
      const e = inflight.get(r);
      if (!e) return;
      inflight.delete(r);
      let status = 0;
      if (!failed) { try { const resp = await r.response(); status = resp ? resp.status() : 0; } catch { status = 0; } }
      markDone(ctxBase, e.id, status, clock);
    };
    ctx.on('requestfinished', (r) => finish(r, false));
    ctx.on('requestfailed', (r) => finish(r, true));
    return ctx;
  }
  async function newContext(browser, ctxOpts = {}) {
    const ctx = await browser.newContext({ ...ctxOpts, extraHTTPHeaders: { ...(ctxOpts.extraHTTPHeaders || {}), [RUN_TAG_HEADER]: RUN_TAG } });
    return instrument(ctx);
  }
  return { cls, base: base.origin, port, check, get, instrument, newContext, handle, report: () => JSON.parse(JSON.stringify(rep)), dir };
}

module.exports = { RUN_TAG, RUN_TAG_HEADER, PACE, Refused, isLoggingSearch, isRscRequest, ledgerKind, isAutocomplete, isSearchPage, gotoSettled, SEARCH_SETTLE_MS, isBeacon, readEnv, betaCookie, makeTarget, reserve, markDone,
  summarise, readLedger, portFiles, readBuildRecord, assertSameBuildCap, systemClock };

// ---- self-test: pure (a temp directory and in-memory fakes; no socket, no browser, no database) --------------------------------------
async function selfTest() {
  const assert = require('node:assert/strict');
  const OTHER_TAG = ['afldb', 'issue388', 'p' + 4].join('-'); // another phase's tag, built so no such literal exists in the kit
  const results = [];
  const ok = (name) => { results.push(name); console.log(`PASS ${name}`); };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p5-telemetry-selftest-'));
  try {
    // 1. isLoggingSearch
    const cases = [['/search', false], ['/search?q=a', false], ['/search?q=%20a%20', false], ['/search?q=ab', true], ['/search?q=ab&scope=aflw', false],
      ['/search?q=ab&scope=AFLW', true], ['/search?q=ab&scope=aflw&scope=afl', true], ['/search?q=%20%20', false], ['/search/?q=ab', true],
      ['/search/qualifying-matches?plan=x&q=ab', false], ['/players?q=ab', false], ['/search?q=a&q=bc', true], ['/api/search/autocomplete?q=ab', false],
      ['http://localhost:3100/search?q=zzqxv', true], ['/search?q=' + ' '.repeat(100) + 'ab', false]];
    for (const [url, want] of cases) assert.equal(isLoggingSearch(url), want, `isLoggingSearch(${url})`);
    ok(`isLoggingSearch ${cases.length} cases (conservative on a repeated scope: scope=aflw&scope=afl counts as logging)`);

    // 2. class and origin guards; cluster refusal before any send
    const sent = [];
    const mk = (cls, base, extra = {}) => makeTarget({ cls, base, telemetryDir: tmp, build: 'selftest', tool: 'self-test', send: async (u, opt) => { sent.push({ u: pathSearch(u), tag: opt.headers && opt.headers[RUN_TAG_HEADER] }); return { status: 200, headers: {}, body: Buffer.alloc(0) }; }, ...extra });
    assert.throws(() => mk('loopback', 'http://127.0.0.1:3100'), /3890-3899/);
    assert.throws(() => mk('loopback', 'http://127.0.0.1:8090'), /3890-3899/);
    assert.throws(() => mk('cluster', 'http://localhost:3892'), /:3100/);
    assert.throws(() => mk('loopback', 'http://example.invalid:3892'), /non-loopback/);
    assert.throws(() => mk('loopback', 'http://127.0.0.1:3892', { runTag: OTHER_TAG }), /run tag/);
    const cl = mk('cluster', 'http://localhost:3100');
    for (const bad of ['/search?q=ab', '/search?q=zzqxv&scope=AFLW', '/search?q=ab&_rsc=1']) {
      await assert.rejects(cl.get(bad), (e) => e.code === 'cluster-logging');
    }
    assert.equal(sent.length, 0, 'nothing is sent for a refused cluster URL');
    for (const fine of ['/search', '/search?q=a', '/search?q=ab&scope=aflw', '/seasons/1964']) cl.check(fine);
    await assert.rejects(cl.get('http://localhost:3892/seasons/1964'), (e) => e.code === 'origin');
    assert.equal(cl.report().refused.length, 3);
    assert.equal(summarise(tmp).total.logging, 0, 'a refused cluster URL leaves no ledger line');
    ok('cluster target refuses isLoggingSearch URLs before sending; class, port, host and run-tag guards');

    // 3. the browser abort list (fake context and routes)
    let handler = null;
    const fakeCtx = { route: async (_p, h) => { handler = h; }, on: () => {} };
    await cl.instrument(fakeCtx);
    const route = (url, o = {}) => { const calls = []; return { calls, request: () => ({ url: () => url, method: () => o.method || 'GET', resourceType: () => o.type || 'document', isNavigationRequest: () => o.nav ?? true }),
      abort: async () => calls.push('abort'), continue: async () => calls.push('continue'), fulfill: async (x) => calls.push(`fulfill:${x.status}`) }; };
    const probes = [['http://localhost:3100/search?q=ab', {}, 'abort'], ['http://localhost:3100/search?q=ab&_rsc=x', { type: 'fetch', nav: false }, 'abort'],
      ['http://localhost:3100/search?q=zz', { type: 'document', method: 'GET' }, 'abort'], ['http://localhost:3100/search?q=a', {}, 'continue'],
      ['http://localhost:3100/search?q=ab&scope=aflw', {}, 'continue'], ['http://localhost:3100/api/health-event', { method: 'POST' }, 'fulfill:204'],
      ['https://fonts.example.invalid/x.woff2', {}, 'abort'], ['http://localhost:3892/search', {}, 'abort'], ['data:text/plain,x', {}, 'continue']];
    for (const [url, o, want] of probes) { const r = route(url, o); await handler(r); assert.deepEqual(r.calls, [want], url); }
    const rep = cl.report();
    assert.equal(rep.aborts.length, 3); assert.equal(rep.beacons, 1); assert.equal(rep.blocked.length, 2);
    assert.deepEqual(rep.aborts.map((a) => a.url), ['/search?q=ab', '/search?q=ab&_rsc=x', '/search?q=zz']);
    ok('cluster browser context aborts logging /search (navigation, prefetch), records each abort, sinks the beacon (204), blocks foreign origins');

    // 4. pacer spacing with a fake clock (default rules, then the window cap alone, then concurrent callers on one lock)
    const fake = (t0) => { const c = { t: t0, now: () => c.t, sleep: async (ms) => { c.t += ms; } }; return c; };
    const dirA = path.join(tmp, 'a');
    const clockA = fake(1_000_000);
    const times = [];
    for (let i = 0; i < 60; i += 1) times.push((await reserve({ dir: dirA, port: 3891, kind: 'logging', url: `/search?q=ab${i}`, tool: 't', build: 'b' }, clockA)).t);
    for (let i = 1; i < times.length; i += 1) assert.ok(times[i] - times[i - 1] >= PACE.minGapMs, `gap ${i}`);
    const maxIn60 = (ts) => Math.max(...ts.map((t, i) => ts.filter((x, j) => j <= i && x > t - PACE.windowMs).length));
    assert.ok(maxIn60(times) <= PACE.maxPerWindow, 'window');
    ok(`pacer default rules: 60 loads, gaps >= ${PACE.minGapMs} ms, at most ${maxIn60(times)} in any trailing 60 s`);
    const dirB = path.join(tmp, 'b');
    const clockB = fake(2_000_000);
    const tb = [];
    for (let i = 0; i < 60; i += 1) tb.push((await reserve({ dir: dirB, port: 3892, kind: 'logging', url: `/search?q=ab${i}`, pace: { minGapMs: 0 } }, clockB)).t);
    assert.ok(maxIn60(tb) <= PACE.maxPerWindow, 'cap alone');
    assert.equal(tb[25] - tb[0], PACE.windowMs, 'the 26th waits for the 1st to leave the 60 s window');
    ok('pacer window cap alone (no minimum gap): 25 at once, the 26th waits 60 s after the first');
    const dirC = path.join(tmp, 'c');
    const clockC = fake(3_000_000);
    const tc = (await Promise.all(Array.from({ length: 10 }, (_, i) => reserve({ dir: dirC, port: 3893, kind: i % 5 === 4 ? 'autocomplete' : 'logging', url: `/x${i}` }, clockC)))).map((e) => e.t).sort((a, b) => a - b);
    for (let i = 1; i < tc.length; i += 1) assert.ok(tc[i] - tc[i - 1] >= PACE.minGapMs, 'concurrent gap');
    assert.equal(fs.existsSync(portFiles(dirC, 3893).lock), false, 'lock released');
    ok('pacer: 10 concurrent callers serialise on the lock file, spacing kept, lock released');

    // 5. ledger summary, done lines, budget, run-tag header on HTTP readers
    const lb = mk('loopback', 'http://127.0.0.1:3894', { planned: 2, passId: 'selftest-pass', pace: { minGapMs: 0 }, clock: fake(4_000_000) });
    await lb.get('/search?q=ab', { headers: { [RUN_TAG_HEADER]: OTHER_TAG } });
    await lb.get('/search?q=cd');
    await assert.rejects(lb.get('/search?q=ef'), (e) => e.code === 'budget');
    await lb.get('/search?q=a'); // not logging: not paced, not counted
    await lb.get('/api/search/autocomplete?q=ab');
    assert.deepEqual(sent.map((s) => s.tag), [RUN_TAG, RUN_TAG, RUN_TAG, RUN_TAG], 'the run tag cannot be overridden');
    const s = summarise(tmp, { pass: 'selftest-pass' }).ports['3894'];
    assert.equal(s.logging, 2); assert.equal(s.loggingAnswered, 2); assert.equal(s.autocomplete, 1);
    ok('ledger: reservation and done lines, +10% budget refusal, run tag fixed on every HTTP request, autocomplete recorded apart from logging');

    // 6. F-002: _rsc prefetch is its own ledger kind. isLoggingSearch and the cluster refusal are unchanged.
    const rscCases = [['/search?q=ab&_rsc=1abc', undefined, 'rsc-prefetch'], ['/search?q=ab&scope=aflw&_rsc=x', undefined, null], ['/search?q=ab', { RSC: '1' }, 'rsc-prefetch'],
      ['/search?q=ab', { 'Next-Router-Prefetch': '1' }, 'rsc-prefetch'], ['/search?q=ab', { rsc: '0' }, 'logging'], ['/search?q=ab', undefined, 'logging'],
      ['/search?q=a&_rsc=x', undefined, null], ['/search?_rsc=x&q=zzqxv', undefined, 'rsc-prefetch'], ['/api/search/autocomplete?q=ab&_rsc=1', undefined, 'autocomplete']];
    for (const [url, h, want] of rscCases) assert.equal(ledgerKind(url, h), want, `ledgerKind(${url})`);
    assert.equal(isLoggingSearch('/search?q=ab&_rsc=1abc'), true, 'isLoggingSearch is unchanged: a prefetch still counts for the refusal and the abort list');
    const rl = makeTarget({ cls: 'loopback', base: 'http://127.0.0.1:3895', telemetryDir: tmp, build: 'selftest', tool: 'self-test', planned: 1, passId: 'rsc-pass', pace: { minGapMs: 0 }, clock: fake(5_000_000),
      send: async () => ({ status: 200, headers: {}, body: Buffer.alloc(0) }) });
    await rl.get('/search?q=ab');                                        // logging, uses the whole plan of 1
    await rl.get('/search?q=ab&scope=afl&_rsc=1abc');                    // prefetch: paced and ledgered, not logging, not against the budget
    await rl.get('/search?q=cd', { headers: { RSC: '1' } });             // prefetch by header
    await assert.rejects(rl.get('/search?q=ef'), (e) => e.code === 'budget');
    const rs = summarise(tmp, { pass: 'rsc-pass' }).ports['3895'];
    assert.equal(rs.logging, 1); assert.equal(rs.rscPrefetch, 2); assert.equal(rs.rscPrefetchAnswered, 2); assert.equal(rl.report().logging, 1); assert.equal(rl.report().rscPrefetch, 2);
    assert.equal(readLedger(portFiles(tmp, 3895).ledger).filter((e) => e.ev === 'res').length, 3, 'a prefetch is paced: it holds a reservation line');
    // a cluster target still refuses and aborts a prefetch of a q search
    await assert.rejects(cl.get('/search?q=ab&_rsc=1abc'), (e) => e.code === 'cluster-logging');
    const rr = route('http://localhost:3100/search?q=ab&_rsc=x', { type: 'fetch', nav: false }); await handler(rr); assert.deepEqual(rr.calls, ['abort']);
    // browser side: an _rsc request is ledgered as rsc-prefetch and a header-only prefetch likewise
    let h2 = null; const rctx = { route: async (_p, h) => { h2 = h; }, on: () => {} };
    const bt = mk('loopback', 'http://127.0.0.1:3896', { passId: 'rsc-browser', pace: { minGapMs: 0 }, clock: fake(6_000_000) }); await bt.instrument(rctx);
    const rq = (url, headers) => ({ calls: [], request() { return { url: () => url, method: () => 'GET', resourceType: () => 'fetch', isNavigationRequest: () => false, headers: () => headers || {} }; }, abort() { this.calls.push('abort'); }, continue() { this.calls.push('continue'); }, fulfill() {} });
    for (const r of [rq('http://127.0.0.1:3896/search?q=ab&_rsc=x'), rq('http://127.0.0.1:3896/search?q=ab', { 'next-router-prefetch': '1' }), rq('http://127.0.0.1:3896/search?q=ab')]) { await h2(r); assert.deepEqual(r.calls, ['continue']); }
    const bs = summarise(tmp, { pass: 'rsc-browser' }).ports['3896'];
    assert.equal(bs.logging, 1); assert.equal(bs.rscPrefetch, 2);
    // an older ledger wrote the prefetch as kind logging: summarise reclassifies it by URL
    const dirOld = path.join(tmp, 'old'); fs.mkdirSync(dirOld);
    fs.writeFileSync(portFiles(dirOld, 3891).ledger, [{ ev: 'res', id: 'a', t: 1, wallAt: '2026-12-11T22:10:00.000Z', url: '/search?q=ab', kind: 'logging', pass: 'p' },
      { ev: 'res', id: 'b', t: 2, wallAt: '2026-12-11T22:10:03.000Z', url: '/search?q=ab&scope=aflw&_rsc=9', kind: 'logging', pass: 'p' }, { ev: 'done', id: 'a', status: 200 }, { ev: 'done', id: 'b', status: 0 }].map((x) => JSON.stringify(x)).join('\n'));
    const os2 = summarise(dirOld).total;
    assert.equal(os2.logging, 1); assert.equal(os2.rscPrefetch, 1); assert.equal(os2.rscPrefetchAnswered, 0); assert.equal(os2.rscPrefetchUnanswered, 1);
    ok('F-002 _rsc prefetch: its own ledger kind (URL or RSC / Next-Router-Prefetch header), paced, not logging, not budgeted; cluster still refuses and aborts it; old ledgers reclassified by URL');

    // 7. F-003: the settle rule (a fake page records the calls)
    const fakePage = () => { const calls = []; return { calls, goto: async (u, o) => { calls.push(`goto ${o.waitUntil}`); return { status: () => 200 }; }, evaluate: async () => { calls.push('fonts.ready'); return true; }, waitForTimeout: async (ms) => { calls.push(`wait ${ms}`); } }; };
    for (const [u, searchy] of [['http://127.0.0.1:3891/search', true], ['http://127.0.0.1:3891/search?q=most%20games%20without%20a%20final', true], ['http://127.0.0.1:3891/search/?q=ab&scope=aflw', true],
      ['http://127.0.0.1:3891/search/qualifying-matches?plan=x', false], ['http://127.0.0.1:3891/seasons/1964', false], ['http://127.0.0.1:3891/', false], ['http://127.0.0.1:3891/players?name=search', false]]) {
      const pg = fakePage(); await gotoSettled(pg, u);
      assert.deepEqual(pg.calls, searchy ? ['goto load', 'fonts.ready', `wait ${SEARCH_SETTLE_MS}`] : ['goto networkidle'], u);
    }
    assert.ok(SEARCH_SETTLE_MS <= 1000, 'the settle is at most 1 s');
    ok('F-003 settle rule: /search (any query) = load + document.fonts.ready + a fixed settle of at most 1 s; every other route keeps networkidle');
  } catch (e) {
    console.error('SELF-TEST FAILED', e && e.stack ? e.stack : e);
    process.exitCode = 1;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  if (!process.exitCode) console.log(`lib-telemetry self-test: ${results.length} groups passed`);
}

if (require.main === module) {
  const a = process.argv.slice(2);
  const opt = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : undefined; };
  if (a.includes('--self-test')) selfTest();
  else if (a[0] === '--ledger-summary') process.stdout.write(`${JSON.stringify(summarise(a[1], { pass: opt('--pass'), since: opt('--since') }))}\n`);
  else { console.error('usage: node lib-telemetry.cjs --self-test | --ledger-summary <dir> [--pass <id>] [--since <iso>]'); process.exit(2); }
}
