-- tools-rebuild | Parameter-free reconciliation of unlinked_player_with_games data issues with the DraftGuru matching backlog
-- Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
--
-- AFLDB-ISSUE-416 (owner decision OD-G1, 22 Dec 2026): the writer of `unlinked_player_with_games`.
--
-- ONE statement, no parameters, so the importer (import_draftguru.py, both write paths, inside its single batch
-- transaction) and the release gates (tests/integration/release-gates.test.ts, inside a rolled-back transaction) run
-- exactly the same text. It contains no percent sign on purpose: psycopg receives it without parameters.
--
-- The rule it records is the importer's own (migration 019 draft_persons_backlog_ck): a DraftGuru person is in the
-- matching backlog when they are linked to no AFLDB player and the source reports senior games. It never writes
-- draft_persons; it only makes data_issues agree with that flag:
--   identity   issue_key = 'draftguru-person:' || player_url. player_url is the durable source key (dg_person_id is a
--              per-load rank a reload can permute, migration 069). entity_type 'draft_person', entity_id = the durable
--              draft_persons row id.
--   open       one open issue per backlog person. uq_data_issues_open_by_key (migration 076) makes a second open row
--              for the same person unrepresentable, and ON CONFLICT refreshes the existing one only when its
--              entity_id, description or details differ, so a re-run changes nothing.
--   resolve    an open keyed issue whose person is no longer backlog is resolved, never deleted, with the reason:
--              linked (and how), no longer reported as having played, or no longer carried by the source.
--   superseded an open issue of this type with no issue_key (the retired import_draft.py wrote those) is resolved as
--              superseded, so a legacy-descended database cannot carry two open rows for one person.
-- A drafted person who never played (reported games 0 or NULL), including every ledger `confirmed_unlinked` person on
-- the reviewed base, is not backlog and gets no issue.
WITH backlog AS (
  SELECT dp.id, dp.player_url, dp.display_name_raw, dp.reported_games, dp.reported_goals,
         'draftguru-person:' || dp.player_url AS issue_key,
         (SELECT jsonb_agg(jsonb_build_object('draft_year', k.draft_year, 'draft_kind', k.draft_kind,
                                              'pick_number', k.pick_number)
                           ORDER BY k.draft_year, k.draft_kind, k.pick_number NULLS LAST, k.id)
            FROM draft_picks k WHERE k.draft_person_id = dp.id) AS picks
    FROM draft_persons dp
   WHERE dp.source_id = (SELECT id FROM sources WHERE key = 'draftguru')
     AND dp.is_matching_backlog
),
desired AS (
  SELECT b.id AS entity_id, b.issue_key,
         'DraftGuru draft person ' || b.display_name_raw || ' (' || b.player_url || ') is reported to have played '
           || b.reported_games::text || ' senior game(s) but is linked to no AFLDB player. Link the person through '
           || 'the player-links review, or record a reviewed decision.' AS description,
         jsonb_build_object('version', 1, 'source', 'draftguru', 'player_url', b.player_url,
                            'display_name_raw', b.display_name_raw, 'reported_games', b.reported_games,
                            'reported_goals', b.reported_goals, 'picks', coalesce(b.picks, '[]'::jsonb)) AS details
    FROM backlog b
),
superseded AS (
  UPDATE data_issues d
     SET resolved_at = now(),
         resolution = 'superseded by keyed tracking (AFLDB-ISSUE-416)'
   WHERE d.issue_type = 'unlinked_player_with_games'
     AND d.resolved_at IS NULL
     AND d.issue_key IS NULL
  RETURNING d.id
),
resolved AS (
  UPDATE data_issues d
     SET resolved_at = now(),
         resolution = coalesce(
           (SELECT CASE WHEN p.player_id IS NOT NULL
                        THEN 'linked to player ' || p.player_id::text
                             || ' (' || coalesce(p.match_method, 'method not recorded') || ')'
                        ELSE 'no longer reported as having played a senior game' END
              FROM draft_persons p
             WHERE p.source_id = (SELECT id FROM sources WHERE key = 'draftguru')
               AND 'draftguru-person:' || p.player_url = d.issue_key),
           'no longer carried by the DraftGuru source')
   WHERE d.issue_type = 'unlinked_player_with_games'
     AND d.resolved_at IS NULL
     AND starts_with(d.issue_key, 'draftguru-person:')
     AND NOT EXISTS (SELECT 1 FROM desired w WHERE w.issue_key = d.issue_key)
  RETURNING d.id
),
upserted AS (
  INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details, issue_key)
  SELECT 'draft_person', w.entity_id, 'unlinked_player_with_games', 'warning', w.description, w.details, w.issue_key
    FROM desired w
  ON CONFLICT (issue_type, issue_key) WHERE issue_key IS NOT NULL AND resolved_at IS NULL
  DO UPDATE SET entity_type = EXCLUDED.entity_type, entity_id = EXCLUDED.entity_id,
                description = EXCLUDED.description, details = EXCLUDED.details
   WHERE (data_issues.entity_type, data_issues.entity_id, data_issues.description, data_issues.details)
         IS DISTINCT FROM (EXCLUDED.entity_type, EXCLUDED.entity_id, EXCLUDED.description, EXCLUDED.details)
  RETURNING (xmax = 0) AS inserted
)
SELECT (SELECT count(*) FROM upserted WHERE inserted)::int     AS opened,
       (SELECT count(*) FROM upserted WHERE NOT inserted)::int AS refreshed,
       (SELECT count(*) FROM resolved)::int                    AS resolved,
       (SELECT count(*) FROM superseded)::int                  AS superseded
