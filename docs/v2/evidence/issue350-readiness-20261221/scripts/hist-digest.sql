-- AFLDB-ISSUE-350 readiness rehearsal (21 Dec 2026): READ-ONLY digest of every surface the season opening must NOT change.
-- Run as afldb_backup in a read-only session (psql -X -At -F'|' ... -f hist-digest.sql). Prints "name|rows|md5".
-- The planned change (last_season 2026 -> 2027 on the open identities and their organisations, plus the new 2027 seasons row) is
-- normalised away, so a database before the opening and the same database after a correct opening print IDENTICAL lines.
-- import_batches is reported separately (the opening adds exactly one audit row; nightlies add more).
SELECT 'seasons_le_2026', count(*), md5(coalesce(string_agg(to_jsonb(s)::text, '|' ORDER BY s.year), '')) FROM seasons s WHERE s.year <= 2026;
SELECT 'clubs_normalised', count(*), md5(string_agg((to_jsonb(c) || jsonb_build_object('last_season',
         CASE WHEN c.last_season = 2027 THEN 2026 ELSE c.last_season END))::text, '|' ORDER BY c.id)) FROM clubs c;
SELECT 'club_organizations_normalised', count(*), md5(string_agg((to_jsonb(o) || jsonb_build_object('last_season',
         CASE WHEN o.last_season = 2027 THEN 2026 ELSE o.last_season END))::text, '|' ORDER BY o.id)) FROM club_organizations o;
SELECT 'identity_history_le_2026', count(*), md5(string_agg(o.id || ':' || s.year || ':' || coalesce(afldb_identity_for_season(o.id, s.year)::text, '-'), ',' ORDER BY o.id, s.year))
  FROM club_organizations o CROSS JOIN seasons s WHERE s.year <= 2026;
SELECT format('SELECT %L, count(*), md5(coalesce(string_agg(x::text, %L ORDER BY x::text), %L)) FROM public.%I x', t, '|', '', t)
  FROM unnest(ARRAY['matches', 'match_period_scores', 'player_match_stats', 'club_seasons', 'player_season_stats', 'player_career_stats',
                    'player_club_season_stats', 'player_clubs', 'players', 'external_identities', 'draft_picks', 'draft_persons', 'fixtures',
                    'brownlow_season_votes', 'data_overrides', 'data_edits', 'coaches', 'match_coaches', 'venues', 'season_lists',
                    'season_list_members', 'auth_users', 'site_settings']) AS t
 WHERE to_regclass('public.' || t) IS NOT NULL ORDER BY t
\gexec
