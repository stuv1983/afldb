-- ============================================================================
-- Coach repair: VERIFY, revision 2 (AFLDB-ISSUE-362 D-362-3; AFLDB-ISSUE-408). Same checks, columns and rows as
-- ../02-coach-verify.sql. What differs: every fingerprint row goes to a host-only file (:fp_out, 0600), the actor's address is
-- not printed, and a wrong database is a STOP, not only a printed false. Run it through i408-verify.sh.
-- Read-only re-read and md5 fingerprints (no persistent write: two temp tables, then READ ONLY, then ROLLBACK)
-- AFLDB-ISSUE-404. Run before and after the apply (and after a rollback). The ' excluding the target rows' fingerprints must be equal
-- before and after the apply; the 'full' fingerprints must be equal before the apply and after a rollback.
-- ============================================================================
\set ON_ERROR_STOP on
\pset pager off
\encoding UTF8
-- expected_db defaults to afldb_dev. The other accepted values are afldb_prod and a disposable rehearsal database
-- whose name matches ^afldb_i404_[a-z0-9_]+_rehearsal$ (checked again inside the transaction, against current_database()).
-- Read-only: the whole file runs in one READ ONLY transaction. Run as afldb_owner (it reads auth_users).
\if :{?expected_db}
\else
  \set expected_db afldb_dev
\endif
\if :{?actor_email}
\else
  \echo STOP: actor_email is required (i408-verify.sh reads it from 00-actor-PROD-apply.sql)
  DO $$ BEGIN RAISE EXCEPTION 'STOP: actor_email not given'; END $$;
\endif
\if :{?fp_out}
\else
  \echo STOP: fp_out is required (a 0600 host-only file; run this through i408-verify.sh)
  DO $$ BEGIN RAISE EXCEPTION 'STOP: fp_out not given'; END $$;
\endif

BEGIN;

SELECT 'actor' AS section, id, role, disabled_at IS NOT NULL AS disabled, password_hash IS NULL AS no_password, totp_secret IS NULL AS no_totp,
       NOT EXISTS (SELECT 1 FROM auth_sessions s WHERE s.user_id = u.id) AS no_sessions
  FROM auth_users u WHERE lower(email) = lower(:'actor_email');

CREATE TEMP TABLE _v_asg (ord int, ov_key text, match_key text, dev_match_id int) ON COMMIT DROP;
INSERT INTO _v_asg VALUES
  (1, '1940|8|1940-06-15|North Melbourne|Geelong|north-melbourne', '1940|8|1940-06-15|North Melbourne|Geelong', 3815),
  (2, '1940|9|1940-06-22|Carlton|North Melbourne|north-melbourne', '1940|9|1940-06-22|Carlton|North Melbourne', 3818),
  (3, '1940|10|1940-06-29|North Melbourne|Richmond|north-melbourne', '1940|10|1940-06-29|North Melbourne|Richmond', 3828),
  (4, '1940|11|1940-07-06|Essendon|North Melbourne|north-melbourne', '1940|11|1940-07-06|Essendon|North Melbourne', 3830),
  (5, '1940|12|1940-07-13|North Melbourne|Hawthorn|north-melbourne', '1940|12|1940-07-13|North Melbourne|Hawthorn', 3840),
  (6, '1940|13|1940-07-20|Fitzroy|North Melbourne|north-melbourne', '1940|13|1940-07-20|Fitzroy|North Melbourne', 3843),
  (7, '1940|14|1940-07-27|North Melbourne|St Kilda|north-melbourne', '1940|14|1940-07-27|North Melbourne|St Kilda', 3851),
  (8, '1940|15|1940-08-10|Collingwood|North Melbourne|north-melbourne', '1940|15|1940-08-10|Collingwood|North Melbourne', 3854),
  (9, '1940|16|1940-08-17|Footscray|North Melbourne|north-melbourne', '1940|16|1940-08-17|Footscray|North Melbourne', 3862),
  (10, '1940|17|1940-08-24|North Melbourne|South Melbourne|north-melbourne', '1940|17|1940-08-24|North Melbourne|South Melbourne', 3870),
  (11, '1940|18|1940-08-31|Melbourne|North Melbourne|north-melbourne', '1940|18|1940-08-31|Melbourne|North Melbourne', 3876);
CREATE TEMP TABLE _v_nm (ord int, coach_path text, player_path text, old_name text, new_name text, p_old text, p_new text) ON COMMIT DROP;
INSERT INTO _v_nm VALUES
  (1, 'coaches/Peter_ODonohue.html', 'players/P/Peter_ODonohue.html', 'Peter ODonohue', 'Peter O''Donohue', 'Peter ODonohue', 'Peter O''Donohue'),
  (2, 'coaches/Paddy_OBrien.html', 'players/P/Paddy_OBrien.html', 'Paddy OBrien', 'Paddy O''Brien', 'Paddy OBrien', 'Paddy O''Brien'),
  (3, 'coaches/John_ONeil.html', 'players/J/John_ONeill.html', 'John ONeil', 'John O''Neill', 'John ONeill', 'John O''Neill'),
  (4, 'coaches/Gary_ODonnell.html', 'players/G/Gary_ODonnell.html', 'Gary ODonnell', 'Gary O''Donnell', 'Gary ODonnell', 'Gary O''Donnell');
