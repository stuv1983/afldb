-- ============================================================================
-- Hall of Fame correction: VERIFY, revision 2 (AFLDB-ISSUE-362 D-362-3; AFLDB-ISSUE-408)
-- Same checks, columns and rows as ../01-hof-verify.sql. What differs: every fingerprint row goes to a host-only file
-- (:fp_out, 0600), the actor's address is not printed, and three counts say whether the repair itself is in place. Run it through i408-verify.sh, which compares EQUAL / DIFFER.
-- ============================================================================
\set ON_ERROR_STOP on
\pset pager off
\encoding UTF8
-- Read-only. expected_db: afldb_dev (default), a *_rehearsal database, or afldb_prod for the PRODUCTION PRE-CHECK (read-only).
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
BEGIN READ ONLY;
SELECT set_config('afldb.expected_db', :'expected_db', true) AS ex, set_config('afldb.actor_email', lower(:'actor_email'), true) AS ac \gset g_
DO $v$
BEGIN
  IF current_setting('transaction_read_only') <> 'on' THEN RAISE EXCEPTION 'STOP: session is not read-only'; END IF;
  IF current_database() <> current_setting('afldb.expected_db') THEN
    RAISE EXCEPTION 'STOP: connected to % but expected_db is %', current_database(), current_setting('afldb.expected_db');
  END IF;
  IF NOT (current_setting('afldb.expected_db') IN ('afldb_dev', 'afldb_prod') OR current_setting('afldb.expected_db') ~ '^afldb_i404_[a-z0-9_]+_rehearsal$') THEN
    RAISE EXCEPTION 'STOP: unexpected expected_db';
  END IF;
END
$v$;

\echo == target
SELECT current_database() AS db, current_setting('transaction_read_only') AS read_only;

\echo == the ten target rows by natural key
WITH spec(ord, name, year) AS (VALUES
  (1,'Graham ''Polly'' Farmer',1996),(2,'Haydn Bunton Jr',1996),(3,'Haydn Bunton Sr',1996),(4,'John Kennedy Sr',1996),
  (5,'Peter Hudson',1996),(6,'Debbie Lee',2021),(7,'Erin Phillips',2025),(8,'Graham Farmer',NULL),(9,'Haydn Bunton Sr.',NULL),(10,'John Kennedy Sr.',NULL))
SELECT s.ord, h.id, h.name, h.inducted_year AS year, h.player_id, h.link_status_value::text AS link, h.is_legend AS legend, h.legend_year,
       h.status, h.club_name_raw, h.playing_career, h.notes, left(h.status_reason, 70) AS reason, h.import_batch_id AS batch
  FROM spec s LEFT JOIN hall_of_fame h ON h.name = s.name AND h.inducted_year IS NOT DISTINCT FROM s.year
   AND h.source_id = (SELECT id FROM sources WHERE key = 'wikipedia')
 ORDER BY s.ord;

\echo == counts
SELECT count(*) AS total, count(*) FILTER (WHERE status = 'active') AS active, count(*) FILTER (WHERE status = 'void') AS void,
       count(*) FILTER (WHERE status = 'active' AND is_legend) AS active_legend_flagged,
       count(*) FILTER (WHERE status = 'active' AND player_id IS NOT NULL) AS active_linked,
       count(*) FILTER (WHERE status = 'active' AND player_id IS NULL) AS active_unlinked,
       count(*) FILTER (WHERE status = 'active' AND category = 'legend') AS active_category_legend
  FROM hall_of_fame;
\echo == active hall_of_fame rows sharing one player_id (expected after repair: none)
SELECT player_id, count(*) AS rows, string_agg(name, ' / ' ORDER BY id) AS names FROM hall_of_fame
 WHERE status = 'active' AND player_id IS NOT NULL GROUP BY player_id HAVING count(*) > 1;

\echo == overrides, audit rows and link decision written by this repair (empty before apply)
SELECT o.id, o.entity_key, o.field_group, o.is_active, o.admin_user_id, o.override_values FROM data_overrides o
 WHERE o.entity_type = 'hall_of_fame' ORDER BY o.id;
SELECT e.id, e.row_id, e.field_group, e.admin_user_id, left(e.note, 60) AS note FROM data_edits e WHERE e.table_name = 'hall_of_fame' ORDER BY e.id;
SELECT r.id, r.target_id, r.action, r.player_id, r.previous_status::text AS previous_status, r.admin_user_id, left(r.note, 60) AS note
  FROM player_link_resolutions r WHERE r.target_table = 'hall_of_fame' ORDER BY r.id;

\echo == actor
SELECT id, role, disabled_at IS NOT NULL AS disabled, password_hash IS NULL AS no_password, totp_secret IS NULL AS no_totp,
       totp_last_step IS NULL AS no_totp_counter, NOT must_change_password AS no_temp_flag, NOT can_manage_admins AS no_delegated_power,
       (SELECT count(*) FROM auth_sessions s WHERE s.user_id = u.id) AS sessions
  FROM auth_users u WHERE lower(email) = lower(:'actor_email');

\echo == fingerprints of everything OUTSIDE the target keys: host-only, compared by i408-verify.sh
-- Host-only from here to the closing \o: these rows go to :fp_out and never to the screen (the script prints the counts).
\pset format unaligned
\pset tuples_only on
\pset fieldsep '|'
\o :fp_out
SELECT 'db', current_database(), (SELECT oid FROM pg_database WHERE datname = current_database());
-- Is the repair in place? 0, 0, 0 before it; 10, 6, 1 after it. A target row counts when it holds every value that this repair's
-- own audit row recorded for it.
WITH spec(name, year) AS (VALUES
  ('Graham ''Polly'' Farmer',1996),('Haydn Bunton Jr',1996),('Haydn Bunton Sr',1996),('John Kennedy Sr',1996),('Peter Hudson',1996),
  ('Debbie Lee',2021),('Erin Phillips',2025),('Graham Farmer',NULL),('Haydn Bunton Sr.',NULL),('John Kennedy Sr.',NULL)),
