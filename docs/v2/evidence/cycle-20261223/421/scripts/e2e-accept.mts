// Stream P (ISSUE-421 E2E): record acceptances and one audited reopen through the REAL mutation functions on an
// isolated disposable "live" database, with a synthetic administrator. Run under `isolated-pg.ts run <db>`, cwd the
// checkout, with `node --conditions=react-server --import tsx`. Prints one JSON summary line. No DSN is printed.
import postgres from 'postgres';

const SRC = '/mnt/ssd/afldb-cycle-20261223/P/src';
const q = await import(`${SRC}/src/db/queries/player-discrepancies.ts`);

const owner = postgres(process.env.AFLDB_OWNER_DATABASE_URL!, { max: 1, onnotice: () => {} });
const [{ db }] = await owner<{ db: string }[]>`SELECT current_database() AS db`;
if (!/^afldb_v2_p421[a-z0-9]*_test$/.test(db)) throw new Error(`refusing: ${db} is not a P421 disposable database`);

const [admin] = await owner<{ id: number }[]>`
  INSERT INTO auth_users (email, role) VALUES ('p421-e2e-admin@example.invalid', 'super_admin')
  ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role RETURNING id`;
const reason = (n: string) => `ISSUE-421 E2E synthetic acceptance ${n}: reviewed against the club history.`;

const backlog = await owner<{ id: string; games: number; key: string }[]>`
  SELECT d.id::text AS id, (d.details ->> 'reported_games')::int AS games, d.issue_key AS key
    FROM data_issues d
    JOIN draft_persons p ON 'draftguru-person:' || p.player_url = d.issue_key
                        AND p.source_id = (SELECT id FROM sources WHERE key = 'draftguru')
   WHERE d.issue_type = 'unlinked_player_with_games' AND d.resolved_at IS NULL
     AND p.player_id IS NULL AND p.is_matching_backlog AND p.reported_games = (d.details ->> 'reported_games')::int
   ORDER BY d.issue_key LIMIT 5`;
const dob = await owner<{ id: string; pid: number }[]>`
  SELECT d.id::text AS id, d.entity_id::int AS pid FROM data_issues d
   WHERE d.issue_type = 'dob_conflict' AND d.resolved_at IS NULL AND d.entity_type = 'player'
     AND jsonb_typeof(d.details -> 'disputed_by') = 'object' AND d.details -> 'disputed_by' <> '{}'::jsonb
     AND (SELECT count(*) FROM external_identities e JOIN sources s ON s.id = e.source_id
           WHERE e.player_id = d.entity_id AND s.key = 'afltables' AND e.match_method = 'afltables_profile_url'
             AND e.status IN ('unique', 'resolved')) = 1
   ORDER BY d.id LIMIT 3`;
const dobNoIdentity = await owner<{ n: number }[]>`
  SELECT count(*)::int AS n FROM data_issues d
   WHERE d.issue_type = 'dob_conflict' AND d.resolved_at IS NULL AND d.entity_type = 'player'
     AND (SELECT count(*) FROM external_identities e JOIN sources s ON s.id = e.source_id
           WHERE e.player_id = d.entity_id AND s.key = 'afltables' AND e.match_method = 'afltables_profile_url'
             AND e.status IN ('unique', 'resolved')) <> 1`;

const results: unknown[] = [];
for (const [i, b] of backlog.entries()) {
  results.push({ kind: 'backlog', issueId: b.id, key: b.key,
    result: await q.acceptBacklogDiscrepancy({ issueId: b.id, expectedReportedGames: b.games, reason: reason(`B${i}`), adminUserId: admin.id }) });
}
for (const [i, d] of dob.entries()) {
  const token = await q.readBirthDateEvidenceToken(owner, d.id);
  results.push({ kind: 'dob', issueId: d.id, playerId: d.pid,
    result: await q.acceptBirthDateDiscrepancy({ issueId: d.id, evidenceToken: token, reason: reason(`D${i}`), adminUserId: admin.id }) });
}
// The audited reversal: the LAST backlog acceptance is reopened (it must stay open after the promotion).
const last = backlog.at(-1)!;
const reopened = await q.reopenDiscrepancy({ issueType: 'unlinked_player_with_games', issueId: last.id,
  reason: 'ISSUE-421 E2E synthetic reopen: the club history needs a second look.', adminUserId: admin.id });
console.log(JSON.stringify({ db, adminId: admin.id, accepted: results, reopened, openDobWithoutSingleIdentity: dobNoIdentity[0].n }));
await owner.end({ timeout: 5 });
process.exit(0);
