// Stream P (ISSUE-421 E2E): read-only state of the discrepancy decisions on one isolated database. Run under
// `isolated-pg.ts run <db>`. Prints one JSON document. Every subject is located by STABLE identity (issue_key, or the
// AFL Tables profile / manual token), never by an id of this database, so two databases are directly comparable.
import postgres from 'postgres';

const sql = postgres(process.env.AFLDB_OWNER_DATABASE_URL!, { max: 1, onnotice: () => {} });
await sql`SET default_transaction_read_only = on`;
const [{ db }] = await sql<{ db: string }[]>`SELECT current_database() AS db`;

const ledger = await sql<Record<string, unknown>[]>`
  SELECT id::text AS id, issue_type AS "issueType", subject_key AS "subjectKey", decision,
         supersedes_id::text AS "supersedesId", admin_user_id AS "adminUserId", md5(reason) AS "reasonMd5",
         evidence_fingerprint AS fp, evidence_fingerprint = md5(evidence::text) AS "fpOk", workflow
    FROM data_issue_adjudications ORDER BY id`;
const subjects = await sql<{ issueType: string; subjectKey: string }[]>`
  SELECT DISTINCT issue_type AS "issueType", subject_key AS "subjectKey" FROM data_issue_adjudications ORDER BY 1, 2`;
const state: Record<string, unknown> = {};
for (const s of subjects) {
  if (s.issueType === 'unlinked_player_with_games') {
    state[s.subjectKey] = await sql`
      SELECT resolved_at IS NULL AS open, resolution, details -> 'acceptance' ->> 'adjudication_id' AS "adjudicationId",
             details -> 'acceptance' ->> 'admin_user_id' AS "adminUserId", details ? 'reopened' AS reopened,
             details -> 'acceptance' ? 'replayed' AS replayed, details -> 'reported_games' AS games
        FROM data_issues WHERE issue_type = 'unlinked_player_with_games' AND issue_key = ${s.subjectKey} ORDER BY id`;
  } else {
    const ext = s.subjectKey.replace(/^afltables:/, '');
    const [p] = await sql<{ id: number; dob: string | null; disputed: boolean }[]>`
      SELECT p.id, p.dob::text AS dob, p.dob_disputed AS disputed FROM players p
        JOIN external_identities e ON e.player_id = p.id JOIN sources s ON s.id = e.source_id
       WHERE s.key = 'afltables' AND e.match_method = 'afltables_profile_url' AND e.external_id = ${ext}`;
    state[s.subjectKey] = p ? {
      dob: p.dob, disputed: p.disputed,
      rows: await sql`
        SELECT resolved_at IS NULL AS open, resolution, details -> 'acceptance' ->> 'adjudication_id' AS "adjudicationId",
               details -> 'acceptance' ->> 'admin_user_id' AS "adminUserId", details ? 'reopened' AS reopened,
               details -> 'acceptance' ? 'replayed' AS replayed, md5((details -> 'disputed_by')::text) AS "assertionsMd5"
          FROM data_issues WHERE entity_type = 'player' AND entity_id = ${p.id} AND issue_type = 'dob_conflict' ORDER BY id`,
    } : null;
  }
}
const [counts] = await sql`
  SELECT (SELECT count(*)::int FROM data_issue_adjudications) AS ledger,
         (SELECT count(*)::int FROM auth_audit_log) AS "authAuditLog",
         (SELECT count(*)::int FROM data_edits) AS "dataEdits",
         (SELECT count(*)::int FROM data_issues) AS "dataIssues",
         (SELECT count(*)::int FROM data_issues WHERE resolved_at IS NULL) AS "dataIssuesOpen",
         (SELECT count(*)::int FROM data_issues WHERE resolution LIKE 'accepted: %') AS "acceptedRows",
         (SELECT count(*)::int FROM (SELECT 1 FROM data_issues WHERE resolved_at IS NULL AND issue_key IS NOT NULL
             GROUP BY issue_type, issue_key HAVING count(*) > 1) x) AS "duplicateOpenKeys",
         (SELECT count(*)::int FROM (SELECT 1 FROM data_issues WHERE resolved_at IS NULL AND issue_type = 'dob_conflict'
             GROUP BY entity_id HAVING count(*) > 1) x) AS "duplicateOpenDob",
         (SELECT count(*)::int FROM players WHERE dob_disputed) AS "playersDisputed",
         (SELECT md5(coalesce(string_agg(t::text, '|' ORDER BY t.id), '')) FROM data_issues t) AS "dataIssuesMd5",
         (SELECT md5(coalesce(string_agg(t::text, '|' ORDER BY t.id), '')) FROM data_issue_adjudications t) AS "ledgerMd5"`;
console.log(JSON.stringify({ db, counts, ledger, state }));
await sql.end({ timeout: 5 });
