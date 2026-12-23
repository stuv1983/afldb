-- Stream F (c23b, ISSUE-411 owner decisions A-D) SYNTHETIC fixture rows for the disposable afldb_v2_f411app_test ONLY.
-- Every row carries notes 'f411 synthetic ...' (notes are never public) and a source_record_id 'f411-...'.
-- No network acquisition: every row is derived from the base's own 2026 match records (Stream X's approach (A)),
-- so the run needs no provider contact.
-- (A) 2026: a reconstructed pre-season fixture, one row per real 2026 match record (round, clubs, date, venue-local
--     time and venue copied from the match). Completed, so each resolves to its played match (match-page links).
-- (B) 2027: a synthetic draw, the 2026 home-and-away rounds shifted 364 days (same weekday) with home and away
--     swapped, so every club has a whole season; then edge rows:
--     - finals week 1 with ladder-position placeholders on both sides (unconfirmed participants);
--     - in a round where Richmond / West Coast has no fixture: a dated, time-TBC game against an unconfirmed
--       opponent label (a legitimate unconfirmed opponent the club filter must keep);
--     - an admin cancellation whose free-text reason must never be public ("Postponed: ..."), a provider
--       cancellation and a provider abandonment carrying the AFL API writer's exact strings, a venue-TBC row and a
--       void row (never listed).
-- The base has a 2027 seasons row (as production has since ISSUE-350), so 2027 behaves as on production.
-- (C) 2028: rounds 1-2 of the 2027 draw shifted 364 days, with NO 2028 seasons row: the fixture-only case of owner
--     decision D (a fixture season the season register has not reached; /seasons must still lead to it).
DO $$
BEGIN
  IF current_database() <> 'afldb_v2_f411app_test' THEN RAISE EXCEPTION 'refusing %', current_database(); END IF;
END $$;

BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM fixtures) THEN RAISE EXCEPTION 'fixtures not empty'; END IF;
  IF EXISTS (SELECT 1 FROM seasons WHERE year = 2028) THEN RAISE EXCEPTION '2028 seasons row present'; END IF;
END $$;

-- (A)
INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, match_date, match_time, venue_id,
                      venue_raw, home_club_id, away_club_id, status, status_reason, notes, source_id, source_record_id,
                      confirmation)
SELECT md5('f411-2026-' || m.id)::uuid::text, m.season, m.round_code, m.round_number, m.round_type, m.match_date,
       CASE WHEN m.match_time ~ '^[0-9]{4}$' THEN substr(m.match_time, 1, 2) || ':' || substr(m.match_time, 3, 2)
            WHEN m.match_time ~ '^[0-9]{1,2}:[0-9]{2}$' THEN m.match_time END,
       m.venue_id, m.venue_raw, m.home_club_id, m.away_club_id,
       'scheduled', NULL, 'f411 synthetic: reconstructed from match ' || m.id,
       (SELECT id FROM sources WHERE key = 'manual_admin_edit'), 'f411-2026-' || m.id, 'confirmed'
  FROM matches m WHERE m.season = 2026;

-- (B) the 2027 home-and-away draw
INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, match_date, match_time, venue_id,
                      venue_raw, home_club_id, away_club_id, status, status_reason, notes, source_id, source_record_id,
                      confirmation)
SELECT md5('f411-2027-' || m.id)::uuid::text, 2027, m.round_code, m.round_number, m.round_type, m.match_date + 364,
       CASE WHEN m.match_time ~ '^[0-9]{4}$' THEN substr(m.match_time, 1, 2) || ':' || substr(m.match_time, 3, 2)
            WHEN m.match_time ~ '^[0-9]{1,2}:[0-9]{2}$' THEN m.match_time END,
       m.venue_id, m.venue_raw, m.away_club_id, m.home_club_id,
       'scheduled', NULL, 'f411 synthetic: 2026 match ' || m.id || ' shifted 364 days, sides swapped',
       (SELECT id FROM sources WHERE key = 'manual_admin_edit'), 'f411-2027-' || m.id, 'confirmed'
  FROM matches m WHERE m.season = 2026 AND m.round_type = 'home_and_away';

-- finals week 1: both sides unconfirmed ladder positions
INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, match_date, match_time, venue_id,
                      venue_raw, home_club_id, away_club_id, home_placeholder, away_placeholder, status, notes,
                      source_id, source_record_id, confirmation)
SELECT md5('f411-2027-' || k)::uuid::text, 2027, rc, NULL, rt::round_type, d::date, NULL, NULL, NULL, NULL, NULL,
       hp, ap, 'scheduled', 'f411 synthetic: ' || k, (SELECT id FROM sources WHERE key = 'manual_admin_edit'),
       'f411-2027-' || k, 'unconfirmed'
  FROM (VALUES ('qf1', 'QF', 'qualifying_final', '2027-09-09', '1st', '4th'),
               ('ef1', 'EF', 'elimination_final', '2027-09-10', '5th', '8th'),
               ('qf2', 'QF', 'qualifying_final', '2027-09-11', '2nd', '3rd'),
               ('ef2', 'EF', 'elimination_final', '2027-09-12', '6th', '7th')) v(k, rc, rt, d, hp, ap);

