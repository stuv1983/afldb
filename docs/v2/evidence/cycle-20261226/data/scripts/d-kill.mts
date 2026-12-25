// Stream data (c1226): writers and the replay CLI killed (SIGKILL) in the middle of their transaction, then run again. Under `isolated-pg run <copy>`.
//   d-kill.mts <superuser pw file> <club list label>
// Prepared state: acceptances of both kinds through the real mutation functions; then, for each case, the writers' issue rows are deleted (as a rebuild
// leaves them: INJECT) so that the run has work to do. The kill comes while the process's own database session waits for a table lock this script holds.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import postgres from 'postgres';

const [pw, label] = process.argv.slice(2); const PY = process.env.AFLDB_PYTHON!;
const q = await import(`${process.cwd()}/src/db/queries/player-discrepancies.ts`);
const u = new URL(process.env.AFLDB_OWNER_DATABASE_URL!); const db = u.pathname.slice(1);
if (!/^afldb_v2_c1226d[a-z0-9]*_test$/.test(db) || u.port !== '55920') throw new Error(`refusing: ${db}`);
const sql = postgres(u.href, { max: 2, onnotice: () => {} });
const sup = postgres({ host: '127.0.0.1', port: 55920, database: db, username: 'afldb_v2_super', password: readFileSync(pw, 'utf8').trim(), max: 2, onnotice: () => {} });
let pass = 0; let fail = 0; const check = (l: string, ok: boolean, n = '') => { ok ? pass++ : fail++; console.log(`  ${ok ? 'PASS' : 'FAIL'} ${l}${n ? ` | ${n}` : ''}`); };
const [who] = await sql`INSERT INTO auth_users (email, role) VALUES ('c1226d-kill@example.invalid', 'super_admin') RETURNING id`;
const reason = 'Synthetic acceptance before the interrupted runs.';
const bl = await sql`SELECT id::text AS id, (details ->> 'reported_games')::int AS games FROM data_issues WHERE issue_type = 'unlinked_player_with_games' AND resolved_at IS NULL ORDER BY issue_key LIMIT 3`;
for (const b of bl) await q.acceptBacklogDiscrepancy({ issueId: b.id, expectedReportedGames: b.games, reason, adminUserId: who.id });
const [dob] = await sql`SELECT id::text AS id FROM data_issues WHERE issue_type = 'dob_conflict' AND resolved_at IS NULL ORDER BY id LIMIT 1`;
await q.acceptBirthDateDiscrepancy({ issueId: dob.id, evidenceToken: await q.readBirthDateEvidenceToken(sql, dob.id), reason, adminUserId: who.id });
const st = async () => (await sql`SELECT (SELECT count(*)::int FROM data_issue_adjudications) AS ledger, (SELECT count(*)::int FROM data_edits) AS edits, (SELECT count(*)::int FROM auth_audit_log) AS activity,
   (SELECT count(*)::int FROM data_issues WHERE resolution LIKE 'accepted: %') AS accepted,
   (SELECT count(*)::int FROM data_issues WHERE issue_type = 'dob_conflict' AND resolved_at IS NULL) AS "openDob", (SELECT count(*)::int FROM data_issues WHERE issue_type = 'unlinked_player_with_games' AND resolved_at IS NULL) AS "openBacklog",
   (SELECT count(*)::int FROM players WHERE dob_disputed) AS disputed, (SELECT md5(string_agg(t::text, '|' ORDER BY id)) FROM data_issues t) AS issues, (SELECT md5(string_agg(id || coalesce(dob::text, '-') || dob_disputed, '|' ORDER BY id)) FROM players) AS players`)[0];
const running = async () => (await sql`SELECT count(*)::int AS n FROM import_batches WHERE status = 'running'`)[0].n;
const brief = (s: postgres.Row) => JSON.stringify({ ...s, issues: s.issues.slice(0, 6), players: s.players.slice(0, 6) });
const run = (cmd: string, args: string[]) => { const c = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] }); let out = ''; c.stdout.on('data', (x) => { out += x; }); c.stderr.on('data', (x) => { out += x; });
  return { c, done: new Promise<{ rc: number | null; sig: string | null; out: string }>((r) => c.on('close', (rc, sig) => r({ rc, sig, out }))) }; };
