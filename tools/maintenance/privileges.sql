-- =====================================================================
-- AFLDB — reconcile every role's privileges with the intended model
-- =====================================================================
-- Run this against a database whenever its grants might have drifted:
--
--   npm run db:privileges                      # uses AFLDB_OWNER_DATABASE_URL
--   psql "$AFLDB_OWNER_DATABASE_URL" -v ON_ERROR_STOP=1 -f tools/maintenance/privileges.sql
--   sudo -u postgres psql -d afldb_dev -v ON_ERROR_STOP=1 -f tools/maintenance/privileges.sql
--
-- It exists because the grant model has three ways of getting lost, and
-- the migration runner cannot fix any of them — every migration is
-- recorded as applied, so re-running it is a no-op:
--
--   1. `pg_restore --no-privileges` (docs/backup-restore.md §6) restores
--      the tables and NONE of their ACLs.
--   2. Re-running 00_install_postgres.sh used to re-grant afldb_app
--      SELECT on everything, undoing migrations 031/038/039.
--   3. Running 02_add_auth_role.sh after the migrations means every
--      `IF EXISTS (afldb_auth)` guard in migrations 023/024/030/034/037
--      was skipped, so the auth role has no table grants at all.
--
-- Idempotent, and safe to run at any point in a build: every role and
-- every schema is guarded, so it does the part of the model that the
-- database is ready for and says what it skipped.
--
-- SOURCE OF TRUTH is a pair of registries, not a list in this file:
--
--   afldb_meta.app_readable_tables      what afldb_app may SELECT  (039)
--   afldb_meta.import_writable_tables   what afldb_import may write (045)
--
-- That is the whole point: the registries are data, so a dump carries
-- them, so recovery can rebuild grants from the backup itself rather than
-- from whatever this file happened to say on the day it was written.
-- Public relations absent from a registry are REVOKED here, which is what
-- makes forgetting to register a new operational table safe.
--
-- Until migration 045 the import role's scope was inferred as "everything
-- afldb_app cannot read". That inference was wrong in both directions: it
-- classed site_settings — app-readable by design, since the home page
-- renders it — as an ETL table and handed the importer TRUNCATE on the
-- site's runtime configuration. Two registries, no inference.
--
-- afldb_auth is a small, fixed set that belongs to specific migrations,
-- so it is enumerated below with the migration that established each
-- grant, and everything outside that list is revoked from it.
--
-- Two FUNCTIONS are reconciled too, after that section: migration 081's
-- public.nl_search_telemetry_clear() and migration 105's
-- public.assert_viable_super_admin_actor(integer). A restore that drops a
-- function's ACL restores the PUBLIC EXECUTE default, so both are a
-- widening rather than a gap -- see each section for why its owner
-- matters as much as its grant.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Schema-level access
-- ---------------------------------------------------------------------
DO $$
DECLARE
  role_name text;
  schema_name text;
BEGIN
  EXECUTE 'REVOKE CREATE ON SCHEMA public FROM PUBLIC';

  FOREACH role_name IN ARRAY ARRAY['afldb_app', 'afldb_import', 'afldb_backup', 'afldb_auth'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format('GRANT USAGE ON SCHEMA public TO %I', role_name);
    END IF;
  END LOOP;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'afldb_owner') THEN
    EXECUTE 'GRANT CREATE ON SCHEMA public TO afldb_owner';
  END IF;

  -- Import pipeline internals (migrations 014, 025) and the AFLW read
  -- model the public site queries (026).
  FOREACH schema_name IN ARRAY ARRAY['staging', 'staging_aflw', 'aflw'] LOOP
    IF to_regnamespace(schema_name) IS NOT NULL THEN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'afldb_app') THEN
        EXECUTE format('GRANT USAGE ON SCHEMA %I TO afldb_app', schema_name);
      END IF;
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'afldb_import') THEN
        EXECUTE format('GRANT USAGE ON SCHEMA %I TO afldb_import', schema_name);
      END IF;
    END IF;
  END LOOP;
END
$$;

-- ---------------------------------------------------------------------
-- Registry hygiene — a name outlives the table that claimed it
-- ---------------------------------------------------------------------
-- A registry row is only ever created for a table that exists, so a row
-- with no matching relation means the table was dropped. Left in place it
-- is a loaded gun: a LATER table that happens to reuse the name is
-- granted on the next run of this script, with nothing having decided
-- that afresh.
DO $$
DECLARE
  removed text[];
BEGIN
  IF to_regclass('afldb_meta.app_readable_tables') IS NOT NULL THEN
    WITH gone AS (
      DELETE FROM afldb_meta.app_readable_tables r
       WHERE to_regclass('public.' || quote_ident(r.name)) IS NULL
      RETURNING r.name
    )
    SELECT array_agg(name ORDER BY name) INTO removed FROM gone;
    IF removed IS NOT NULL THEN
      RAISE NOTICE 'app_readable_tables: dropped % stale entr(y/ies): %',
        array_length(removed, 1), array_to_string(removed, ', ');
    END IF;
  END IF;

  IF to_regclass('afldb_meta.import_writable_tables') IS NOT NULL THEN
    WITH gone AS (
      DELETE FROM afldb_meta.import_writable_tables r
       WHERE to_regclass('public.' || quote_ident(r.name)) IS NULL
      RETURNING r.name
    )
    SELECT array_agg(name ORDER BY name) INTO removed FROM gone;
    IF removed IS NOT NULL THEN
      RAISE NOTICE 'import_writable_tables: dropped % stale entr(y/ies): %',
        array_length(removed, 1), array_to_string(removed, ', ');
    END IF;
  END IF;
END
$$;

