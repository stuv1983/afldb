-- AFLDB-ISSUE-125: remove every row of production-owned/operational state the
-- rebuilt dump carried (test fixtures included). One statement, no cascading: every table
-- that references one of these is itself in the list — bar the rebuilt referrers whose
-- constraints are dropped and re-added around it below (AFLDB-ISSUE-139). One transaction:
-- a refusal anywhere leaves the candidate exactly as it was.
BEGIN;

-- brownlow_correction_receipts (migration 116) is append-only under brownlow_receipt_immutable, which refuses
-- every mutation and is never bypassed: lock it, and refuse the whole promotion unless the
-- candidate copy is already empty (AFLDB-ISSUE-322). The production rows come back by restore.
LOCK TABLE "public"."brownlow_correction_receipts" IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "public"."brownlow_correction_receipts") THEN
    RAISE EXCEPTION 'AFLDB-ISSUE-322: the candidate copy of public.brownlow_correction_receipts is not empty; its production-only audit rows are reinstated from the pre-cutover dump and are never emptied by a promotion, so nothing was emptied and the promotion is refused';
  END IF;
END $$;

-- promotion_candidates is REBUILT and holds resolved_decision_id -> promotion_decisions (migration 074),
-- so promotion_decisions cannot be truncated while the constraint exists (AFLDB-ISSUE-139).
ALTER TABLE "public"."promotion_candidates" DROP CONSTRAINT "promotion_candidates_decision_fk";

TRUNCATE TABLE
  "public"."auth_users",
  "public"."admin_invites",
  "public"."beta_access_codes",
  "public"."beta_allowed_emails",
  "public"."beta_join_requests",
  "public"."beta_login_tokens",
  "public"."auth_sessions",
  "public"."site_settings",
  "public"."site_media",
  "public"."data_edits",
  "public"."data_overrides",
  "public"."data_submissions",
  "public"."data_submission_rows",
  "public"."player_link_suggestions",
  "public"."player_link_resolutions",
  "public"."player_link_match_candidates",
  "public"."afl_api_identity_adjudications",
  "public"."data_issue_adjudications",
  "public"."award_proposals",
  "public"."award_proposal_decisions",
  "public"."derived_award_results",
  "public"."brownlow_eligibility_decisions",
  "public"."derived_award_projections",
  "public"."nl_search_log",
  "public"."nl_search_review",
  "public"."nl_search_feedback",
  "public"."app_health_events",
  "public"."auth_audit_log",
  "public"."promotion_decisions",
  "public"."external_grid_sources",
  "public"."external_grids",
  "public"."external_grid_axes",
  "public"."brownlow_vote_entry_state",
  "public"."brownlow_season_authority"
RESTART IDENTITY;

-- Re-added by its original name; this re-validates every rebuilt row, so a row that still
-- pointed into the emptied table refuses the whole transaction rather than dangling.
ALTER TABLE "public"."promotion_candidates" ADD CONSTRAINT "promotion_candidates_decision_fk"
  FOREIGN KEY ("resolved_decision_id") REFERENCES "public"."promotion_decisions"("id");

DO $$
DECLARE tabs text;
BEGIN
  SELECT string_agg(format('%I.%I', schemaname, tablename), ', ' ORDER BY tablename)
    INTO tabs FROM pg_tables WHERE schemaname = 'staging_aflw';
  IF tabs IS NOT NULL THEN
    EXECUTE 'TRUNCATE TABLE ' || tabs || ' RESTART IDENTITY';
  END IF;
END $$;

COMMIT;
