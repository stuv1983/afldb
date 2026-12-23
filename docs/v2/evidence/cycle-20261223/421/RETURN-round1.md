# Stream P return: AFLDB-ISSUE-421 (data_issues decisions across rebuild and promotion) + AFLDB-ISSUE-419 (Q1-Q5)

Status: **DONE** (23 Dec 2026). Final head on `claude/c23-421`, pushed: the commit after `daf11ba2` that adds this RETURN and the LEDGER-PROPOSAL to `docs/v2/evidence/cycle-20261223/421/`. There is no PR; the coordinator
opens it. Nothing is merged and no shared database, service or production system was touched.

Worktree `D:\dev\afldb-c23-421`, branch `claude/c23-421`, from origin/main `8aaf8be0`. Linux workspace
`/mnt/ssd/afldb-cycle-20261223/P`, with a private cluster on 127.0.0.1:55710 and an app on port 3640.

**Migration: 120, `src/db/migrations/120_data_issue_adjudications.sql`.**

**Does a normal DEV deploy of a main containing 120 auto-apply it to afldb_dev?**
- **Not by default.** `deploy/sync-dev.ps1` runs `db:migrate`, but the ISSUE-339 preflight gate refuses an unapproved
  pending migration (`deploy/sync-dev-remote.sh:1113`, "unapproved pending: 120_data_issue_adjudications.sql
  (approve with -ExpectedLedgerBefore N -ExpectedLedgerAfter 120)").
- **With that approval it does.** Given `-ExpectedLedgerBefore <afldb_dev's current count> -ExpectedLedgerAfter 120`,
  the same deploy applies 120 to afldb_dev automatically through `db:migrate`, and then runs `db:privileges`.
- 120 is not in CAND-M `3439bb3f`, which is unchanged.

**Proposal:** resolve ISSUE-421 on merge (the E2E supports it). Keep ISSUE-419 open for owner Q1 and Q5. See
LEDGER-PROPOSAL.md.

---

## 1. Findings

### ISSUE-421 root cause (traced, then reproduced end to end)

1. `data_issues` is import-writable (migration 001, registered by 045). `tools/db/promotion-inventory.ts` has no entry
   for it, so a promotion keeps the **rebuilt** copy.
2. Each writer honours a human decision only when it is a resolved row in the **same** database:
   - `tools/rebuild/draftguru/backlog_issues.sql` reads the latest resolved non-writer resolution for the issue key;
   - the three birth-date passes read the adjudicated `(external_id, asserted, existing_at_detection)` fingerprints
     of the same `entity_id`.

   A rebuilt database has neither, so every acceptance comes back open, and `players.dob_disputed` is set again.
   Nothing reports the loss.
3. Reproduced. The second real rebuild (`afldb_v2_rb_p421b_test`) holds 3,523 `data_issues`, all open, with 0 accepted,
   0 ledger rows and 2 disputed players. The live copy it would replace held 7 acceptances and 1 reopen.
4. A secondary hazard, now closed: the DOB adjudicated set was keyed on `entity_id` (a player id). Carrying it across a
   rebuild by id would let an acceptance land on a different person if the ids were renumbered.

### Design choice (owner principles, established mechanisms)

The fix follows the existing production-owned human ledgers that already survive promotion
(`afl_api_identity_adjudications`, 104; `award_proposals`, 111):

- **Append-only ledger.** `data_issue_adjudications` grants SELECT and INSERT only; no role holds UPDATE, DELETE or
  TRUNCATE.
- **Reinstated from the pre-cutover backup.** The inventory entry is `reinstate`, `compare: equal`, order 20, after
  `auth_users`.
- **Keyed on stable identity only**, so there is no lineage remap:
  - backlog: `draftguru-person:<player_url>`, which is the writer's own issue key;
  - birth date: the player's durable identity from `resolvePlayerIdentity`, either `afltables:<profile path>` or
    `manual_admin_edit:<token>`.
- **Bound to the adjudicated evidence by value**, with a CHECK that `evidence_fingerprint = md5(evidence::text)`:
  - backlog: `{"reported_games": n}`;
  - birth date: every assertion (pass key, source record, asserted date, date at detection), plus the stored date.
- **Replayed after promotion** by `tools/migration/replay_data_issue_adjudications.ts`, after the `players` override
  replay. The latest decision per subject decides.
  - An acceptance is re-applied only when the same subject still presents covered evidence:
    - backlog: the same games, and the person is still unlinked and in the backlog;
    - birth date: the identity resolves to exactly one player; every current assertion is among the accepted ones
      (jsonb containment of complete four-field objects); the stored date is the same.
  - Otherwise the row is left open and listed as `evidence_changed`, `no_open_issue`, `unresolved_identity` or
    `ambiguous_identity`.
  - A `reopened` head applies nothing.
  - The replay writes no ledger, `data_edits` or `auth_audit_log` row. It keeps the original administrator and reason
    in `details.acceptance`, adding the ledger id and a `replayed` marker.
- **Per-person safeguards:**
  - an acceptance can never move to another person (the subject is the durable identity, and the coverage check
    names the source record);
  - a birth-date acceptance is **refused** for a player without exactly one durable identity;
  - nothing links, unlinks, creates a player or writes `players.dob`.

### Found and fixed during validation (invisible to the DB-free fakes)

- **F-1 (`777f9d45`):** every acceptance on a real database failed with "permission denied for table
  data_issue_adjudications".
  - Cause: the head read used `SELECT ... FOR UPDATE`, which needs UPDATE, and the append-only grant deliberately
    withholds it.
  - Fix: a transaction-scoped advisory lock on (type, subject) before the head read. Migration 120's unique indexes
    remain the backstop: one first decision per subject, and no decision superseded twice.
- **F-2 (`4348de60`):** every applied birth-date replay failed with "operator does not exist: boolean -> unknown".
  - Cause: `->` and `@>` share one precedence level and associate left, so `a -> 'assertions' @> b -> 'assertions'`
    parsed as `((a -> 'assertions') @> b) -> 'assertions'`.
  - Fix: every operand is parenthesised.
- **F-3 (`6ceea84c`, `4348de60`):** inventories that pin "the latest migration" were moved per their own procedures:
  - `tools/v2/gap029-ops/profile.production.env` expects 120 (digest `3f4392a1…`) and the pending list
    `119_draftguru_gate_app_read.sql 120_data_issue_adjudications.sql`; the release base stays production's 118;
  - the gap029-ops test literals moved with it, and the simulated future migration is now 121;
  - the reference-data post-045 list now includes `data_issue_adjudications`;
  - the season-seal call-site count went from 58 to 59 (the reopen's `data_edits` call);
  - `privileges.test` records the fifteenth registry exception and adds a dedicated shape test.

### Coordinator note (Stream R), addressed

The `src/db/queries/player-discrepancies.ts` header no longer credits migrations 039/056 for afldb_app read on
`player_link_resolutions`. It now says:
- 039/056 cover `data_issues`, `draft_persons`, `draft_picks` and `player_birth_evidence`;
- **119** covers `player_link_resolutions`, including its note;
- **120** covers the ledger, through `grant_app_read()` in the migration. App read is fail-closed, and the new
  `privileges.test` case pins app SELECT and its `app_readable_tables` registration.

### ISSUE-419 Q1-Q5, under the owner principles

| Q | Answer on this branch |
|---|---|
| Q1: adopt the source date? | **Not built** (owner decision; see section 5). Corrections stay in the Data Editor with its evidence rules. |
| Q2: manual reopen? | **Implemented, audited.** "Reopen this acceptance" requires a reason (10-1,000 characters) and the same permission as accepting (`data.playerLinks` for backlog, `data.dataEditor` for birth dates). It appends a `reopened` ledger row superseding the acceptance, marks the accepted row `details.reopened` and opens a fresh row (birth date: `reopened_from`; `data_edits` `dob_conflict_reopened`; `dob_disputed` recomputed). It writes `auth_audit_log` `data_issue.reopened`. A reopen is refused unless the row is a ledger-backed acceptance whose head is that acceptance, the subject still resolves, and no open row exists. The birth-date passes stop treating a reopened adjudication as adjudicated. |
| Q3: promotion carry-over | **= ISSUE-421, fixed** (above). |
| Q4: transactional record of a backlog acceptance | **Closed.** The ledger row commits in the same transaction as the resolution; `auth_audit_log` remains the activity log. |
| Q5: `dob_internal_conflict` | **Not covered** (owner decision; see section 5). |

Owner principles, as now enforced:
- an explicit reason is required (DB CHECK, non-blank and at most 1,000 characters, plus server validation);
- only authorised admins act (server-action permission checks);
- every acceptance and reopen is audited (ledger row in the same transaction, plus `auth_audit_log`);
- accepted items stay visible in history (per-row "Decision history", read from the ledger and labelled standing,
  evidence changed, reopened or superseded);
- changed evidence is distinguishable from unchanged (fingerprint and coverage; the replay outcome
  `evidence_changed`; the history label);
- no auto-linking and no DOB replacement;
- every decision is reversible through the audited reopen.

**R2-L1 fixed:** `DecisionBlock` is `position: sticky; left: 0`, capped at `min(48rem, calc(100vw - 3rem))`, with normal
wrapping. At 390 px it measured x=25.6, width 342.0, right edge 367.6, PASS in all 4 states captured (section 4.4).

## 2. Changes (23 files, +1,891/-169 against `8aaf8be0`)

- **New:**
  - `src/db/migrations/120_data_issue_adjudications.sql`
  - `src/lib/data-issue-adjudication.ts` (constants plus SQL fragments: evidence, fingerprint, coverage, head, subject
    lock)
  - `tools/migration/replay_data_issue_adjudications.ts` (CLI: dry run by default, `--apply`, `--json` written 0600;
    usage errors return rc 2)
- **Application:**
  - `src/db/queries/player-discrepancies.ts`:
    - ledger writes in both acceptances;
    - identity refusal;
    - `reopenDiscrepancy`;
    - read models (`adjudications`, `reopenable`, `labelAdjudications`);
    - lock, timeout and deadlock mapping to the retryable "busy" message;
    - corrected header.
  - `src/app/admin/player-links/discrepancies/{actions.ts, AcceptForm.tsx, page.tsx}`: reopen action and form,
    history, badges, R2-L1 layout.
- **Writers:** `tools/migration/enrich_birth_dates{,_afltables,_from_club_lists}.py` exclude reopened adjudications.
- **Promotion and privileges:**
  - `tools/db/promotion-inventory.ts` (entry plus acceptance checklist);
  - `tools/maintenance/privileges.sql` (import re-grant);
  - `docs/production-promotion.md` (§1 row; §8 replay step with commands).
- **Profile:** `tools/v2/gap029-ops/profile.production.env` (ledger 120).
- **Tests (extended, no new files):**
  - `tests/player-link-mutations.test.ts`
  - `tests/db-promotion-check.test.ts`
  - `tests/gap029-ops.test.ts`
  - `tests/reference-data.test.ts`
  - `tests/v2-season-seal.test.ts`
  - `tests/integration/{dob-enrichment-issues, draftguru-import, release-gates, privileges}.test.ts`
- **Evidence:** `docs/v2/evidence/cycle-20261223/421/` and `.../419/`.

Regression cases mapped to the brief:

| Brief case | Where |
|---|---|
| acceptance → import | draftguru-import (real importer after the acceptance); dob-enrichment (real reconcile); E2E live phase (real imports) |
| acceptance → complete rebuild | dob-enrichment `rebuildIssues` simulation + replay; draftguru-import rolled-back rebuild + replay; release-gates; E2E real rebuild |
| acceptance → promotion | db-promotion-check (inventory and plan reinstate everywhere); E2E real plan truncate/reinstate/resync + replay |
| repeated unchanged imports | draftguru-import (writer rerun all zero); dob-enrichment (idempotent replay, unchanged writer); E2E (live imports, imports after promotion, replay ×3) |
| changed source evidence | draftguru-import (games changed after rebuild → `evidence_changed`); dob-enrichment (changed date, other source record, moved stored date); E2E changed phase |
| missing / conflicting identity | dob-enrichment (refusal before an identity exists; `unresolved_identity`; `ambiguous_identity` for a second profile); mutations (identity refusal none or ambiguous) |
| duplicate prevention | migration unique indexes; mutations (supersede); E2E (0 duplicate open keys in every state; replay never inserts) |
| rollback and recovery | mutations (rollback); dob-enrichment (rolled back, then recovery); 40P01/55P03/57014 → busy |
| audit attribution | replay keeps the original `admin_user_id` (dob-enrichment, draftguru-import, E2E); audit delta 0 on replay |
| negative: other person / record | dob-enrichment: person B untouched, other source record path not covered, renumbered player R found by identity only |

## 3. Commits and branch

`claude/c23-421`, from `8aaf8be0`, pushed with `git push -u origin claude/c23-421`. No force push, nothing to main.

| Commit | Content |
|---|---|
| `15435116` | fix: ISSUE-421 ledger, replay and audited reopen |
| `edd0b9f6` | feat: ISSUE-419 decision history, reopen form, R2-L1 |
| `196a3e80` | test: ISSUE-421/419 coverage |
| `9a63d66f` | fix: replay CLI main-module check |
| `777f9d45` | fix: subject advisory lock, not FOR UPDATE (F-1) |
| `6ceea84c` | chore: production ledger profile and inventories to 120 (F-3) |
| `4348de60` | fix: coverage SQL precedence (F-2); privileges shape test |
| `daf11ba2` | docs: cycle evidence 421/419 |
| (final) | docs: RETURN + LEDGER-PROPOSAL copies into the evidence directory |

## 4. Tests

Host streamanator, Node v22.23.2, `.venv` Python. Every run below is on revision `4348de60` unless stated otherwise.

### 4.1 Final runs (revision `4348de60`, all on streamanator, Node v22.23.2)

| Run | Command (wrapped in `heavy.sh`; harness in `421/scripts/`) | Passed / failed / skipped | Exit |
|---|---|---|---|
| Full DB-free suite | `node node_modules/vitest/vitest.mjs run --exclude "tests/integration/**"`, via `checks.sh r2` | **14,775 / 0 / 24** (221 files: 220 passed, 1 skipped) | 0 |
| Typecheck | `npx tsc --noEmit -p tsconfig.json` | clean | 0 |
| Lint gate | `npm run lint:gate` | PASSED: 338 errors in 43 files, at the ratchet baseline; no new debt | 0 |
| Focused integration, per-file mode | `isolated-pg run afldb_v2_p421pf_test -- env AFLDB_TEST_PER_FILE_DB=all … vitest run` over draftguru-import, dob-enrichment-issues, admin-draft, draft-linkage, release-gates, privileges and db-promotion-receipts; seeded + bridged base copy | **265 / 0 / 7** | 0 |
| Promotion receipts suite (real `swapSql()` and `rollbackSql()` on migrated databases, including 120) | `isolated-pg run afldb_v2_i322_base_test -- vitest run tests/integration/db-promotion-receipts.test.ts`, after migrate, privileges and the three templates | **7 / 0 / 0** | 0 |

About the skips:
- **Focused integration:** the 7 skips are `db-promotion-receipts`, which runs only under its own `afldb_v2_i322_base_test`
  launcher. It was then run under that launcher (the next row): 7 / 0 / 0.
- **DB-free:** the 24 skips are pre-existing environment gates (a non-22 Node, `AFLDB_LEGACY_SQLITE`, and similar). They
  are listed one by one in `421/reports/unit-r2-summary.json`. The total of 14,799 tests is unchanged from the r1 run.

### 4.2 Earlier runs (failures found and fixed, not hidden)

- **r1 DB-free on `196a3e80`: 14,767 / 8 / 24, exit 1.** The 8 failures were all "latest migration" inventories:
  - gap029-ops (6);
  - reference-data post-045 list (1);
  - season-seal call sites (1).

  Each was moved by its own procedure in `6ceea84c` (F-3).
- **r1 typecheck and lint gate on `196a3e80`:** both exit 0.
- **pf r1 on `777f9d45`: 261 / 3 / 7, exit 1.** Causes:
  - release-gates and dob-enrichment failed with "operator does not exist: boolean -> unknown" (F-2);
  - privileges failed with "data_issue_adjudications: WRITABLE BUT NOT REGISTERED", now a documented exception with a
    shape test.

  Fixed in `4348de60`.
- **First E2E on `196a3e80`:** every acceptance was refused with "permission denied" (F-1, fixed in `777f9d45`). An
  earlier E2E attempt targeted the bridged base, which has no backlog, and was abandoned. A rebuild target name outside
  `afldb_v2_rb_*_test` was refused by the isolated-name rule and renamed. All are recorded in `421/e2e.txt` and
  `421/chain.txt`.
- **Local Windows (non-authoritative):** the 5 `reference-data` Python contract cases fail locally because psycopg is
  missing there. They pass on Linux.

### 4.3 E2E: real rebuild, real promotion plan, replay, changed evidence (revision `4348de60`)

Everything ran on the private cluster 127.0.0.1:55710 (`afldb_v2_isolated`). Every database is a disposable
`afldb_v2_*_test`. Stage log with rc, duration and timestamps: `421/e2e.txt`. Survival checks:
`421/e2e-compare.json`, **12 of 12 true**.

1. **Live** (`afldb_v2_p421live_test`, a copy of the unbridged real rebuild `afldb_v2_rb_p421_test` at `196a3e80`):
   - accepted 5 backlog people and 2 birth dates, then reopened 1 backlog acceptance, all through the real mutation
     functions (`e2e-accept.mts`, synthetic super admin id 1). Result: 8 ledger rows, 7 accepted `data_issues` rows,
     `dob_disputed` 2 → 0, 2 `data_edits`;
   - ran the real DraftGuru import (`import_draftguru.py --label annual-html-20260826`, rc 0) and the real birth-date
     stage (`enrich_birth_dates_afltables.py --label club-lists-20260905`, rc 0; "filed 0, updated 0, removed 0,
     unchanged 0"). The backlog writer reported opened 0, refreshed 0, resolved 0, superseded 0;
   - the `data_issues` md5 (`daa14fec…`) and the ledger md5 (`6af48888…`) were unchanged, with 0 duplicate open issues;
   - dry-run replay: applied 0, already_applied 6, reopened 1.
2. **Rebuild** (`afldb_v2_rb_p421b_test`): the real
   `tools/db/rebuild-test.ts --target isolated --acknowledge-destroy afldb_v2_rb_p421b_test` (rc 0, 1,803 s, at
   `777f9d45`; the later fix touches no rebuild code).
   - Result: 3,523 `data_issues`, **all open, 0 accepted, 0 ledger rows, 2 disputed players**. This is the ISSUE-421
     loss, reproduced.
3. **Promotion** (`afldb_v2_p421cand_test`):
   - `pg_dump -Fc` of live and rebuilt (PG* environment, no DSN in argv);
   - the real `tools/db/promotion-check.ts --plan --environment dev …` (rc 0). Its `promotion-reinstate.sh` §2 carries
     `--table=data_issue_adjudications`;
   - candidate = template copy of the rebuild;
   - the plan's `promotion-truncate.sql`, its 24 direct §2 `pg_restore` lines, and `promotion-resync-identity.sql`;
   - `tools/db/privileges.ts`, then the `players` override replay;
   - all rc 0;
   - the ledger came back byte-identical (md5 `6af48888…`, 8 rows, every fingerprint verifies), with 0 accepted rows
     before the replay.
4. **Replay** (`tools/migration/replay_data_issue_adjudications.ts`, as afldb_import):
   - dry run: applied 6, reopened 1;
   - `--apply`: **applied 6, reopened 1**, rc 0;
   - second `--apply`: **applied 0, already_applied 6**, rc 0, with `data_issues` md5 unchanged (`7fc2a558…`).
   - Per subject, the current decision, resolution text, ledger id, original admin, stored date and `dob_disputed` equal
     the live database's. Open 3,517 = live. Accepted rows 6 = live's 7 minus the reopened one, whose superseded
     acceptance stays in the ledger.
   - `data_edits` and `auth_audit_log` were unchanged by the replay.
5. **Unchanged imports after promotion:**
   - the real DraftGuru import and birth-date stage on the candidate (rc 0; the logged 2,384 s includes about 38 min
     waiting for a heavy slot), then a third `--apply`: already_applied 6, reopened 1;
   - `data_issues` md5 unchanged, the ledger unchanged, 0 duplicate open issues.
6. **Changed evidence** (`afldb_v2_p421chg_test`, a pre-replay candidate copy):
   - aaron_black reports one more game (then the real `backlog_issues.sql`: refreshed 1);
   - Jack Hayes' first club-list assertion moves by one day;
   - `--apply`: **applied 4, evidence_changed 2, reopened 1**;
   - both changed subjects stay open for a new decision, and Jack Hayes is `dob_disputed` again;
   - the unchanged subjects are re-applied;
   - the earlier acceptances stay in the ledger (8 rows, unchanged).

Not covered by the E2E, recorded rather than claimed:
- the staged lineage tables (§2b-2e: `data_edits` and the other id-bearing tables), because their remap file cannot
  address isolated database names;
- the swap itself. The real `swapSql()` and `rollbackSql()` are exercised, with migration 120 present, by the receipts
  suite in 4.1;
- the per-subject negative cases (another person, another source record, renumbering, missing or ambiguous identity),
  which are proven by the integration cases in section 2.

### 4.4 UI (ISSUE-419, R2-L1): isolated production build, synthetic admin

- **Build and server:**
  - `ui.sh build`: `npm run build` with `AFLDB_ENV=production` against the private copy `afldb_v2_p421ui_test` (from the
    unbridged rebuild). rc 0, BUILD_ID `lazzHUqrBJbNKXjq-IJSg`, `/admin/player-links/discrepancies` dynamic;
  - `ui.sh run`: `deploy/server-cluster.mjs` on 127.0.0.1:3640. Health 200; an unauthenticated GET of the page gives
    307 to `/admin/login`.
- **Playwright (Chromium; synthetic super admin with password and TOTP, created in the private copy only):**
  - accept a birth date and a backlog person through the forms;
  - view the history;
  - reopen the birth date.
- **Results:**
  - R2-L1 at 390 px: **PASS in 4 of 4 states** (open birth date, open backlog, accepted plus history plus reopen form,
    reopened open row). Every time the block measured x=25.6, width 342.0, right edge 367.6 against a 390 viewport;
  - console errors 0;
  - after the run: 3 ledger rows (2 accepted, 1 reopened superseding id 1) and 4 `auth_audit_log` rows.
- **Fixture artefact:** the backlog acceptance shows "TIMEOUT" in the capture log. Its "row left the list" probe uses
  `.first()`, which then matches the next backlog row. The database confirms that the acceptance committed (ledger
  id 2), and the accepted view offers 2 reopens. The product is not at fault.
- **Server stopped:** port 3640 free.
- **Screenshots:** `419/ui/01…07`.

## 5. Blockers and owner decisions (none recorded as made)

1. **Deploying migration 120.** This needs the approved DEV transition (`-ExpectedLedgerBefore N -ExpectedLedgerAfter
   120`). Order: migration 120 plus `db:privileges` before the application code (ISSUE-027). In production it ships
   with the release that carries it. Production's pending list is now 119 and 120 over its recorded 118. If CAND-M
   (119) is released first, a follow-up commit moves `RELEASE_BASE_*` to 119 and the pending list to 120 alone (the
   profile's own procedure).
2. **Migration-number collision.** 120 is taken here. Any other stream adding a migration must renumber, or this one
   must. The coordinator should check the other streams' returns before merge.
3. **Resolutions outside the ledger.** Not covered: operator-SQL resolutions, settle or afl_api acknowledgements, and
   v1 acceptances made before the ledger.
   - Options: (a) a one-time read-only count on production before the next promotion (recommended), and if any matter
     (b) backfill them as ledger rows through an owner-approved script.
   - Recommended: (a) now; (b) only if (a) finds human resolutions.
4. **Q1 "adopt the source date" action.**
   - Options: (a) no action, corrections stay in the Data Editor (recommended); (b) an audited adopt action on this
     page.
   - Recommended (a): adopting is a DOB write, which the owner principles exclude here, and the Data Editor already
     carries the evidence rules.
5. **Q5 `dob_internal_conflict`.**
   - Options: (a) defer until its writer has an adjudication rule (recommended); (b) extend the ledger's CHECK and
     replay to it (a new migration).
   - Recommended (a).
6. **Accepting the ledger privilege shape.** App read is granted because the history is shown on the page; the same
   reason text is already app-readable in `data_issues.details`. The owner may prefer no app read and a read through
   the import pool; that is a one-line change plus the test.

## 6. Evidence

Committed under `docs/v2/evidence/cycle-20261223/`:
- `421/e2e.txt`: the stage log, with every step's rc, duration and timestamp;
- `421/chain.txt`;
- `421/e2e-compare.json`;
- `421/e2e/`: every state JSON and replay JSON;
- `421/logs/`: per-step logs, plus the rebuild log tail;
- `421/plan/`: the real promotion plan for the E2E dumps;
- `421/scripts/`: the exact harness;
- `421/reports/`: vitest JSON reports;
- `419/ui/`: 8 screenshots, the capture log and `ui-results.json`.

Not committed: the synthetic admin credentials file and the dumps.

## 7. Resources (all created by stream P this cycle)

All on streamanator unless noted. Nothing shared was touched. No process of stream P is running.

- **Private cluster `afldb_v2_isolated`**, data under `/mnt/ssd/afldb-cycle-20261223/P/pg` (4.3 GB), port 55710.
  **STOPPED** with `isolated-pg stop`; port 55710 is free. Its databases are kept on disk for inspection, and all are
  disposable:
  - `afldb_v2_rb_p421_test`: unbridged real rebuild at `196a3e80`; the live source;
  - `afldb_v2_p421base_test`: seeded + bridged base; the integration template;
  - `afldb_v2_rb_p421b_test`: the E2E second rebuild;
  - `afldb_v2_p421live_test`, `afldb_v2_p421cand_test`, `afldb_v2_p421pre_test`, `afldb_v2_p421chg_test`;
  - `afldb_v2_p421ui_test`: holds the synthetic admin.

  That makes 8 databases, listed after the last run. The harness already dropped `afldb_v2_p421rb2_test`,
  `afldb_v2_p421pf_test` (both runs), the per-file databases and every `afldb_v2_i322_*_test`. To remove everything: delete
  `/mnt/ssd/afldb-cycle-20261223/P` after the coordinator no longer needs it. It also holds:
  - `src`: a checkout at `4348de60` with its `.next` build and `.venv`;
  - `e2e/`: `live.dump`, `rebuilt.dump`, the plan;
  - `in/`: bundles `base.bundle`, `p1.bundle`, `p2.bundle`, `p3.bundle`;
  - `bridge/`, `capture-root/`;
  - `evidence/`: logs, reports, and `ui/admin.json`, the synthetic admin's credentials (0600, valid only in
    `afldb_v2_p421ui_test`).
- **App server** on 127.0.0.1:3640: stopped (port free).
- **Windows:**
  - worktree `D:\dev\afldb-c23-421` (branch `claude/c23-421`);
  - `D:\tmp\cycle-20261223\returns\P\`: RETURN.md, LEDGER-PROPOSAL.md, `scripts/` (harness copies plus `q421.mts`,
    `listdb.sh`, `chain*.sh`);
  - scratchpad bundles `p2.bundle` and `p3.bundle`, plus `dig.mts`, under
    `C:\Users\stuar\AppData\Local\Temp\claude\s\809767335173\scratchpad\`.

## 8. LEDGER-PROPOSAL

`D:\tmp\cycle-20261223\returns\P\LEDGER-PROPOSAL.md`. It proposes resolving ISSUE-421 on merge, keeping ISSUE-419 open
for Q1 and Q5, the IssuesIndex lines and the CHANGELOG entry.