-- ---------------------------------------------------------------------
-- afldb_app — SELECT on exactly the registered tables, nothing else
-- ---------------------------------------------------------------------
DO $$
DECLARE
  readable text[];
  t record;
  granted  int := 0;
  revoked  int := 0;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'afldb_app') THEN
    RAISE NOTICE 'afldb_app: role absent, skipped';
    RETURN;
  END IF;

  -- Fail closed rather than guessing. Before migration 039 there is no
  -- registry, and inventing one here ("everything that is not obviously
  -- operational") is exactly the rule that leaked auth_users and
  -- site_media. A fresh install has no tables yet anyway.
  IF to_regclass('afldb_meta.app_readable_tables') IS NULL THEN
    RAISE NOTICE 'afldb_app: afldb_meta.app_readable_tables absent (pre-039); run npm run db:migrate, then this script';
    RETURN;
  END IF;

  SELECT coalesce(array_agg(name), ARRAY[]::text[])
    INTO readable
    FROM afldb_meta.app_readable_tables;

  FOR t IN
    SELECT c.relname
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
     ORDER BY c.relname
  LOOP
    IF t.relname = ANY (readable) THEN
      EXECUTE format('GRANT SELECT ON public.%I TO afldb_app', t.relname);
      granted := granted + 1;
    ELSE
      EXECUTE format('REVOKE ALL ON public.%I FROM afldb_app', t.relname);
      revoked := revoked + 1;
    END IF;
  END LOOP;

  -- Migration 039's inversion, reasserted: a table created after this
  -- point is unreadable until it is registered.
  EXECUTE 'ALTER DEFAULT PRIVILEGES FOR ROLE afldb_owner IN SCHEMA public '
          'REVOKE SELECT ON TABLES FROM afldb_app';

  -- A read-only role has no business advancing a sequence, and nothing in
  -- the public site inserts anything. Stated rather than assumed, because
  -- an install script re-run is exactly how a blanket sequence grant
  -- comes back.
  EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM afldb_app';

  -- The staging and AFLW schemas hold no operational table, so they keep
  -- the blanket read the migrations gave them.
  IF to_regnamespace('staging') IS NOT NULL THEN
    EXECUTE 'GRANT SELECT ON ALL TABLES IN SCHEMA staging TO afldb_app';
  END IF;
  IF to_regnamespace('staging_aflw') IS NOT NULL THEN
    EXECUTE 'GRANT SELECT ON ALL TABLES IN SCHEMA staging_aflw TO afldb_app';
  END IF;
  IF to_regnamespace('aflw') IS NOT NULL THEN
    EXECUTE 'GRANT SELECT ON ALL TABLES IN SCHEMA aflw TO afldb_app';
  END IF;

  RAISE NOTICE 'afldb_app: % public relations readable, % revoked', granted, revoked;
END
$$;

-- ---------------------------------------------------------------------
-- afldb_import — the registered statistical tables only
--                (migrations 010, 011, 023, 039, 045)
-- ---------------------------------------------------------------------
DO $$
DECLARE
  writable text[];
  readable text[];
  t record;
  seq text;
  granted int := 0;
  revoked int := 0;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'afldb_import') THEN
    RAISE NOTICE 'afldb_import: role absent, skipped';
    RETURN;
  END IF;

  IF to_regclass('afldb_meta.import_writable_tables') IS NULL THEN
    RAISE NOTICE 'afldb_import: registry absent (pre-045), skipped; run npm run db:migrate, then this script';
    RETURN;
  END IF;

  SELECT coalesce(array_agg(name), ARRAY[]::text[])
    INTO writable FROM afldb_meta.import_writable_tables;

  -- Views are not reload targets, so they are not in the write registry.
  -- The importer reads them, and the app-readable registry is the list of
  -- views that are not operational.
  SELECT coalesce(array_agg(name), ARRAY[]::text[])
    INTO readable FROM afldb_meta.app_readable_tables;

  FOR t IN
    SELECT c.relname, c.relkind
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
     ORDER BY c.relname
  LOOP
    IF t.relkind IN ('v', 'm') THEN
      IF t.relname = ANY (readable) THEN
        EXECUTE format('GRANT SELECT ON public.%I TO afldb_import', t.relname);
      ELSE
        EXECUTE format('REVOKE ALL ON public.%I FROM afldb_import', t.relname);
      END IF;
    ELSIF t.relname = ANY (writable) THEN
      EXECUTE format(
        'GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON public.%I TO afldb_import',
        t.relname);
      -- setval() after a bulk load with explicit ids needs UPDATE on the
      -- sequence (migration 011); nothing else here does.
      FOR seq IN SELECT name FROM afldb_meta.owned_sequences(t.relname::text) LOOP
        EXECUTE format('GRANT USAGE, SELECT, UPDATE ON SEQUENCE public.%I TO afldb_import', seq);
      END LOOP;
      granted := granted + 1;
    ELSE
      EXECUTE format('REVOKE ALL ON public.%I FROM afldb_import', t.relname);
      -- Migration 039 revoked the operational TABLES and left their
      -- sequences reachable. UPDATE on a sequence is what setval() needs,
      -- so auth_users_id_seq alone is enough to break every login-adjacent
      -- insert with a duplicate key.
      FOR seq IN SELECT name FROM afldb_meta.owned_sequences(t.relname::text) LOOP
        EXECUTE format('REVOKE ALL ON SEQUENCE public.%I FROM afldb_import', seq);
      END LOOP;
      revoked := revoked + 1;
    END IF;
  END LOOP;

  -- Migration 045's inversion, reasserted alongside 039's: a table created
  -- after this point is neither readable by the site nor writable by the
  -- ETL until something registers it.
  EXECUTE 'ALTER DEFAULT PRIVILEGES FOR ROLE afldb_owner IN SCHEMA public '
          'REVOKE SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON TABLES FROM afldb_import';
  EXECUTE 'ALTER DEFAULT PRIVILEGES FOR ROLE afldb_owner IN SCHEMA public '
          'REVOKE USAGE, SELECT, UPDATE ON SEQUENCES FROM afldb_import';

  -- Migration 023's intended, deliberately narrow submission access. The
  -- pipeline does its submission writes on the auth pool; this is what
  -- the promotion path reads.
  IF to_regclass('public.data_submissions') IS NOT NULL THEN
    GRANT SELECT ON data_submissions TO afldb_import;
    GRANT UPDATE (status, promoted_at, import_batch_id, error)
      ON data_submissions TO afldb_import;
  END IF;
  IF to_regclass('public.data_submission_rows') IS NOT NULL THEN
    GRANT SELECT ON data_submission_rows TO afldb_import;
  END IF;

  -- Migration 066 (AFLDB-ISSUE-027): required mutation audits commit in
  -- the same import-role transaction as the mutation. INSERT only —
  -- append-only from afldb_import's side, and deliberately NOT
  -- registered in import_writable_tables, whose loop above would grant
  -- full DML. The revoke loop strips these each run; re-grant them here.
  -- AFLDB-ISSUE-238: SELECT as well. An AFL API identity correction
  -- re-plans after its own write (§8.4 Q2) and must read the data_edits
  -- audits that can explain a divergence; without it every apply rolls
  -- back. Still no UPDATE, DELETE or TRUNCATE: the table stays append-only.
  IF to_regclass('public.data_edits') IS NOT NULL THEN
    GRANT SELECT, INSERT ON data_edits TO afldb_import;
    GRANT USAGE ON SEQUENCE data_edits_id_seq TO afldb_import;
  END IF;

  -- Migration 083 (AFLDB-ISSUE-122): the automatic canonical mutation
  -- ledger. Every machine INSERT/UPDATE of a canonical row writes its
  -- canonical_applications row in the same savepoint, as afldb_import.
  -- SELECT + INSERT and USAGE on the identity sequence only -- append-only
  -- by grant, and deliberately NOT registered in import_writable_tables,
  -- whose loop above would hand back UPDATE, DELETE and TRUNCATE. No
  -- sequence SELECT or UPDATE: an INSERT needs neither.
  IF to_regclass('public.canonical_applications') IS NOT NULL THEN
    GRANT SELECT, INSERT ON canonical_applications TO afldb_import;
    GRANT USAGE ON SEQUENCE canonical_applications_id_seq TO afldb_import;
  END IF;

  -- Migrations 073 / 078 (AFLDB-ISSUE-086 / -109): destructive source
  -- reloads read durable human override authority, while saveEdit writes
  -- the override in the same mutation-role transaction as the canonical
  -- edit and required audit. The table remains human-owned and outside
  -- import_writable_tables: grant only the columns used by the upsert,
  -- never DELETE, TRUNCATE, broad UPDATE, or sequence reset privileges.
  IF to_regclass('public.data_overrides') IS NOT NULL THEN
    GRANT SELECT ON data_overrides TO afldb_import;
    GRANT INSERT (
      entity_type, entity_key, field_group, override_values,
      admin_user_id, is_active, updated_at
    ) ON data_overrides TO afldb_import;
    GRANT UPDATE (
      override_values, admin_user_id, is_active, updated_at
    ) ON data_overrides TO afldb_import;
    GRANT USAGE ON SEQUENCE data_overrides_id_seq TO afldb_import;
  END IF;

  IF to_regclass('public.player_link_resolutions') IS NOT NULL THEN
    GRANT INSERT ON player_link_resolutions TO afldb_import;
    GRANT USAGE ON SEQUENCE player_link_resolutions_id_seq TO afldb_import;
    -- Migration 068 (AFLDB-ISSUE-044): a repeatable honours reload must
    -- read the append-only decisions it is forbidden to overwrite. The
    -- honours row stores only the outcome, and the legacy vocabulary maps
    -- 'from_draft' onto the same 'resolved', so a human link cannot be
    -- told from an import-derived one without this read. Still no UPDATE,
    -- DELETE or TRUNCATE: the table stays append-only.
    GRANT SELECT ON player_link_resolutions TO afldb_import;
  END IF;
  IF to_regclass('public.player_link_suggestions') IS NOT NULL THEN
    -- Migration 070 (AFLDB-ISSUE-078): a keyed reload that retires a
    -- source fact deletes a player_achievements row, and
    -- player_link_suggestions.target_id points at it without a foreign
    -- key. An orphan there is NOT unsurfaced -- the "Reader suggestions"
    -- panel renders every open row unjoined -- so the loader refuses to
    -- retire a referenced row unless the curator names it explicitly.
    -- This read is what lets it see them. Read only: no INSERT, UPDATE,
    -- DELETE or TRUNCATE for the import role.
    GRANT SELECT ON player_link_suggestions TO afldb_import;
  END IF;

  -- Migration 109 (AFLDB-ISSUE-253): the Data Editor's deleteMatch runs
  -- as afldb_import and refuses a match that still carries quarter-by-
  -- quarter player statistics (AFLDB-ISSUE-180), which needs this read.
  -- SELECT only. The table stays OUT of import_writable_tables
  -- (AFLDB-ISSUE-142 Decision A: no writer exists, and registering it
  -- would hand the loop's UPDATE, DELETE and TRUNCATE to nothing). The
  -- revoke loop strips this each run; re-grant it here.
  IF to_regclass('public.player_match_period_stats') IS NOT NULL THEN
    GRANT SELECT ON player_match_period_stats TO afldb_import;
  END IF;

  -- Migration 104 (AFLDB-ISSUE-235): the afl_api human identity
  -- adjudication ledger. A link/revoke writes its required audit row in
  -- the same afldb_import transaction as the external_identities write
  -- it describes (the migration-066/AFLDB-ISSUE-027 pattern). SELECT,
  -- INSERT and sequence USAGE only -- append-only from afldb_import's
  -- side, and deliberately NOT registered in import_writable_tables,
  -- whose loop above would grant full DML and destroy the append-only
  -- property. The revoke loop strips these each run; re-grant them here.
  IF to_regclass('public.afl_api_identity_adjudications') IS NOT NULL THEN
    GRANT SELECT, INSERT ON afl_api_identity_adjudications TO afldb_import;
    GRANT USAGE ON SEQUENCE afl_api_identity_adjudications_id_seq TO afldb_import;
  END IF;

  -- Migration 120 (AFLDB-ISSUE-421): the discrepancy adjudication ledger.
  -- An AFLDB-ISSUE-419 acceptance or reopen writes its ledger row in the
  -- same afldb_import transaction as the data_issues row it decides, and
  -- the post-promotion replay reads it. SELECT, INSERT and sequence USAGE
  -- only -- append-only from afldb_import's side, and deliberately NOT
  -- registered in import_writable_tables, whose loop above would grant
  -- full DML (and a promotion would then keep the rebuilt, empty copy).
  -- The revoke loop strips these each run; re-grant them here.
  IF to_regclass('public.data_issue_adjudications') IS NOT NULL THEN
    GRANT SELECT, INSERT ON data_issue_adjudications TO afldb_import;
    GRANT USAGE ON SEQUENCE data_issue_adjudications_id_seq TO afldb_import;
  END IF;

  -- Migration 111 (AFLDB V2 Stage 4, curated awards): the proposal table and
  -- its decision ledger. A status transition writes its ledger row in the
  -- same afldb_import transaction as the status change, and an approval
  -- writes award_winners through insertAwardWinner() in that transaction too.
  -- award_proposals: SELECT, INSERT and a COLUMN-scoped UPDATE of the
  -- workflow columns only, so the proposed value and its evidence are
  -- immutable at the grant level (a correction is a new revision).
  -- award_proposal_decisions: SELECT, INSERT and sequence USAGE only --
  -- append-only. Neither table is registered in import_writable_tables,
  -- whose loop above would grant UPDATE, DELETE and TRUNCATE. Neither is
  -- app-readable: proposals hold unvetted data and must never reach the
  -- public site. The revoke loop strips these each run; re-grant them here.
  IF to_regclass('public.award_proposals') IS NOT NULL THEN
    GRANT SELECT, INSERT ON award_proposals TO afldb_import;
    GRANT UPDATE (status, validation_result, validated_at,
                  approved_entity_key, approved_at, updated_at)
      ON award_proposals TO afldb_import;
    GRANT USAGE ON SEQUENCE award_proposals_id_seq TO afldb_import;
  END IF;
  IF to_regclass('public.award_proposal_decisions') IS NOT NULL THEN
    GRANT SELECT, INSERT ON award_proposal_decisions TO afldb_import;
    GRANT USAGE ON SEQUENCE award_proposal_decisions_id_seq TO afldb_import;
  END IF;

  -- Migration 112 (AFLDB V2 Stage 4, derived awards): the append-only ledger
  -- of PUBLISHED derivations (today the Coleman Medal). The V2 publisher
  -- (packages/derived/src/coleman-publication.ts) reads the current row and
  -- inserts a new one, as afldb_import, in a single transaction. SELECT,
  -- INSERT and sequence USAGE only: a recompute after an authorised
  -- correction is a NEW row that supersedes the old, never an UPDATE, and no
  -- role gets DELETE or TRUNCATE. The table is not registered in
  -- import_writable_tables, whose loop above would grant UPDATE, DELETE and
  -- TRUNCATE. It is not app-readable. The revoke loop strips these each run;
  -- re-grant them here.
  IF to_regclass('public.derived_award_results') IS NOT NULL THEN
    GRANT SELECT, INSERT ON derived_award_results TO afldb_import;
    GRANT USAGE ON SEQUENCE derived_award_results_id_seq TO afldb_import;
  END IF;

  -- Migration 113 (AFLDB V2 Launch F, Brownlow eligibility): the append-only
  -- ledger of administrator eligibility decisions. A decision is one INSERT
  -- as afldb_import, in a single transaction; a reversal is a NEW row that
  -- supersedes the old, never an UPDATE, and no role gets DELETE or TRUNCATE.
  -- SELECT, INSERT and sequence USAGE only. Not registered in
  -- import_writable_tables, whose loop above would grant UPDATE, DELETE and
  -- TRUNCATE. Not app-readable. The revoke loop strips these each run;
  -- re-grant them here.
  IF to_regclass('public.brownlow_eligibility_decisions') IS NOT NULL THEN
    GRANT SELECT, INSERT ON brownlow_eligibility_decisions TO afldb_import;
    GRANT USAGE ON SEQUENCE brownlow_eligibility_decisions_id_seq TO afldb_import;
  END IF;

  -- Migration 114 (AFLDB V2 Launch F, derived awards): the append-only
  -- provenance ledger of projecting a published derivation into award_winners
  -- (keys and actions only, not a winner store). SELECT, INSERT and sequence
  -- USAGE only; one INSERT per projection as afldb_import, in the projection's
  -- single transaction. Not registered in import_writable_tables (the loop
  -- above would grant UPDATE, DELETE and TRUNCATE). Not app-readable. The
  -- revoke loop strips these each run; re-grant them here.
  IF to_regclass('public.derived_award_projections') IS NOT NULL THEN
    GRANT SELECT, INSERT ON derived_award_projections TO afldb_import;
    GRANT USAGE ON SEQUENCE derived_award_projections_id_seq TO afldb_import;
  END IF;

  -- Migration 094 (AFLDB-ISSUE-155 Phase C1): the Brownlow administration
  -- workflow. These two tables record administrative decisions -- who
  -- drafted, who finalised, who published a season and from which
  -- revision -- and no ETL job writes them. They are deliberately outside
  -- import_writable_tables for the 080 reason: that registry's loop grants
  -- TRUNCATE and unrestricted DELETE, which is precisely the power a
  -- record of decisions must not hand to a reload path. A promotion or
  -- restore that loses these rows erases admin decisions silently, which
  -- is why §27.22 of the issue makes carrying them a stop condition.
  --
  -- SELECT is needed for the FOR UPDATE row locks the four transactions
  -- take, UPDATE for every state transition, INSERT for a first draft and
  -- the insert-if-absent authority row, DELETE for a discarded entry.
  -- Neither table owns a sequence: the primary keys are match_id and
  -- season, both supplied, so there is nothing to grant beside them.
  -- The revoke loop above strips these each run; re-grant them here. This
  -- block sits BEFORE the migration-080 block on purpose: the external
  -- grid corpus test (tests/external-grids-import.test.ts) reads the text
  -- from the external_grid_sources guard to the next staging guard and
  -- asserts it grants no DELETE, so nothing carrying a DELETE grant may
  -- fall inside that span.
  IF to_regclass('public.brownlow_vote_entry_state') IS NOT NULL THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON brownlow_vote_entry_state TO afldb_import;
  END IF;
  IF to_regclass('public.brownlow_season_authority') IS NOT NULL THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON brownlow_season_authority TO afldb_import;
  END IF;

  -- Migration 080 (AFLDB-ISSUE-118): the external grid corpus is captured
  -- historical evidence, so it is deliberately outside
  -- import_writable_tables -- that registry's loop grants UPDATE, DELETE
  -- and TRUNCATE, which is precisely the power a corpus of immutable
  -- captures must not hand out. Append-only by grant, on the 066/073/078
  -- pattern: read, INSERT, and the one column that supersedes a revision.
  -- The platform registry is seeded by the migration and is read only.
  IF to_regclass('public.external_grid_sources') IS NOT NULL THEN
    GRANT SELECT ON external_grid_sources TO afldb_import;
  END IF;
  IF to_regclass('public.external_grids') IS NOT NULL THEN
    GRANT SELECT, INSERT ON external_grids TO afldb_import;
    GRANT UPDATE (is_current) ON external_grids TO afldb_import;
    GRANT USAGE, SELECT ON SEQUENCE external_grids_id_seq TO afldb_import;
  END IF;
  IF to_regclass('public.external_grid_axes') IS NOT NULL THEN
    GRANT SELECT, INSERT ON external_grid_axes TO afldb_import;
    GRANT USAGE, SELECT ON SEQUENCE external_grid_axes_id_seq TO afldb_import;
  END IF;

  -- Staging is the importer's own workspace and holds no operational
  -- table, so it keeps its blanket grants and its default privileges.
  IF to_regnamespace('staging') IS NOT NULL THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA staging TO afldb_import';
  END IF;
  IF to_regnamespace('staging_aflw') IS NOT NULL THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA staging_aflw TO afldb_import';
    EXECUTE 'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA staging_aflw TO afldb_import';
  END IF;
  IF to_regnamespace('aflw') IS NOT NULL THEN
    EXECUTE 'GRANT SELECT ON ALL TABLES IN SCHEMA aflw TO afldb_import';
  END IF;

  RAISE NOTICE 'afldb_import: % registered tables writable, % relations revoked',
    granted, revoked;
END
$$;

-- ---------------------------------------------------------------------
-- afldb_auth — the operational tables
--              (migrations 023, 024, 030, 032, 034, 037, 046, 047, 049, 052,
--               056, 057, 067, 074)
-- ---------------------------------------------------------------------
-- Every one of these grants lives inside an `IF EXISTS (afldb_auth)`
-- guard in its migration, so all of them are silently skipped when the
-- role is created after the migrations run. This is the catch-up, and it
-- is generated from the same list rather than the partial one that used
-- to sit in 02_add_auth_role.sh (which stopped at migration 023).
--
-- The list is also subtractive: anything in `public` that is not named
-- here is revoked from afldb_auth. Without that this section could only
-- ever widen the role, so a hand-typed grant made during an incident, or
-- one left behind by an abandoned migration, survived every "reconcile"
-- this script claimed to perform.
DO $$
DECLARE
  spec CONSTANT text[][] := ARRAY[
    -- table,                  privileges                              migration
    -- DELETE since migration 121 (AFLDB-ISSUE-452): an account may be
    -- deleted; its history stays on auth_actors, which this role only reads.
    ['auth_users',             'SELECT, INSERT, UPDATE, DELETE'],   -- 023, 121
    ['auth_actors',            'SELECT'],                           -- 121
    ['auth_sessions',          'SELECT, INSERT, UPDATE'],           -- 023
    ['auth_audit_log',         'SELECT, INSERT'],                   -- 023
    ['beta_access_codes',      'SELECT, INSERT, UPDATE, DELETE'],   -- 023, 091
    ['beta_allowed_emails',    'SELECT, INSERT, UPDATE'],           -- 023
    ['beta_login_tokens',      'SELECT, INSERT, UPDATE'],           -- 023
    ['data_submissions',       'SELECT, INSERT, UPDATE'],           -- 023
    ['data_submission_rows',   'SELECT, INSERT, UPDATE, DELETE'],   -- 023
    ['beta_join_requests',     'SELECT, INSERT, UPDATE'],           -- 024
    ['admin_invites',          'SELECT, INSERT, UPDATE'],           -- 030
    ['site_settings',          'SELECT, INSERT, UPDATE'],           -- 034
    ['site_media',             'SELECT, INSERT, UPDATE, DELETE'],   -- 037
    ['nl_search_log',          'SELECT, INSERT'],                   -- 046
    ['nl_search_review',       'SELECT, INSERT, UPDATE'],           -- 047
    -- Append-only by grant: no UPDATE, no DELETE (see migration 049).
    ['nl_search_feedback',     'SELECT, INSERT'],                   -- 049
    -- Append-only by grant: no UPDATE, no DELETE (see migration 052).
    ['app_health_events',      'SELECT, INSERT'],                   -- 052
    -- Content immutable; the workflow columns get a column-scoped UPDATE
    -- granted after this loop (see migration 056).
    ['player_link_suggestions', 'SELECT, INSERT'],                  -- 056
    -- Append-only by grant: no UPDATE, no DELETE (see migration 056).
    ['player_link_resolutions', 'SELECT, INSERT'],                  -- 056
    -- Append-only by grant: no UPDATE, no DELETE (see migration 057).
    ['data_edits',              'SELECT, INSERT'],                  -- 057
    -- Regenerated wholesale by the admin refresh action, so unlike the
    -- audit tables this one is fully writable (see migration 067).
    ['player_link_match_candidates', 'SELECT, INSERT, UPDATE, DELETE'], -- 067
    -- Content immutable to the reviewer; the workflow columns get a
    -- column-scoped UPDATE after this loop (see migration 074).
    ['promotion_candidates',   'SELECT'],                            -- 074
    -- Append-only by grant: no UPDATE, no DELETE (see migration 074).
    -- NOT import-writable on purpose: grant_import_write() would hand
    -- back UPDATE/DELETE/TRUNCATE on every reconcile.
    ['promotion_decisions',    'SELECT, INSERT'],                    -- 074
    -- Read-only: the machine mutation ledger is written by afldb_import
    -- alone; the admin surface may only read it (see migration 083).
    ['canonical_applications', 'SELECT'],                            -- 083
    -- Read-only: the afl_api human adjudication ledger is written by
    -- afldb_import alone, in the same transaction as the
    -- external_identities row it audits (see migration 104,
    -- AFLDB-ISSUE-235 D8). The admin history view may only read it.
    ['afl_api_identity_adjudications', 'SELECT'],                    -- 104
    -- Read-only: the curated-award proposals and their decision ledger are
    -- written by afldb_import alone, in the same transaction as the canonical
    -- award_winners row an approval creates (see migration 111, AFLDB V2
    -- Stage 4). The admin history view may only read them.
    ['award_proposals',        'SELECT'],                            -- 111
    ['award_proposal_decisions', 'SELECT'],                          -- 111
    -- Read-only: the published derivation ledger is written by afldb_import
    -- alone (see migration 112, AFLDB V2 Stage 4). The admin history view may
    -- only read it.
    ['derived_award_results',  'SELECT'],                            -- 112
    -- Read-only: the Brownlow eligibility decision ledger is written by
    -- afldb_import alone (see migration 113, AFLDB V2 Launch F). The admin
    -- history view may only read it.
    ['brownlow_eligibility_decisions', 'SELECT'],                    -- 113
    -- Read-only: the derived-award projection provenance ledger is written by
    -- afldb_import alone (see migration 114, AFLDB V2 Launch F). The admin
    -- history view may only read it.
    ['derived_award_projections', 'SELECT'],                         -- 114
    -- Read-only: validation resolves submitted names against these.
    ['players',                'SELECT'],                           -- 023
    ['player_clubs',           'SELECT'],                           -- 023
    ['clubs',                  'SELECT'],                           -- 023
    ['club_aliases',           'SELECT'],                           -- 023
    ['seasons',                'SELECT'],                           -- 023
    ['awards',                 'SELECT'],                           -- 023
    ['award_nominations',      'SELECT'],                           -- 023
    ['award_winners',          'SELECT'],                           -- 023
    ['import_batches',         'SELECT'],                           -- 023
    ['matches',                'SELECT'],                           -- 032
    ['venues',                 'SELECT'],                           -- 032
    ['venue_aliases',          'SELECT']                            -- 032
  ];
  -- The tables afldb_auth writes, and so the only sequences it may
  -- advance. Its grants on the statistical tables are SELECT alone.
  written CONSTANT text[] := ARRAY[
    'auth_users', 'auth_sessions', 'auth_audit_log',
    'beta_access_codes', 'beta_allowed_emails', 'beta_login_tokens',
    'beta_join_requests', 'data_submissions', 'data_submission_rows',
    'admin_invites', 'site_settings', 'site_media', 'nl_search_log', 'nl_search_review',
    'nl_search_feedback', 'app_health_events',
    'player_link_suggestions', 'player_link_resolutions', 'data_edits',
    'player_link_match_candidates', 'promotion_decisions'
  ];
  named text[] := ARRAY[]::text[];
  i int;
  t record;
  seq text;
  applied int := 0;
  revoked int := 0;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'afldb_auth') THEN
    RAISE NOTICE 'afldb_auth: role absent, skipped';
    RETURN;
  END IF;

  FOR i IN 1 .. array_length(spec, 1) LOOP
    named := named || spec[i][1];
    IF to_regclass('public.' || quote_ident(spec[i][1])) IS NOT NULL THEN
      EXECUTE format('GRANT %s ON public.%I TO afldb_auth', spec[i][2], spec[i][1]);
      applied := applied + 1;
    END IF;
  END LOOP;

  -- Migration 056's column-scoped UPDATE: the workflow columns only, so
  -- the reader's own words stay immutable. Whole-table privileges live in
  -- the spec array; this is the one grant that cannot be expressed there.
  IF to_regclass('public.player_link_suggestions') IS NOT NULL THEN
    GRANT UPDATE (status, resolved_by, resolved_at)
      ON player_link_suggestions TO afldb_auth;
  END IF;

  -- Migration 074, same reasoning: a reviewer moves a promotion
  -- candidate through its workflow but can never edit the proposal or
  -- the source evidence behind it.
  IF to_regclass('public.promotion_candidates') IS NOT NULL THEN
    GRANT UPDATE (status, resolved_at, resolved_decision_id)
      ON promotion_candidates TO afldb_auth;
  END IF;

  -- Everything else in `public`, including anything a future migration
  -- adds without thinking about this role.
  FOR t IN
    SELECT c.relname
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
       AND c.relname <> ALL (named)
     ORDER BY c.relname
  LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM afldb_auth', t.relname);
    revoked := revoked + 1;
  END LOOP;

  -- Sequences, narrowed to the tables above rather than the whole schema
  -- (023 and 030 grant `ALL SEQUENCES IN SCHEMA public`, which is nextval
  -- on every statistical sequence for a role that inserts into none).
  --
  -- owned_sequences() arrives with migration 045. Before it exists the
  -- blanket grant is kept: too wide, but a role that cannot advance the
  -- sequence behind auth_users cannot log anybody in, and this script has
  -- to leave a half-migrated database working.
  IF to_regprocedure('afldb_meta.owned_sequences(text)') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM afldb_auth';
    FOR i IN 1 .. array_length(written, 1) LOOP
      FOR seq IN SELECT name FROM afldb_meta.owned_sequences(written[i]) LOOP
        EXECUTE format('GRANT USAGE, SELECT ON SEQUENCE public.%I TO afldb_auth', seq);
      END LOOP;
    END LOOP;
  ELSE
    EXECUTE 'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO afldb_auth';
    RAISE NOTICE 'afldb_auth: sequence grants left schema-wide (pre-045)';
  END IF;

  RAISE NOTICE 'afldb_auth: grants applied on % of % tables, % other relations revoked',
    applied, array_length(spec, 1), revoked;
