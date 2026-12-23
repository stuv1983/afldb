// Stream P (ISSUE-421 E2E, changed evidence): on a disposable pre-replay candidate copy, move the source evidence of
// the first accepted backlog subject (one more reported game, then the REAL backlog writer) and of the first accepted
// birth-date subject (its first assertion now asserts another date). Prints one JSON line.
import { readFileSync } from 'node:fs';

import postgres from 'postgres';

const sql = postgres(process.env.AFLDB_OWNER_DATABASE_URL!, { max: 1, onnotice: () => {} });
const [{ db }] = await sql<{ db: string }[]>`SELECT current_database() AS db`;
if (db !== 'afldb_v2_p421chg_test') throw new Error(`refusing: ${db}`);
const heads = await sql<{ issueType: string; subjectKey: string }[]>`
  SELECT DISTINCT ON (issue_type, subject_key) issue_type AS "issueType", subject_key AS "subjectKey", decision
    FROM data_issue_adjudications ORDER BY issue_type, subject_key, id DESC`;
const backlog = heads.find((h) => h.issueType === 'unlinked_player_with_games' && (h as unknown as { decision: string }).decision === 'accepted')!;
const dob = heads.find((h) => h.issueType === 'dob_conflict')!;
const url = backlog.subjectKey.slice('draftguru-person:'.length);
await sql`UPDATE draft_persons SET reported_games = reported_games + 1
           WHERE source_id = (SELECT id FROM sources WHERE key = 'draftguru') AND player_url = ${url}`;
await sql`SET statement_timeout = 0`;
const [writer] = await sql.unsafe(readFileSync('tools/rebuild/draftguru/backlog_issues.sql', 'utf8'));
const ext = dob.subjectKey.replace(/^afltables:/, '');
const [issue] = await sql<{ id: string; passKey: string }[]>`
  SELECT d.id::text AS id, (SELECT k FROM jsonb_object_keys(d.details -> 'disputed_by') k ORDER BY k LIMIT 1) AS "passKey"
    FROM data_issues d JOIN external_identities e ON e.player_id = d.entity_id JOIN sources s ON s.id = e.source_id
   WHERE s.key = 'afltables' AND e.match_method = 'afltables_profile_url' AND e.external_id = ${ext}
     AND d.issue_type = 'dob_conflict' AND d.resolved_at IS NULL`;
await sql`
  UPDATE data_issues
     SET details = jsonb_set(details, ARRAY['disputed_by', ${issue.passKey}, '0', 'asserted'],
                             to_jsonb(((details -> 'disputed_by' -> ${issue.passKey} -> 0 ->> 'asserted')::date + 1)::text))
   WHERE id = ${issue.id}::bigint`;
console.log(JSON.stringify({ db, backlogSubject: backlog.subjectKey, writer, dobSubject: dob.subjectKey, dobIssue: issue.id }));
await sql.end({ timeout: 5 });
