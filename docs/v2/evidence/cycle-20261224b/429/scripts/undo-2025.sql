DO $$ BEGIN IF current_database() <> 'afldb_v2_c24b429app_test' THEN RAISE EXCEPTION 'refusing %', current_database(); END IF; END $$;
UPDATE matches m SET source_id = u.source_id, source_record_id = u.source_record_id FROM staging.c24b429_undo u WHERE u.id = m.id;
DROP TABLE staging.c24b429_undo;
SELECT 'restored' AS state;
