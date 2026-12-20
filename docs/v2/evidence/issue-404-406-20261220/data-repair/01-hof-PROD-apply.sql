-- ============================================================================
-- Hall of Fame correction: APPLY (A, B, C, E; single transaction, idempotent)
-- AFLDB-ISSUE-404  (generated from one specification; DEV and production logic are identical)
-- ============================================================================
-- *** PRODUCTION PACKET. NOT EXECUTED. Written for a future, separately approved production repair. ***
-- Run only by the owner or an operator the owner authorises, after the production read-only precheck
-- (01-hof-verify.sql with expected_db=afldb_prod) matches the stated before-state and a restore-verified backup exists.
\set ON_ERROR_STOP on
\pset pager off
\encoding UTF8
-- PRODUCTION. The target is fixed; there is no override. The operator must state the intent explicitly:
--   psql ... -v production_packet_approved=yes -f <this file>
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

BEGIN;
SELECT set_config('afldb.expected_db', :'expected_db', true) AS ex, set_config('afldb.actor_email', lower(:'actor_email'), true) AS ac \gset g_
CREATE TEMP TABLE _spec (
  ord int PRIMARY KEY, dev_id int, name text NOT NULL, year smallint, grp text NOT NULL,
  before_v jsonb NOT NULL, after_v jsonb NOT NULL, ov_group text, edit_note text NOT NULL
) ON COMMIT DROP;
INSERT INTO _spec (ord, dev_id, name, year, grp, before_v, after_v, ov_group, edit_note) VALUES
  (1, NULL, 'Graham ''Polly'' Farmer', 1996, 'B-correct', '{"is_legend": false, "legend_year": null}'::jsonb, '{"is_legend": true, "legend_year": 1996}'::jsonb, 'correction', 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4B): Graham ''Polly'' Farmer was inducted in 1996 and elevated to Legend in 1996; the Legend elevation was held on a separate undated row (Graham Farmer, voided as a duplicate). Source: en.wikipedia.org/wiki/Australian_Football_Hall_of_Fame (Players and Legends tables), read 21 Dec 2026.'),
  (2, NULL, 'Haydn Bunton Jr', 1996, 'A-unlink', '{"player_id": "@SR", "link_status_value": "unique"}'::jsonb, '{"player_id": null, "link_status_value": "unmatched"}'::jsonb, NULL, 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4A): Haydn Bunton Jr (coach, born 5 Apr 1937, no VFL/AFL career) carried the player link of his father Haydn Bunton Sr (born 5 Jul 1911, seasons 1931-1942). Unlinked: no canonical player record exists for Jr. CSV route: data/awards/hall-of-fame.csv hof:47 carries the same values. Sources: Wikipedia Haydn_Bunton_Jr and Haydn_Bunton_Sr.'),
  (3, NULL, 'Haydn Bunton Sr', 1996, 'B-correct', '{"is_legend": false, "legend_year": null}'::jsonb, '{"is_legend": true, "legend_year": 1996}'::jsonb, 'correction', 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4B): Haydn Bunton Sr was inducted in 1996 and made an inaugural Legend in 1996; the Legend elevation was held on a separate undated row (Haydn Bunton Sr., voided as a duplicate). Source: en.wikipedia.org/wiki/Australian_Football_Hall_of_Fame (Players and Legends tables), read 21 Dec 2026.'),
  (4, NULL, 'John Kennedy Sr', 1996, 'B-correct', '{"is_legend": false, "legend_year": null}'::jsonb, '{"is_legend": true, "legend_year": 2020}'::jsonb, 'correction', 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4B): John Kennedy Sr was inducted (coach) in 1996 and elevated to Legend in 2020; the Legend elevation was held on a separate undated row (John Kennedy Sr., voided as a duplicate). Source: en.wikipedia.org/wiki/Australian_Football_Hall_of_Fame (Players and Legends tables), read 21 Dec 2026.'),
  (5, NULL, 'Peter Hudson', 1996, 'E-career', '{"playing_career": "1967-1974, 1963-1966, 1975-1976, 1978-1979, 1981"}'::jsonb, '{"playing_career": "1967-1974, 1977, 1963-1966, 1975-1976, 1978-1979, 1981"}'::jsonb, NULL, 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4E): added the missing 1977 Hawthorn stint to playing_career as a separate period (club-ordered convention, gap kept). CSV route: hof:87 carries the same value. Sources: AFL Tables Peter_Hudson (Hawthorn 1967-1974 and 1977, 129 games); Wikipedia Peter Hudson (Hawthorn 1967-74; 1977).'),
  (6, NULL, 'Debbie Lee', 2021, 'C-club', '{"club_name_raw": "East Brunswick Scorpions (VWFL) St Albans Spurs (VWFL)"}'::jsonb, '{"club_name_raw": "East Brunswick Scorpions (VWFL) | St Albans Spurs (VWFL)"}'::jsonb, NULL, 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4C): restored the lost club separator in club_name_raw. CSV route: hof:263 carries the same value. Source: Wikipedia Debbie_Lee (East Brunswick Scorpions 1991-1992; Sunshine YCW/St Albans Spurs 1993-2014).'),
  (7, NULL, 'Erin Phillips', 2025, 'C-club', '{"club_name_raw": "Adelaide (AFLW) Port Adelaide (AFLW)", "playing_career": "2017-2022 (S6) 2022 (S7)-2023", "notes": "no player with this name · 46 (50) 20 (3)"}'::jsonb, '{"club_name_raw": "Adelaide (AFLW) | Port Adelaide (AFLW)", "playing_career": "2017-2022 (S6), 2022 (S7)-2023", "notes": "no player with this name · 46 (50), 20 (3)"}'::jsonb, NULL, 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4C/4F): restored the lost separators in club_name_raw, playing_career and notes; S6 and S7 kept as legitimate AFLW season labels. CSV route: hof:287 carries the same values. Source: Wikipedia Erin_Phillips (Adelaide 2017-2022 (S6); Port Adelaide 2022 (S7)-2023).'),
  (8, NULL, 'Graham Farmer', NULL, 'B-void', '{"status": "active", "status_reason": null}'::jsonb, '{"status": "void", "status_reason": "AFLDB-ISSUE-404: duplicate Legend-only row for the 1996 inductee Graham ''Polly'' Farmer; his Legend elevation (1996) is now recorded on the inductee row. Source: Wikipedia, Australian Football Hall of Fame (Players and Legends tables)."}'::jsonb, 'lifecycle', 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4B): voided the duplicate Legend-only row; nothing deleted, the Legend year is kept on the inductee row. Source: en.wikipedia.org/wiki/Australian_Football_Hall_of_Fame (Players and Legends tables), read 21 Dec 2026.'),
  (9, NULL, 'Haydn Bunton Sr.', NULL, 'B-void', '{"status": "active", "status_reason": null}'::jsonb, '{"status": "void", "status_reason": "AFLDB-ISSUE-404: duplicate Legend-only row for the 1996 inductee Haydn Bunton Sr; his Legend elevation (1996) is now recorded on the inductee row. Source: Wikipedia, Australian Football Hall of Fame (Players and Legends tables)."}'::jsonb, 'lifecycle', 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4B): voided the duplicate Legend-only row; nothing deleted, the Legend year is kept on the inductee row. Source: en.wikipedia.org/wiki/Australian_Football_Hall_of_Fame (Players and Legends tables), read 21 Dec 2026.'),
  (10, NULL, 'John Kennedy Sr.', NULL, 'B-void', '{"status": "active", "status_reason": null}'::jsonb, '{"status": "void", "status_reason": "AFLDB-ISSUE-404: duplicate Legend-only row for the 1996 inductee John Kennedy Sr; his Legend elevation (2020) is now recorded on the inductee row. Source: Wikipedia, Australian Football Hall of Fame (Players and Legends tables)."}'::jsonb, 'lifecycle', 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4B): voided the duplicate Legend-only row; nothing deleted, the Legend year is kept on the inductee row. Source: en.wikipedia.org/wiki/Australian_Football_Hall_of_Fame (Players and Legends tables), read 21 Dec 2026.');