END
$$;

-- ---------------------------------------------------------------------
-- AFLDB-ISSUE-119 — the one function grant, nl_search_telemetry_clear()
-- ---------------------------------------------------------------------
-- Migration 081 creates public.nl_search_telemetry_clear(), the only way
-- the application can delete NL telemetry: a SECURITY DEFINER function
-- owned by afldb_owner, with EXECUTE revoked from PUBLIC and granted to
-- afldb_auth alone. All three facts are load-bearing, and each is lost by
-- one of the three failures this file exists to repair:
--
--   1. `pg_restore --no-privileges` restores the function and none of its
--      ACL, which puts the DEFAULT back in force -- and the default for a
--      new function is EXECUTE to PUBLIC. On a SECURITY DEFINER function
--      that is every role in the cluster inheriting the owner's ability
--      to delete telemetry. Alone among the reconciliations in this file,
--      skipping this one WIDENS the model rather than merely breaking it.
--   2. Running 02_add_auth_role.sh after the migrations skips 081's
--      `IF EXISTS (afldb_auth)` guard, leaving the function with no
--      EXECUTE grant and the Super Admin action failing closed.
--   3. A cluster migrated as postgres leaves the function owned by
--      postgres, so SECURITY DEFINER would execute as a superuser rather
--      than as the role that owns exactly these tables.
--
-- Restated in the order migration 081 states it, so the owner is also the
-- grantor of the grants that follow.
--
-- The afldb_auth section above cannot cover this: its subtractive sweep
-- reads pg_class and so sees relations only (relkind r/p/v/m/f), never
-- pg_proc. Nothing there touches a function ACL in either direction.
DO $$
BEGIN
  IF to_regprocedure('public.nl_search_telemetry_clear()') IS NULL THEN
    RAISE NOTICE 'nl_search_telemetry_clear(): absent (pre-081); run npm run db:migrate, then this script';
    RETURN;
  END IF;

  -- Ownership and ACL are attempted SEPARATELY, and this is the whole
  -- reason: an exception rolls its subtransaction back, so folding them
  -- into one block would mean a refused ALTER discarding a REVOKE that
  -- had already succeeded -- leaving PUBLIC holding EXECUTE on a
  -- SECURITY DEFINER function, which is precisely the state this section
  -- exists to prevent. A role that owns the function but is no member of
  -- afldb_owner is exactly that case: it may not rename the owner, but it
  -- may certainly revoke.
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'afldb_owner') THEN
    BEGIN
      EXECUTE 'ALTER FUNCTION public.nl_search_telemetry_clear() OWNER TO afldb_owner';
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE
        'nl_search_telemetry_clear(): owner left as %, not afldb_owner -- rerun as a member of afldb_owner or as postgres',
        pg_get_userbyid(
          (SELECT proowner FROM pg_proc WHERE oid = 'public.nl_search_telemetry_clear()'::regprocedure)
        );
    END;
  ELSE
    RAISE NOTICE 'nl_search_telemetry_clear(): afldb_owner absent, ownership left as found';
  END IF;

  BEGIN
    -- Fail closed first: PUBLIC loses EXECUTE whether or not afldb_auth
    -- exists yet to be granted it.
    EXECUTE 'REVOKE ALL ON FUNCTION public.nl_search_telemetry_clear() FROM PUBLIC';

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'afldb_auth') THEN
      EXECUTE 'GRANT EXECUTE ON FUNCTION public.nl_search_telemetry_clear() TO afldb_auth';
      RAISE NOTICE 'nl_search_telemetry_clear(): PUBLIC revoked, afldb_auth EXECUTE granted';
    ELSE
      RAISE NOTICE 'nl_search_telemetry_clear(): afldb_auth absent, EXECUTE revoked from PUBLIC only';
    END IF;
  EXCEPTION WHEN insufficient_privilege THEN
    -- Revoking and granting on a function both require ownership of it or
    -- a superuser, so these two do genuinely stand or fall together.
    -- Reported rather than raised, for the reason the afldb_backup
    -- section below gives: aborting under ON_ERROR_STOP would take the
    -- rest of the script with it, and a named gap beats a half-reconciled
    -- database.
    RAISE NOTICE
      'nl_search_telemetry_clear(): ACL NOT reconciled -- owner is %, and this role may not grant on it. Rerun as afldb_owner or postgres',
      pg_get_userbyid(
        (SELECT proowner FROM pg_proc WHERE oid = 'public.nl_search_telemetry_clear()'::regprocedure)
      );
  END;
