BEGIN TRANSACTION READ ONLY;
SELECT 'transaction_read_only' AS k, current_setting('transaction_read_only') AS v, current_database() AS db;
SELECT 'coach' AS k, c.id, c.display_name, c.afltables_coach_path, c.source_games_coached
  FROM coaches c
 WHERE c.id IN (243, 293) OR c.afltables_coach_path IN ('coaches/Josh_Carr.html', 'coaches/Josh_Fraser.html')
 ORDER BY c.id;
SELECT 'mc2026_by_club_side_finals' AS k, mc.coach_id, cl.short_name AS club,
       CASE WHEN mc.club_id = m.home_club_id THEN 'home' ELSE 'away' END AS side,
       m.is_final, count(*)::int AS match_coaches_rows,
       count(*) FILTER (WHERE (CASE WHEN mc.club_id = m.home_club_id THEN m.home_score - m.away_score ELSE m.away_score - m.home_score END) > 0)::int AS wins,
       count(*) FILTER (WHERE (CASE WHEN mc.club_id = m.home_club_id THEN m.home_score - m.away_score ELSE m.away_score - m.home_score END) < 0)::int AS losses,
       count(*) FILTER (WHERE (CASE WHEN mc.club_id = m.home_club_id THEN m.home_score - m.away_score ELSE m.away_score - m.home_score END) = 0)::int AS draws
  FROM match_coaches mc
  JOIN matches m ON m.id = mc.match_id
  JOIN clubs cl ON cl.id = mc.club_id
 WHERE mc.coach_id IN (243, 293) AND m.season = 2026
 GROUP BY mc.coach_id, cl.short_name, side, m.is_final
 ORDER BY mc.coach_id, cl.short_name, side, m.is_final;
SELECT 'rounds2026' AS k, mc.coach_id, m.round_code, m.round_number, m.is_final
  FROM match_coaches mc JOIN matches m ON m.id = mc.match_id
 WHERE mc.coach_id IN (243, 293) AND m.season = 2026
 ORDER BY mc.coach_id, m.is_final, m.round_number NULLS LAST, m.round_code;
SELECT 'totals2026' AS k,
       (SELECT count(*)::int FROM matches WHERE season = 2026) AS matches_2026,
       (SELECT count(*)::int FROM matches WHERE season = 2026 AND is_final) AS finals_matches_2026,
       (SELECT count(*)::int FROM match_coaches mc JOIN matches m ON m.id = mc.match_id WHERE m.season = 2026) AS match_coaches_rows_2026,
       (SELECT count(*)::int FROM matches WHERE season = 2026) * 2 - (SELECT count(*)::int FROM match_coaches mc JOIN matches m ON m.id = mc.match_id WHERE m.season = 2026) AS sides_without_coach_2026;
SELECT 'club2026_coach_breakdown' AS k, cl.name AS club, c.id AS coach_id, c.display_name, count(*)::int AS sides
  FROM matches m
  JOIN clubs cl ON cl.id IN (m.home_club_id, m.away_club_id) AND cl.name IN ('Port Adelaide', 'Carlton')
  LEFT JOIN match_coaches mc ON mc.match_id = m.id AND mc.club_id = cl.id
  LEFT JOIN coaches c ON c.id = mc.coach_id
 WHERE m.season = 2026
 GROUP BY cl.name, c.id, c.display_name
 ORDER BY cl.name, c.id NULLS FIRST;
COMMIT;
