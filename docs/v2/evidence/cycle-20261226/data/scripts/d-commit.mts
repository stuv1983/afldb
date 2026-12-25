// Stream data (c1226): the connection dies while COMMIT is being answered: the decision IS stored and the client cannot know it. The wait is PostgreSQL's own:
// with a synchronous standby that does not exist, COMMIT makes the transaction durable locally and then waits; the session is terminated in that wait.
// Only the import role in this copy waits; every other session on this private cluster keeps synchronous_commit=local. Settings are put back at the end.
import { readFileSync } from 'node:fs';
import postgres from 'postgres';
const q = await import(`${process.cwd()}/src/db/queries/player-discrepancies.ts`);
const u = new URL(process.env.AFLDB_OWNER_DATABASE_URL!); const db = u.pathname.slice(1);
if (!/^afldb_v2_c1226d[a-z0-9]*_test$/.test(db) || u.port !== '55920') throw new Error(`refusing: ${db}`);
const sql = postgres(u.href, { max: 1, onnotice: () => {} });
const sup = postgres({ host: '127.0.0.1', port: 55920, database: db, username: 'afldb_v2_super', password: readFileSync(process.argv[2], 'utf8').trim(), max: 1, onnotice: () => {} });
const [who] = await sql`INSERT INTO auth_users (email, role) VALUES ('c1226d-commit@example.invalid', 'super_admin') RETURNING id`;
const [b] = await sql`SELECT id::text AS id, (details ->> 'reported_games')::int AS games FROM data_issues WHERE issue_type = 'unlinked_player_with_games' AND resolved_at IS NULL ORDER BY id LIMIT 1`;
await sup`CHECKPOINT`;   // the checkpointer applies synchronous_standby_names, so it must be idle
try {
  await sup.unsafe("ALTER SYSTEM SET synchronous_commit = 'local'"); await sup.unsafe("ALTER SYSTEM SET synchronous_standby_names = 'c1226d_absent'"); await sup`SELECT pg_reload_conf()`;
  await sup.unsafe(`ALTER ROLE afldb_import IN DATABASE ${db} SET synchronous_commit = 'on'`); await new Promise((r) => setTimeout(r, 500));
  const input = { issueId: b.id, expectedReportedGames: b.games, reason: 'Synthetic: the answer to COMMIT is lost.', adminUserId: who.id };
  const acting = q.acceptBacklogDiscrepancy(input); let w: postgres.Row | undefined;
  for (let i = 0; i < 200 && !w; i += 1) { [w] = await sup`SELECT pid FROM pg_stat_activity WHERE datname = ${db} AND usename = 'afldb_import' AND wait_event = 'SyncRep'`; if (!w) await new Promise((r) => setTimeout(r, 25)); }
  console.log('INJECT session in its COMMIT wait:', Boolean(w)); await sup`SELECT pg_terminate_backend(${w!.pid})`; const r = await acting;
  const [s] = await sql`SELECT resolved_at IS NOT NULL AS stored, (SELECT count(*)::int FROM data_issue_adjudications) AS ledger FROM data_issues WHERE id = ${b.id}::bigint`;
  console.log('told the administrator:', JSON.stringify(r)); console.log('stored state:', JSON.stringify(s));
  await sup.unsafe(`ALTER ROLE afldb_import IN DATABASE ${db} RESET synchronous_commit`); console.log('submitted again:', JSON.stringify(await q.acceptBacklogDiscrepancy(input)));
  const honest = s.stored && /not known whether/.test(r.error); console.log(honest ? 'COMMIT-OK the message is true' : 'COMMIT-DEFECT the message says it could not be recorded, and it is recorded');
} finally { await sup.unsafe('ALTER SYSTEM RESET synchronous_standby_names'); await sup.unsafe('ALTER SYSTEM RESET synchronous_commit'); await sup`SELECT pg_reload_conf()`; await sup.end(); await sql.end(); }
process.exit(0);