END
$$;

-- ---------------------------------------------------------------------
-- AFLDB-ISSUE-251 — the second function grant, assert_viable_super_admin_actor()
-- ---------------------------------------------------------------------
-- Migration 105 creates public.assert_viable_super_admin_actor(integer), the only way
-- afldb_import's PROD adoption write transaction can re-verify its attribution actor
-- in-transaction without afldb_import holding a general SELECT on auth_users: a SECURITY
-- DEFINER function owned by afldb_owner, with EXECUTE revoked from PUBLIC and granted to
-- afldb_import alone. Exactly the same three failures 081's section documents apply here, with
-- one twist on failure 1: because afldb_import holds no direct SELECT on auth_users at all
-- (migration 023), a restore that reverts this function's ACL to PUBLIC EXECUTE is not merely a
-- widening beyond the intended grantee -- for every OTHER role in the cluster (afldb_app,
-- afldb_backup, any human connecting as afldb_owner) it hands a table-read capability none of
-- them had by any other path, since SECURITY DEFINER lets the caller learn pass/fail against
-- rows it could never otherwise query.
--
--   1. `pg_restore --no-privileges` restores the function and none of its ACL: default EXECUTE
--      to PUBLIC on a SECURITY DEFINER function, as above.
--   2. A cluster where afldb_import is created AFTER this migration runs leaves the function
--      with no EXECUTE grant, and AFLDB-ISSUE-251's PROD write fails closed (refused, not
--      silently bypassed) until this script re-runs.
--   3. A cluster migrated as postgres leaves the function owned by postgres, so SECURITY
--      DEFINER would execute as a superuser rather than as the role that owns auth_users.
--
-- Restated in the order migration 105 states it, so the owner is also the grantor of the grants
-- that follow. This section must NEVER also grant afldb_import direct SELECT on auth_users --
-- doing so would defeat the entire point of routing the assertion through a narrow function, and
-- tests/integration/privileges.test.ts pins that afldb_import has no such grant.
DO $$
BEGIN
  IF to_regprocedure('public.assert_viable_super_admin_actor(integer)') IS NULL THEN
    RAISE NOTICE 'assert_viable_super_admin_actor(): absent (pre-105); run npm run db:migrate, then this script';
    RETURN;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'afldb_owner') THEN
    BEGIN
      EXECUTE 'ALTER FUNCTION public.assert_viable_super_admin_actor(integer) OWNER TO afldb_owner';
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE
        'assert_viable_super_admin_actor(): owner left as %, not afldb_owner -- rerun as a member of afldb_owner or as postgres',
        pg_get_userbyid(
          (SELECT proowner FROM pg_proc WHERE oid = 'public.assert_viable_super_admin_actor(integer)'::regprocedure)
        );
    END;
  ELSE
    RAISE NOTICE 'assert_viable_super_admin_actor(): afldb_owner absent, ownership left as found';
  END IF;

  BEGIN
    -- Fail closed first: PUBLIC loses EXECUTE whether or not afldb_import exists yet to be
    -- granted it.
    EXECUTE 'REVOKE ALL ON FUNCTION public.assert_viable_super_admin_actor(integer) FROM PUBLIC';

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'afldb_import') THEN
      EXECUTE 'GRANT EXECUTE ON FUNCTION public.assert_viable_super_admin_actor(integer) TO afldb_import';
      RAISE NOTICE 'assert_viable_super_admin_actor(): PUBLIC revoked, afldb_import EXECUTE granted';
    ELSE
      RAISE NOTICE 'assert_viable_super_admin_actor(): afldb_import absent, EXECUTE revoked from PUBLIC only';
    END IF;
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE
      'assert_viable_super_admin_actor(): ACL NOT reconciled -- owner is %, and this role may not grant on it. Rerun as afldb_owner or postgres',
      pg_get_userbyid(
        (SELECT proowner FROM pg_proc WHERE oid = 'public.assert_viable_super_admin_actor(integer)'::regprocedure)
      );
  END;
