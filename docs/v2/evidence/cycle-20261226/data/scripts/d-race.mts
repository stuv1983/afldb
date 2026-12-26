// Stream data (c1226): a REAL importer process against an administrator's decision that commits while the importer runs. Two real sessions: the decision is
// the real mutation function in its own import-role transaction, held open before COMMIT; the importer is the real CLI as its own process, observed waiting
// in pg_stat_activity. Run under `isolated-pg.ts run <disposable copy>`, cwd the checkout, `node --conditions=react-server --import tsx`.
//   d-race.mts dob <club list label>      the birth-date stage       (enrich_birth_dates_afltables.py)
//   d-race.mts backlog <dg args...>       the DraftGuru importer      (import_draftguru.py, full reload)
//   d-race.mts sync                       import_draftguru.sync_backlog_issues alone: what the --link-only path runs when no person's link changed
import { spawn } from 'node:child_process';
import postgres from 'postgres';

const [kind, ...rest] = process.argv.slice(2);
const q = await import(`${process.cwd()}/src/db/queries/player-discrepancies.ts`);
const owner = postgres(process.env.AFLDB_OWNER_DATABASE_URL!, { max: 2, onnotice: () => {} });
const admin = postgres(process.env.AFLDB_IMPORT_DATABASE_URL!, { max: 1, onnotice: () => {} });
const [{ db }] = await owner`SELECT current_database() AS db`;
if (!/^afldb_v2_c1226d[a-z0-9]*_test$/.test(db)) throw new Error(`refusing: ${db}`);
const [who] = await owner`INSERT INTO auth_users (email, role) VALUES ('c1226d-race@example.invalid', 'super_admin')
  ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role RETURNING id`;
const reason = 'Synthetic concurrency check: decided while the importer was running.';
const type = kind === 'dob' ? 'dob_conflict' : 'unlinked_player_with_games';
const [issue] = kind === 'dob'
  ? await owner`SELECT id::text AS id, entity_id::int AS subject FROM data_issues WHERE issue_type = ${type} AND resolved_at IS NULL ORDER BY id LIMIT 1`
  : await owner`SELECT id::text AS id, issue_key AS subject, (details ->> 'reported_games')::int AS games FROM data_issues
                 WHERE issue_type = ${type} AND resolved_at IS NULL ORDER BY id LIMIT 1`;
let release!: () => void; let decided!: (r: unknown) => void;
const gate = new Promise<void>((r) => { release = r; }); const decision = new Promise((r) => { decided = r; });
const token = kind === 'dob' ? await q.readBirthDateEvidenceToken(owner, issue.id) : null;
const tx = admin.begin(async (t) => {
  decided(kind === 'dob'
    ? await q.acceptBirthDateDiscrepancyLocked(t, { issueId: issue.id, evidenceToken: token, reason, adminUserId: who.id })
    : await q.acceptBacklogDiscrepancyLocked(t, { issueId: issue.id, expectedReportedGames: issue.games, reason, adminUserId: who.id }));
  await gate;
});
const d = await decision as { ok: boolean };
const args = kind === 'dob' ? ['tools/migration/enrich_birth_dates_afltables.py', '--label', rest[0]] : ['tools/rebuild/draftguru/import_draftguru.py', ...rest];
const SYNC = `import os, sys; sys.path[:0] = ["tools/rebuild/draftguru", "tools/migration"]; import import_draftguru as m, psycopg
c = psycopg.connect(os.environ["AFLDB_IMPORT_DATABASE_URL"]); print("backlog issues:", m.sync_backlog_issues(c.cursor())); c.commit()`;
const child = spawn(process.env.AFLDB_PYTHON!, kind === 'sync' ? ['-c', SYNC] : args, { stdio: ['ignore', 'pipe', 'pipe'] });
let out = ''; child.stdout.on('data', (b) => { out += b; }); child.stderr.on('data', (b) => { out += b; });
const exit = new Promise<number | null>((r) => child.on('close', r));
let waiting: string | null = null; let ended = false; void exit.then(() => { ended = true; });
for (let i = 0; i < 2400 && !waiting && !ended; i += 1) {
  const [w] = await owner`SELECT a.usename || ' waits for a ' || l.locktype || ' lock' AS q FROM pg_locks l JOIN pg_stat_activity a USING (pid)
     WHERE NOT l.granted AND a.datname = current_database() LIMIT 1`;
  if (w) waiting = w.q; else await new Promise((r) => setTimeout(r, 50));
}
release(); await tx; const rc = await exit;
const rows = kind === 'dob'
  ? await owner`SELECT id::text AS id, resolved_at IS NULL AS open, left(resolution, 10) AS resolution FROM data_issues WHERE issue_type = ${type} AND entity_id = ${issue.subject} ORDER BY id`
  : await owner`SELECT id::text AS id, resolved_at IS NULL AS open, left(resolution, 10) AS resolution FROM data_issues WHERE issue_type = ${type} AND issue_key = ${issue.subject} ORDER BY id`;
console.log(JSON.stringify({ db, kind, decisionOk: d.ok, importerWaitedOn: waiting, importerExit: rc, rows,
  importer: out.split('\n').filter((l) => /filed|backlog issues|Error|REFUSED/i.test(l)).map((l) => l.trim().slice(0, 160)) }, null, 1));
const open = rows.filter((r) => r.open).length;
console.log(open === 0 && rc === 0 && waiting ? 'RACE-OK the accepted issue stayed accepted' : `RACE-DEFECT open rows after the acceptance: ${open}`);
await owner.end(); await admin.end(); process.exit(0);
