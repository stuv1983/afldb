-- Stream Q: read-only census of human discrepancy decisions (AFLDB-ISSUE-419/421) on one database. Every statement is a
-- SELECT inside a READ ONLY transaction rolled back at the end.
BEGIN READ ONLY;
SELECT 'db', current_database(), current_setting('transaction_read_only');
-- 1. data_issues of the ledger types (and dob_internal_conflict, Q5) by state.
SELECT 'issues', issue_type, CASE WHEN resolved_at IS NULL THEN 'open' ELSE 'resolved' END AS state, count(*)
  FROM data_issues WHERE issue_type IN ('unlinked_player_with_games','dob_conflict','dob_internal_conflict')
 GROUP BY 2, 3 ORDER BY 2, 3;
-- 2. resolved rows by resolution class (writer / link / acceptance / other human / blank).
SELECT 'resolution-class', issue_type,
       CASE WHEN resolution IS NULL OR btrim(resolution) = '' THEN 'blank'
            WHEN resolution IN ('no longer reported as having played a senior game','no longer carried by the DraftGuru source','superseded by keyed tracking (AFLDB-ISSUE-416)') THEN 'writer-fixed'
            WHEN starts_with(resolution, 'linked to player ') THEN 'writer-link'
            WHEN starts_with(resolution, 'accepted: ') THEN 'acceptance'
            ELSE 'other-human' END AS cls,
       count(*),
       count(*) FILTER (WHERE details ? 'acceptance') AS with_acceptance_details,
       count(*) FILTER (WHERE (details -> 'acceptance' ->> 'adjudication_id') IS NOT NULL) AS with_ledger_link,
       count(*) FILTER (WHERE coalesce(details ? 'reopened', false)) AS reopened
  FROM data_issues WHERE resolved_at IS NOT NULL AND issue_type IN ('unlinked_player_with_games','dob_conflict','dob_internal_conflict')
 GROUP BY 2, 3 ORDER BY 2, 3;
-- 3. Any data_issues row (any type) carrying an AFLDB-ISSUE-419 acceptance (round-1 page, version 1) or a reopen marker.
SELECT 'acceptance-details-any-type', issue_type, count(*) FROM data_issues
 WHERE details ? 'acceptance' OR details ? 'reopened' OR details ? 'reopened_from' GROUP BY 2 ORDER BY 2;
-- 4. UNLEDGERED_RESOLUTIONS_SQL (src/lib/data-issue-adjudication.ts, review RP MED-3; what --phase pre-cutover lists).
SELECT 'unledgered-count', count(*) FROM (
  SELECT d.issue_type AS "issueType", d.id::text AS "issueId",
         coalesce(d.issue_key, d.entity_type || ' ' || d.entity_id::text) AS subject,
         left(coalesce(d.resolution, ''), 60) AS "resolutionStart"
    FROM data_issues d
   WHERE d.resolved_at IS NOT NULL
     AND d.issue_type IN ('unlinked_player_with_games', 'dob_conflict')
     AND NOT coalesce(d.details ? 'reopened', false)
     AND (d.details -> 'acceptance' ->> 'adjudication_id') IS NULL
     AND (d.issue_type = 'dob_conflict'
          OR (d.resolution IS NOT NULL AND btrim(d.resolution) <> ''
              AND NOT starts_with(d.resolution, 'linked to player ')
              AND d.resolution NOT IN ('no longer reported as having played a senior game', 'no longer carried by the DraftGuru source', 'superseded by keyed tracking (AFLDB-ISSUE-416)')))) u;
-- 5. players.dob_disputed and the D5 invariant (flag = has an open dob_conflict/dob_internal_conflict issue).
SELECT 'dob_disputed', count(*) FILTER (WHERE dob_disputed) AS disputed_true, count(*) AS players FROM players;
SELECT 'd5-mismatch', count(*) FROM players p
 WHERE p.dob_disputed IS DISTINCT FROM EXISTS (SELECT 1 FROM data_issues d WHERE d.entity_type='player' AND d.entity_id=p.id
                                              AND d.issue_type IN ('dob_conflict','dob_internal_conflict') AND d.resolved_at IS NULL);
-- 6. Audit trails of the round-1 page: data_edits field groups and auth_audit_log actions of the workflow.
SELECT 'data_edits-419', field_group, count(*) FROM data_edits WHERE field_group IN ('dob_conflict_accepted','dob_conflict_reopened') GROUP BY 2 ORDER BY 2;
SELECT 'auth_audit-419', action, count(*) FROM auth_audit_log WHERE action IN ('data_issue.accepted','data_issue.reopened') GROUP BY 2 ORDER BY 2;
-- 7. Other human decision ledgers that already survive promotion (context only).
SELECT 'player_link_resolutions', count(*) FROM player_link_resolutions;
ROLLBACK;
