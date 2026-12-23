-- AFLDB-ISSUE-125: pg_restore --data-only --table=<t> restores rows but not the
-- SEQUENCE SET entries of identity columns. Advance each identity sequence past the
-- reinstated maximum so the next INSERT cannot collide.
DO $$
DECLARE r record; seq text; mx bigint;
BEGIN
  FOR r IN
    SELECT c.relname, a.attname
      FROM pg_attribute a
      JOIN pg_class c ON c.oid = a.attrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relname = ANY (ARRAY['auth_users', 'admin_invites', 'afl_api_identity_adjudications', 'auth_audit_log', 'award_proposals', 'beta_access_codes', 'beta_allowed_emails', 'beta_join_requests', 'brownlow_correction_receipts', 'brownlow_eligibility_decisions', 'brownlow_season_authority', 'brownlow_vote_entry_state', 'data_issue_adjudications', 'data_overrides', 'data_submissions', 'derived_award_results', 'external_grid_sources', 'nl_search_log', 'player_link_suggestions', 'site_media', 'site_settings', 'app_health_events', 'award_proposal_decisions', 'data_submission_rows', 'derived_award_projections', 'external_grids', 'nl_search_feedback', 'nl_search_review', 'external_grid_axes'])
       AND a.attidentity <> ''
       AND NOT a.attisdropped
  LOOP
    seq := pg_get_serial_sequence(format('public.%I', r.relname), r.attname);
    EXECUTE format('SELECT coalesce(max(%I), 0) FROM public.%I', r.attname, r.relname) INTO mx;
    PERFORM setval(seq, mx + 1, false);
    RAISE NOTICE '% restarted at %', seq, mx + 1;
  END LOOP;
END $$;
