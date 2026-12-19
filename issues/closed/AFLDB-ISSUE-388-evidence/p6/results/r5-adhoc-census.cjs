'use strict';
// R5 (brief 146): READ-ONLY census of afldb_dev: tagged rows, total log, total health, and the health row ids (baseline 70: ids 1-70; 63-68 owner kept rows).
// Adapted from s6x-adhoc-census.cjs. Session is read-only, every statement is a SELECT; the DSN is never printed.
// Usage: node r5-adhoc-census.cjs <workspace-repo>      (AFLDB_KIT_DIR optional)
const path = require('node:path');
const { createRequire } = require('node:module');
const K = process.env.AFLDB_KIT_DIR || '/mnt/ssd/afldb-i388-p6-kit';
const { readEnv, RUN_TAG } = require(path.join(K, 'lib-telemetry.cjs'));
const repo = process.argv[2];
if (!repo) { console.error('usage: node r5-adhoc-census.cjs <repo>'); process.exit(2); }
const postgres = createRequire(path.join(repo, 'package.json'))('postgres');
(async () => {
  const env = readEnv(path.join(repo, '.env'));
  const sql = postgres(env.AFLDB_OWNER_DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    await sql`SET default_transaction_read_only = on`;
    const [{ db }] = await sql`SELECT current_database() AS db`;
    if (db !== 'afldb_dev') throw new Error('refuse: database is ' + db);
    const [a] = await sql`SELECT count(*)::int AS tagged FROM nl_search_log WHERE run_tag = ${RUN_TAG}`;
    const [b] = await sql`SELECT count(*)::int AS total_log, count(*) FILTER (WHERE run_tag IS DISTINCT FROM ${RUN_TAG})::int AS untagged FROM nl_search_log`;
    const rows = await sql`SELECT id::int AS id FROM app_health_events ORDER BY id`;
    const ids = rows.map((r) => r.id);
    const idList = (() => { // compress to ranges
      const out = []; let s = null; let p = null;
      for (const i of ids) { if (s === null) { s = p = i; } else if (i === p + 1) { p = i; } else { out.push(s === p ? `${s}` : `${s}-${p}`); s = p = i; } }
      if (s !== null) out.push(s === p ? `${s}` : `${s}-${p}`);
      return out.join(',');
    })();
    console.log(JSON.stringify({ at: new Date().toISOString(), db, tag: RUN_TAG, tagged: a.tagged, totalLog: b.total_log, untagged: b.untagged, totalHealth: ids.length,
      healthIds: idList, health63to68: [63, 64, 65, 66, 67, 68].every((i) => ids.includes(i)) ? 'present' : 'MISSING' }));
  } finally { await sql.end({ timeout: 5 }); }
})().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
