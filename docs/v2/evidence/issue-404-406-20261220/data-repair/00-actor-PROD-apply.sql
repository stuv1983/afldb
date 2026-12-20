-- ============================================================================
-- Attribution-only actor: CREATE OR VERIFY EXACT (never updates an existing row)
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
  r auth_users%ROWTYPE; v_n int; v_id int; v_problems text;
BEGIN
  IF v_expected <> 'afldb_prod' OR current_database() <> 'afldb_prod' THEN
    RAISE EXCEPTION 'STOP: this packet targets afldb_prod only (expected_db %, connected to %)', v_expected, current_database();
  END IF;
  IF v_role NOT IN ('contributor', 'admin', 'super_admin') THEN RAISE EXCEPTION 'STOP: role % is not one auth_users.role allows', v_role; END IF;
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN RAISE EXCEPTION 'STOP: % is not a valid email address', v_email; END IF;

  -- Accepting an invite upserts credentials onto the row and clears disabled_at (src/app/admin/invite/[token]/actions.ts), so an
  -- open invite for this address means the actor could be made sign-in capable.
  SELECT count(*) INTO v_n FROM admin_invites WHERE lower(email) = v_email AND used_at IS NULL AND revoked_at IS NULL AND expires_at > now();
  IF v_n <> 0 THEN RAISE EXCEPTION 'STOP: % open admin invite(s) exist for %. Nothing written.', v_n, v_email; END IF;

  SELECT count(*) INTO v_n FROM auth_users WHERE lower(email) = v_email;
  IF v_n > 1 THEN RAISE EXCEPTION 'STOP: % auth_users rows match % case-insensitively. Nothing written.', v_n, v_email; END IF;

  IF v_n = 1 THEN
    SELECT * INTO r FROM auth_users WHERE lower(email) = v_email;
    v_problems := concat_ws('; ',
      CASE WHEN r.email <> v_email THEN 'its email is not exactly ' || v_email END,
      CASE WHEN r.role <> v_role THEN format('its role is %s, not %s', r.role, v_role) END,
      CASE WHEN r.disabled_at IS NULL THEN 'it is enabled' END,
      CASE WHEN r.password_hash IS NOT NULL THEN 'it holds a password credential' END,
      CASE WHEN r.totp_secret IS NOT NULL THEN 'it holds a TOTP credential' END,
      CASE WHEN r.totp_last_step IS NOT NULL THEN 'it has a TOTP sign-in counter' END,
      CASE WHEN r.must_change_password THEN 'it carries a temporary-password flag' END,
      CASE WHEN r.password_changed_at IS NOT NULL THEN 'it records a password change' END,
      CASE WHEN r.can_manage_admins THEN 'it holds delegated can_manage_admins' END,
      CASE WHEN EXISTS (SELECT 1 FROM auth_sessions s WHERE s.user_id = r.id) THEN 'it has auth session(s)' END);
    IF v_problems <> '' THEN
      RAISE EXCEPTION 'STOP: auth_users % already holds % but is not a suitable attribution-only actor: %. It was NOT modified; nothing written.', r.id, v_email, v_problems;
    END IF;
    RAISE NOTICE 'ACTOR VERIFIED, UNCHANGED: auth_users.id % (%), role %, disabled, no password, no TOTP; 0 writes', r.id, v_email, v_role;
    RETURN;
  END IF;

  -- Mirrors insertAttributionOnlyActor (tools/migration/rebuild_manual_registrations.ts): email, role, NULL password hash,
  -- NULL TOTP secret, disabled_at set at creation; every other column keeps its schema default.
  INSERT INTO auth_users (email, role, password_hash, totp_secret, disabled_at)
  VALUES (v_email, v_role, NULL, NULL, now()) RETURNING id INTO v_id;

  SELECT * INTO r FROM auth_users WHERE id = v_id;
  IF lower(r.email) <> v_email OR r.role <> v_role OR r.disabled_at IS NULL OR r.password_hash IS NOT NULL OR r.totp_secret IS NOT NULL
     OR r.totp_last_step IS NOT NULL OR r.must_change_password OR r.password_changed_at IS NOT NULL OR r.can_manage_admins
     OR EXISTS (SELECT 1 FROM auth_sessions s WHERE s.user_id = r.id) THEN
    RAISE EXCEPTION 'STOP: read-back of the new auth_users % does not meet the attribution-only contract. Rolled back.', v_id;
  END IF;
  RAISE NOTICE 'ACTOR CREATED: auth_users.id % (%), role %, disabled, no password, no TOTP; 1 write', v_id, v_email, v_role;
END
$actor$;

SELECT id, email, role, disabled_at IS NOT NULL AS disabled, password_hash IS NULL AS no_password, totp_secret IS NULL AS no_totp,
       totp_last_step IS NULL AS no_totp_counter, NOT must_change_password AS no_temp_flag, NOT can_manage_admins AS no_delegated_power,
       (SELECT count(*) FROM auth_sessions s WHERE s.user_id = u.id) AS sessions
  FROM auth_users u WHERE lower(email) = lower(:'actor_email');
COMMIT;