async function killed(name: string, table: string, cmd: string, args: string[]) {
  const s0 = await st(); const r0 = await running();
  let rel!: () => void; const gate = new Promise<void>((r) => { rel = r; }); let up!: () => void; const ready = new Promise<void>((r) => { up = r; });
  const hold = sup.begin(async (t) => { await t.unsafe(`LOCK TABLE ${table} IN SHARE MODE`); up(); await gate; }); await ready;
  const p = run(cmd, args); let w: postgres.Row | undefined; let ended = false; void p.done.then(() => { ended = true; });
  for (let i = 0; i < 3000 && !w && !ended; i += 1) { [w] = await sup`SELECT a.pid, a.usename, a.xact_start IS NOT NULL AS intx, left(regexp_replace(a.query, '\\s+', ' ', 'g'), 50) AS q FROM pg_locks l JOIN pg_stat_activity a USING (pid) WHERE NOT l.granted AND l.relation = ${table}::regclass`; if (!w) await new Promise((r) => setTimeout(r, 50)); }
  if (w) p.c.kill('SIGKILL'); rel(); await hold; const end = await p.done;
  for (let i = 0; i < 200 && w; i += 1) { const [g] = await sup`SELECT count(*)::int AS n FROM pg_stat_activity WHERE pid = ${w.pid}`; if (!g.n) break; await new Promise((r) => setTimeout(r, 100)); }
  const s1 = await st(); check(`INJECT ${name}: killed while ${w ? `${w.usename} waited in "${w.q}"` : `NOT WAITING (rc ${end.rc})`}; signal ${end.sig}; database state unchanged`, Boolean(w) && end.sig === 'SIGKILL' && JSON.stringify(s0) === JSON.stringify(s1), brief(s1));
  console.log(`  import_batches rows left 'running' by the kill: ${await running() - r0}`);
}
const again = async (name: string, cmd: string, args: string[], ok: (s: postgres.Row) => boolean) => { const r = await run(cmd, args).done; const s = await st();
  const line = r.out.split('\n').filter((l) => /filed|backlog issues|applied|rror/.test(l)).slice(-2).map((l) => l.trim().slice(0, 140)).join('; '); check(`EXEC ${name}: run again, rc ${r.rc}`, r.rc === 0 && ok(s), `${line} ${brief(s)}`); return s; };
const DOB: [string, string[]] = [PY, ['tools/migration/enrich_birth_dates_afltables.py', '--label', label]];
const DG: [string, string[]] = [PY, ['tools/rebuild/draftguru/import_draftguru.py', '--label', 'annual-html-20260826']];
const RP: [string, string[]] = [process.execPath, ['--import', 'tsx', 'tools/migration/replay_data_issue_adjudications.ts', '--apply', '--expect-database', db]];
const live = await st(); console.log('live', brief(live));
await sql`DELETE FROM data_issues WHERE issue_type IN ('dob_conflict', 'unlinked_player_with_games')`; await sql`UPDATE players SET dob_disputed = false WHERE dob_disputed`;
console.log('INJECT issue rows deleted, as a rebuild leaves them'); const total = (await st()).ledger;
await killed('birth-date stage', 'data_issues', ...DOB); await again('birth-date stage', ...DOB, (s) => s.openDob === live.openDob + 1 && s.accepted === 0 && s.disputed === s.openDob);
await killed('DraftGuru importer', 'data_issues', ...DG); await again('DraftGuru importer', ...DG, (s) => s.openBacklog === live.openBacklog + 3 && s.accepted === 0);
await killed('replay CLI --apply', 'players', ...RP);
const done = await again('replay CLI --apply', ...RP, (s) => s.accepted === 4 && s.openDob === live.openDob && s.openBacklog === live.openBacklog && s.ledger === total && s.edits === live.edits && s.activity === live.activity);
const twice = await again('replay CLI --apply a second time changes nothing', ...RP, (s) => JSON.stringify(s) === JSON.stringify(done)); void twice;
await again('birth-date stage after the replay files nothing', ...DOB, (s) => s.openDob === live.openDob); await again('DraftGuru importer after the replay files nothing', ...DG, (s) => s.openBacklog === live.openBacklog);
console.log(`D-KILL checks passed=${pass} failed=${fail}`); await sql.end(); await sup.end(); process.exit(fail ? 1 : 0);