actor AS (SELECT id FROM auth_users WHERE lower(email) = lower(:'actor_email'))
SELECT 'chk', 'target rows holding the values this repair recorded', count(DISTINCT h.id)
  FROM spec s JOIN hall_of_fame h ON h.name = s.name AND h.inducted_year IS NOT DISTINCT FROM s.year
   AND h.source_id = (SELECT id FROM sources WHERE key = 'wikipedia')
  JOIN data_edits e ON e.table_name = 'hall_of_fame' AND e.row_id = h.id AND e.note LIKE 'AFLDB-ISSUE-404%' AND e.admin_user_id = (SELECT id FROM actor)
 WHERE to_jsonb(h) @> (e.new_values - 'entity_key' - 'lineage_identity');
SELECT 'chk', 'active overrides of this repair on the 6 target keys', count(*)
  FROM data_overrides o WHERE o.entity_type = 'hall_of_fame' AND o.is_active
   AND o.admin_user_id = (SELECT id FROM auth_users WHERE lower(email) = lower(:'actor_email')) AND o.entity_key IN (
    'wikipedia:Graham ''Polly'' Farmer|1996', 'wikipedia:Haydn Bunton Sr|1996', 'wikipedia:John Kennedy Sr|1996',
    'wikipedia:Graham Farmer|', 'wikipedia:Haydn Bunton Sr.|', 'wikipedia:John Kennedy Sr.|');
SELECT 'chk', 'link decisions of this repair on Haydn Bunton Jr', count(*)
  FROM player_link_resolutions r WHERE r.target_table = 'hall_of_fame' AND r.action = 'confirmed_unlinked'
   AND r.admin_user_id = (SELECT id FROM auth_users WHERE lower(email) = lower(:'actor_email'))
   AND r.target_id = (SELECT id FROM hall_of_fame WHERE name = 'Haydn Bunton Jr' AND inducted_year = 1996
        AND source_id = (SELECT id FROM sources WHERE key = 'wikipedia'));
WITH spec(name, year) AS (VALUES
  ('Graham ''Polly'' Farmer',1996),('Haydn Bunton Jr',1996),('Haydn Bunton Sr',1996),('John Kennedy Sr',1996),('Peter Hudson',1996),
  ('Debbie Lee',2021),('Erin Phillips',2025),('Graham Farmer',NULL),('Haydn Bunton Sr.',NULL),('John Kennedy Sr.',NULL))
SELECT 'fp', 'hall_of_fame excluding the 10 targets' AS what, count(*) AS rows,
       md5(COALESCE(string_agg(row_to_json(h)::text, '|' ORDER BY h.id), '')) AS md5
  FROM hall_of_fame h WHERE NOT EXISTS (SELECT 1 FROM spec s WHERE s.name = h.name AND s.year IS NOT DISTINCT FROM h.inducted_year);
SELECT 'fp', 'data_overrides excluding the 6 target keys' AS what, count(*) AS rows,
       md5(COALESCE(string_agg(row_to_json(o)::text, '|' ORDER BY o.id), '')) AS md5
  FROM data_overrides o WHERE NOT (o.entity_type = 'hall_of_fame' AND o.entity_key IN (
    'wikipedia:Graham ''Polly'' Farmer|1996', 'wikipedia:Haydn Bunton Sr|1996', 'wikipedia:John Kennedy Sr|1996',
    'wikipedia:Graham Farmer|', 'wikipedia:Haydn Bunton Sr.|', 'wikipedia:John Kennedy Sr.|'));
SELECT 'fp', 'player_link_resolutions excluding hall_of_fame Haydn Bunton Jr' AS what, count(*) AS rows,
       md5(COALESCE(string_agg(row_to_json(r)::text, '|' ORDER BY r.id), '')) AS md5
  FROM player_link_resolutions r WHERE NOT (r.target_table = 'hall_of_fame' AND r.target_id IS NOT DISTINCT FROM
    (SELECT id FROM hall_of_fame WHERE name = 'Haydn Bunton Jr' AND inducted_year = 1996
        AND source_id = (SELECT id FROM sources WHERE key = 'wikipedia')));
SELECT 'fp', 'data_edits excluding hall_of_fame rows written by this repair' AS what, count(*) AS rows,
       md5(COALESCE(string_agg(row_to_json(e)::text, '|' ORDER BY e.id), '')) AS md5
  FROM data_edits e WHERE NOT (e.table_name = 'hall_of_fame' AND COALESCE(e.note, '') LIKE 'AFLDB-ISSUE-404%');
SELECT 'fp', 'auth_users excluding the actor (credential presence, not values)' AS what, count(*) AS rows,
       md5(COALESCE(string_agg(concat_ws(',', u.id, u.email, u.role, u.disabled_at IS NOT NULL, u.password_hash IS NOT NULL,
           u.totp_secret IS NOT NULL, u.can_manage_admins, u.must_change_password), '|' ORDER BY u.id), '')) AS md5
  FROM auth_users u WHERE lower(u.email) <> lower(:'actor_email');
SELECT 'fp', 'auth_sessions (all)' AS what, count(*) AS rows, md5(COALESCE(string_agg(s.id::text || ':' || s.user_id::text, '|' ORDER BY s.id), '')) AS md5 FROM auth_sessions s;
\o
\pset format aligned
\pset tuples_only off
SELECT 'coaches + match_coaches (row counts only)' AS what, (SELECT count(*) FROM coaches) AS coaches, (SELECT count(*) FROM match_coaches) AS match_coaches;
COMMIT;
