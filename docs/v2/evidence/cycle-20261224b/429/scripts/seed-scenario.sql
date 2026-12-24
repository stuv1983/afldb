-- Stream 429 (c24b) SYNTHETIC fixture rows for the disposable afldb_v2_c24b429app_test ONLY.
-- 2026: one afl_api fixture per real 2026 result (round, clubs, date and venue copied), so every one must read Played.
-- 2025: the two real moved Opening Round games as the provider lists them (round 3 and 24, i.e. AFLDB codes 4 and 25),
--       against AFLDB's stored AFL Tables results (round_code 1, no provider id).
DO $$ BEGIN IF current_database() <> 'afldb_v2_c24b429app_test' THEN RAISE EXCEPTION 'refusing %', current_database(); END IF; END $$;
BEGIN;
INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, match_date, venue_id, venue_raw, home_club_id,
                      away_club_id, status, source_id, source_record_id)
SELECT md5('c24b429-2026-' || m.id)::uuid::text, m.season, m.round_code, m.round_number, m.round_type, m.match_date, m.venue_id,
       m.venue_raw, m.home_club_id, m.away_club_id, 'scheduled', (SELECT id FROM sources WHERE key = 'afl_api'), 'SYNTH-' || m.id
  FROM matches m WHERE m.season = 2026;
INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, match_date, venue_id, venue_raw, home_club_id,
                      away_club_id, status, status_reason, source_id, source_record_id)
SELECT md5('c24b429-2025-' || m.id)::uuid::text, 2025, x.code::text, x.code, 'home_and_away', m.match_date, m.venue_id, m.venue_raw,
       m.home_club_id, m.away_club_id, 'scheduled', 'rescheduled: AFL API label "Rescheduled Match" (provider match ' || x.id || ')',
       (SELECT id FROM sources WHERE key = 'afl_api'), x.id
  FROM (VALUES ('brisbane-lions', 'geelong', 4, 'CD_M20250140308'), ('gold-coast', 'essendon', 25, 'CD_M20250142410')) x(home, away, code, id)
  JOIN clubs hc ON hc.slug = x.home JOIN clubs ac ON ac.slug = x.away
  JOIN matches m ON m.season = 2025 AND m.round_code = '1' AND m.home_club_id = hc.id AND m.away_club_id = ac.id;
-- A SYNTHETIC superseded row beside the first game (an id no result holds, postponed, no date), and one 2027 fixture to come.
INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, match_date, home_club_id, away_club_id, status,
                      status_reason, source_id, source_record_id)
SELECT md5('c24b429-super')::uuid::text, 2025, '2', 2, 'home_and_away'::round_type, NULL::date, f.home_club_id, f.away_club_id, 'scheduled',
       'postponed: AFL API status POSTPONED (provider match SYNTH-OLD)', f.source_id, 'SYNTH-OLD'
  FROM fixtures f WHERE f.source_record_id = 'CD_M20250140308'
UNION ALL
SELECT md5('c24b429-next')::uuid::text, 2027, '1', 1, 'home_and_away'::round_type, '2027-03-18'::date, f.home_club_id, f.away_club_id, 'scheduled',
       NULL, f.source_id, 'SYNTH-NEXT'
  FROM fixtures f WHERE f.source_record_id = 'CD_M20250140308';
SELECT season, count(*)::int AS fixtures FROM fixtures GROUP BY season ORDER BY season;
COMMIT;
