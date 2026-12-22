CREATE TEMP TABLE ref AS SELECT max(season)::int AS r FROM matches;
SELECT 'ref ' || r || ' status ' || (SELECT status FROM seasons WHERE year = r) || ' maxyear ' || (SELECT max(year) FROM seasons) || ' maxyear_matches ' || (SELECT count(*) FROM matches WHERE season = (SELECT max(year) FROM seasons)) AS info FROM ref;
CREATE TEMP TABLE pick AS
WITH recent AS (
  SELECT c.player_id, p.slug || '-' || p.id AS slug, c.games, row_number() OVER (ORDER BY c.games DESC, c.player_id) AS n
    FROM player_career_stats c JOIN players p ON p.id = c.player_id, ref
   WHERE c.final_season = ref.r AND c.debut_season < ref.r - 5
)
SELECT 'listed' AS category, slug, player_id FROM recent WHERE n = 1
UNION ALL SELECT 'status-not-recorded', slug, player_id FROM recent WHERE n = 2
UNION ALL (SELECT 'missed-season', p.slug || '-' || p.id, p.id FROM player_career_stats c JOIN players p ON p.id = c.player_id, ref
            WHERE c.final_season = ref.r - 1 AND c.debut_season < ref.r - 8 ORDER BY c.games DESC, p.id LIMIT 1)
UNION ALL (SELECT 'historical', p.slug || '-' || p.id, p.id FROM player_career_stats c JOIN players p ON p.id = c.player_id
            WHERE c.final_season BETWEEN 1975 AND 1990 ORDER BY c.games DESC, p.id LIMIT 1)
UNION ALL (SELECT 'zero-game-listed', p.slug || '-' || p.id, p.id FROM players p
            WHERE NOT EXISTS (SELECT 1 FROM player_career_stats c WHERE c.player_id = p.id AND c.games > 0)
              AND p.slug IS NOT NULL ORDER BY p.id DESC LIMIT 1)
UNION ALL (SELECT 'zero-game-unlisted', p.slug || '-' || p.id, p.id FROM players p
            WHERE NOT EXISTS (SELECT 1 FROM player_career_stats c WHERE c.player_id = p.id AND c.games > 0)
              AND p.slug IS NOT NULL ORDER BY p.id DESC OFFSET 1 LIMIT 1);
INSERT INTO season_list_members (season, club_id, player_id, source_id, origin, note)
SELECT ref.r + 1,
       COALESCE((SELECT club_id FROM player_club_season_stats s WHERE s.player_id = pick.player_id ORDER BY season DESC LIMIT 1),
                (SELECT id FROM clubs WHERE slug = 'adelaide')),
       pick.player_id, (SELECT id FROM sources WHERE key = 'manual_admin_edit'), 'added', 'cycle 20261222 visual fixture (disposable copy)'
  FROM pick, ref WHERE pick.category IN ('listed', 'zero-game-listed');
SELECT 'members ' || count(*) AS info FROM season_list_members;
SELECT 'aflw players ' || (SELECT count(*) FROM aflw.players) AS info;
SELECT json_object_agg(category, '/players/' || slug)::text AS slugs FROM pick;
