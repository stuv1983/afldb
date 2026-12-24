-- AFLDB-ISSUE-409 (cycle c24b, stream data): read-only census of the coach tables. SELECT only; counts, public coach names and ids.
BEGIN TRANSACTION READ ONLY;
\echo [0] identity
SELECT current_database(), current_user, (SELECT system_identifier::text FROM pg_control_system()), (SELECT oid FROM pg_database WHERE datname=current_database()),
 current_setting('cluster_name'), coalesce(shobj_description((SELECT oid FROM pg_database WHERE datname=current_database()),'pg_database'),'(null)'), current_setting('server_version'), inet_server_port(), host(inet_server_addr());
\echo [1] ledger
SELECT count(*), max(name) FROM afldb_meta.schema_migrations;
\echo [2] seasons: matches, sides, sides with a coach (2015 on; earlier aggregated)
SELECT CASE WHEN m.season >= 2020 THEN m.season::text ELSE 'before 2020' END AS s, count(DISTINCT m.id) AS matches, count(*) AS sides, count(mc.coach_id) AS with_coach, count(*) - count(mc.coach_id) AS without
  FROM matches m CROSS JOIN LATERAL (VALUES (m.home_club_id),(m.away_club_id)) x(club_id) LEFT JOIN match_coaches mc ON mc.match_id=m.id AND mc.club_id=x.club_id GROUP BY 1 ORDER BY 1;
\echo [3] coaches rows, match_coaches rows, by source
SELECT (SELECT count(*) FROM coaches), (SELECT count(*) FROM match_coaches), (SELECT count(*) FROM match_coaches mc JOIN sources s ON s.id=mc.source_id WHERE s.key='afltables');
\echo [4] import_batches that targeted coaches/match_coaches
SELECT id, tool, target_table, status, records_read, records_inserted, started_at::date FROM import_batches WHERE target_table ILIKE '%coach%' OR tool ILIKE '%coach%' ORDER BY id;
\echo [5] batch 2026 matches came from; 2026 match completeness
SELECT count(*), min(match_date), max(match_date), count(*) FILTER (WHERE home_score IS NULL) FROM matches WHERE season=2026;
\echo [6] coach overrides, leadership rows that name a coach
SELECT count(*) FROM data_overrides WHERE entity_type IN ('coaches','match_coaches');
\echo [7] triggers on the touched tables
SELECT c.relname, t.tgname, t.tgenabled FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid WHERE NOT t.tgisinternal AND c.relname IN ('match_coaches','coaches','import_batches') ORDER BY 1,2;
\echo [8] afldb_import privileges: table, insert, update, delete
SELECT t, has_table_privilege('afldb_import',t,'INSERT'), has_table_privilege('afldb_import',t,'UPDATE'), has_table_privilege('afldb_import',t,'DELETE') FROM unnest(ARRAY['public.match_coaches','public.coaches','public.import_batches']) t;
\echo [9] foreign keys that reference match_coaches or import_batches
SELECT conrelid::regclass, conname, confrelid::regclass, confdeltype FROM pg_constraint WHERE contype='f' AND confrelid IN ('match_coaches'::regclass,'import_batches'::regclass) ORDER BY 3,1;
\echo [10] import_batches: rows, max id, newest five
SELECT count(*), max(id) FROM import_batches;
SELECT id, tool, status, started_at FROM import_batches ORDER BY id DESC LIMIT 5;
ROLLBACK;
