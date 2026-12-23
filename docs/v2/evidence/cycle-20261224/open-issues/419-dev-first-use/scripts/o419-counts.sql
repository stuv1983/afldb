-- Stream O (cycle 24 Dec 2026): ISSUE-419/421 counts, read-only (one READ ONLY transaction, rolled back). Used on the
-- private DEV-backup copy at every rehearsal step, and proposed as the owner's after-check on DEV (DEV-FIRST-USE-PACKET.md).
BEGIN READ ONLY;
SELECT 'database=' || current_database(), 'latest_migration=' || (SELECT max(name) FROM afldb_meta.schema_migrations);
SELECT 'data_issues ' || issue_type || ' open=' || count(*) FILTER (WHERE resolved_at IS NULL)
       || ' resolved_accepted=' || count(*) FILTER (WHERE resolved_at IS NOT NULL AND starts_with(resolution, 'accepted: '))
       || ' resolved_other=' || count(*) FILTER (WHERE resolved_at IS NOT NULL AND NOT coalesce(starts_with(resolution, 'accepted: '), false))
  FROM data_issues WHERE issue_type IN ('unlinked_player_with_games', 'dob_conflict', 'dob_internal_conflict')
 GROUP BY issue_type ORDER BY issue_type;
SELECT 'ledger ' || issue_type || ' ' || decision || '=' || count(*) FROM data_issue_adjudications
 GROUP BY issue_type, decision ORDER BY issue_type, decision;
SELECT 'ledger_rows_total=' || count(*) FROM data_issue_adjudications;
SELECT 'unledgered_resolutions=' || count(*)
  FROM data_issues d
 WHERE d.resolved_at IS NOT NULL
   AND d.issue_type IN ('unlinked_player_with_games', 'dob_conflict')
   AND NOT coalesce(d.details ? 'reopened', false)
   AND (d.details -> 'acceptance' ->> 'adjudication_id') IS NULL
   AND (d.issue_type = 'dob_conflict'
        OR (d.resolution IS NOT NULL AND btrim(d.resolution) <> ''
            AND NOT starts_with(d.resolution, 'linked to player ')
            AND d.resolution NOT IN ('no longer reported as having played a senior game',
                                     'no longer carried by the DraftGuru source',
                                     'superseded by keyed tracking (AFLDB-ISSUE-416)')));
SELECT 'players_dob_disputed=' || count(*) FROM players WHERE dob_disputed;
SELECT 'data_edits_dob_conflict_accepted=' || count(*) FROM data_edits WHERE field_group = 'dob_conflict_accepted';
SELECT 'draftguru_batches=' || count(*) || ' latest_id=' || coalesce(max(b.id)::text, '-')
  FROM import_batches b JOIN sources s ON s.id = b.source_id WHERE s.key = 'draftguru';
SELECT 'draftguru_backlog_people=' || count(*) FROM draft_persons p JOIN sources s ON s.id = p.source_id
 WHERE s.key = 'draftguru' AND p.is_matching_backlog;
ROLLBACK;
