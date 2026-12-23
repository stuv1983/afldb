-- Stream R (c23b), read-only characterisation of what afldb_app can read on afldb_dev after migration 119.
-- Aggregates only: counts, categories, key names. No row content, no names, no note text.
\set ON_ERROR_STOP on
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT 'session|' || current_user || '|' || current_database() || '|ro=' || current_setting('transaction_read_only') || '|' || to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
-- afldb_app cannot read afldb_meta (ledger, registry): permission denied, by design; not queried here.
SELECT 'priv|' || t || '|select=' || has_table_privilege('afldb_app', 'public.' || t, 'SELECT')
       || '|insert=' || has_table_privilege('afldb_app', 'public.' || t, 'INSERT')
       || '|update=' || has_table_privilege('afldb_app', 'public.' || t, 'UPDATE')
       || '|delete=' || has_table_privilege('afldb_app', 'public.' || t, 'DELETE')
  FROM unnest(ARRAY['player_link_resolutions', 'data_overrides', 'auth_users']) t;
SELECT 'adjudications_table|' || (to_regclass('public.data_issue_adjudications') IS NOT NULL);
-- columns and types as seen by this role, with per-column SELECT
SELECT 'col|' || c.table_name || '|' || c.ordinal_position || '|' || c.column_name || '|' || c.data_type
       || '|colselect=' || has_column_privilege('afldb_app', 'public.' || c.table_name, c.column_name, 'SELECT')
  FROM information_schema.columns c
 WHERE c.table_schema = 'public' AND c.table_name IN ('player_link_resolutions', 'data_overrides')
 ORDER BY c.table_name, c.ordinal_position;
SELECT 'acl|' || c.relname || '|' || coalesce(array_to_string(c.relacl, ','), 'null')
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public' AND c.relname IN ('player_link_resolutions', 'data_overrides');

-- player_link_resolutions
SELECT 'plr_rows|total=' || count(*) FROM player_link_resolutions;
SELECT 'plr_rows_by|' || target_table || '|' || action || '|' || coalesce(match_method, 'null') || '|' || count(*)
  FROM player_link_resolutions GROUP BY target_table, action, match_method ORDER BY 1;
SELECT 'plr_admins|distinct=' || count(DISTINCT admin_user_id) || '|null=' || count(*) FILTER (WHERE admin_user_id IS NULL)
  FROM player_link_resolutions;
WITH n AS (SELECT note FROM player_link_resolutions)
SELECT 'plr_note|null_or_blank=' || count(*) FILTER (WHERE note IS NULL OR btrim(note) = '')
       || '|nonblank=' || count(*) FILTER (WHERE note IS NOT NULL AND btrim(note) <> '')
       || '|distinct_nonblank=' || count(DISTINCT note) FILTER (WHERE note IS NOT NULL AND btrim(note) <> '')
       || '|len_1_40=' || count(*) FILTER (WHERE length(btrim(note)) BETWEEN 1 AND 40)
       || '|len_41_200=' || count(*) FILTER (WHERE length(btrim(note)) BETWEEN 41 AND 200)
       || '|len_201_plus=' || count(*) FILTER (WHERE length(btrim(note)) > 200)
       || '|max_len=' || coalesce(max(length(note)), 0)
  FROM n;
