'use strict';
// ISSUE-388 P5 exit: read-only auth_audit_log lifecycle rows for admin id 21 since 2026-12-11T18:00Z, plus every
// active session on afldb_dev (counts by role only). Keys and numbers only; never addresses, reasons, secrets or DSNs.
const path = require('node:path');
const { createRequire } = require('node:module');
const { readEnv } = require('./lib-telemetry.cjs');
const repo = process.argv[2];
const postgres = createRequire(path.join(repo, 'package.json'))('postgres');
(async () => {
  const env = readEnv(path.join(repo, '.env'));
  const sql = postgres(env.AFLDB_AUTH_DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    await sql`SET default_transaction_read_only = on`;
    const [{ db }] = await sql`SELECT current_database() AS db`;
    if (db !== 'afldb_dev') throw new Error(`refuse: database is ${db}`);
    const rows = await sql`
      SELECT id::text, at AS created_at, actor_user_id, action, detail AS details
        FROM auth_audit_log
       WHERE action IN ('admin.deactivated', 'admin.reactivated') AND at > '2026-12-11T18:00:00Z'
       ORDER BY id`;
    const out = rows.map((r) => {
      const d = r.details && typeof r.details === 'object' ? r.details : (r.details ? JSON.parse(r.details) : {});
      const nums = {}; for (const [k, v] of Object.entries(d)) if (typeof v === 'number') nums[k] = v;
      return { id: r.id, at: r.created_at, actorUserId: r.actor_user_id, action: r.action, detailKeys: Object.keys(d), detailNumbers: nums };
    });
    const active = await sql`
      SELECT u.role, (u.disabled_at IS NOT NULL) AS disabled, count(*)::int AS n
        FROM auth_sessions s JOIN auth_users u ON u.id = s.user_id
       WHERE s.revoked_at IS NULL AND s.expires_at > now()
       GROUP BY 1, 2 ORDER BY 1, 2`;
    const byUser = await sql`
      SELECT s.user_id, count(*)::int AS n FROM auth_sessions s
       WHERE s.revoked_at IS NULL AND s.expires_at > now() GROUP BY 1 ORDER BY 1`;
    console.log(JSON.stringify({ at: new Date().toISOString(), database: db, lifecycleRows: out, activeSessionsByRole: active, activeSessionsByUserId: byUser }, null, 2));
  } finally { await sql.end({ timeout: 5 }); }
})().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
