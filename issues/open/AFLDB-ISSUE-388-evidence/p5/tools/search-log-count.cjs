// deploy | ISSUE-388 P5 read-only telemetry census on afldb_dev
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P5 (adapted 12 Dec 2026 from p4/tools/search-log-count.cjs; plan 10.2, amendments 15.6, 15.11 R11-388-04/-06/-21(c)/-23):
// COUNT ONLY, never delete: the session is set read-only and every statement is a SELECT. Owner role (AFLDB_OWNER_DATABASE_URL from the
// workspace .env, never printed). Asserts afldb_dev. Prints one JSON line of counts:
//   tagged            nl_search_log rows with run_tag = afldb-issue388-p5 (all time, or since <iso> as taggedSince)
//   untaggedSince     rows at >= since with run_tag IS DISTINCT FROM afldb-issue388-p5, split into null and other-tag (a row our kit never writes:
//                     reported to the owner as a count and NEVER deleted)
//   healthSince       app_health_events rows at >= since (column `at`, migration 052): must be 0 new after a pass
//   totalLog, totalHealth   every row of both tables, any tag (the before/after cluster delta, R11-388-23: the delta must be 0)
//   gridAudience      the stored grid_solver.audience value, decoded the way fromStore does (R11-388-21 (c): a change stops the pass)
//   reconcile         with --ledger <dir>: the ledger's logging count against the database (see below)
// Reconciliation (R11-388-04; E1-early F-002 ruling): rows are written after the response, so run it with the servers idle. The database tagged count is
// compared with the ledger's NON-PREFETCH logging lines; a Next `_rsc` prefetch of a /search?q= link is its own ledger kind (`rsc-prefetch`), reported apart
// (rscPrefetch, rscPrefetchAnswered) and never counted as logging (it wrote no row on the E1-early evidence). Verdict `equal` demands exact equality;
// `ambiguous-unanswered` when some logging requests never got a response and the count lies between answered and total; `db-below` (missing header, stale
// tag) or `db-above` stop the next pass. On `db-above` the result carries possiblePrefetchWrites (the ledger's prefetch count) as context only, never as an excuse.
// Usage: node search-log-count.cjs <workspace-repo> [--since <iso>] [--ledger <telemetry-dir>] [--pass <id>]
//        node search-log-count.cjs --self-test        pure checks of the reconciliation (temp files only, no network, no database)
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { RUN_TAG, readEnv, summarise } = require('./lib-telemetry.cjs');

function reconcile(ledger, tagged) {
  const l = ledger.total;
  let verdict;
  if (tagged === l.logging && l.loggingUnanswered === 0) verdict = 'equal';
  else if (tagged < l.loggingAnswered) verdict = 'db-below';
  else if (tagged > l.logging) verdict = 'db-above';
  else if (tagged === l.logging) verdict = 'equal';
  else verdict = 'ambiguous-unanswered';
  const out = { ledgerLogging: l.logging, ledgerAnswered: l.loggingAnswered, ledgerUnanswered: l.loggingUnanswered, ledgerAutocomplete: l.autocomplete,
    rscPrefetch: l.rscPrefetch, rscPrefetchAnswered: l.rscPrefetchAnswered, rscPrefetchUnanswered: l.rscPrefetchUnanswered, db: tagged, verdict,
    stop: verdict === 'db-below' || verdict === 'db-above' };
  if (verdict === 'db-above') { out.dbExcess = tagged - l.logging; out.possiblePrefetchWrites = l.rscPrefetch; }
  return out;
}

