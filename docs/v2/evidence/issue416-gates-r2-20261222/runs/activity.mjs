// Read-only: what the sessions on this cluster are doing (DSN from the environment inside `isolated-pg run`).
import { createRequire } from 'node:module';
import { join } from 'node:path';
const postgres = createRequire(join(process.cwd(), 'package.json'))('postgres');
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL, { max: 1, onnotice: () => {} });
try {
  const rows = await sql`SELECT pid, datname, usename, state, wait_event_type, wait_event,
      now() - xact_start AS xact_age, now() - state_change AS state_age, left(regexp_replace(query, '\\s+', ' ', 'g'), 160) AS q,
      pg_blocking_pids(pid) AS blocked_by
    FROM pg_stat_activity WHERE pid <> pg_backend_pid() AND datname IS NOT NULL ORDER BY xact_start NULLS LAST`;
  for (const r of rows) console.log(JSON.stringify(r));
} finally {
  await sql.end({ timeout: 5 });
}