SET TRANSACTION READ ONLY;  -- from here on nothing can be written (the two temp tables above are dropped at ROLLBACK)
SELECT current_database() AS db, current_user AS role, current_setting('transaction_read_only') AS read_only,
       (current_database() = :'expected_db' AND (:'expected_db' = 'afldb_dev' OR :'expected_db' = 'afldb_prod' OR :'expected_db' ~ '^afldb_i404_[a-z0-9_]+_rehearsal$')) AS database_ok;

SELECT set_config('afldb.expected_db', :'expected_db', true) AS ex \gset g_
DO $v$
BEGIN
  IF current_setting('transaction_read_only') <> 'on' THEN RAISE EXCEPTION 'STOP: session is not read-only'; END IF;
  IF current_database() <> current_setting('afldb.expected_db')
     OR NOT (current_database() IN ('afldb_dev', 'afldb_prod') OR current_database() ~ '^afldb_i404_[a-z0-9_]+_rehearsal$') THEN
    RAISE EXCEPTION 'STOP: connected to % but expected_db is %', current_database(), current_setting('afldb.expected_db');
  END IF;
END
$v$;

-- D: the 11 North Melbourne 1940 sides, resolved by match_key and club slug (never by id alone)
SELECT 'D side' AS section, v.ord, m.id AS match_id, m.round_code AS round, m.match_date, mc.coach_id, c.display_name AS coach, so.key AS source,
       mc.import_batch_id IS NULL AS no_batch, mc.source_record_id = v.ov_key AS record_is_override_key,
       (SELECT count(*) FROM data_overrides o WHERE o.entity_type = 'match_coaches' AND o.entity_key = v.ov_key AND o.field_group = 'assignment' AND o.is_active) AS active_overrides,
       (SELECT count(*) FROM data_edits e WHERE e.table_name = 'matches' AND e.row_id = m.id AND e.field_group = 'coach_assignment' AND e.note LIKE 'AFLDB-ISSUE-404%') AS audit_rows
  FROM _v_asg v JOIN matches m ON m.match_key = v.match_key JOIN clubs nm ON nm.slug = 'north-melbourne'
  LEFT JOIN match_coaches mc ON mc.match_id = m.id AND mc.club_id = nm.id LEFT JOIN coaches c ON c.id = mc.coach_id LEFT JOIN sources so ON so.id = mc.source_id
 ORDER BY v.ord;

-- The result the app reads (listCoaches / coach page): games per person, NULL (not recorded) where no row exists
SELECT 'coach games' AS section, c.id, c.afltables_coach_path, c.display_name, NULLIF(count(mc.match_id), 0)::int AS games, min(m.season) AS first_season, max(m.season) AS last_season
  FROM coaches c LEFT JOIN match_coaches mc ON mc.coach_id = c.id LEFT JOIN matches m ON m.id = mc.match_id
 WHERE c.afltables_coach_path IN ('coaches/Jim_Adamson.html', 'coaches/Len_Thomas.html', 'coaches/Josh_Carr.html', 'coaches/Josh_Fraser.html')
 GROUP BY c.id, c.afltables_coach_path, c.display_name ORDER BY c.id;
SELECT 'thomas 1940 NM' AS section, count(*) AS rows FROM match_coaches mc JOIN coaches c ON c.id = mc.coach_id JOIN matches m ON m.id = mc.match_id JOIN clubs nm ON nm.id = mc.club_id
 WHERE c.afltables_coach_path = 'coaches/Len_Thomas.html' AND m.season = 1940 AND nm.slug = 'north-melbourne';
SELECT 'coaches without a match row' AS section, count(*) AS n FROM coaches c WHERE NOT EXISTS (SELECT 1 FROM match_coaches mc WHERE mc.coach_id = c.id);

-- G: the four people; the source values stay, the display names follow the decision, search forms stay equal
SELECT 'G person' AS section, v.ord, c.id AS coach_id, c.name_key, c.afltables_coach_path, c.given_name, c.surname, c.display_name AS coach_display,
       p.id AS player_id, p.slug, p.display_name AS player_display, p.search_name, p.sort_name,
       afldb_normalise_name(v.new_name) AS norm_new, afldb_normalise_name(v.old_name) AS norm_old,
       p.search_name = afldb_normalise_name(v.p_new) AS player_search_matches_new, p.search_name = afldb_normalise_name(v.p_old) AS player_search_matches_old,
       (SELECT count(*) FROM data_overrides o WHERE o.entity_type = 'coaches' AND o.entity_key = 'afltables:' || v.coach_path AND o.is_active) AS coach_overrides,
       (SELECT count(*) FROM data_overrides o WHERE o.entity_type = 'players' AND o.entity_key = 'afltables:' || v.player_path AND o.is_active) AS player_overrides
  FROM _v_nm v JOIN coaches c ON c.afltables_coach_path = v.coach_path
  JOIN external_identities e ON e.external_id = v.player_path AND e.status IN ('unique', 'resolved') JOIN sources so ON so.id = e.source_id AND so.key = 'afltables'
  JOIN players p ON p.id = e.player_id ORDER BY v.ord;

