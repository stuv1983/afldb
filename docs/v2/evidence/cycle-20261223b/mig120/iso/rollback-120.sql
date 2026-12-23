BEGIN;
DROP TABLE public.data_issue_adjudications;
DROP FUNCTION public.refuse_data_issue_adjudication_mutation();
DROP FUNCTION public.check_data_issue_adjudication_reopen();
DELETE FROM afldb_meta.app_readable_tables WHERE name = 'data_issue_adjudications';
DELETE FROM afldb_meta.schema_migrations WHERE name = '120_data_issue_adjudications.sql';
COMMIT;
