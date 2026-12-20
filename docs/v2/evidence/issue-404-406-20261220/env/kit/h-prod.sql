BEGIN TRANSACTION READ ONLY;
SELECT 'transaction_read_only' AS k, current_setting('transaction_read_only') AS v;
SELECT 'coach' AS k, c.id, c.display_name, c.afltables_coach_path, c.source_games_coached
  FROM coaches c
 WHERE c.afltables_coach_path IN ('coaches/Josh_Carr.html', 'coaches/Josh_Fraser.html')
 ORDER BY c.afltables_coach_path;
SELECT 'mc2026_by_club_finals' AS k, c.afltables_coach_path, cl.short_name AS club, m.is_final, count(*)::int AS match_coaches_rows
  FROM match_coaches mc
  JOIN coaches c ON c.id = mc.coach_id
  JOIN matches m ON m.id = mc.match_id
  JOIN clubs cl ON cl.id = mc.club_id
 WHERE c.afltables_coach_path IN ('coaches/Josh_Carr.html', 'coaches/Josh_Fraser.html')
   AND m.season = 2026
 GROUP BY c.afltables_coach_path, cl.short_name, m.is_final
 ORDER BY c.afltables_coach_path, cl.short_name, m.is_final;
SELECT 'rounds2026' AS k, c.afltables_coach_path, m.round_code, m.round_number, m.is_final
  FROM match_coaches mc
  JOIN coaches c ON c.id = mc.coach_id
  JOIN matches m ON m.id = mc.match_id
 WHERE c.afltables_coach_path IN ('coaches/Josh_Carr.html', 'coaches/Josh_Fraser.html')
   AND m.season = 2026
 ORDER BY c.afltables_coach_path, m.is_final, m.round_number NULLS LAST, m.round_code;
COMMIT;
