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
--   open       one open issue per backlog person (unless an accepted resolution stands, below). uq_data_issues_open_by_key (migration 076) makes a second open row
--              for the same person unrepresentable, and ON CONFLICT refreshes the existing one only when its
--              entity_id, description or details differ, so a re-run changes nothing.
--   resolve    an open keyed issue whose person is no longer backlog is resolved, never deleted, with the reason:
--              linked (and how), no longer reported as having played, or no longer carried by the source.
--   superseded an open issue of this type with no issue_key (the retired import_draft.py wrote those) is resolved as
--              superseded, so a legacy-descended database cannot carry two open rows for one person.
--   accepted   (owner decision OD-G6, 22 Dec 2026) a documented, accepted data-quality resolution is respected: a
--              backlog person with no open row whose LATEST resolved row for the key carries a non-writer resolution
--              (not blank, and none of the writer's fixed strings or the link resolutions, which all begin 'linked to player ')
--              and whose recorded reported_games equals the current one gets no new issue. The material evidence is
--              reported_games, the figure the discrepancy is about; when it changes, a new issue is opened. An open
--              row is never closed by an acceptance.
-- Recorded games of 0 are not backlog and get no issue. Games NOT RECORDED (NULL) are unknown, neither zero nor games
-- played: the backlog rule needs a positive recorded figure, so they get no issue either. A ledger `confirmed_unlinked`
-- person is a linking decision, not a data-quality one: with recorded games they stay backlog and keep an issue.
-- Nothing here links, unlinks or creates a player.
--
-- AFLDB-ISSUE-427: `accepted` is MATERIALIZED on purpose. It is referenced once, so since PostgreSQL 12 it would
-- otherwise be inlined into `desired`. The importer runs this statement inside its batch transaction, before it
-- ANALYZEs draft_persons, so the planner can estimate 1 backlog row while thousands exist; it may then put the inlined
-- `accepted` (one data_issues scan per backlog row) on the inner side of a nested-loop anti join and re-run it for
-- every outer backlog row, which is quadratic (74 min observed). Materialized, it is computed exactly once whatever the
-- estimate. Same rows, same result: the fence changes only the plan.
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
accepted AS MATERIALIZED (
  SELECT b.issue_key
    FROM backlog b
   WHERE NOT EXISTS (SELECT 1 FROM data_issues o
                      WHERE o.issue_type = 'unlinked_player_with_games' AND o.issue_key = b.issue_key
                        AND o.resolved_at IS NULL)
     AND EXISTS (SELECT 1
                   FROM (SELECT r.resolution, r.details FROM data_issues r
                          WHERE r.issue_type = 'unlinked_player_with_games' AND r.issue_key = b.issue_key
                            AND r.resolved_at IS NOT NULL
                          ORDER BY r.resolved_at DESC, r.id DESC LIMIT 1) latest
                  WHERE latest.resolution IS NOT NULL AND btrim(latest.resolution) <> ''
                    AND NOT starts_with(latest.resolution, 'linked to player ')
                    AND latest.resolution NOT IN ('no longer reported as having played a senior game',
                                                  'no longer carried by the DraftGuru source',
                                                  'superseded by keyed tracking (AFLDB-ISSUE-416)')
                    AND latest.details -> 'reported_games' = to_jsonb(b.reported_games))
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
   WHERE NOT EXISTS (SELECT 1 FROM accepted a WHERE a.issue_key = b.issue_key)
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
