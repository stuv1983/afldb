-- Stream X (ISSUE-411) SYNTHETIC fixture rows for the disposable afldb_v2_x411app_test ONLY.
-- Every row carries notes 'x411 synthetic ...' (notes are never public) and a source_record_id 'x411-...'.
-- (A) 2026: a reconstructed pre-season fixture, one row per real 2026 match record (round, clubs, date, venue-local
--     time and venue copied from the match; time 'HHMM' -> 'HH:MM'). Two rounds are stored with home/away swapped
--     (the provider-orientation case). Admin source.
-- (B) 2026 edge rows (admin): one never-played postponed fixture (scheduled, NULL date), one void row.
-- (C) 2027 edge rows in bye slots of the REAL 2027 draw (clubs with no fixture in that round), so no club is
--     double-booked: date known + time TBC + typed unmapped venue; dated + timed + venue TBC; admin cancellation with
--     reason; provider cancellation and provider abandonment carrying the AFL API writer's exact strings; one void.
DO $$
BEGIN
  IF current_database() <> 'afldb_v2_x411app_test' THEN RAISE EXCEPTION 'refusing %', current_database(); END IF;
END $$;

BEGIN;

-- (A)
INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, match_date, match_time, venue_id,
                      venue_raw, home_club_id, away_club_id, status, status_reason, notes, source_id, source_record_id,
                      confirmation)
SELECT md5('x411-2026-' || m.id)::uuid::text, m.season, m.round_code, m.round_number, m.round_type, m.match_date,
       CASE WHEN m.match_time ~ '^[0-9]{4}$' THEN substr(m.match_time, 1, 2) || ':' || substr(m.match_time, 3, 2)
            WHEN m.match_time ~ '^[0-9]{1,2}:[0-9]{2}$' THEN m.match_time END,
       m.venue_id, m.venue_raw,
       CASE WHEN m.round_code IN ('3', 'SF') THEN m.away_club_id ELSE m.home_club_id END,
       CASE WHEN m.round_code IN ('3', 'SF') THEN m.home_club_id ELSE m.away_club_id END,
       'scheduled', NULL, 'x411 synthetic: reconstructed from match ' || m.id,
       (SELECT id FROM sources WHERE key = 'manual_admin_edit'), 'x411-2026-' || m.id, 'confirmed'
  FROM matches m WHERE m.season = 2026;

-- (B) two clubs with a bye in 2026 round 13 (7 matches): a postponed fixture never played, and a void row
WITH bye AS (
  SELECT c.id, row_number() OVER (ORDER BY c.name) rn FROM clubs c
   WHERE c.is_current_afl_club
     AND NOT EXISTS (SELECT 1 FROM matches m WHERE m.season = 2026 AND m.round_code = '13'
                      AND c.id IN (m.home_club_id, m.away_club_id)))
INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, match_date, match_time, venue_id,
                      venue_raw, home_club_id, away_club_id, status, status_reason, notes, source_id, source_record_id)
SELECT md5('x411-2026-' || k)::uuid::text, 2026, '13', 13, 'home_and_away', NULL, NULL, NULL, NULL,
       (SELECT id FROM bye WHERE rn = h), (SELECT id FROM bye WHERE rn = a), st, rs, 'x411 synthetic: ' || k,
       (SELECT id FROM sources WHERE key = 'manual_admin_edit'), 'x411-2026-' || k
  FROM (VALUES ('postponed', 1, 2, 'scheduled', NULL),
               ('void', 3, 4, 'void', 'Entered in error (synthetic test row)')) v(k, h, a, st, rs);

-- (C) 2027 bye slots
CREATE TEMP TABLE x_bye AS
SELECT r.round_code, c.id, row_number() OVER (PARTITION BY r.round_code ORDER BY c.name) rn
  FROM (VALUES ('11'), ('12'), ('13'), ('14')) r(round_code)
  JOIN clubs c ON c.is_current_afl_club
 WHERE NOT EXISTS (SELECT 1 FROM fixtures f WHERE f.season = 2027 AND f.round_code = r.round_code
                    AND c.id IN (f.home_club_id, f.away_club_id));

INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, match_date, match_time, venue_id,
                      venue_raw, home_club_id, away_club_id, status, status_reason, notes, source_id, source_record_id)
SELECT md5('x411-2027-' || k)::uuid::text, 2027, rc, rc::smallint, 'home_and_away', d::date, t, vid, vraw,
       (SELECT id FROM x_bye WHERE round_code = rc AND rn = h), (SELECT id FROM x_bye WHERE round_code = rc AND rn = a),
       st, rs, 'x411 synthetic: ' || k, (SELECT id FROM sources WHERE key = src), 'x411-2027-' || k
  FROM (VALUES
    ('time-tbc-typed-venue', '13', '2027-06-12', NULL,    NULL::int, 'Synthetic Park (typed, not in venues)', 1, 2, 'scheduled', NULL, 'manual_admin_edit'),
    ('venue-tbc',            '11', '2027-05-29', '19:40', NULL::int, NULL,                                   1, 2, 'scheduled', NULL, 'manual_admin_edit'),
    ('admin-cancelled',      '11', '2027-05-30', '15:20', NULL::int, NULL,                                   3, 4, 'cancelled', 'Venue unavailable (synthetic test row)', 'manual_admin_edit'),
    ('provider-cancelled',   '12', '2027-06-05', '13:45', NULL::int, NULL,                                   1, 2, 'cancelled', 'AFL API status CANCELLED (provider match CD_M2027014SYN01)', 'afl_api'),
    ('provider-abandoned',   '12', '2027-06-05', '16:35', NULL::int, NULL,                                   3, 4, 'cancelled', 'abandoned: AFL API status ABANDONED (provider match CD_M2027014SYN02)', 'afl_api'),
    ('void',                 '14', '2027-06-19', '19:25', NULL::int, NULL,                                   1, 2, 'void',      'Entered in error (synthetic test row)', 'manual_admin_edit')
  ) v(k, rc, d, t, vid, vraw, h, a, st, rs, src);

SELECT season, status, count(*)::int n FROM fixtures GROUP BY 1, 2 ORDER BY 1, 2;
COMMIT;