END
$$;

-- ---------------------------------------------------------------------
-- AFLDB-ISSUE-452 -- the functions of migration 121
-- ---------------------------------------------------------------------
-- auth_actor_reference_counts(integer) is SECURITY DEFINER and read-only:
-- afldb_auth alone may execute it. The three trigger functions are executed
-- by their triggers and by nobody directly. `pg_restore --no-privileges`
-- would leave all four executable by PUBLIC.
DO $$
DECLARE
  f text;
BEGIN
  IF to_regprocedure('public.auth_actor_reference_counts(integer)') IS NULL THEN
    RAISE NOTICE 'auth_actors functions: absent (pre-121); run npm run db:migrate, then this script';
    RETURN;
  END IF;
  FOREACH f IN ARRAY ARRAY['auth_actor_reference_counts(integer)', 'register_auth_actor()',
                           'retire_auth_actor()', 'guard_auth_actor()'] LOOP
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'afldb_owner') THEN
        EXECUTE format('ALTER FUNCTION public.%s OWNER TO afldb_owner', f);
      END IF;
      EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC', f);
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE '%: NOT reconciled. Rerun as afldb_owner or postgres', f;
    END;
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'afldb_auth') THEN
    BEGIN
      GRANT EXECUTE ON FUNCTION public.auth_actor_reference_counts(integer) TO afldb_auth;
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE 'auth_actor_reference_counts(): EXECUTE NOT granted. Rerun as afldb_owner or postgres';
    END;
  END IF;