-- bye slots of the 2027 draw: the club named has no fixture in that round
CREATE TEMP TABLE f_bye AS
SELECT f.round_code, c.id, c.slug
  FROM (SELECT DISTINCT round_code, round_number FROM fixtures WHERE season = 2027 AND round_type = 'home_and_away') f
  JOIN clubs c ON c.slug IN ('richmond', 'west-coast', 'brisbane-lions', 'adelaide', 'carlton', 'geelong')
 WHERE NOT EXISTS (SELECT 1 FROM fixtures x WHERE x.season = 2027 AND x.round_code = f.round_code
                    AND c.id IN (x.home_club_id, x.away_club_id));

-- legitimate unconfirmed opponents (club known, opponent not yet confirmed)
INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, match_date, match_time, venue_id,
                      venue_raw, home_club_id, away_club_id, home_placeholder, away_placeholder, status, notes,
                      source_id, source_record_id, confirmation)
SELECT md5('f411-2027-unconfirmed-' || b.slug)::uuid::text, 2027, b.round_code, b.round_code::smallint, 'home_and_away',
       (SELECT max(match_date) FROM fixtures x WHERE x.season = 2027 AND x.round_code = b.round_code), NULL, NULL, NULL,
       CASE WHEN b.slug = 'richmond' THEN b.id END, CASE WHEN b.slug = 'west-coast' THEN b.id END,
       CASE WHEN b.slug = 'west-coast' THEN 'Opponent to be confirmed' END,
       CASE WHEN b.slug = 'richmond' THEN 'Opponent to be confirmed' END,
       'scheduled', 'f411 synthetic: unconfirmed opponent for ' || b.slug,
       (SELECT id FROM sources WHERE key = 'manual_admin_edit'), 'f411-2027-unconfirmed-' || b.slug, 'unconfirmed'
  FROM (SELECT DISTINCT ON (slug) * FROM f_bye WHERE slug IN ('richmond', 'west-coast') ORDER BY slug, round_code::int) b;

-- cancellations, venue TBC and void, between two clubs that share a bye round (no double booking)
CREATE TEMP TABLE f_pair AS
SELECT a.round_code, a.id AS h, b.id AS a, a.slug AS hs, b.slug AS as_
  FROM f_bye a JOIN f_bye b ON a.round_code = b.round_code AND a.id < b.id
 WHERE a.slug NOT IN ('richmond', 'west-coast') AND b.slug NOT IN ('richmond', 'west-coast');

INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, match_date, match_time, venue_id,
                      venue_raw, home_club_id, away_club_id, status, status_reason, notes, source_id, source_record_id)
SELECT md5('f411-2027-' || v.k)::uuid::text, 2027, p.round_code, p.round_code::smallint, 'home_and_away',
       (SELECT max(match_date) FROM fixtures x WHERE x.season = 2027 AND x.round_code = p.round_code AND x.match_date IS NOT NULL),
       v.t, NULL, NULL, CASE WHEN v.flip THEN p.a ELSE p.h END, CASE WHEN v.flip THEN p.h ELSE p.a END,
       v.st, v.rs, 'f411 synthetic: ' || v.k, (SELECT id FROM sources WHERE key = v.src), 'f411-2027-' || v.k
  FROM (VALUES
    (1, 'admin-cancelled',    '15:20', 'cancelled', 'Postponed: heavy rain, SECRET-REASON-F411 (synthetic test row)', 'manual_admin_edit', false),
    (2, 'provider-cancelled', '13:45', 'cancelled', 'AFL API status CANCELLED (provider match CD_M2027014SYN01)', 'afl_api', false),
    (3, 'provider-abandoned', '16:35', 'cancelled', 'abandoned: AFL API status ABANDONED (provider match CD_M2027014SYN02)', 'afl_api', false),
    (4, 'venue-tbc',          '19:40', 'scheduled', NULL, 'manual_admin_edit', false),
    (5, 'void',               '19:25', 'void',      'Entered in error, SECRET-REASON-F411 (synthetic test row)', 'manual_admin_edit', false)
  ) v(n, k, t, st, rs, src, flip)
  JOIN LATERAL (SELECT * FROM f_pair ORDER BY round_code::int, h, a OFFSET v.n - 1 LIMIT 1) p ON true;

-- (C) 2028, fixture only
INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, match_date, match_time, venue_id,
                      venue_raw, home_club_id, away_club_id, status, status_reason, notes, source_id, source_record_id,
                      confirmation)
SELECT md5('f411-2028-' || f.source_record_id)::uuid::text, 2028, f.round_code, f.round_number, f.round_type,
       f.match_date + 364, f.match_time, f.venue_id, f.venue_raw, f.away_club_id, f.home_club_id, 'scheduled', NULL,
       'f411 synthetic: 2028 fixture-only season from ' || f.source_record_id,
       (SELECT id FROM sources WHERE key = 'manual_admin_edit'), 'f411-2028-' || f.source_record_id, 'confirmed'
  FROM fixtures f
 WHERE f.season = 2027 AND f.round_code IN ('1', '2') AND f.status = 'scheduled' AND f.confirmation = 'confirmed';

SELECT season, status, confirmation, count(*)::int n FROM fixtures GROUP BY 1, 2, 3 ORDER BY 1, 2, 3;
SELECT year, league, status FROM seasons WHERE year >= 2026 ORDER BY year;
SELECT source_record_id, round_code, home_club_id, away_club_id, home_placeholder, away_placeholder, status
  FROM fixtures WHERE season = 2027 AND (confirmation = 'unconfirmed' OR status <> 'scheduled' OR venue_id IS NULL)
 ORDER BY round_code, source_record_id;
COMMIT;
