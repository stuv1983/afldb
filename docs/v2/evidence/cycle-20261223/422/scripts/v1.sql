
      WITH attributed AS (
    SELECT r.* FROM (
    SELECT a.*,
           c.organization_id,
           cov.coverage AS season_total_coverage,
           -- The organisation an UNATTRIBUTED row is merely associated
           -- with, for disclosure. Its votes are never added to a club.
           po.organization_id AS primary_organization_id
      FROM (
    SELECT b.season,
           b.player_id,
           b.votes::int AS votes,
           b.vote_rank,
           b.is_winner,
           b.is_ineligible,
           b.three_vote_games,
           b.two_vote_games,
           b.one_vote_games,
           b.polling_games,
           COALESCE(
             b.club_id,
             CASE WHEN pss.club_count = 1 THEN pss.primary_club_id END
           ) AS attributed_club_id,
           CASE
             WHEN b.club_id IS NOT NULL THEN 'explicit'
             WHEN pss.club_count = 1 AND pss.primary_club_id IS NOT NULL THEN 'primary'
             ELSE 'unattributed'
           END AS attribution_source,
           pss.club_count,
           pss.primary_club_id AS season_primary_club_id
      FROM (SELECT * FROM brownlow_season_votes WHERE brownlow_season_votes.season IN (SELECT s.year FROM seasons s WHERE (
    NOT EXISTS (SELECT 1 FROM stat_availability av
      WHERE av.stat_key = 'brownlow_season_total' AND av.season = s.year
        AND av.coverage = 'not_applicable')
    AND (EXISTS (SELECT 1 FROM stat_availability av
      WHERE av.stat_key = 'brownlow_season_total' AND av.season = s.year
        AND av.coverage = 'complete')
      OR EXISTS (SELECT 1 FROM brownlow_season_authority ba
        WHERE ba.season = s.year AND ba.published_revision IS NOT NULL))
  ))) b
      LEFT JOIN player_season_stats pss
        ON pss.player_id = b.player_id AND pss.season = b.season
  ) a
      LEFT JOIN clubs c ON c.id = a.attributed_club_id
      LEFT JOIN clubs po ON po.id = a.season_primary_club_id
      LEFT JOIN (
    SELECT s.year AS season,
           k.stat_key,
           COALESCE(sa.coverage::text, 'missing') AS coverage,
           COALESCE(sa.is_recorded, false) AS is_recorded,
           sa.populated_rows,
           sa.total_rows
      FROM seasons s
      CROSS JOIN unnest('{brownlow_season_total}'::text[]) AS k(stat_key)
      LEFT JOIN stat_availability sa
        ON sa.stat_key = k.stat_key AND sa.season = s.year
  ) cov ON cov.season = a.season
  ) r
     WHERE r.organization_id = 1
        OR r.primary_organization_id = 1
  )
      SELECT COALESCE(sum(r.votes) FILTER (
               WHERE r.organization_id = 1
                 AND r.season_total_coverage = 'complete'), 0)::int AS "totalVotes",
             count(DISTINCT r.season) FILTER (
               WHERE r.organization_id = 1
                 AND r.season_total_coverage = 'complete')::int AS "seasonsCovered",
             count(*) FILTER (
               WHERE r.attribution_source = 'unattributed'
                 AND r.primary_organization_id = 1
                 AND r.season_total_coverage = 'complete')::int AS "unattributedRows",
             COALESCE(sum(r.votes) FILTER (
               WHERE r.attribution_source = 'unattributed'
                 AND r.primary_organization_id = 1
                 AND r.season_total_coverage = 'complete'), 0)::int AS "unattributedVotes"
        FROM attributed r