END
$$;

-- The negative half of the same contract. The design rests on afldb_auth
-- NOT holding direct deletion on the NL tables -- the function above is
-- what it has instead -- and the spec array states that by omission,
-- granting only what it lists. Omission cannot REMOVE a privilege that
-- drift has already added, though: the subtractive sweep skips every
-- table named in the spec, so a hand-typed DELETE on nl_search_log made
-- during an incident survives every run of this file, while
-- tests/integration/privileges.test.ts reports it and tells the operator
-- to run the script that cannot fix it. Stated explicitly for the three
-- tables this issue turns on.
--
-- Deliberately narrow: DELETE and TRUNCATE, on these three tables, only.
-- Making the whole spec array exact -- or extending this to UPDATE, which
-- is migration 046/049's append-only contract rather than this one -- is a
-- change to the reconciler's general model and belongs to its own issue.
DO $$
DECLARE
  t text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'afldb_auth') THEN
    RETURN;
  END IF;

  FOREACH t IN ARRAY ARRAY['nl_search_log', 'nl_search_review', 'nl_search_feedback'] LOOP
    IF to_regclass('public.' || quote_ident(t)) IS NOT NULL THEN
      EXECUTE format('REVOKE DELETE, TRUNCATE ON public.%I FROM afldb_auth', t);
    END IF;
  END LOOP;
END
$$;

-- ---------------------------------------------------------------------
-- afldb_backup — reads everything, writes nothing
-- ---------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'afldb_backup') THEN
    RAISE NOTICE 'afldb_backup: role absent, skipped';
    RETURN;
  END IF;

  -- Role membership, unlike a table grant, needs superuser or ADMIN on
  -- the role being granted. That holds when the install script runs this
  -- as postgres and not when an operator runs `npm run db:privileges` as
  -- afldb_owner, so a refusal here is expected rather than a failure --
  -- and letting it abort would take the table grants above with it.
  BEGIN
    EXECUTE 'GRANT pg_read_all_data TO afldb_backup';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'afldb_backup: pg_read_all_data needs a superuser; unchanged';
  END;
END
$$;
