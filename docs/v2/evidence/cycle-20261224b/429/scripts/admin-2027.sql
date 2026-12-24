-- Stream 429 (c24b), afldb_v2_c24b429app_test only: the operator view of a re-identified game and an overdue one. SYNTHETIC
-- 2027 rows (the admin pages open no earlier season): a postponed fixture under an old id, its replacement and result under
-- a new id in another round, and a past-dated fixture with no result.
DO $$ BEGIN IF current_database() <> 'afldb_v2_c24b429app_test' THEN RAISE EXCEPTION 'refusing %', current_database(); END IF; END $$;
BEGIN;
CREATE TABLE staging.c24b429_undo27 AS SELECT NOT EXISTS (SELECT 1 FROM seasons WHERE year = 2027) AS season_added;
INSERT INTO seasons (year, league, status) VALUES (2027, 'AFL', 'in_progress') ON CONFLICT DO NOTHING;
INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, match_date, home_club_id, away_club_id, status, status_reason, source_id, source_record_id)
SELECT md5('c24b429-adm' || x.n)::uuid::text, 2027, x.r::text, x.r, 'home_and_away'::round_type, x.d::date, h.id, a.id, 'scheduled', x.why, s.id, x.rec
  FROM (VALUES (1, 3, NULL, 'richmond', 'carlton', 'postponed: AFL API status POSTPONED (provider match SYNTH-OLD27)', 'SYNTH-OLD27'),
               (2, 9, '2026-12-10', 'richmond', 'carlton', 'rescheduled: AFL API label "Rescheduled Match" (provider match SYNTH-NEW27)', 'SYNTH-NEW27'),
               (3, 4, '2026-12-01', 'collingwood', 'essendon', NULL, 'SYNTH-LATE27')) x(n, r, d, home, away, why, rec)
  JOIN clubs h ON h.slug = x.home JOIN clubs a ON a.slug = x.away CROSS JOIN sources s WHERE s.key = 'afl_api';
INSERT INTO matches (match_key, season, round_code, round_number, round_type, is_final, match_date, venue_raw, home_club_id, away_club_id,
                     home_score, away_score, result, winner_club_id, margin, attendance, attendance_status, source_id, source_record_id)
SELECT 'c24b429|synthetic', 2027, '9', 9, 'home_and_away', false, f.match_date, 'c24b429 synthetic', f.home_club_id, f.away_club_id,
       100, 50, 'home_win', f.home_club_id, 50, NULL, 'not_collected', f.source_id, f.source_record_id
  FROM fixtures f WHERE f.source_record_id = 'SYNTH-NEW27';
COMMIT;
SELECT round_code, source_record_id FROM fixtures WHERE season = 2027 ORDER BY round_number;
