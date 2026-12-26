# What AFLDB must protect (ISSUE-352)

27 December 2026. Table names were read from the table of contents of the newest production dump on streamanator (105 tables with data; no rows read). The classes come from the project's own promotion contract, `tools/db/promotion-inventory.ts`, which already says for every table whether it can be rebuilt.

## 1. Classes

| Information | Where | Replaceable? |
|---|---|---|
| Historical statistics from public sources | `matches`, `players`, `player_match_stats`, `match_period_scores`, `draft_picks`, awards and others | yes, by the rebuild, with days of work |
| Imported and derived data | season and career totals, `derived_rebuilds`, club seasons | yes, calculated |
| **Source snapshots** | `staging.source_payloads`, `source_records`, `source_record_versions` | **partly not.** A source that has since changed or closed cannot be read again as it was |
| **Administrative corrections** | `data_edits`, `data_overrides`, `data_issue_adjudications`, `data_submissions`, `data_submission_rows` | **no** |
| **Player identity decisions** | `player_link_resolutions`, `player_link_suggestions`, `afl_api_identity_adjudications` | **no** |
| **Award and Brownlow decisions** | `award_proposals`, `award_proposal_decisions`, `derived_award_results`, `derived_award_projections`, `brownlow_correction_receipts`, `brownlow_eligibility_decisions`, `brownlow_vote_entry_state`, `brownlow_season_authority` | **no** |
| **User accounts and access** | `auth_users`, `admin_invites`, `beta_access_codes`, `beta_allowed_emails`, `beta_join_requests` | **no** |
| **Audit history** | `auth_audit_log`; search review and feedback (`nl_search_*`), `app_health_events` | **no**; telemetry is of low value |
| **Settings and pictures** | `site_settings`, `site_media` | **no** |
| Grid Solver corpus | `external_grid_sources`, `external_grids`, `external_grid_axes` | partly |
| Sessions, login links | `auth_sessions`, `beta_login_tokens` | not needed |
| Migrations, source code, unit files | GitHub, and clones on two computers | yes |
| **Operational configuration** | production's `.env`, root-only files, role passwords | **not in any dump.** New passwords can be made; anything else in there cannot be recovered |
| **Recovery material** | the archive's private key; the owner's login and recovery codes | **no** |

**Genuinely irreplaceable: the owner's decisions, corrections, accounts, settings, audit history, and old source snapshots.** Recreating the rest would be slow but possible.

## 2. A separate archive of only the critical data?

**Not proposed.** Reasons, from the schema and the existing procedures:

- **The complete dump is only 30 MB.** Leaving things out saves nothing.
- **The critical tables do not stand alone.** The dump has 277 foreign keys and 68 sequences. Corrections and decisions point to players, matches and draft picks by internal numbers; restored into a differently built database they would point to the wrong rows. The project met exactly this in promotions (`docs/production-promotion.md` section 7), which needs a frozen source, identity mapping, a fixed order and a checker.
- **The complete dump already serves that purpose:** the promotion procedure takes the critical tables out of an ordinary full dump and checks them.
- No restore order was tested here, because nothing selective is proposed.

**Instead, keep complete dumps for longer:** monthly files for five years on the workstation. That protects the critical data better, with consistency and audit history intact.

## 3. What is missing today

1. **Production's `.env` and root-only files are in no backup.** `docs/backup-restore.md` section 5 tells the owner to keep a copy in protected storage. Whether that copy exists is not recorded. **Owner: check it.** Keep it in protected storage, not in this repository and not on streamanator.
2. **Every dump holds personal data:** accounts, password hashes, e-mail addresses, access codes. Each new copy is one more place to protect. The archive copies are encrypted; the plain copies are the 14 on production, the 30 on streamanator, the old single dumps of [INVENTORY.md](INVENTORY.md) section 6 and, on a release day only, one on the workstation ([OWNER-DECISION-PAPER.md](OWNER-DECISION-PAPER.md) section 3).
3. The recovery key does not exist yet; from the first encrypted run it becomes irreplaceable.
