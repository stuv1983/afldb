-- AFLDB-ISSUE-442: how many stored administrator decisions no longer match their rows. READ ONLY; returns counts and nothing else.
--
-- The owner runs it, as a role that can read player_link_resolutions and data_overrides:
--   psql -X -v ON_ERROR_STOP=1 -d <database> -f count-decision-differences.sql
--
-- Part 1, one line per family (the latest decision on each row counts):
--   decided            rows that carry a decision
--   other_player       decision "linked", and the row names another player or none
--   other_status       decision "linked", the right player, but the status is not 'resolved'
--   linked_anyway      decision "confirmed unlinked", and the row names a player or has a linked status
--   row_gone           the decided row no longer exists (a manual draft pick that was replaced is one ordinary reason)
-- Part 2: active corrections and suppressions on special records whose row no longer exists.
--
-- Zero everywhere in other_player, other_status and linked_anyway means that nothing needs repair. A count above zero does not say why:
-- the next import of that family restores the decision, or refuses and names the row.
-- One case needs nothing: a manual draft pick that was relinked later in the draft editor counts as a difference here, but the newer link is
-- right and no import changes it.
\pset footer off
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '60s';

WITH latest AS (
  SELECT DISTINCT ON (target_table, target_id) target_table, target_id, action, player_id
    FROM player_link_resolutions ORDER BY target_table, target_id, created_at DESC, id DESC
), stored AS (
  SELECT 'award_winners' AS target_table, w.id::bigint AS id, w.player_id, w.link_status_value::text AS status,
         CASE WHEN a.slug IN ('22-under-22', 'all-australian', 'rising-star', 'coleman') THEN a.slug
              WHEN a.category = 'club_best_and_fairest' THEN 'club best and fairest' ELSE 'other awards' END AS part
    FROM award_winners w JOIN awards a ON a.id = w.award_id
  UNION ALL SELECT 'award_nominations', id, player_id, link_status_value::text, 'all' FROM award_nominations
  UNION ALL SELECT 'hall_of_fame', id, player_id, link_status_value::text, 'all' FROM hall_of_fame
  UNION ALL SELECT 'honour_team_members', id, player_id, link_status_value::text, 'all' FROM honour_team_members
  UNION ALL SELECT 'captaincies', id, player_id, link_status_value::text, 'all' FROM captaincies
  UNION ALL SELECT 'player_achievements', id, player_id, link_status_value::text, 'all' FROM player_achievements
  UNION ALL SELECT 'draft_picks', id, player_id, link_status_value::text, 'all' FROM draft_picks
), families (target_table) AS (
  VALUES ('award_winners'), ('award_nominations'), ('hall_of_fame'), ('honour_team_members'), ('captaincies'),
         ('player_achievements'), ('draft_picks')
)
SELECT f.target_table AS family, coalesce(s.part, '-') AS part, count(l.target_id) AS decided,
       count(*) FILTER (WHERE l.action = 'linked' AND s.id IS NOT NULL AND s.player_id IS DISTINCT FROM l.player_id) AS other_player,
       count(*) FILTER (WHERE l.action = 'linked' AND s.player_id = l.player_id AND s.status <> 'resolved') AS other_status,
       count(*) FILTER (WHERE l.action = 'confirmed_unlinked' AND (s.player_id IS NOT NULL OR s.status IN ('unique', 'resolved'))) AS linked_anyway,
       count(*) FILTER (WHERE l.target_id IS NOT NULL AND s.id IS NULL) AS row_gone
  FROM families f
  LEFT JOIN latest l ON l.target_table = f.target_table
  LEFT JOIN stored s ON s.target_table = l.target_table AND s.id = l.target_id
 GROUP BY 1, 2 ORDER BY 1, 2;

SELECT o.entity_type AS family, o.field_group AS decision, coalesce(o.override_values->>'status', '-') AS status, count(*) AS active,
       count(*) FILTER (WHERE CASE o.entity_type
         WHEN 'after_siren_kicks' THEN NOT EXISTS (SELECT 1 FROM after_siren_kicks k JOIN sources s ON s.id = k.source_id
                                                    WHERE s.key || ':' || k.source_record_id = o.entity_key)
         ELSE NOT EXISTS (SELECT 1 FROM player_achievements k JOIN sources s ON s.id = k.source_id
                           WHERE s.key || ':' || k.source_record_id = o.entity_key) END) AS row_gone
  FROM data_overrides o
 WHERE o.is_active AND o.entity_type IN ('after_siren_kicks', 'player_achievements')
 GROUP BY 1, 2, 3 ORDER BY 1, 2, 3;

COMMIT;
