BEGIN READ ONLY;
WITH acc AS (SELECT s.year, (NOT EXISTS (SELECT 1 FROM stat_availability av WHERE av.stat_key='brownlow_season_total' AND av.season=s.year AND av.coverage='not_applicable')
  AND (EXISTS (SELECT 1 FROM stat_availability av WHERE av.stat_key='brownlow_season_total' AND av.season=s.year AND av.coverage='complete')
   OR EXISTS (SELECT 1 FROM brownlow_season_authority ba WHERE ba.season=s.year AND ba.published_revision IS NOT NULL))) AS accepted FROM seasons s),
v AS (SELECT m.season, count(*) FILTER (WHERE pms.brownlow_votes>0) AS voted FROM player_match_stats pms JOIN matches m ON m.id=pms.match_id GROUP BY 1)
SELECT acc.accepted, mv.coverage AS match_votes, count(*) AS seasons, min(acc.year), max(acc.year), sum(COALESCE(v.voted,0)) AS voted_rows
FROM acc LEFT JOIN stat_availability mv ON mv.stat_key='brownlow_match_votes' AND mv.season=acc.year LEFT JOIN v ON v.season=acc.year GROUP BY 1,2 ORDER BY 1,2;
ROLLBACK;
