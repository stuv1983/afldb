-- AFLDB-ISSUE-419 -- read-only pre-checks before an approved first run of the ISSUE-416 round 2 writers on a database
-- that has never run them (DEV, production): tools/rebuild/draftguru/backlog_issues.sql (via import_draftguru.py) and
-- tools/migration/enrich_birth_dates_afltables.py. Operator-run only; Claude never runs this against DEV or production.
--
--   PGOPTIONS='-c default_transaction_read_only=on' psql -X -v ON_ERROR_STOP=1 \
--     -f tools/rebuild/draftguru/issue419_discrepancy_prechecks.sql "$DSN_FROM_A_0600_FILE_OR_SERVICE"
--
-- Every statement is a SELECT inside one READ ONLY transaction that is rolled back; PGOPTIONS additionally makes the
-- session read-only server-side. Nothing here writes. Interpretation: OWNER-PRECHECKS.md of the ISSUE-419 return, and
-- the comment above each block. Block numbers are referenced by that procedure.

\set ON_ERROR_STOP on
BEGIN TRANSACTION READ ONLY;

-- [0] Where am I. Expected: the intended database, transaction_read_only = on, latest migration 119 (the CAND-M
-- ledger; ISSUE-419 adds no migration).
SELECT current_database() AS database, current_user AS role,
       current_setting('transaction_read_only') AS transaction_read_only,
       (SELECT max(name) FROM afldb_meta.schema_migrations) AS latest_migration;

-- [1] F-005 (ISSUE-416 follow-up). Open unlinked_player_with_games rows with NO issue_key, written by the retired
-- import_draft.py. The first backlog-writer run resolves every one as "superseded by keyed tracking
-- (AFLDB-ISSUE-416)" and, for each person still in the backlog, opens a keyed issue instead. Expected on a
-- legacy-descended database: some; on a canonical rebuild: 0. Nothing is lost (resolved, never deleted), but any
-- human note in those rows' resolution would be replaced: block [2] shows whether any carries one.
SELECT count(*) AS f005_open_unkeyed_backlog_issues
  FROM data_issues
 WHERE issue_type = 'unlinked_player_with_games' AND resolved_at IS NULL AND issue_key IS NULL;

-- [2] F-005 detail: the unkeyed open rows, oldest first (bounded). Review before the run; a row whose description or
-- details record a human decision should be copied into the run record first.
SELECT id, entity_type, entity_id, left(description, 160) AS description, detected_at
  FROM data_issues
 WHERE issue_type = 'unlinked_player_with_games' AND resolved_at IS NULL AND issue_key IS NULL
 ORDER BY detected_at, id
 LIMIT 50;

-- [3] R-04 (ISSUE-416 review). Resolved dob_conflict rows: their assertions are adjudicated for the pass key that
-- recorded them. The canonical stage files under its OWN key (afltables_club_list), so a disagreement a person
-- already adjudicated under the legacy club_list key (or a legacy-shape row) is filed ONCE more under the new key on
-- the first run, and must be re-accepted (now possible in /admin/player-links/discrepancies, no SQL).
SELECT count(*) AS r04_resolved_dob_conflict_rows,
       count(DISTINCT entity_id) AS players
  FROM data_issues
 WHERE issue_type = 'dob_conflict' AND resolved_at IS NOT NULL;

-- [4] R-04 detail: resolved dob_conflict rows by the pass keys they carry. Expected refile candidates: the rows with
-- club_list (v2) or legacy_club_list (pre-072 shape) and no afltables_club_list.
SELECT CASE WHEN details ? 'disputed_by' THEN coalesce((SELECT string_agg(k, ',' ORDER BY k)
                                                         FROM jsonb_object_keys(details -> 'disputed_by') k), '(empty)')
            WHEN details ? 'club_list' THEN 'legacy_club_list'
            WHEN details ? 'register' THEN 'legacy_register'
            ELSE '(unattributable)' END AS pass_keys,
       count(*) AS rows, count(DISTINCT entity_id) AS players
  FROM data_issues
 WHERE issue_type = 'dob_conflict' AND resolved_at IS NOT NULL
 GROUP BY 1 ORDER BY 1;

-- [5] What the first run will do (prediction, not a gate). backlog_people: DraftGuru persons in the matching backlog;
-- the backlog writer opens one keyed issue for each that has no open keyed issue and no standing acceptance.
-- open_keyed: keyed issues already open (0 before the first run).
SELECT (SELECT count(*) FROM draft_persons p JOIN sources s ON s.id = p.source_id
         WHERE s.key = 'draftguru' AND p.is_matching_backlog) AS backlog_people,
       (SELECT count(*) FROM data_issues WHERE issue_type = 'unlinked_player_with_games'
           AND resolved_at IS NULL AND issue_key IS NOT NULL) AS open_keyed,
       (SELECT count(*) FROM data_issues WHERE issue_type = 'unlinked_player_with_games'
           AND resolved_at IS NOT NULL AND starts_with(resolution, 'accepted: ')) AS accepted_keyed,
       (SELECT count(*) FROM data_issues WHERE issue_type = 'dob_conflict' AND resolved_at IS NULL) AS open_dob_conflict,
       (SELECT count(*) FROM data_issues WHERE issue_type = 'dob_conflict' AND resolved_at IS NULL
           AND details -> 'disputed_by' ? 'afltables_club_list') AS open_dob_conflict_canonical_key,
       (SELECT count(*) FROM players WHERE dob_disputed) AS players_dob_disputed;

-- [6] The D5 invariant both writers rely on, before the run. Expected: 0 both ways. A non-zero count is pre-existing
-- drift; record it, the writers recompute the flag only for the players they touch.
SELECT count(*) FILTER (WHERE p.dob_disputed AND NOT x.open_issue) AS flag_without_open_issue,
       count(*) FILTER (WHERE NOT p.dob_disputed AND x.open_issue) AS open_issue_without_flag
  FROM players p
  CROSS JOIN LATERAL (SELECT EXISTS (SELECT 1 FROM data_issues d
                                      WHERE d.entity_type = 'player' AND d.entity_id = p.id
                                        AND d.issue_type IN ('dob_conflict', 'dob_internal_conflict')
                                        AND d.resolved_at IS NULL) AS open_issue) x;

ROLLBACK;
