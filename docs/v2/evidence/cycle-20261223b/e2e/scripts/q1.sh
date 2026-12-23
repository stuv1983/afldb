source /mnt/ssd/afldb-cycle-20261223b/E/scripts/env.sh
IR run afldb_v2_rb_e23b_test -- node $V/scripts/q.cjs \
 "SELECT year, league, status FROM seasons WHERE status <> 'complete' OR year >= 2025 ORDER BY year" \
 "SELECT p.id, p.slug, p.legacy_player_id, c.debut_season, c.final_season, c.games, c.brownlow_votes, c.brownlow_medals FROM players p LEFT JOIN player_career_stats c ON c.player_id=p.id WHERE p.display_name IN ('Scott Pendlebury','Bob Skilton','Haydn Bunton','Eric Watson','Bill Henderson','Michael Tuck','Max Gawn','Mick Malthouse','Archie Roberts') ORDER BY 2" \
 "SELECT id, slug, legacy_player_id FROM players WHERE id IN (4182,3702,1466)" \
 "SELECT m.id, m.season, m.match_date, h.name AS home, a.name AS away, m.home_score, m.away_score FROM matches m JOIN clubs h ON h.id=m.home_club_id JOIN clubs a ON a.id=m.away_club_id WHERE m.id=16887 OR (h.slug='adelaide' AND a.slug='st-kilda' AND m.home_score=103 AND m.away_score=102)" \
 "SELECT slug, name, succession::text FROM clubs WHERE name ILIKE '%universit%' OR succession::text='merged'" \
 "SELECT key, value FROM site_settings ORDER BY key" \
 "SELECT count(*)::int AS oracle FROM (SELECT pms.player_id, count(*) g, count(*) FILTER (WHERE m.is_finals_series) f FROM player_match_stats pms JOIN matches m ON m.id=pms.match_id GROUP BY pms.player_id) t WHERE g BETWEEN 200 AND 249 AND f >= 16" \
 "SELECT count(*)::int AS app FROM player_career_stats WHERE games BETWEEN 200 AND 249 AND finals >= 16"
