// Stream O (cycle 24 Dec 2026): ISSUE-419 rehearsal helper on the PRIVATE copy of the DEV backup only. It calls the same
// query-layer functions the /admin/player-links/discrepancies server actions call (acceptance and reopen run on the import
// role, in one transaction, with the ledger row), with a synthetic administrator created in the copy. It never runs against
// shared DEV: it refuses any database whose name is not afldb_v2_*_test on 127.0.0.1. Run from the checkout root as
// `node --import tsx --conditions=react-server .o419-accept.mts <mode> ...` inside `isolated-pg.ts run <copy> --`.
//   admin                         create (or reuse) the synthetic super_admin fixture row; prints its id
//   accept-dob <adminId> <n>      accept the n oldest open dob_conflict rows (evidence token read first)
//   accept-backlog <adminId> <n>  accept the n oldest open keyed unlinked_player_with_games rows
//   reopen <adminId> <type> <id>  reopen one acceptance (type dob_conflict | unlinked_player_with_games)
import postgres from 'postgres';
import {
  acceptBacklogDiscrepancy,
  acceptBirthDateDiscrepancy,
  readBirthDateEvidenceToken,
  reopenDiscrepancy,
} from '@/db/queries/player-discrepancies';

const owner = process.env.AFLDB_TEST_DATABASE_URL ?? '';
const u = new URL(owner);
const db = decodeURIComponent(u.pathname.slice(1));
if (process.env.AFLDB_V2_ISOLATED_PG !== '1' || u.hostname !== '127.0.0.1' || !/^afldb_v2_[a-z0-9_]+_test$/.test(db)) {
  console.error('refused: isolated afldb_v2_*_test target required');
  process.exit(2);
}
const sql = postgres(owner, { max: 1, onnotice: () => {} });
const REASON = 'Stream O c24 rehearsal on a private copy of the DEV backup: accepted to prove the writers honour it unchanged.';
const [mode, ...args] = process.argv.slice(2);
try {
  if (mode === 'admin') {
    const [row] = await sql<{ id: number }[]>`
      INSERT INTO auth_users (email, role) VALUES ('o419-rehearsal' || chr(64) || 'example.invalid', 'super_admin')
      ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role RETURNING id`;
    console.log(`ADMIN synthetic fixture id=${row.id}`);
  } else if (mode === 'accept-dob') {
    const adminUserId = Number(args[0]);
    const n = Number(args[1]);
    const rows = await sql<{ id: string }[]>`
      SELECT id::text FROM data_issues WHERE issue_type = 'dob_conflict' AND entity_type = 'player' AND resolved_at IS NULL
       ORDER BY id LIMIT ${n}`;
    console.log(`ACCEPT-DOB candidates ${rows.length}`);
    for (const r of rows) {
      const token = await readBirthDateEvidenceToken(sql, r.id);
      if (!token) { console.log(`ACCEPT-DOB issue ${r.id}: no evidence token (no recorded assertion)`); continue; }
      const res = await acceptBirthDateDiscrepancy({ issueId: r.id, evidenceToken: token, reason: REASON, adminUserId });
      console.log(`ACCEPT-DOB issue ${r.id}: ${JSON.stringify(res)}`);
    }
  } else if (mode === 'accept-backlog') {
    const adminUserId = Number(args[0]);
    const n = Number(args[1]);
    const rows = await sql<{ id: string; games: number | null }[]>`
      SELECT id::text, (details ->> 'reported_games')::int AS games FROM data_issues
       WHERE issue_type = 'unlinked_player_with_games' AND resolved_at IS NULL AND issue_key IS NOT NULL ORDER BY id LIMIT ${n}`;
    console.log(`ACCEPT-BACKLOG candidates ${rows.length}`);
    for (const r of rows) {
      const res = await acceptBacklogDiscrepancy({ issueId: r.id, expectedReportedGames: r.games ?? -1, reason: REASON, adminUserId });
      console.log(`ACCEPT-BACKLOG issue ${r.id}: ${JSON.stringify(res)}`);
    }
  } else if (mode === 'reopen') {
    const [adminId, issueType, issueId] = args;
    const res = await reopenDiscrepancy({
      issueType: issueType as 'dob_conflict' | 'unlinked_player_with_games', issueId,
      reason: 'Stream O c24 rehearsal: reopened to prove the audited reopen on DEV-shaped data.', adminUserId: Number(adminId),
    });
    console.log(`REOPEN ${issueType} ${issueId}: ${JSON.stringify(res)}`);
  } else {
    console.error(`unknown mode ${mode}`);
    process.exitCode = 2;
  }
} finally {
  await sql.end({ timeout: 5 });
}