\echo == fingerprints: host-only, compared by i408-verify.sh
-- Host-only from here to the closing \o: fingerprint rows go to :fp_out and never to the screen.
\pset format unaligned
\pset tuples_only on
\pset fieldsep '|'
\o :fp_out
SELECT 'db', current_database(), (SELECT oid FROM pg_database WHERE datname = current_database());
-- Fingerprints. 'excluding the target rows' = every row except the 11 sides, the 4 coaches, the 4 players and the 27 override rows.
WITH t_mc AS (SELECT m.id AS match_id, nm.id AS club_id FROM _v_asg v JOIN matches m ON m.match_key = v.match_key JOIN clubs nm ON nm.slug = 'north-melbourne'),
     t_co AS (SELECT c.id FROM _v_nm v JOIN coaches c ON c.afltables_coach_path = v.coach_path),
     t_pl AS (SELECT e.player_id AS id FROM _v_nm v JOIN external_identities e ON e.external_id = v.player_path AND e.status IN ('unique', 'resolved') JOIN sources so ON so.id = e.source_id AND so.key = 'afltables'),
     t_do AS (SELECT 'match_coaches' AS entity_type, ov_key AS entity_key FROM _v_asg UNION ALL SELECT 'coaches', 'afltables:' || coach_path FROM _v_nm UNION ALL SELECT 'players', 'afltables:' || player_path FROM _v_nm)
SELECT 'fp' AS section, x.what, x.n, x.md5 FROM (
  SELECT 'match_coaches full' AS what, count(*) AS n, md5(coalesce(string_agg(to_jsonb(x)::text, '|' ORDER BY x.match_id, x.club_id), '')) AS md5 FROM match_coaches x
  UNION ALL SELECT 'match_coaches excluding the target rows', count(*), md5(coalesce(string_agg(to_jsonb(x)::text, '|' ORDER BY x.match_id, x.club_id), '')) FROM match_coaches x WHERE NOT EXISTS (SELECT 1 FROM t_mc t WHERE t.match_id = x.match_id AND t.club_id = x.club_id)
  UNION ALL SELECT 'coaches full', count(*), md5(coalesce(string_agg(to_jsonb(x)::text, '|' ORDER BY x.id), '')) FROM coaches x
  UNION ALL SELECT 'coaches excluding the target rows', count(*), md5(coalesce(string_agg(to_jsonb(x)::text, '|' ORDER BY x.id), '')) FROM coaches x WHERE x.id NOT IN (SELECT id FROM t_co)
  UNION ALL SELECT 'players full', count(*), md5(coalesce(string_agg(to_jsonb(x)::text, '|' ORDER BY x.id), '')) FROM players x
  UNION ALL SELECT 'players excluding the target rows', count(*), md5(coalesce(string_agg(to_jsonb(x)::text, '|' ORDER BY x.id), '')) FROM players x WHERE x.id NOT IN (SELECT id FROM t_pl)
  UNION ALL SELECT 'data_overrides full', count(*), md5(coalesce(string_agg(to_jsonb(x)::text, '|' ORDER BY x.id), '')) FROM data_overrides x
  UNION ALL SELECT 'data_overrides excluding the target rows', count(*), md5(coalesce(string_agg(to_jsonb(x)::text, '|' ORDER BY x.id), '')) FROM data_overrides x WHERE NOT EXISTS (SELECT 1 FROM t_do t WHERE t.entity_type = x.entity_type AND t.entity_key = x.entity_key)
  UNION ALL SELECT 'data_edits full', count(*), md5(coalesce(string_agg(to_jsonb(x)::text, '|' ORDER BY x.id), '')) FROM data_edits x
  UNION ALL SELECT 'data_edits excluding the 19 repair rows', count(*), md5(coalesce(string_agg(to_jsonb(x)::text, '|' ORDER BY x.id), '')) FROM data_edits x WHERE NOT ((x.table_name = 'matches' AND x.field_group = 'coach_assignment' AND x.row_id IN (SELECT match_id FROM t_mc))
       OR (x.table_name = 'coaches' AND x.field_group = 'identity' AND x.row_id IN (SELECT id FROM t_co))
       OR (x.table_name = 'players' AND x.field_group = 'name' AND x.row_id IN (SELECT id FROM t_pl)))
  UNION ALL SELECT 'auth_users full', count(*), md5(coalesce(string_agg(to_jsonb(x)::text, '|' ORDER BY x.id), '')) FROM auth_users x
) x ORDER BY x.what;
\o
\pset format aligned
\pset tuples_only off
ROLLBACK;
