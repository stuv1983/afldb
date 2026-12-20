-- ============================================================================
-- Attribution-only actor: REMOVE (only if exact and unreferenced)
-- AFLDB-ISSUE-404, owner decision 21 Dec 2026 (Option 1): dedicated DISABLED attribution-only actor.
-- Purpose of the account: "AFLDB automated data corrections (attribution only; cannot sign in)".
-- ============================================================================
-- *** PRODUCTION PACKET. NOT EXECUTED. Written for a future, separately approved production repair. ***
-- Run only by the owner or an operator the owner authorises; production_packet_approved=yes must be passed explicitly.
\set ON_ERROR_STOP on
\pset pager off
\encoding UTF8
\if :{?production_packet_approved}
\else
  \echo 'STOP: production_packet_approved is not set. This packet is not executed without the owner''s approval.'
  \quit
\endif
\if :production_packet_approved
\else
  \echo 'STOP: production_packet_approved is not true.'
  \quit
\endif
\set expected_db afldb_prod
\if :{?actor_email}
\else
  \set actor_email system-data-corrections@afldb.com
\endif
\set actor_role super_admin

BEGIN;
SELECT set_config('afldb.expected_db', :'expected_db', true) AS ex, set_config('afldb.actor_email', lower(:'actor_email'), true) AS ac,
       set_config('afldb.actor_role', :'actor_role', true) AS ro \gset g_
DO $actor$
DECLARE
  v_expected text := current_setting('afldb.expected_db');
  v_email text := current_setting('afldb.actor_email');
  v_role text := current_setting('afldb.actor_role');
  r auth_users%ROWTYPE; v_n int; v_refs text;
BEGIN
  IF v_expected <> 'afldb_prod' OR current_database() <> 'afldb_prod' THEN
    RAISE EXCEPTION 'STOP: this packet targets afldb_prod only (expected_db %, connected to %)', v_expected, current_database();
  END IF;
  SELECT count(*) INTO v_n FROM auth_users WHERE lower(email) = v_email;
  IF v_n = 0 THEN RAISE NOTICE 'ACTOR ABSENT: nothing to remove; 0 writes'; RETURN; END IF;
  IF v_n > 1 THEN RAISE EXCEPTION 'STOP: % rows match %', v_n, v_email; END IF;
  SELECT * INTO r FROM auth_users WHERE lower(email) = v_email;
  IF r.email <> v_email OR r.role <> v_role OR r.disabled_at IS NULL OR r.password_hash IS NOT NULL OR r.totp_secret IS NOT NULL
     OR r.totp_last_step IS NOT NULL OR r.must_change_password OR r.password_changed_at IS NOT NULL OR r.can_manage_admins
     OR EXISTS (SELECT 1 FROM auth_sessions s WHERE s.user_id = r.id) THEN
    RAISE EXCEPTION 'STOP: auth_users % is not the exact attribution-only actor; it is NOT removed', r.id;
  END IF;
  v_refs := concat_ws('; ',
    CASE WHEN EXISTS (SELECT 1 FROM data_overrides WHERE admin_user_id = r.id) THEN 'data_overrides' END,
    CASE WHEN EXISTS (SELECT 1 FROM data_edits WHERE admin_user_id = r.id) THEN 'data_edits' END,
    CASE WHEN EXISTS (SELECT 1 FROM player_link_resolutions WHERE admin_user_id = r.id) THEN 'player_link_resolutions' END,
    CASE WHEN EXISTS (SELECT 1 FROM admin_invites WHERE invited_by = r.id) THEN 'admin_invites' END);
  IF v_refs <> '' THEN RAISE EXCEPTION 'STOP: auth_users % is still referenced by: %. Roll those repairs back first.', r.id, v_refs; END IF;
  DELETE FROM auth_users WHERE id = r.id;
  RAISE NOTICE 'ACTOR REMOVED: auth_users.id % (%); 1 write', r.id, v_email;
END
$actor$;
COMMIT;
