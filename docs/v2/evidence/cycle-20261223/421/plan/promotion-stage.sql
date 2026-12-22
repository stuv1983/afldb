-- AFLDB-ISSUE-151: staging copies for the tables whose NOT NULL reference into rebuilt
-- data is lineage-bound. Each is the public table's columns and nothing else — no identity,
-- no key, no foreign key — so the pre-cutover rows can be restored here with their old
-- integers, remapped by the evidenced --lineage-remap-out file, and only then promoted into
-- public under the foreign key (promotion-promote-staged.sql), ids preserved.
-- CREATE SCHEMA refuses if promotion_staging already exists: a leftover means an earlier
-- attempt did not finish. Inspect it; never reuse it.
BEGIN;
CREATE SCHEMA "promotion_staging";
-- afl_api_identity_adjudications: player_id -> players (identity: afltables_profile_url)
CREATE TABLE "promotion_staging"."afl_api_identity_adjudications" (LIKE "public"."afl_api_identity_adjudications");
-- brownlow_vote_entry_state: match_id -> matches (identity: match_key)
CREATE TABLE "promotion_staging"."brownlow_vote_entry_state" (LIKE "public"."brownlow_vote_entry_state");
-- external_grid_sources: ingest_source_id -> sources (identity: source_key)
CREATE TABLE "promotion_staging"."external_grid_sources" (LIKE "public"."external_grid_sources");

-- AFLDB-ISSUE-247: stage-completion evidence. A data-only restore of an empty table leaves
-- no row, so emptiness can never prove the staged restore ran. Each staging copy instead
-- carries a statement-level AFTER INSERT trigger that records ONE row here, naming that
-- table and the rows its COPY brought, when the COPY executes — zero rows included. It runs
-- inside the load's own --single-transaction, so a skipped, failed or rolled-back load
-- leaves no row, and a script with no COPY for the table (an empty pg_restore stream) fires
-- nothing. The primary key refuses a second load of the same table; the CHECK refuses a row
-- for any table that is not staged. promotion-promote-staged.sql refuses a staged table with
-- no row here, or whose row count moved after it, then drops all of it with the schema.
CREATE TABLE "promotion_staging"."promotion_stage_completion" (
  staged_table text PRIMARY KEY CHECK (staged_table IN ('afl_api_identity_adjudications', 'brownlow_vote_entry_state', 'external_grid_sources')),
  restored_rows bigint NOT NULL CHECK (restored_rows >= 0),
  completed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE FUNCTION "promotion_staging"."record_stage_completion"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_SCHEMA <> 'promotion_staging' OR TG_OP <> 'INSERT' OR TG_LEVEL <> 'STATEMENT' THEN
    RAISE EXCEPTION 'record_stage_completion fired for %.% (% %): it records only a staged COPY', TG_TABLE_SCHEMA, TG_TABLE_NAME, TG_LEVEL, TG_OP;
  END IF;
  INSERT INTO "promotion_staging"."promotion_stage_completion" (staged_table, restored_rows)
  SELECT TG_TABLE_NAME, count(*) FROM restored;
  RETURN NULL;
END $$;
CREATE TRIGGER "record_stage_completion" AFTER INSERT ON "promotion_staging"."afl_api_identity_adjudications" REFERENCING NEW TABLE AS restored FOR EACH STATEMENT EXECUTE FUNCTION "promotion_staging"."record_stage_completion"();
CREATE TRIGGER "record_stage_completion" AFTER INSERT ON "promotion_staging"."brownlow_vote_entry_state" REFERENCING NEW TABLE AS restored FOR EACH STATEMENT EXECUTE FUNCTION "promotion_staging"."record_stage_completion"();
CREATE TRIGGER "record_stage_completion" AFTER INSERT ON "promotion_staging"."external_grid_sources" REFERENCING NEW TABLE AS restored FOR EACH STATEMENT EXECUTE FUNCTION "promotion_staging"."record_stage_completion"();
COMMIT;
