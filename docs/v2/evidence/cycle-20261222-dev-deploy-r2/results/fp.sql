SELECT 'players', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM players t
UNION ALL
SELECT 'player_career_stats', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM player_career_stats t
UNION ALL
SELECT 'seasons', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM seasons t
UNION ALL
SELECT 'season_list_members', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM season_list_members t
UNION ALL
SELECT 'clubs', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM clubs t
UNION ALL
SELECT 'matches', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM matches t
UNION ALL
SELECT 'coaches', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM coaches t
UNION ALL
SELECT 'match_coaches', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM match_coaches t
UNION ALL
SELECT 'hall_of_fame', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM hall_of_fame t
UNION ALL
SELECT 'data_overrides', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM data_overrides t
UNION ALL
SELECT 'data_edits', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM data_edits t
UNION ALL
SELECT 'player_link_resolutions', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM player_link_resolutions t
UNION ALL
SELECT 'auth_users', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM auth_users t
UNION ALL
SELECT 'auth_sessions', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM auth_sessions t
UNION ALL
SELECT 'admin_invites', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM admin_invites t
UNION ALL
SELECT 'site_settings', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM site_settings t
UNION ALL
SELECT 'afldb_meta.schema_migrations', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM afldb_meta.schema_migrations t
UNION ALL
SELECT 'aflw.players', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM aflw.players t
UNION ALL
SELECT 'aflw.player_careers', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM aflw.player_careers t
UNION ALL SELECT 'player_match_stats', count(*), 'count-only' FROM player_match_stats
UNION ALL SELECT 'nl_search_log', count(*), 'count-only' FROM nl_search_log
UNION ALL SELECT 'app_health_events', count(*), 'count-only' FROM app_health_events
;
