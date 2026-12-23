# AFLDB-ISSUE-125 reinstatement plan — candidate 'afldb_dev_candidate_p421' (dev)
# Run on DEV (streamanator) as the owner role. CANDIDATE_DSN is the owner DSN with the
# database name replaced; never paste a DSN into a tracked file or a transcript.
# LINEAGE_REMAP_SQL is the file --phase restored wrote through --lineage-remap-out.

# 1. Empty every production-owned/operational table the rebuilt dump carried.
psql "$CANDIDATE_DSN" -v ON_ERROR_STOP=1 -f promotion-truncate.sql

# INTENTIONALLY NOT REINSTATED (AFLDB-ISSUE-143 historical-only / recorded gap).
# 2 table(s) below have NO pg_restore line in step 2 by contract, not by
# oversight. Each is still TRUNCATED in step 1, so the candidate holds none of the
# rebuilt copy either; --phase candidate expects 0 rows in each. Nothing is deleted:
# every row survives in /mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump and in the retained
# afldb_dev_pre_rebuild_<stamp> database. Record this in the promotion record.
#
#   public.data_edits — AFLDB-ISSUE-139 D2 (2026-09-06), docs/production-promotion.md §7.4c option 2
#     columns withheld: row_id
#     Every lineage-bound data_edits row on afldb_dev is in the bootstrap id space. Its
#     'players' rows name ids that carry no external identity at all (measured 0 of 7
#     evidenced), and two of its 'matches' rows were created and then DELETED on afldb_dev
#     itself, so nothing can ever resolve them. Forcing those ids into the rebuilt lineage
#     would re-attribute a human edit to a different footballer or a different match — the
#     exact misattribution AFLDB-ISSUE-142 (B) exists to prevent — and the reference
#     cannot be nulled instead, because table_name + row_id is what the audit row is
#     ABOUT. The rows are therefore historical evidence, not live state: retained in full
#     in the mandatory pre-cutover dump and in the kept <live>_pre_rebuild_<stamp>, named
#     in the database.promoted marker, and never reinstated into the candidate. The one
#     current-season match edit that would resolve by match_key after the post-swap settle
#     is part of this same gap: it is NOT carried as a pending remap, so it can neither
#     weaken the pre-swap gate nor be forgotten silently.
#
#   public.player_link_resolutions — AFLDB-ISSUE-139 D1 (2026-09-06), docs/production-promotion.md §7.4c option 2
#     columns withheld: player_id, target_id
#     Six of the seven tables target_id points into carry no external key of any kind, so
#     their identity is `none` and a target_id row naming one of them cannot be evidenced
#     across a lineage change. (AFLDB-ISSUE-167 corrected the seventh: a
#     player_achievements row IS evidenced, through first_kick_goal_key. That narrows the
#     unresolvable set; it does NOT change this decision, which turns on the table as a
#     whole being unreinstatable while any of its rows cannot be evidenced, and
#     AFLDB-ISSUE-139 D1 is the operator decision of record either way.) Remapping
#     player_id alone is explicitly not an answer (§7.4c): it produces a row that looks
#     resolved, names the right person and points at the wrong honours row. The whole
#     table is therefore historical evidence rather than live state — the
#     promotion_decisions treatment, on the same reasoning that a decision cannot outlive
#     the row it is about. Every row is retained in the mandatory pre-cutover dump and in
#     the kept <live>_pre_rebuild_<stamp>, named in the database.promoted marker, and
#     never reinstated into the candidate. Consequence to state in the promotion record:
#     player_link_match_candidates is regenerated from rebuilt players plus reinstated
#     resolutions, so with none reinstated the admin link queue re-surfaces the
#     previously-decided suggestions for a fresh decision against the new lineage.

# 2. Reinstate production-owned rows from the pre-cutover dump, one table at a time,
#    in foreign-key order. --data-only: the schema is the rebuilt one.
#    NOT here: afl_api_identity_adjudications, brownlow_vote_entry_state, external_grid_sources (staged in 2b) and external_grids, external_grid_axes
#    (restored in 2e, after the staged rows exist in public).
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=auth_users '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=admin_invites '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=auth_audit_log '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=award_proposals '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=beta_access_codes '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=beta_allowed_emails '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=beta_join_requests '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=brownlow_correction_receipts '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=brownlow_eligibility_decisions '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=brownlow_season_authority '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=data_issue_adjudications '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=data_overrides '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=data_submissions '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=derived_award_results '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=nl_search_log '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=player_link_suggestions '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=site_media '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=site_settings '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=app_health_events '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=award_proposal_decisions '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=data_submission_rows '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=derived_award_projections '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=nl_search_feedback '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=nl_search_review '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'