if (process.argv[2] === '--self-test') {
  const assert = require('node:assert/strict');
  const os = require('node:os');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p5-count-selftest-'));
  try {
    const mk = (name, lines) => { const d = path.join(dir, name); fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'port-3891.ledger.jsonl'), lines.map((x) => JSON.stringify(x)).join('\n')); return d; };
    const res = (id, url, kind) => ({ ev: 'res', id, t: 1, wallAt: '2026-12-11T22:10:00.000Z', url, kind, pass: 'p' });
    const done = (id, status) => ({ ev: 'done', id, status });
    // the E1-early shape, reduced: 3 logging (all answered) and 3 prefetch (one answered, two aborted), one of them written by the OLD kind `logging`
    const ledger = mk('a', [res('1', '/search?q=ab', 'logging'), res('2', '/search?q=cd', 'logging'), res('3', '/search?q=ef&scope=afl', 'logging'),
      res('4', '/search?q=ab&scope=aflw&_rsc=1', 'logging'), res('5', '/search?q=ab&_rsc=2', 'rsc-prefetch'), res('6', '/search?q=cd&_rsc=3', 'rsc-prefetch'),
      done('1', 200), done('2', 200), done('3', 200), done('4', 0), done('5', 200), done('6', 0)]);
    const sum = summarise(ledger);
    assert.equal(sum.total.logging, 3); assert.equal(sum.total.rscPrefetch, 3); assert.equal(sum.total.rscPrefetchAnswered, 1); assert.equal(sum.total.rscPrefetchUnanswered, 2);
    // direction 1: the database equals the non-prefetch logging lines -> equal, although the ledger holds 6 lines that match isLoggingSearch
    const eq = reconcile(sum, 3);
    assert.equal(eq.verdict, 'equal'); assert.equal(eq.stop, false); assert.equal(eq.ledgerLogging, 3); assert.equal(eq.rscPrefetch, 3);
    // direction 2: below the logging lines -> db-below, stop; above -> db-above, stop, with the prefetch count as context only
    const below = reconcile(sum, 2); assert.equal(below.verdict, 'db-below'); assert.equal(below.stop, true);
    const above = reconcile(sum, 4); assert.equal(above.verdict, 'db-above'); assert.equal(above.stop, true); assert.equal(above.possiblePrefetchWrites, 3); assert.equal(above.dbExcess, 1);
    assert.equal(reconcile(sum, 6).verdict, 'db-above', 'counting the prefetch lines as logging would be above, never an excuse');
    assert.equal(eq.possiblePrefetchWrites, undefined);
    // unanswered NON-prefetch logging requests: between answered and total is ambiguous (not equal), the total is equal
    const amb = mk('b', [res('1', '/search?q=ab', 'logging'), res('2', '/search?q=cd', 'logging'), done('1', 200), done('2', 0)]);
    assert.equal(reconcile(summarise(amb), 1).verdict, 'ambiguous-unanswered'); assert.equal(reconcile(summarise(amb), 2).verdict, 'equal'); assert.equal(reconcile(summarise(amb), 0).verdict, 'db-below');
    // the window and pass filters apply to both kinds
    assert.equal(summarise(ledger, { since: '2026-12-11T22:11:00.000Z' }).total.rscPrefetch, 0);
    console.log('search-log-count self-test: reconcile equals the non-prefetch logging lines exactly (prefetch lines reported apart), db-below and db-above stop, db-above reports possible prefetch writes as context, an old ledger kind is reclassified');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  process.exit(0);
}

const argv = process.argv.slice(2);
const repo = argv[0];
const flag = (n) => { const i = argv.indexOf(n); return i > 0 ? argv[i + 1] : null; };
const SINCE = flag('--since');
const LEDGER = flag('--ledger');
const PASS = flag('--pass');
if (SINCE && Number.isNaN(Date.parse(SINCE))) throw new Error('refuse: --since is not a timestamp');
const postgres = createRequire(path.join(repo, 'package.json'))('postgres');

async function main() {
  const env = readEnv(path.join(repo, '.env'));
  const sql = postgres(env.AFLDB_OWNER_DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    await sql`SET default_transaction_read_only = on`;
    const [{ db }] = await sql`SELECT current_database() AS db`;
    if (db !== 'afldb_dev') throw new Error(`refuse: database is ${db}`);
    const [{ n: tagged }] = await sql`SELECT count(*)::int AS n FROM nl_search_log WHERE run_tag = ${RUN_TAG}`;
    const [{ n: totalLog }] = await sql`SELECT count(*)::int AS n FROM nl_search_log`;
    const [{ n: totalHealth }] = await sql`SELECT count(*)::int AS n FROM app_health_events`;
    const out = { at: new Date().toISOString(), db, tag: RUN_TAG, tagged, totalLog, totalHealth };
    if (SINCE) {
      const [{ n: taggedSince }] = await sql`SELECT count(*)::int AS n FROM nl_search_log WHERE run_tag = ${RUN_TAG} AND at >= ${SINCE}::timestamptz`;
      const [u] = await sql`SELECT count(*) FILTER (WHERE run_tag IS NULL)::int AS untagged_null,
                                   count(*) FILTER (WHERE run_tag IS NOT NULL)::int AS untagged_other_tag,
                                   count(*)::int AS untagged_total
                              FROM nl_search_log WHERE at >= ${SINCE}::timestamptz AND run_tag IS DISTINCT FROM ${RUN_TAG}`;
      const [{ n: healthSince }] = await sql`SELECT count(*)::int AS n FROM app_health_events WHERE at >= ${SINCE}::timestamptz`;
      out.since = SINCE; out.taggedSince = taggedSince;
      out.untaggedSince = { total: u.untagged_total, nullTag: u.untagged_null, otherTag: u.untagged_other_tag };
      out.healthSince = healthSince;
    }
    const [g] = await sql`SELECT value, updated_at FROM site_settings WHERE key = 'grid_solver.audience'`;
    let decoded = null;
    if (g) { decoded = g.value; if (typeof decoded === 'string') { try { decoded = JSON.parse(decoded); } catch { /* keep the raw string */ } } }
    out.gridAudience = { stored: g ? decoded : null, updatedAt: g ? g.updated_at : null, public: decoded === 'public' };
    if (LEDGER) out.reconcile = reconcile(summarise(LEDGER, { pass: PASS || undefined, since: SINCE || undefined }), SINCE ? out.taggedSince : tagged);
    console.log(JSON.stringify(out));
    if (out.reconcile && out.reconcile.stop) process.exitCode = 1;
  } finally {
    await sql.end({ timeout: 5 });
  }
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
