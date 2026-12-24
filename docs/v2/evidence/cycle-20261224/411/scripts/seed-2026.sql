-- Stream F (c24, ISSUE-411 D-411-5) SYNTHETIC 2026 fixture rows for the disposable afldb_v2_f411c24app_test ONLY.
-- A reconstructed pre-season 2026 fixture: one row per real 2026 match record (round, clubs, date, venue-local time and
-- venue copied from the match; the c23b Stream F approach (A)). Every row is completed, so each resolves to its played
-- match ("Played: Match result"). Then two completed transitions of the D-411-5 states:
--   * Richmond's round 5 fixture carries the rescheduled: marker (moved, then played): still "Played" with the link;
--   * Richmond's round 6 fixture carries the postponed: marker with its date cleared (postponed, then played in its
--     round): "Played" with the link, never "Postponed".
-- Notes say 'f411c24 synthetic ...' (notes are never public); source_record_id 'f411c24-2026-<match id>'.
DO $$
BEGIN
  IF current_database() <> 'afldb_v2_f411c24app_test' THEN RAISE EXCEPTION 'refusing %', current_database(); END IF;
END $$;

BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM fixtures WHERE season = 2026) THEN RAISE EXCEPTION '2026 fixtures not empty'; END IF;
END $$;

INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, match_date, match_time, venue_id,
                      venue_raw, home_club_id, away_club_id, status, status_reason, notes, source_id, source_record_id,
                      confirmation)
SELECT md5('f411c24-2026-' || m.id)::uuid::text, m.season, m.round_code, m.round_number, m.round_type, m.match_date,
       CASE WHEN m.match_time ~ '^[0-9]{4}$' THEN substr(m.match_time, 1, 2) || ':' || substr(m.match_time, 3, 2)
            WHEN m.match_time ~ '^[0-9]{1,2}:[0-9]{2}$' THEN m.match_time END,
       m.venue_id, m.venue_raw, m.home_club_id, m.away_club_id,
       'scheduled', NULL, 'f411c24 synthetic: reconstructed from match ' || m.id,
       (SELECT id FROM sources WHERE key = 'afl_api'), 'f411c24-2026-' || m.id, 'confirmed'
  FROM matches m WHERE m.season = 2026;

UPDATE fixtures f SET status_reason = 'rescheduled: f411c24 synthetic (provider match none)'
  FROM clubs c
 WHERE f.season = 2026 AND f.round_code = '5' AND c.slug = 'richmond' AND c.id IN (f.home_club_id, f.away_club_id);

UPDATE fixtures f SET status_reason = 'postponed: f411c24 synthetic (provider match none)', match_date = NULL, match_time = NULL
  FROM clubs c
 WHERE f.season = 2026 AND f.round_code = '6' AND c.slug = 'richmond' AND c.id IN (f.home_club_id, f.away_club_id);

SELECT count(*)::int AS fixtures_2026,
       count(*) FILTER (WHERE status_reason LIKE 'rescheduled:%')::int AS rescheduled,
       count(*) FILTER (WHERE status_reason LIKE 'postponed:%')::int AS postponed
  FROM fixtures WHERE season = 2026;

COMMIT;