DO $hof$
DECLARE
  v_expected text := current_setting('afldb.expected_db');
  v_email text := current_setting('afldb.actor_email');
  v_src smallint; v_actor int; a auth_users%ROWTYPE; v_n int;
  v_sr_player int; s record; h hall_of_fame%ROWTYPE;
  v_before jsonb; v_cur jsonb; v_key text; v_state text;
  n_before int := 0; n_after int := 0; n_other int := 0;
  v_total_before int; v_total_after int; v_rows int;
  v_extras_ok boolean; v_summary text := '';
BEGIN
  IF v_expected <> 'afldb_prod' THEN
    RAISE EXCEPTION 'STOP: this packet targets afldb_prod only, expected_db is %', v_expected;
  END IF;
  IF current_database() <> 'afldb_prod' THEN
    RAISE EXCEPTION 'STOP: connected to % but this packet targets afldb_prod', current_database();
  END IF;
  -- The attribution-only actor must already exist and be exactly that (00-actor-apply.sql): disabled, no password, no TOTP,
  -- no counter, no temporary-password flag, no delegated admin power, no sessions, no open invite.
  SELECT count(*) INTO v_n FROM auth_users WHERE lower(email) = v_email;
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'STOP: % auth_users rows match %; run the actor step first', v_n, v_email;
  END IF;
  SELECT * INTO a FROM auth_users WHERE lower(email) = v_email;
  IF a.email <> v_email OR a.role <> 'super_admin' OR a.disabled_at IS NULL OR a.password_hash IS NOT NULL
     OR a.totp_secret IS NOT NULL OR a.totp_last_step IS NOT NULL OR a.must_change_password
     OR a.password_changed_at IS NOT NULL OR a.can_manage_admins
     OR EXISTS (SELECT 1 FROM auth_sessions xs WHERE xs.user_id = a.id)
     OR EXISTS (SELECT 1 FROM admin_invites i WHERE lower(i.email) = v_email AND i.used_at IS NULL
                AND i.revoked_at IS NULL AND i.expires_at > now()) THEN
    RAISE EXCEPTION 'STOP: auth_users % is not the exact attribution-only actor; nothing written', a.id;
  END IF;
  v_actor := a.id;
  -- Stable identity, never a name alone: the player linked to Haydn Bunton Sr must be the footballer born 1911-07-05.
  SELECT id INTO v_src FROM sources WHERE key = 'wikipedia';
  IF v_src IS NULL THEN RAISE EXCEPTION 'STOP: source wikipedia not found'; END IF;
  SELECT count(*) INTO v_n FROM hall_of_fame WHERE name = 'Haydn Bunton Sr' AND inducted_year = 1996 AND source_id = v_src;
  IF v_n <> 1 THEN RAISE EXCEPTION 'STOP: % Haydn Bunton Sr (1996) rows', v_n; END IF;
  SELECT player_id INTO v_sr_player FROM hall_of_fame WHERE name = 'Haydn Bunton Sr' AND inducted_year = 1996 AND source_id = v_src;
  IF v_sr_player IS NULL OR NOT EXISTS (SELECT 1 FROM players p WHERE p.id = v_sr_player
        AND p.display_name = 'Haydn Bunton' AND p.dob = DATE '1911-07-05') THEN
    RAISE EXCEPTION 'STOP: the player linked to Haydn Bunton Sr is not Haydn Bunton born 1911-07-05';
  END IF;
  IF (SELECT count(*) FROM players WHERE display_name ILIKE '%bunton%') <> 1 THEN
    RAISE EXCEPTION 'STOP: a second player record matching Bunton exists; Jr identity must be re-decided';
  END IF;
  CREATE TEMP TABLE _state (ord int PRIMARY KEY, id int, state text, extras_ok boolean) ON COMMIT DROP;
  FOR s IN SELECT * FROM _spec ORDER BY ord LOOP
    SELECT count(*) INTO v_n FROM hall_of_fame
     WHERE name = s.name AND inducted_year IS NOT DISTINCT FROM s.year AND source_id = v_src;
    IF v_n <> 1 THEN RAISE EXCEPTION 'STOP: % rows for key (%, %)', v_n, s.name, s.year; END IF;
    SELECT * INTO h FROM hall_of_fame WHERE name = s.name AND inducted_year IS NOT DISTINCT FROM s.year AND source_id = v_src;
    IF s.dev_id IS NOT NULL AND h.id <> s.dev_id THEN
      RAISE EXCEPTION 'STOP: key (%, %) is hall_of_fame.id %, expected %', s.name, s.year, h.id, s.dev_id;
    END IF;
    v_before := CASE WHEN s.before_v->>'player_id' = '@SR' THEN jsonb_set(s.before_v, '{player_id}', to_jsonb(v_sr_player)) ELSE s.before_v END;
    v_cur := to_jsonb(h);
    v_state := CASE
      WHEN NOT EXISTS (SELECT 1 FROM jsonb_object_keys(v_before) k WHERE (v_cur -> k) IS DISTINCT FROM (v_before -> k)) THEN 'before'
      WHEN NOT EXISTS (SELECT 1 FROM jsonb_object_keys(s.after_v) k WHERE (v_cur -> k) IS DISTINCT FROM (s.after_v -> k)) THEN 'after'
      ELSE 'other' END;
    v_key := 'wikipedia:' || s.name || '|' || COALESCE(s.year::text, '');
    -- Extras that must agree with the state: the override row, the audit row and (row 47) the link decision.
    v_extras_ok := true;
    IF v_state = 'before' THEN
      IF s.ov_group IS NOT NULL AND EXISTS (SELECT 1 FROM data_overrides WHERE entity_type = 'hall_of_fame' AND entity_key = v_key) THEN v_extras_ok := false; END IF;
      IF EXISTS (SELECT 1 FROM data_edits WHERE table_name = 'hall_of_fame' AND row_id = h.id AND admin_user_id = v_actor
                  AND note LIKE 'AFLDB-ISSUE-404%') THEN v_extras_ok := false; END IF;
      IF s.ord = 2 AND EXISTS (SELECT 1 FROM player_link_resolutions WHERE target_table = 'hall_of_fame' AND target_id = h.id) THEN v_extras_ok := false; END IF;
    ELSIF v_state = 'after' THEN
      IF s.ov_group IS NOT NULL AND (SELECT count(*) FROM data_overrides WHERE entity_type = 'hall_of_fame' AND entity_key = v_key
              AND field_group = s.ov_group AND is_active AND admin_user_id = v_actor AND override_values = s.after_v) <> 1 THEN v_extras_ok := false; END IF;
      IF s.ov_group IS NOT NULL AND (SELECT count(*) FROM data_overrides WHERE entity_type = 'hall_of_fame' AND entity_key = v_key) <> 1 THEN v_extras_ok := false; END IF;
      IF (SELECT count(*) FROM data_edits WHERE table_name = 'hall_of_fame' AND row_id = h.id AND admin_user_id = v_actor
                  AND note = s.edit_note) <> 1 THEN v_extras_ok := false; END IF;
      IF s.ord = 2 AND (SELECT count(*) FROM player_link_resolutions WHERE target_table = 'hall_of_fame' AND target_id = h.id
                  AND action = 'confirmed_unlinked' AND admin_user_id = v_actor AND player_id IS NULL) <> 1 THEN v_extras_ok := false; END IF;
    END IF;
    IF v_state = 'before' AND v_extras_ok THEN n_before := n_before + 1;
    ELSIF v_state = 'after' AND v_extras_ok THEN n_after := n_after + 1;
    ELSE n_other := n_other + 1; END IF;
    INSERT INTO _state VALUES (s.ord, h.id, v_state, v_extras_ok);
    v_summary := v_summary || format('%s:%s:%s%s ', s.ord, h.id, v_state, CASE WHEN v_extras_ok THEN '' ELSE '(extras differ)' END);
  END LOOP;
  RAISE NOTICE 'state by spec row (ord:id:state): %', v_summary;
  IF n_after = 10 THEN
    RAISE NOTICE 'ALREADY APPLIED: all 10 rows, 6 overrides, 10 audit rows and the link decision are in the after-state; nothing written';
    RETURN;
  END IF;
  IF n_before <> 10 THEN
    RAISE EXCEPTION 'STOP: before=% after=% other=%; the rows are not uniformly in the expected before-state. Nothing written.', n_before, n_after, n_other;
  END IF;
  SELECT count(*) INTO v_total_before FROM hall_of_fame;

  FOR s IN SELECT * FROM _spec ORDER BY ord LOOP
    SELECT * INTO h FROM hall_of_fame WHERE name = s.name AND inducted_year IS NOT DISTINCT FROM s.year AND source_id = v_src;
    v_before := CASE WHEN s.before_v->>'player_id' = '@SR' THEN jsonb_set(s.before_v, '{player_id}', to_jsonb(v_sr_player)) ELSE s.before_v END;
    v_key := 'wikipedia:' || s.name || '|' || COALESCE(s.year::text, '');
    UPDATE hall_of_fame x SET
        player_id         = CASE WHEN s.after_v ? 'player_id' THEN (s.after_v->>'player_id')::int ELSE x.player_id END,
        link_status_value = CASE WHEN s.after_v ? 'link_status_value' THEN (s.after_v->>'link_status_value')::link_status ELSE x.link_status_value END,
        is_legend         = CASE WHEN s.after_v ? 'is_legend' THEN (s.after_v->>'is_legend')::boolean ELSE x.is_legend END,
        legend_year       = CASE WHEN s.after_v ? 'legend_year' THEN (s.after_v->>'legend_year')::smallint ELSE x.legend_year END,
        club_name_raw     = CASE WHEN s.after_v ? 'club_name_raw' THEN s.after_v->>'club_name_raw' ELSE x.club_name_raw END,
        playing_career    = CASE WHEN s.after_v ? 'playing_career' THEN s.after_v->>'playing_career' ELSE x.playing_career END,
        notes             = CASE WHEN s.after_v ? 'notes' THEN s.after_v->>'notes' ELSE x.notes END,
        status            = CASE WHEN s.after_v ? 'status' THEN s.after_v->>'status' ELSE x.status END,
        status_reason     = CASE WHEN s.after_v ? 'status_reason' THEN s.after_v->>'status_reason' ELSE x.status_reason END,
        updated_at        = now()
      WHERE x.id = h.id;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows <> 1 THEN RAISE EXCEPTION 'STOP: update of hall_of_fame.id % touched % rows', h.id, v_rows; END IF;

    IF s.ov_group IS NOT NULL THEN
      INSERT INTO data_overrides (entity_type, entity_key, field_group, override_values, admin_user_id, is_active, updated_at)
      VALUES ('hall_of_fame', v_key, s.ov_group, s.after_v, v_actor, true, now());
    END IF;

    INSERT INTO data_edits (table_name, row_id, field_group, old_values, new_values, admin_user_id, note)
    VALUES ('hall_of_fame', h.id,
            CASE s.grp WHEN 'B-void' THEN 'hall_of_fame_voided' ELSE 'hall_of_fame_corrected' END,
            v_before,
            jsonb_build_object('entity_key', v_key, 'lineage_identity', s.name || '|' || COALESCE(s.year::text, ''),
                               'name', s.name, 'inducted_year', s.year) || s.after_v,
            v_actor, s.edit_note);

    IF s.ord = 2 THEN
      INSERT INTO player_link_resolutions (target_table, target_id, action, player_id, previous_status, admin_user_id, note)
      VALUES ('hall_of_fame', h.id, 'confirmed_unlinked', NULL, 'unmatched', v_actor, 'AFLDB-ISSUE-404 (owner decision 20 Dec 2026, 4A): Haydn Bunton Jr (coach, born 1937) is not a VFL/AFL player and has no canonical player record; his father Haydn Bunton Sr is player ''Haydn Bunton'' (born 1911-07-05). Confirmed genuinely unlinked so a reload or the suggestion queue cannot relink him to his father.');
    END IF;
  END LOOP;

  SELECT count(*) INTO v_total_after FROM hall_of_fame;
  IF v_total_after <> v_total_before THEN
    RAISE EXCEPTION 'STOP: hall_of_fame row count changed % -> %', v_total_before, v_total_after;
  END IF;
  RAISE NOTICE 'APPLIED: 10 hall_of_fame rows updated (row count unchanged at %), 6 overrides, 10 audit rows, 1 link decision, actor auth_users.id %',
               v_total_after, v_actor;
END
$hof$;

-- Read-back inside the same transaction, before COMMIT.
SELECT h.id, h.name, h.inducted_year AS year, h.player_id, h.link_status_value::text AS link, h.is_legend AS legend, h.legend_year AS legend_yr,
       h.status, left(h.club_name_raw, 40) AS club, left(h.playing_career, 60) AS career
  FROM hall_of_fame h JOIN _spec s ON s.name = h.name AND s.year IS NOT DISTINCT FROM h.inducted_year
 WHERE h.source_id = (SELECT id FROM sources WHERE key = 'wikipedia') ORDER BY s.ord;
SELECT status, count(*) AS rows, count(*) FILTER (WHERE is_legend) AS legend_flagged FROM hall_of_fame GROUP BY status ORDER BY status;
COMMIT;
