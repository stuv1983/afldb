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
// Reconciliation (R11-388-04): rows are written after the response, so run it with the servers idle. verdict `equal` when the tagged count equals
// the ledger; `ambiguous-unanswered` when some logged requests never got a response and the count lies between answered and total; `db-below`
// (missing header, stale tag) or `db-above` stop the next pass.
// Usage: node search-log-count.cjs <workspace-repo> [--since <iso>] [--ledger <telemetry-dir>] [--pass <id>]
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { RUN_TAG, readEnv, summarise } = require('./lib-telemetry.cjs');

const argv = process.argv.slice(2);
const repo = argv[0];
const flag = (n) => { const i = argv.indexOf(n); return i > 0 ? argv[i + 1] : null; };
const SINCE = flag('--since');
const LEDGER = flag('--ledger');
const PASS = flag('--pass');
if (SINCE && Number.isNaN(Date.parse(SINCE))) throw new Error('refuse: --since is not a timestamp');
const postgres = createRequire(path.join(repo, 'package.json'))('postgres');

function reconcile(ledger, tagged) {
  const l = ledger.total;
  let verdict;
  if (tagged === l.logging && l.loggingUnanswered === 0) verdict = 'equal';
  else if (tagged < l.loggingAnswered) verdict = 'db-below';
  else if (tagged > l.logging) verdict = 'db-above';
  else if (tagged === l.logging) verdict = 'equal';
  else verdict = 'ambiguous-unanswered';
  return { ledgerLogging: l.logging, ledgerAnswered: l.loggingAnswered, ledgerUnanswered: l.loggingUnanswered, ledgerAutocomplete: l.autocomplete, db: tagged, verdict,
    stop: verdict === 'db-below' || verdict === 'db-above' };
}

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
