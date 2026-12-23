// Stream Q: REAL role connections against one migrated Q disposable copy (run under `isolated-pg.ts run <db>`), proving
// migration 120's permission boundary by attempting each statement as afldb_app, afldb_auth and afldb_import. Every
// attempt runs inside a transaction that is always rolled back, so the copy is unchanged. One JSON line; no DSN printed.
import { createRequire } from 'node:module';
const SRC = process.env.Q_SRC ?? '/mnt/ssd/afldb-cycle-20261223b/Q/co';
const postgres = (await import(createRequire(`${SRC}/package.json`).resolve('postgres'))).default;

const roles = { afldb_app: process.env.DATABASE_URL, afldb_auth: process.env.AFLDB_AUTH_DATABASE_URL, afldb_import: process.env.AFLDB_IMPORT_DATABASE_URL };
const owner = postgres(process.env.AFLDB_OWNER_DATABASE_URL, { max: 1, onnotice: () => {} });
const [{ db }] = await owner`SELECT current_database() AS db`;
if (!/^afldb_v2_q(120|419)[a-z0-9_]*_test$/.test(db)) throw new Error(`refusing: ${db} is not a Q disposable copy`);
const [{ admin }] = await owner`SELECT min(id)::int AS admin FROM auth_users`;
const ins = `INSERT INTO data_issue_adjudications (issue_type, subject_key, decision, reason, evidence, evidence_fingerprint, admin_user_id, workflow)
             VALUES ('unlinked_player_with_games', 'draftguru-person:/players/q-roleprobe', 'accepted', 'Role probe reason (stream Q).',
                     '{"reported_games": 1}'::jsonb, md5('{"reported_games": 1}'::jsonb::text), ${admin ?? 'NULL'}, 'AFLDB-ISSUE-419')`;
const statements = {
  select: 'SELECT count(*) FROM data_issue_adjudications',
  insert: ins,
  update: "UPDATE data_issue_adjudications SET reason = 'rewritten by a probe'",
  delete: 'DELETE FROM data_issue_adjudications',
  truncate: 'TRUNCATE data_issue_adjudications',
  sequence: "SELECT nextval('data_issue_adjudications_id_seq')",
  resolveIssue: "UPDATE data_issues SET resolution = resolution WHERE false",
  writePlayerDob: 'UPDATE players SET dob = dob WHERE false',
};
class Rollback extends Error {}
const out = { db, results: {} };
for (const [role, url] of Object.entries(roles)) {
  const c = postgres(url, { max: 1, onnotice: () => {} });
  const [{ who }] = await c`SELECT current_user AS who`;
  out.results[role] = { connectedAs: who };
  for (const [name, text] of Object.entries(statements)) {
    try {
      await c.begin(async (tx) => { await tx.unsafe(text); throw new Rollback(); });
    } catch (e) {
      out.results[role][name] = e instanceof Rollback ? 'ALLOWED (rolled back)' : `refused ${e.code ?? ''} ${String(e.message).slice(0, 80)}`;
    }
  }
  await c.end({ timeout: 5 });
}
const [{ n }] = await owner`SELECT count(*)::int AS n FROM data_issue_adjudications`;
out.ledgerRowsAfter = n;
await owner.end({ timeout: 5 });
console.log(JSON.stringify(out));
