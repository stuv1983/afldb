-- Stream R (c23b) follow-up: classify the note hits without printing note text.
\set ON_ERROR_STOP on
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT 'session|' || current_user || '|' || current_database() || '|ro=' || current_setting('transaction_read_only');
-- which family/personal term matched (the term only)
SELECT 'family_term|' || lower((regexp_matches(note, '\m(family|son|daughter|wife|husband|father|mother|dad|mum|grand(son|daughter|father|mother)|nephew|niece|cousin|brother|sister|relative)\M', 'gi'))[1]) || '|target=' || target_table || '|method=' || coalesce(match_method, 'null')
  FROM player_link_resolutions WHERE note IS NOT NULL;
-- the leading phrase of every note, as a shape class (first 3 words, letters masked except the first letter)
SELECT 'lead|' || count(*) || '|' || shape FROM (
  SELECT regexp_replace(substring(btrim(note) from '^(\S+ \S+ \S+)'), '([A-Za-z])[A-Za-z]+', '\1~', 'g') AS shape
    FROM player_link_resolutions WHERE note IS NOT NULL AND btrim(note) <> '') s
 GROUP BY shape ORDER BY count(*) DESC;
-- capitalised pairs: explained by a player name, a club name, or a fixed vocabulary; count what is left
WITH m AS (SELECT r.id, (regexp_matches(r.note, '\m([A-Z][a-z''-]+ [A-Z][a-z''-]+)\M', 'g'))[1] AS pair
             FROM player_link_resolutions r WHERE r.note IS NOT NULL),
c AS (SELECT m.*,
        EXISTS (SELECT 1 FROM players p WHERE lower(p.given_name || ' ' || p.surname) = lower(m.pair)) AS is_player,
        EXISTS (SELECT 1 FROM clubs k WHERE position(lower(m.pair) IN lower(k.name)) > 0) AS in_club,
        m.pair ~ '\m(Draft|Guru|Rising|Star|Under|National|Brownlow|Medal|Hall|Fame|Round|Grand|Final|Best|Fairest|League|Football|Club|Award|Cup|Team|Year|Coleman|Norm|Smith|Leading|Goalkicker|Mark|Goal|Season|Rookie|Pre|Mid|Supplementary|Rule|Origin|State|Victoria|Western|South|North|East|Port|Kangaroos|Lions|Bombers|Blues|Hawks|Cats|Saints|Swans|Eagles|Dockers|Crows|Power|Suns|Giants|Tigers|Demons|Magpies|Bulldogs)\M' AS vocab
      FROM m)
SELECT 'pairs|total=' || count(*) || '|player=' || count(*) FILTER (WHERE is_player)
       || '|club=' || count(*) FILTER (WHERE NOT is_player AND in_club)
       || '|vocab=' || count(*) FILTER (WHERE NOT is_player AND NOT in_club AND vocab)
       || '|unexplained=' || count(*) FILTER (WHERE NOT is_player AND NOT in_club AND NOT vocab)
       || '|unexplained_notes=' || count(DISTINCT id) FILTER (WHERE NOT is_player AND NOT in_club AND NOT vocab)
  FROM c;
-- the unexplained pairs as masked shapes only (initials kept, rest masked)
WITH m AS (SELECT (regexp_matches(r.note, '\m([A-Z][a-z''-]+ [A-Z][a-z''-]+)\M', 'g'))[1] AS pair
             FROM player_link_resolutions r WHERE r.note IS NOT NULL)
SELECT 'unexplained_shape|' || count(*) || '|' || regexp_replace(pair, '([A-Z])[a-z''-]+', '\1~', 'g')
  FROM m
 WHERE NOT EXISTS (SELECT 1 FROM players p WHERE lower(p.given_name || ' ' || p.surname) = lower(m.pair))
   AND NOT EXISTS (SELECT 1 FROM clubs k WHERE position(lower(m.pair) IN lower(k.name)) > 0)
   AND m.pair !~ '\m(Draft|Guru|Rising|Star|Under|National|Brownlow|Medal|Hall|Fame|Round|Grand|Final|Best|Fairest|League|Football|Club|Award|Cup|Team|Year|Coleman|Norm|Smith|Leading|Goalkicker|Mark|Goal|Season|Rookie|Pre|Mid|Supplementary|Rule|Origin|State|Victoria|Western|South|North|East|Port|Kangaroos|Lions|Bombers|Blues|Hawks|Cats|Saints|Swans|Eagles|Dockers|Crows|Power|Suns|Giants|Tigers|Demons|Magpies|Bulldogs)\M'
 GROUP BY pair ORDER BY count(*) DESC;
-- data_overrides free text: notes/reason/status_reason values, any e-mail/phone/url pattern, any family/health term (counts)
WITH v AS (SELECT o.is_active, e.k, e.v #>> '{}' AS t
             FROM data_overrides o, jsonb_each(CASE WHEN jsonb_typeof(o.override_values) = 'object' THEN o.override_values ELSE '{}'::jsonb END) e(k, v)
            WHERE jsonb_typeof(e.v) = 'string')
SELECT 'do_text|' || k || '|n=' || count(*)
       || '|email=' || count(*) FILTER (WHERE t ~* '[[:alnum:]._%+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,}')
       || '|url=' || count(*) FILTER (WHERE t ~* 'https?://|www\.')
       || '|phone_like=' || count(*) FILTER (WHERE t ~ '(\+?61|\m0)[0-9 ]{8,}')
       || '|family=' || count(*) FILTER (WHERE t ~* '\m(family|son|daughter|wife|husband|father|mother|nephew|niece|cousin|brother|sister|relative)\M')
       || '|death_health=' || count(*) FILTER (WHERE t ~* '\m(died|deceased|death|funeral|obituary|illness|hospital|health)\M')
  FROM v WHERE k IN ('notes', 'note', 'reason', 'status_reason', 'pick_note', 'source') GROUP BY k ORDER BY k;
-- players identity/name overrides: is the override's display_name a published players.display_name?
SELECT 'do_players_names|' || o.field_group || '|active=' || o.is_active || '|n=' || count(*)
       || '|display_name_published=' || count(*) FILTER (WHERE EXISTS (SELECT 1 FROM players p WHERE p.display_name = o.override_values ->> 'display_name'))
  FROM data_overrides o WHERE o.entity_type IN ('players', 'coaches') AND o.override_values ? 'display_name'
 GROUP BY o.entity_type, o.field_group, o.is_active ORDER BY 1;
SELECT 'do_coaches_names|active=' || o.is_active || '|n=' || count(*)
       || '|display_name_published=' || count(*) FILTER (WHERE EXISTS (SELECT 1 FROM coaches c WHERE c.display_name = o.override_values ->> 'display_name'))
  FROM data_overrides o WHERE o.entity_type = 'coaches' AND o.override_values ? 'display_name' GROUP BY o.is_active ORDER BY 1;
ROLLBACK;