# 2b. STAGE the tables whose NOT NULL reference into rebuilt data is lineage-bound
#     (AFLDB-ISSUE-151). Their rows are restored into the constraint-free
#     promotion_staging copies created by promotion-stage.sql, NOT into public: the
#     dumped integer may not exist in the candidate, and an immediate FK would refuse
#     the plain restore before any UPDATE could run. The COPY target is redirected
#     in the generated restore script; read the small file before loading it.
#     Each load is ONE transaction: the COPY fires the stage-completion trigger
#     promotion-stage.sql put on the staging copy (AFLDB-ISSUE-247), which records the
#     table and its row count even when the COPY brings zero rows. 2d promotes no
#     table without that evidence, so never skip, split or hand-edit a load line.
#     afl_api_identity_adjudications: player_id -> players (identity: afltables_profile_url)
#     brownlow_vote_entry_state: match_id -> matches (identity: match_key)
#     external_grid_sources: ingest_source_id -> sources (identity: source_key)
psql "$CANDIDATE_DSN" -v ON_ERROR_STOP=1 -f promotion-stage.sql
pg_restore --data-only --no-owner --no-privileges --table=afl_api_identity_adjudications -f - '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump' \
  | sed -e 's/^COPY public\.afl_api_identity_adjudications (/COPY promotion_staging.afl_api_identity_adjudications (/' > promotion-stage-afl_api_identity_adjudications.sql
grep -q '^COPY promotion_staging.afl_api_identity_adjudications (' promotion-stage-afl_api_identity_adjudications.sql   # must succeed: the COPY now targets promotion_staging
psql "$CANDIDATE_DSN" -v ON_ERROR_STOP=1 --single-transaction -f promotion-stage-afl_api_identity_adjudications.sql
pg_restore --data-only --no-owner --no-privileges --table=brownlow_vote_entry_state -f - '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump' \
  | sed -e 's/^COPY public\.brownlow_vote_entry_state (/COPY promotion_staging.brownlow_vote_entry_state (/' > promotion-stage-brownlow_vote_entry_state.sql
grep -q '^COPY promotion_staging.brownlow_vote_entry_state (' promotion-stage-brownlow_vote_entry_state.sql   # must succeed: the COPY now targets promotion_staging
psql "$CANDIDATE_DSN" -v ON_ERROR_STOP=1 --single-transaction -f promotion-stage-brownlow_vote_entry_state.sql
pg_restore --data-only --no-owner --no-privileges --table=external_grid_sources -f - '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump' \
  | sed -e 's/^COPY public\.external_grid_sources (/COPY promotion_staging.external_grid_sources (/' > promotion-stage-external_grid_sources.sql
grep -q '^COPY promotion_staging.external_grid_sources (' promotion-stage-external_grid_sources.sql   # must succeed: the COPY now targets promotion_staging
psql "$CANDIDATE_DSN" -v ON_ERROR_STOP=1 --single-transaction -f promotion-stage-external_grid_sources.sql

# 2c. Apply the evidenced lineage remap written by --phase restored --lineage-remap-out
#     (AFLDB-ISSUE-142, docs/production-promotion.md §7.4c). Every directly restored
#     lineage-bound table is in public by now; every staged table is in promotion_staging,
#     and that is where its UPDATE lands. On a shared lineage the file holds no UPDATE
#     and this is a no-op; it is still run, so the step is never silently skipped.
psql "$CANDIDATE_DSN" -v ON_ERROR_STOP=1 -f "$LINEAGE_REMAP_SQL"

# 2d. PROMOTE the staged rows into public, ids preserved, under the foreign key. The
#     file refuses — before any INSERT — a staged table with no stage-completion
#     evidence or whose row count moved after it, an empty table the contract does not
#     permit to be empty, or a staged row still pointing at an id absent from the
#     candidate; then drops the evidence and promotion_staging. One transaction.
psql "$CANDIDATE_DSN" -v ON_ERROR_STOP=1 -f promotion-promote-staged.sql

# 2e. Tables that reference a staged table, now that its rows exist in public.
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=external_grids '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --table=external_grid_axes '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --schema=staging_aflw --table=seasons '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --schema=staging_aflw --table=fixtures '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --schema=staging_aflw --table=ladders '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --schema=staging_aflw --table=player_seasons '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --schema=staging_aflw --table=matches '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --schema=staging_aflw --table=scoring_events '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --schema=staging_aflw --table=player_match_stats '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'
pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \
           --single-transaction --exit-on-error --schema=staging_aflw --table=issues '/mnt/ssd/afldb-cycle-20261223/P/e2e/live.dump'

# 3. Re-sync identity sequences (a data-only table restore does not carry SEQUENCE SET).
psql "$CANDIDATE_DSN" -v ON_ERROR_STOP=1 -f promotion-resync-identity.sql

# 4. Record the promotion in the audit trail it just reinstated.
psql "$CANDIDATE_DSN" -v ON_ERROR_STOP=1 -f promotion-audit-marker.sql

# 5. Reconcile grants — mandatory after ANY restore (docs/backup-restore.md §6).
psql "$CANDIDATE_DSN" -v ON_ERROR_STOP=1 -f tools/maintenance/privileges.sql

# 6. Acceptance, before the swap:
npm run db:promotion:check -- --phase candidate --database 'afldb_dev_candidate_p421' --environment dev \
    --compare <snapshot.json> [--expect-super-admin <email>]   # optional on DEV, enforced when given
