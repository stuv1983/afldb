-- Stream 429 (c24b), afldb_v2_c24b429app_test only: give the two 2025 results the owner and id an AFL API settle would have stored.
DO $$ BEGIN IF current_database() <> 'afldb_v2_c24b429app_test' THEN RAISE EXCEPTION 'refusing %', current_database(); END IF; END $$;
CREATE TABLE IF NOT EXISTS staging.c24b429_undo AS
  SELECT m.id, m.source_id, m.source_record_id FROM matches m JOIN fixtures f ON f.season = 2025 AND f.home_club_id = m.home_club_id
     AND f.away_club_id = m.away_club_id AND f.source_record_id LIKE 'CD_M%' WHERE m.season = 2025 AND m.round_code = '1';
UPDATE matches m SET source_id = f.source_id, source_record_id = f.source_record_id FROM fixtures f, staging.c24b429_undo u
 WHERE u.id = m.id AND f.season = 2025 AND f.source_record_id LIKE 'CD_M%' AND f.home_club_id = m.home_club_id AND f.away_club_id = m.away_club_id;
SELECT id, round_code, source_record_id FROM matches WHERE id IN (SELECT id FROM staging.c24b429_undo) ORDER BY id;
