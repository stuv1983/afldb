-- Stream Q: read-only privilege and object checks for migration 120 (data_issue_adjudications) on one database.
-- Works before (table absent: the object rows are empty) and after the migration.
BEGIN READ ONLY;
SELECT 'db', current_database(), current_setting('transaction_read_only');
SELECT 'ledger', count(*), max(name) FROM afldb_meta.schema_migrations;
SELECT 'm120-row', name, checksum FROM afldb_meta.schema_migrations WHERE name LIKE '120\_%';
-- 1. The new table, its sequence, owner, ACL, comment, RLS.
SELECT 'table', c.relname, pg_get_userbyid(c.relowner), coalesce(c.relacl::text, '(default)'), c.relrowsecurity
  FROM pg_class c WHERE c.oid = to_regclass('public.data_issue_adjudications');
SELECT 'sequence', c.relname, pg_get_userbyid(c.relowner), coalesce(c.relacl::text, '(default)')
  FROM pg_class c WHERE c.oid = to_regclass('public.data_issue_adjudications_id_seq');
SELECT 'rows', (SELECT count(*) FROM pg_class WHERE oid = to_regclass('public.data_issue_adjudications')) AS present;
-- 2. Table privileges per role and privilege (true/false grid).
SELECT 'priv', r.rolname, p.priv, has_table_privilege(r.rolname, to_regclass('public.data_issue_adjudications'), p.priv)
  FROM (VALUES ('afldb_app'),('afldb_import'),('afldb_auth'),('afldb_backup'),('afldb_owner')) r(rolname),
       (VALUES ('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER')) p(priv)
 WHERE to_regclass('public.data_issue_adjudications') IS NOT NULL ORDER BY 2, 3;
SELECT 'seqpriv', r.rolname, p.priv, has_sequence_privilege(r.rolname, to_regclass('public.data_issue_adjudications_id_seq'), p.priv)
  FROM (VALUES ('afldb_app'),('afldb_import'),('afldb_auth'),('afldb_backup')) r(rolname), (VALUES ('USAGE'),('SELECT'),('UPDATE')) p(priv)
 WHERE to_regclass('public.data_issue_adjudications_id_seq') IS NOT NULL ORDER BY 2, 3;
-- 3. Column privileges of afldb_app (SELECT on every column, nothing else).
SELECT 'colpriv-app', a.attname, has_column_privilege('afldb_app', a.attrelid, a.attname, 'SELECT') AS sel,
       has_column_privilege('afldb_app', a.attrelid, a.attname, 'INSERT') AS ins, has_column_privilege('afldb_app', a.attrelid, a.attname, 'UPDATE') AS upd
  FROM pg_attribute a WHERE a.attrelid = to_regclass('public.data_issue_adjudications') AND a.attnum > 0 AND NOT a.attisdropped ORDER BY a.attnum;
-- 4. Registry (fail-closed app read, migration 039) and import-writable registry (must NOT list it).
SELECT 'app_readable_tables', count(*) FROM afldb_meta.app_readable_tables WHERE name = 'data_issue_adjudications';
SELECT 'import_writable_tables', count(*) FROM afldb_meta.import_writable_tables WHERE name = 'data_issue_adjudications';
-- 5. Triggers, functions (definition digest, search_path pin, security definer), constraints and indexes.
SELECT 'trigger', t.tgname, pg_get_triggerdef(t.oid) FROM pg_trigger t
 WHERE t.tgrelid = to_regclass('public.data_issue_adjudications') AND NOT t.tgisinternal ORDER BY 2;
SELECT 'function', p.proname, p.prosecdef, coalesce(array_to_string(p.proconfig, ','), '(none)'), md5(pg_get_functiondef(p.oid)), pg_get_userbyid(p.proowner),
       has_function_privilege('afldb_app', p.oid, 'EXECUTE')
  FROM pg_proc p WHERE p.proname IN ('refuse_data_issue_adjudication_mutation', 'check_data_issue_adjudication_reopen') ORDER BY 2;
SELECT 'constraint', conname, contype, md5(pg_get_constraintdef(oid)) FROM pg_constraint
 WHERE conrelid = to_regclass('public.data_issue_adjudications') ORDER BY 2;
