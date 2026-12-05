SELECT string_agg(column_name, ',' ORDER BY ordinal_position) FROM information_schema.columns WHERE table_schema='public' AND table_name='import_batches';
SELECT id, status, started_at, completed_at, left(coalesce(notes,''),70) FROM import_batches ORDER BY id DESC LIMIT 6;
SELECT count(*), max(started_at) FROM import_batches WHERE started_at > '2026-11-22';