-- content categories (counts of non-blank notes matching each pattern; categories may overlap)
WITH n AS (SELECT note FROM player_link_resolutions WHERE note IS NOT NULL AND btrim(note) <> '')
SELECT 'plr_note_cat|' || cat || '|' || count(*) FILTER (WHERE note ~* pat)
  FROM n, (VALUES
    ('url', 'https?://|www\.'),
    ('email', '[[:alnum:]._%+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,}'),
    ('phone_like', '(\+?61|\m0)[0-9 ]{8,}'),
    ('date_like', '\m(19|20)[0-9]{2}\M|\m[0-9]{1,2}[/.-][0-9]{1,2}[/.-][0-9]{2,4}\M'),
    ('source_term', 'afltables|draftguru|wikipedia|trove|newspaper|footywire|afl\.com|aflw|sanfl|wafl|vfl|tac cup|coates|nab league'),
    ('family_personal', '\m(family|son|daughter|wife|husband|father|mother|dad|mum|grand(son|daughter|father|mother)|nephew|niece|cousin|brother|sister|relative)\M'),
    ('death_health', '\m(died|deceased|death|funeral|obituary|ill|illness|injur[a-z]*|hospital|health)\M'),
    ('contact_or_address', '\m(phone|mobile|address|street|st\.|road|rd\.|email|e-mail|contacted|spoke to|called)\M'),
    ('identity_reasoning', '\m(same|different|not the same|not an? afl|never played|no (afl|vfl) games|dob|born|birth|age)\M'),
    ('admin_workflow', '\m(bulk|suggest(ed|ion)?|confirm(ed)?|manual|auto|reviewed?|checked)\M')
  ) AS c(cat, pat)
 GROUP BY cat ORDER BY cat;
-- shape of the most common notes: each word reduced to W (lower) / C (Capitalised) / U (UPPER) / 9 (digits), runs collapsed
WITH n AS (SELECT regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(btrim(note),
                 '[0-9]+', '9', 'g'), '\m[A-Z]{2,}\M', 'U', 'g'), '\m[A-Z][a-z''-]+\M', 'C', 'g'), '\m[a-z''-]+\M', 'W', 'g'),
                 '(W ?)+', 'W+ ', 'g') AS shape
             FROM player_link_resolutions WHERE note IS NOT NULL AND btrim(note) <> '')
SELECT 'plr_note_shape|' || count(*) || '|' || left(shape, 60) FROM n GROUP BY shape ORDER BY count(*) DESC, shape LIMIT 8;
-- does a non-blank note contain two adjacent Capitalised words (a possible personal name) that is NOT a players.display name?
WITH n AS (SELECT id, note FROM player_link_resolutions WHERE note IS NOT NULL AND btrim(note) <> ''),
     m AS (SELECT n.id, (regexp_matches(n.note, '\m([A-Z][a-z''-]+ [A-Z][a-z''-]+)\M', 'g'))[1] AS pair FROM n)
SELECT 'plr_note_name_pairs|notes_with_pair=' || count(DISTINCT m.id)
       || '|pairs=' || count(*)
       || '|pairs_matching_a_player_name=' || count(*) FILTER (WHERE EXISTS (
            SELECT 1 FROM players p WHERE lower(p.given_name || ' ' || p.surname) = lower(m.pair)))
  FROM m;

-- data_overrides
SELECT 'do_rows|' || entity_type || '|' || field_group || '|active=' || is_active || '|' || count(*)
  FROM data_overrides GROUP BY entity_type, field_group, is_active ORDER BY 1;
SELECT 'do_admins|distinct=' || count(DISTINCT admin_user_id) || '|null=' || count(*) FILTER (WHERE admin_user_id IS NULL) FROM data_overrides;
SELECT 'do_keys|' || entity_type || '|' || field_group || '|' || k || '|nonnull=' || count(*) FILTER (WHERE jsonb_typeof(v) <> 'null')
       || '|inactive_nonnull=' || count(*) FILTER (WHERE jsonb_typeof(v) <> 'null' AND NOT is_active)
  FROM data_overrides, jsonb_each(CASE WHEN jsonb_typeof(override_values) = 'object' THEN override_values ELSE '{}'::jsonb END) AS e(k, v)
 GROUP BY entity_type, field_group, k ORDER BY 1;
-- free-text-ish override values: string values longer than 40 characters, by key (counts only)
SELECT 'do_longtext|' || k || '|' || count(*) || '|inactive=' || count(*) FILTER (WHERE NOT is_active)
  FROM data_overrides, jsonb_each(CASE WHEN jsonb_typeof(override_values) = 'object' THEN override_values ELSE '{}'::jsonb END) AS e(k, v)
 WHERE jsonb_typeof(v) = 'string' AND length(v #>> '{}') > 40
 GROUP BY k ORDER BY 1;
ROLLBACK;
