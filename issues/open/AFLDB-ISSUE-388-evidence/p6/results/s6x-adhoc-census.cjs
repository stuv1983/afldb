'use strict';
// s6x (brief 106): READ-ONLY census of afldb_dev for the measurement window: tagged rows, untagged census since a window start, health totals and
// the presence of health rows 63-68. Session is set read-only, every statement is a SELECT; the DSN is never printed.
// Usage: node s6x-census.cjs <workspace-repo> [--since <iso>]
const path = require('node:path');
const { createRequire } = require('node:module');
const K = process.env.AFLDB_KIT_DIR || '/mnt/ssd/afldb-i388-p6-kit';
const { readEnv, RUN_TAG } = require(path.join(K, 'lib-telemetry.cjs'));
const repo = process.argv[2];
const si = process.argv.indexOf('--since'); const since = si > 0 ? process.argv[si + 1] : null;
if (!repo) { console.error('usage: node s6x-census.cjs <repo> [--since iso]'); process.exit(2); }
if (since && Number.isNaN(Date.parse(since))) { console.error('bad --since'); process.exit(2); }
const postgres = createRequire(path.join(repo, 'package.json'))('postgres');
(async () => {
  const env = readEnv(path.join(repo, '.env'));
  const sql = postgres(env.AFLDB_OWNER_DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    await sql`SET default_transaction_read_only = on`;
    const [{ db }] = await sql`SELECT current_database() AS db`;
    if (db !== 'afldb_dev') throw new Error('refuse: database is ' + db);
    const [a] = await sql`SELECT count(*)::int AS tagged FROM nl_search_log WHERE run_tag = ${RUN_TAG}`;
    const [b] = await sql`SELECT count(*)::int AS total_log FROM nl_search_log`;
    const [h] = await sql`SELECT count(*)::int AS total_health, max(id)::int AS max_id FROM app_health_events`;
    const rows = await sql`SELECT id::int AS id, at, event_type, route FROM app_health_events WHERE id BETWEEN 63 AND 68 ORDER BY id`;
    const out = { at: new Date().toISOString(), db, tag: RUN_TAG, tagged: a.tagged, totalLog: b.total_log, totalHealth: h.total_health, healthMaxId: h.max_id,
      health63to68: { present: rows.length, ids: rows.map((r) => r.id), events: rows.map((r) => `${r.event_type} ${r.route}`).filter((v, i, arr) => arr.indexOf(v) === i) } };
    if (since) {
      const [t] = await sql`SELECT count(*)::int AS n FROM nl_search_log WHERE run_tag = ${RUN_TAG} AND at >= ${since}::timestamptz`;
      const [u] = await sql`SELECT count(*) FILTER (WHERE run_tag IS NULL)::int AS null_tag, count(*) FILTER (WHERE run_tag IS NOT NULL)::int AS other_tag, count(*)::int AS total
                            FROM nl_search_log WHERE at >= ${since}::timestamptz AND run_tag IS DISTINCT FROM ${RUN_TAG}`;
      const [hs] = await sql`SELECT count(*)::int AS n FROM app_health_events WHERE at >= ${since}::timestamptz`;
      out.since = since; out.taggedSince = t.n; out.untaggedSince = { total: u.total, nullTag: u.null_tag, otherTag: u.other_tag }; out.healthSince = hs.n;
    }
    console.log(JSON.stringify(out));
  } finally { await sql.end({ timeout: 5 }); }
})().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
