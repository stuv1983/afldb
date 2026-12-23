-- AFLDB-ISSUE-151: promote the staged, remapped rows into public under the foreign key.
-- Column order is the public table's (the staging copy was created with LIKE), the ids are
-- the dumped ids (OVERRIDING SYSTEM VALUE), and a row the remap did not settle refuses the
-- whole file before any INSERT. No constraint is deferred, disabled or dropped: the FK
-- checks every promoted row as it is inserted. One transaction.
-- AFLDB-ISSUE-247: each table is promoted only on its own stage-completion evidence (the
-- row its staged COPY's trigger wrote), and the evidence, its trigger function and the
-- schema are all dropped here, last, never cascading: anything left behind refuses the file.
BEGIN;

-- afl_api_identity_adjudications
DO $$
DECLARE staged_rows bigint; evidenced_rows bigint; unsettled text;
BEGIN
  SELECT c.restored_rows INTO evidenced_rows FROM "promotion_staging"."promotion_stage_completion" c WHERE c.staged_table = 'afl_api_identity_adjudications';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'promotion_staging.afl_api_identity_adjudications has no stage-completion evidence: its staged restore (plan step 2b) did not run, did not commit, or loaded a script with no COPY for this table';
  END IF;
  SELECT count(*) INTO staged_rows FROM "promotion_staging"."afl_api_identity_adjudications";
  IF staged_rows <> evidenced_rows THEN
    RAISE EXCEPTION 'promotion_staging.afl_api_identity_adjudications holds % row(s) but its evidenced restore copied %: the staging copy changed outside the evidenced restore', staged_rows, evidenced_rows;
  END IF;
  IF staged_rows = 0 THEN
    RAISE NOTICE 'afl_api_identity_adjudications: 0 staged rows, and the evidenced restore copied none; permitted empty by contract (AFLDB-ISSUE-247)';
  END IF;
  SELECT string_agg(format('id %s -> player_id %s', t."id", t."player_id"), ', ' ORDER BY t."id")
    INTO unsettled
    FROM "promotion_staging"."afl_api_identity_adjudications" t
   WHERE NOT EXISTS (SELECT 1 FROM "public"."players" r WHERE r.id = t."player_id");
  IF unsettled IS NOT NULL THEN
    RAISE EXCEPTION 'afl_api_identity_adjudications.player_id still carries the replaced database''s id(s) [%]: apply the --lineage-remap-out file (plan step 2c) first; never insert a players row to make it fit', unsettled;
  END IF;
  RAISE NOTICE 'afl_api_identity_adjudications: % staged row(s) settled', staged_rows;
END $$;
INSERT INTO "public"."afl_api_identity_adjudications" OVERRIDING SYSTEM VALUE SELECT * FROM "promotion_staging"."afl_api_identity_adjudications" ORDER BY "id";
DROP TABLE "promotion_staging"."afl_api_identity_adjudications";

-- brownlow_vote_entry_state
DO $$
DECLARE staged_rows bigint; evidenced_rows bigint; unsettled text;
BEGIN
  SELECT c.restored_rows INTO evidenced_rows FROM "promotion_staging"."promotion_stage_completion" c WHERE c.staged_table = 'brownlow_vote_entry_state';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'promotion_staging.brownlow_vote_entry_state has no stage-completion evidence: its staged restore (plan step 2b) did not run, did not commit, or loaded a script with no COPY for this table';
  END IF;
  SELECT count(*) INTO staged_rows FROM "promotion_staging"."brownlow_vote_entry_state";
  IF staged_rows <> evidenced_rows THEN
    RAISE EXCEPTION 'promotion_staging.brownlow_vote_entry_state holds % row(s) but its evidenced restore copied %: the staging copy changed outside the evidenced restore', staged_rows, evidenced_rows;
  END IF;
  IF staged_rows = 0 THEN
    RAISE EXCEPTION 'promotion_staging.brownlow_vote_entry_state is empty: the staged restore (plan step 2b) did not run or restored nothing (--phase pre-cutover proved the replaced database holds rows here, so an empty copy is never a legitimate state)';
  END IF;
  SELECT string_agg(format('match_id %s -> match_id %s', t."match_id", t."match_id"), ', ' ORDER BY t."match_id")
    INTO unsettled
    FROM "promotion_staging"."brownlow_vote_entry_state" t
   WHERE NOT EXISTS (SELECT 1 FROM "public"."matches" r WHERE r.id = t."match_id");
  IF unsettled IS NOT NULL THEN
    RAISE EXCEPTION 'brownlow_vote_entry_state.match_id still carries the replaced database''s id(s) [%]: apply the --lineage-remap-out file (plan step 2c) first; never insert a matches row to make it fit', unsettled;
  END IF;
  RAISE NOTICE 'brownlow_vote_entry_state: % staged row(s) settled', staged_rows;
END $$;
INSERT INTO "public"."brownlow_vote_entry_state" OVERRIDING SYSTEM VALUE SELECT * FROM "promotion_staging"."brownlow_vote_entry_state" ORDER BY "match_id";
DROP TABLE "promotion_staging"."brownlow_vote_entry_state";

-- external_grid_sources
DO $$
DECLARE staged_rows bigint; evidenced_rows bigint; unsettled text;
BEGIN
  SELECT c.restored_rows INTO evidenced_rows FROM "promotion_staging"."promotion_stage_completion" c WHERE c.staged_table = 'external_grid_sources';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'promotion_staging.external_grid_sources has no stage-completion evidence: its staged restore (plan step 2b) did not run, did not commit, or loaded a script with no COPY for this table';
  END IF;
  SELECT count(*) INTO staged_rows FROM "promotion_staging"."external_grid_sources";
  IF staged_rows <> evidenced_rows THEN
    RAISE EXCEPTION 'promotion_staging.external_grid_sources holds % row(s) but its evidenced restore copied %: the staging copy changed outside the evidenced restore', staged_rows, evidenced_rows;
  END IF;
  IF staged_rows = 0 THEN
    RAISE EXCEPTION 'promotion_staging.external_grid_sources is empty: the staged restore (plan step 2b) did not run or restored nothing (--phase pre-cutover proved the replaced database holds rows here, so an empty copy is never a legitimate state)';
  END IF;
  SELECT string_agg(format('id %s -> ingest_source_id %s', t."id", t."ingest_source_id"), ', ' ORDER BY t."id")
    INTO unsettled
    FROM "promotion_staging"."external_grid_sources" t
   WHERE NOT EXISTS (SELECT 1 FROM "public"."sources" r WHERE r.id = t."ingest_source_id");
  IF unsettled IS NOT NULL THEN
    RAISE EXCEPTION 'external_grid_sources.ingest_source_id still carries the replaced database''s id(s) [%]: apply the --lineage-remap-out file (plan step 2c) first; never insert a sources row to make it fit', unsettled;
  END IF;
  RAISE NOTICE 'external_grid_sources: % staged row(s) settled', staged_rows;
END $$;
INSERT INTO "public"."external_grid_sources" OVERRIDING SYSTEM VALUE SELECT * FROM "promotion_staging"."external_grid_sources" ORDER BY "id";
DROP TABLE "promotion_staging"."external_grid_sources";

DROP TABLE "promotion_staging"."promotion_stage_completion";
DROP FUNCTION "promotion_staging"."record_stage_completion"();
DROP SCHEMA "promotion_staging";

COMMIT;
