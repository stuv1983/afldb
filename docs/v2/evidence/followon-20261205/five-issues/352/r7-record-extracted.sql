
SELECT d.datname,
       d.oid,
       pg_get_userbyid(d.datdba)              AS owner,
       pg_database_size(d.oid)                AS bytes,
       s.numbackends                          AS connections,
       s.sessions,
       s.xact_commit,
       s.stats_reset,
       d.dattablespace,
       (SELECT max((pg_stat_file('base/' || d.oid || '/' || f, true)).modification)
          FROM pg_ls_dir('base/' || d.oid, true, false) AS f) AS last_file_write_base,
       d.datallowconn
  FROM pg_database d
  JOIN pg_stat_database s ON s.datid = d.oid
 WHERE left(d.datname::text, 10) = 'afldb_prod' OR d.datname = 'afldb_restore_test'
 ORDER BY d.datname;
SELECT oid, spcname, pg_tablespace_location(oid) AS location FROM pg_tablespace ORDER BY oid;
