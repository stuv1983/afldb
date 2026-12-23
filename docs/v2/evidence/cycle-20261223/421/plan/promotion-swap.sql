\set ON_ERROR_STOP on
-- Run as postgres only after the application/settle services are stopped.
-- Connect to postgres (never to either database being renamed).
SELECT pg_terminate_backend(pid)
  FROM pg_stat_activity
 WHERE datname IN ('afldb_dev', 'afldb_dev_candidate_p421')
   AND pid <> pg_backend_pid();
ALTER DATABASE "afldb_dev" RENAME TO "afldb_dev_pre_rebuild_p421";
ALTER DATABASE "afldb_dev_candidate_p421" RENAME TO "afldb_dev";