SELECT 'index', indexrelid::regclass::text, md5(pg_get_indexdef(indexrelid)) FROM pg_index
 WHERE indrelid = to_regclass('public.data_issue_adjudications') ORDER BY 2;
-- 6. afldb_app write privileges ANYWHERE (must be identical before and after: 120 adds none).
SELECT 'app-write-anywhere', n.nspname || '.' || c.relname, string_agg(p.priv, ',' ORDER BY p.priv)
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace,
       (VALUES ('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE')) p(priv)
 WHERE c.relkind IN ('r','p','v','m') AND n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%'
   AND has_table_privilege('afldb_app', c.oid, p.priv)
 GROUP BY 2 ORDER BY 2;
SELECT 'app-column-write-anywhere', count(*) FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE c.relkind IN ('r','p') AND a.attnum > 0 AND NOT a.attisdropped AND n.nspname NOT IN ('pg_catalog','information_schema')
   AND (has_column_privilege('afldb_app', c.oid, a.attnum, 'INSERT') OR has_column_privilege('afldb_app', c.oid, a.attnum, 'UPDATE'))
   AND NOT (has_table_privilege('afldb_app', c.oid, 'INSERT') OR has_table_privilege('afldb_app', c.oid, 'UPDATE'));
-- 7. Whole-database ACL digest per relation, excluding the two new objects (must be identical before and after).
SELECT 'acl-digest-excluding-120', count(*), md5(string_agg(n.nspname || '.' || c.relname || '=' || coalesce(c.relacl::text, '-'), ';' ORDER BY n.nspname, c.relname))
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%' AND n.nspname NOT LIKE 'pg_temp%'
   AND c.relname NOT IN ('data_issue_adjudications', 'data_issue_adjudications_id_seq')
   AND c.relname NOT LIKE 'data_issue_adjudications\_%' AND c.relname NOT LIKE 'uq\_data\_issue\_adjudications%' AND c.relname NOT LIKE 'ix\_data\_issue\_adjudications%';
SELECT 'schema-acl-digest', md5(string_agg(nspname || '=' || coalesce(nspacl::text, '-'), ';' ORDER BY nspname)) FROM pg_namespace WHERE nspname NOT LIKE 'pg_%';
SELECT 'default-acl-digest', count(*), md5(coalesce(string_agg(defaclrole::regrole::text || ':' || defaclobjtype::text || ':' || defaclacl::text, ';' ORDER BY 1), '')) FROM pg_default_acl;
SELECT 'role-digest', md5(string_agg(rolname || ':' || rolsuper || rolcreaterole || rolcreatedb || rolcanlogin || rolbypassrls, ';' ORDER BY rolname)) FROM pg_roles WHERE rolname LIKE 'afldb%';
SELECT 'membership-digest', md5(coalesce(string_agg(roleid::regrole::text || '>' || member::regrole::text, ';' ORDER BY 1), '')) FROM pg_auth_members m WHERE member::regrole::text LIKE 'afldb%' OR roleid::regrole::text LIKE 'afldb%';
-- 8. Schema object census excluding the 120 objects (relations, functions, triggers) as a digest.
SELECT 'objects-excluding-120', count(*), md5(string_agg(x, ';' ORDER BY x)) FROM (
  SELECT 'rel:' || n.nspname || '.' || c.relname || ':' || c.relkind::text AS x FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%' AND n.nspname NOT LIKE 'pg_temp%'
     AND c.relname NOT LIKE '%data_issue_adjudications%'
  UNION ALL
  SELECT 'fn:' || n.nspname || '.' || p.proname || ':' || md5(pg_get_functiondef(p.oid)) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND p.prokind IN ('f','p')
     AND p.proname NOT IN ('refuse_data_issue_adjudication_mutation','check_data_issue_adjudication_reopen')
  UNION ALL
  SELECT 'tg:' || t.tgrelid::regclass::text || '.' || t.tgname FROM pg_trigger t WHERE NOT t.tgisinternal
     AND t.tgrelid <> coalesce(to_regclass('public.data_issue_adjudications'), 0::oid)) o;
ROLLBACK;
