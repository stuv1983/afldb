// deploy | read-only nl_search_log and health event totals
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// Shared-fixes run (adapted from the ISSUE-388 P6 search-log-count.cjs, without the ledger reconcile): COUNT ONLY, never delete. The session is set read-only
// and every statement is a SELECT, run as the owner role from the workspace .env (never printed). Asserts the database name is afldb_dev.
// Prints one JSON line: totalLog (nl_search_log), totalHealth (app_health_events), and, with --since <iso>, rows at >= since in both tables, split by run_tag
// for nl_search_log (this run's tag, null, another tag) and by event type for app_health_events.
// Usage: node search-log-count.cjs <workspace-repo> [--since <iso>]
const path = require('node:path');
const { createRequire } = require('node:module');
const { RUN_TAG, readEnv } = require('./lib-telemetry.cjs');

const argv = process.argv.slice(2);
const repo = argv[0];
const flag = (n) => { const i = argv.indexOf(n); return i > 0 ? argv[i + 1] : null; };
const SINCE = flag('--since');
if (SINCE && Number.isNaN(Date.parse(SINCE))) throw new Error('refuse: --since is not a timestamp');
const postgres = createRequire(path.join(repo, 'package.json'))('postgres');

async function main() {
  const env = readEnv(path.join(repo, '.env'));
  const sql = postgres(env.AFLDB_OWNER_DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    await sql`SET default_transaction_read_only = on`;
    const [{ db }] = await sql`SELECT current_database() AS db`;
    if (db !== 'afldb_dev') throw new Error(`refuse: database is ${db}`);
    const [{ n: totalLog }] = await sql`SELECT count(*)::int AS n FROM nl_search_log`;
    const [{ n: totalHealth }] = await sql`SELECT count(*)::int AS n FROM app_health_events`;
    const [{ n: maxLog }] = await sql`SELECT coalesce(max(id), 0)::int AS n FROM nl_search_log`;
    const out = { at: new Date().toISOString(), db, tag: RUN_TAG, totalLog, totalHealth, maxLogId: maxLog };
    if (SINCE) {
      const [u] = await sql`SELECT count(*)::int AS total,
                                   count(*) FILTER (WHERE run_tag = ${RUN_TAG})::int AS this_tag,
                                   count(*) FILTER (WHERE run_tag IS NULL)::int AS null_tag,
                                   count(*) FILTER (WHERE run_tag IS NOT NULL AND run_tag <> ${RUN_TAG})::int AS other_tag
                              FROM nl_search_log WHERE at >= ${SINCE}::timestamptz`;
      const health = await sql`SELECT event_type, count(*)::int AS n FROM app_health_events WHERE at >= ${SINCE}::timestamptz GROUP BY event_type ORDER BY event_type`;
      out.since = SINCE; out.logSince = { total: u.total, thisTag: u.this_tag, nullTag: u.null_tag, otherTag: u.other_tag };
      out.healthSince = health;
    }
    console.log(JSON.stringify(out));
  } finally {
    await sql.end({ timeout: 5 });
  }
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
