DO $$ BEGIN IF current_database() <> 'afldb_v2_c24b429app_test' THEN RAISE EXCEPTION 'refusing %', current_database(); END IF; END $$;
DELETE FROM matches WHERE match_key = 'c24b429|synthetic';
DELETE FROM fixtures WHERE source_record_id IN ('SYNTH-OLD27', 'SYNTH-NEW27', 'SYNTH-LATE27');
DELETE FROM seasons WHERE year = 2027 AND (SELECT season_added FROM staging.c24b429_undo27);
DROP TABLE staging.c24b429_undo27;
SELECT 'admin rows removed' AS state;
