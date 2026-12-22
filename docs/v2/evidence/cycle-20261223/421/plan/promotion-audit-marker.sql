-- AFLDB-ISSUE-125: the audit trail records the promotion itself. An operator, not a
-- user, so actor_user_id is NULL and actor_label names the procedure.
INSERT INTO auth_audit_log (actor_user_id, actor_label, action, detail)
VALUES (
  NULL,
  'operator: dev promotion (AFLDB-ISSUE-125)',
  'database.promoted',
  jsonb_build_object(
    'issue', 'AFLDB-ISSUE-125',
    'candidate', 'afldb_dev_candidate_p421',
    'replaced', 'afldb_dev',
    'rebuilt_dump', '/mnt/ssd/afldb-cycle-20261223/P/e2e/rebuilt.dump',
    'pre_cutover_dump', '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump',
    'environment', 'dev',
    'reinstated', to_jsonb(ARRAY['auth_users', 'admin_invites', 'beta_access_codes', 'beta_allowed_emails', 'beta_join_requests', 'site_settings', 'site_media', 'data_overrides', 'data_submissions', 'data_submission_rows', 'player_link_suggestions', 'afl_api_identity_adjudications', 'data_issue_adjudications', 'award_proposals', 'award_proposal_decisions', 'derived_award_results', 'brownlow_correction_receipts', 'brownlow_eligibility_decisions', 'derived_award_projections', 'nl_search_log', 'nl_search_review', 'nl_search_feedback', 'app_health_events', 'auth_audit_log', 'external_grid_sources', 'external_grids', 'external_grid_axes', 'brownlow_vote_entry_state', 'brownlow_season_authority', 'staging_aflw.*']),
    'reset', to_jsonb(ARRAY['beta_login_tokens', 'auth_sessions', 'promotion_decisions']),
    'regenerated', to_jsonb(ARRAY['player_link_match_candidates']),
    'taken_from_rebuild', to_jsonb(ARRAY['canonical_applications', 'player_match_period_stats', 'staging.*']),
    'historical_only', to_jsonb(ARRAY['data_edits (AFLDB-ISSUE-139 D2 (2026-09-06), docs/production-promotion.md §7.4c option 2)', 'player_link_resolutions (AFLDB-ISSUE-139 D1 (2026-09-06), docs/production-promotion.md §7.4c option 2)']),
    'recorded_gaps', to_jsonb(ARRAY[
      'promotion_decisions: reset, retained only in the pre-cutover dump',
      'canonical_applications and staging.*: settle history replaced by the rebuild',
      'auth_sessions: reset, every administrator signs in again',
      'external_grids.import_batch_id: the capturing batch is not in the rebuilt candidate; see the promotion record',
      'id-keyed ledgers (player_link_resolutions, data_edits): if the candidate did not share the replaced database''s id lineage, the promotion record states how each lineage-bound column was resolved',
      'data_edits: NOT reinstated on a DEV promotion — the human edit audit is kept as historical evidence in the pre-cutover dump and the retained pre-rebuild database [AFLDB-ISSUE-139 D2 (2026-09-06), docs/production-promotion.md §7.4c option 2]',
      'player_link_resolutions: NOT reinstated on a DEV promotion — the human link decisions are kept as historical evidence in the pre-cutover dump and the retained pre-rebuild database [AFLDB-ISSUE-139 D1 (2026-09-06), docs/production-promotion.md §7.4c option 2]'
    ])
  )
);
