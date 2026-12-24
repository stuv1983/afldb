-- Synthetic rows for the r2 rehearsal. _spec, _asg and _nm are the packets' own target lists (temporary tables).
INSERT INTO sources (key, name, kind) VALUES ('wikipedia','Wikipedia','scrape'), ('afltables','AFL Tables','scrape') ON CONFLICT (key) DO NOTHING;
INSERT INTO seasons (year, league) VALUES (1940, 'VFL');
INSERT INTO clubs (slug, name, short_name, abbreviation, current_identity_id, legacy_club_hist)
SELECT CASE n WHEN 'North Melbourne' THEN 'north-melbourne' ELSE 'syn-' || o END, n, n, 'S' || o, o, n
  FROM (SELECT n, row_number() OVER (ORDER BY n) AS o FROM (SELECT DISTINCT unnest(ARRAY[split_part(match_key,'|',4), split_part(match_key,'|',5)]) AS n FROM _asg) a) b;
INSERT INTO players (id, display_name, sort_name, search_name, slug, given_name, surname, dob, dob_confidence) OVERRIDING SYSTEM VALUE
SELECT 1000 + ord, p_old, p_surname || ', ' || p_given, afldb_normalise_name(p_old), 'syn-p' || ord, p_given, p_surname, DATE '1920-01-01' + ord, (SELECT min(e) FROM unnest(enum_range(NULL::value_confidence)) e WHERE e <> 'unknown') FROM _nm;
INSERT INTO players (id, display_name, sort_name, search_name, slug, given_name, surname, dob, dob_confidence) OVERRIDING SYSTEM VALUE VALUES
  (1, 'Haydn Bunton', 'Bunton, Haydn', 'haydn bunton', 'haydn-bunton', 'Haydn', 'Bunton', '1911-07-05', (SELECT min(e) FROM unnest(enum_range(NULL::value_confidence)) e WHERE e <> 'unknown')),
  (2, 'Jim Adamson', 'Adamson, Jim', 'jim adamson', 'jim-adamson', 'Jim', 'Adamson', '1905-08-01', (SELECT min(e) FROM unnest(enum_range(NULL::value_confidence)) e WHERE e <> 'unknown'));
INSERT INTO external_identities (source_id, external_id, player_id, status)
SELECT (SELECT id FROM sources WHERE key = 'afltables'), player_path, 1000 + ord, 'unique' FROM _nm;
INSERT INTO coaches (id, afltables_coach_path, name_key, display_name, given_name, surname, dob, player_id, link_status_value, afltables_profile_path, source_games_coached, source_id, source_record_id) OVERRIDING SYSTEM VALUE
SELECT 1000 + ord, coach_path, name_key, old_name, given, surname, DATE '1920-01-01' + ord, 1000 + ord, 'unique', player_path, 1, (SELECT id FROM sources WHERE key = 'afltables'), coach_path FROM _nm;
INSERT INTO coaches (id, afltables_coach_path, name_key, display_name, given_name, surname, dob, player_id, link_status_value, afltables_profile_path, source_games_coached, source_id, source_record_id) OVERRIDING SYSTEM VALUE VALUES
  (1, 'coaches/Jim_Adamson.html', 'Adamson, Jim', 'Jim Adamson', 'Jim', 'Adamson', '1905-08-01', 2, 'unique', 'players/J/Jim_Adamson.html', 11, (SELECT id FROM sources WHERE key = 'afltables'), 'a'),
  (2, 'coaches/Len_Thomas.html', 'Thomas, Len', 'Len Thomas', 'Len', 'Thomas', NULL, NULL, 'unmatched', NULL, 7, (SELECT id FROM sources WHERE key = 'afltables'), 't');
INSERT INTO matches (id, match_key, season, round_code, round_number, round_type, is_final, match_date, venue_raw, home_club_id, away_club_id, home_score, away_score, result, winner_club_id, margin, attendance_status) OVERRIDING SYSTEM VALUE
SELECT i, k, 1940, r, r::int, 'home_and_away', false, d, 'Synthetic', h, a, hs, s, CASE WHEN hs > s THEN 'home_win' ELSE 'away_win' END::match_result, CASE WHEN hs > s THEN h ELSE a END, abs(hs - s),
       (SELECT min(e) FROM unnest(enum_range(NULL::coverage_status)) e WHERE e <> 'complete')
  FROM (SELECT ord + 100 AS i, match_key AS k, round_code AS r, match_date AS d, hc.id AS h, ac.id AS a,
               CASE WHEN hc.slug = 'north-melbourne' THEN nm_score ELSE opp_score END AS hs, CASE WHEN hc.slug = 'north-melbourne' THEN opp_score ELSE nm_score END AS s
          FROM _asg JOIN clubs hc ON hc.name = split_part(match_key,'|',4) JOIN clubs ac ON ac.name = split_part(match_key,'|',5)
        UNION ALL
        SELECT g, 'synthetic-' || g, g::text, DATE '1940-04-20' + 7 * g, n.id, o.id, 50, 60
          FROM generate_series(1, 7) g, (SELECT id FROM clubs WHERE slug = 'north-melbourne') n, (SELECT min(id) AS id FROM clubs WHERE slug <> 'north-melbourne') o) x;
INSERT INTO match_coaches (match_id, club_id, coach_id, source_id, source_record_id)
SELECT g, (SELECT id FROM clubs WHERE slug = 'north-melbourne'), 2, (SELECT id FROM sources WHERE key = 'afltables'), 'synthetic-' || g FROM generate_series(1, 7) g;
INSERT INTO hall_of_fame (name, inducted_year, source_id, player_id, link_status_value, is_legend, legend_year, playing_career, club_name_raw, notes, status, status_reason)
SELECT s.name, s.year, (SELECT id FROM sources WHERE key = 'wikipedia'),
       CASE WHEN s.name LIKE 'Haydn Bunton _r' THEN 1 END, CASE WHEN s.name LIKE 'Haydn Bunton _r' THEN 'unique' ELSE 'unmatched' END::link_status,
       COALESCE((b->>'is_legend')::boolean, s.year IS NULL), (b->>'legend_year')::smallint, b->>'playing_career', b->>'club_name_raw', b->>'notes', COALESCE(b->>'status', 'active'), b->>'status_reason'
  FROM _spec s, LATERAL (SELECT s.before_v AS b) z ORDER BY s.ord;
INSERT INTO hall_of_fame (name, inducted_year, source_id, link_status_value, is_legend) VALUES ('Synthetic Inductee', 2000, (SELECT id FROM sources WHERE key = 'wikipedia'), 'unmatched', false);
INSERT INTO auth_users (id, email, role) OVERRIDING SYSTEM VALUE VALUES (1, 'other@fixture.invalid', 'contributor'), (2, 'second@fixture.invalid', 'admin');
SELECT setval(pg_get_serial_sequence('auth_users', 'id'), 10);
INSERT INTO auth_sessions (id, token_hash, user_id, expires_at) OVERRIDING SYSTEM VALUE VALUES (1, 'synthetic-1', 1, now());
INSERT INTO data_overrides (entity_type, entity_key, field_group, override_values, is_active, admin_user_id) VALUES ('players', 'synthetic', 'name', '{"display_name": "x"}', true, 1);
INSERT INTO data_edits (table_name, row_id, field_group, old_values, new_values, admin_user_id, note) VALUES ('players', 1, 'name', '{}', '{}', 1, 'synthetic');
INSERT INTO player_link_resolutions (target_table, target_id, action, player_id, previous_status, admin_user_id, note) VALUES ('draft_picks', 1, 'linked', 1, 'unmatched', 1, 'synthetic');
