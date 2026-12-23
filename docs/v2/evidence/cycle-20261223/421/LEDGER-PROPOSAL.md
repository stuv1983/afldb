# Stream P ledger proposal (issues.md / IssuesIndex.md / CHANGELOG.md)

The coordinator integrates this text. Stream P edited none of the three files and allocated no issue ID. Nothing here
records an owner decision as made.

**AFLDB-ISSUE-421: proposed RESOLVED on merge of `claude/c23-421` (head `92d50ef5`; review RP round 2: MERGE).** This follows review RP section 4,
whose three conditions now hold on the branch:
1. MED-1 (a replay racing a reopen) is fixed.
2. MED-2 is fixed: the replay is enforced by `--phase adjudications`.
3. MED-3: the residual loss is a pre-cutover gate that lists and refuses, and the read-only SQL is in the runbook.

The residual itself stays tracked as an open item under AFLDB-ISSUE-419 (below). Deployment is a separate owner step,
because it carries migration 120.

**AFLDB-ISSUE-419 stays open.**
- Its code part is on the branch.
- Q1 and Q5 are owner product decisions.
- Q2, Q3 and Q4 are addressed by the implementation, and the owner is to confirm each.
- The residual-loss count on production is the owner's to run before the next production promotion.

---

## issues.md: AFLDB-ISSUE-421 (replace the status line and add below "Next")

**Resolved on merge (proposed) · Medium · Data / promotion · opened 23 December 2026 · owner item open: the production residual-loss count (`docs/production-promotion.md` §3), not yet run, due before the next production promotion**
- Source: independent review RE of AFLDB-ISSUE-419, finding MED-1.
- Fixed by cycle stream P on branch `claude/c23-421`, migration 120. Not in CAND-M.
- Review RP: MERGE-WITH-FIXES. Every MED and LOW finding is dispositioned in the stream P RETURN.md.

- **Root cause (traced):**
  - `data_issues` is import-writable (migration 001, registered by 045) and has no promotion-inventory entry, so a
    promotion keeps the rebuilt copy.
  - The writers honour only resolved rows in the same database:
    - `backlog_issues.sql` reads the latest resolved non-writer resolution;
    - the birth-date passes read the adjudicated fingerprints of the same `entity_id`.
  - So every human resolution came back open after a rebuild and promotion, and `players.dob_disputed` was set again.
  - Reproduced end to end: a real unbridged rebuild holds every `data_issues` row open, with no acceptance and no
    ledger.
- **Fix (owner option (a): stable identity plus an evidence fingerprint):**
  - **Migration 120** (`src/db/migrations/120_data_issue_adjudications.sql`) adds `data_issue_adjudications`, an
    append-only ledger of administrator decisions:
    - each decision is `accepted`, or an audited `reopened` that names the acceptance it supersedes;
    - the key is the stable subject:
      - backlog: `draftguru-person:<player_url>`;
      - birth date: `afltables:<profile path>` or `manual_admin_edit:<token>`;
    - the evidence is stored by value with an md5 fingerprint (CHECK);
    - the original administrator and reason are kept;
    - grants: SELECT, INSERT and sequence USAGE to afldb_import; app read through `grant_app_read`;
    - a statement trigger refuses UPDATE and DELETE for every role, the owner included. TRUNCATE stays available to the
      owner, because the promotion's one TRUNCATE empties the candidate copy;
    - a row trigger requires that a reopen supersedes an acceptance.
  - Acceptances and reopens write the ledger in the same transaction as the `data_issues` change, under the same row
    locks and a per-subject advisory lock.
  - **Replay:** `tools/migration/replay_data_issue_adjudications.ts`.
    - Modes: dry run by default, `--apply`, `--json`, and `--expect-database <name>`.
    - Lock waits are bounded: 5 s `lock_timeout` and 300 s `statement_timeout`.
    - It re-applies a standing acceptance after the `players` override replay, and only where the same subject
      presents covered evidence.
    - It takes the same locks as an administrator and re-reads the head under them, so a concurrent reopen is never
      undone. That case reports `superseded`.
    - Outcomes: `applied`, `already_applied`, `evidence_changed`, `no_open_issue`, `reopened`, `unresolved_identity`,
      `ambiguous_identity`, `superseded`.
  - **Enforcement:** `npm run db:promotion:check -- --phase adjudications --database <live>` is a new read-only phase.
    - It runs after §8's replays.
    - It refuses while any standing acceptance is replayable but not applied.
    - `--phase production` reports the same count as INFO, because it runs before the replays.
    - The discrepancies page shows a banner and labels such an acceptance "not yet replayed", never "changed evidence".
  - **Residual-loss gate:** `--phase pre-cutover` lists every resolved `unlinked_player_with_games` / `dob_conflict` row
    that carries a human resolution but no ledger link.
    - It refuses unless the owner's exact count is passed as `--acknowledge-unledgered-resolutions <n>`.
    - `docs/production-promotion.md` §3 carries the same read-only SQL, to run before the freeze.
  - **Audited reopen:**
    - it appends a `reopened` ledger row, keeps and marks the accepted row, and opens a fresh row;
    - a birth-date reopen also writes `data_edits` and recomputes `dob_disputed`;
    - every reopen writes `auth_audit_log` `data_issue.reopened`, which now carries `subjectKey`;
    - it follows the subject the ledger recorded, so it still works after a token-only player gains an AFL Tables
      profile.
- **Validation:** streamanator, Node 22.23.2, a private cluster on 127.0.0.1:55710, DB-backed runs at `efe3a3d8`, DB-free and UI at `4cdafe8c` (one JSX attribute apart). The record is
  in [docs/v2/evidence/cycle-20261223/421/](docs/v2/evidence/cycle-20261223/421/), and the exact numbers are in the
  stream P RETURN.md section 4.
  - Full rebuild, real imports, the real promotion plan, the replay and changed evidence: 12/12 survival checks; the adjudications gate FAILS with 6 pending before the replay and PASSES after; `--expect-database` refuses a wrong database.
  - The new race test reproduces a reopen that overlaps a replay. It fails on the pre-fix code path and passes on the
    branch.
  - Focused integration 266/0/7 (the 7 run as the receipts suite); receipts 7/0/0; DB-free 14,780/0/24; typecheck and the lint gate pass.
- **Owner item (open): the production residual-loss count.**
  - The owner runs the §3 read-only query on production before the next production promotion.
  - Each row found is re-accepted through the page, or the owner records it as an accepted loss and passes the exact count to `--phase pre-cutover`.
  - Not yet run. Shared DEV held 0 rows of either type (review RP).
- **Follow-up (review RP round 2, R2-LOW-2, not done):** in `reopenDiscrepancyLocked`
  (`src/db/queries/player-discrepancies.ts`), take the birth-date player row lock (`players … FOR UPDATE`) before the
  per-subject advisory lock. The acceptance and the replay then share one lock order, and the possible deadlock in
  the next bullet goes away.
  - **Today:** the DOB reopen locks issue, then subject, then player; the acceptance and replay lock player, then
    subject.
  - **Effect now:** a detected deadlock (40P01). It rolls back whole, and the admin path maps it to the retryable
    "busy" message. Nothing is written incorrectly.
  - **Suggested home:** a small follow-up under AFLDB-ISSUE-419, or a new ID the coordinator allocates.
- **Runbook credential handling (review RP round 2, R2-LOW-1, fixed in docs):** the §3 query no longer puts the
  password DSN in psql's argv. It sources `.env` in a subshell, exports `PGPASSWORD` and passes a password-free DSN,
  in the style of the existing owner prechecks.
- **Known limits (documented in `docs/production-promotion.md` §8, no change):**
  - an `evidence_changed` after a promotion needs a person to look at it. Example: a Data Editor date override can
    change an assertion's date at detection;
  - coverage is a subset test;
  - the ledger does not bind the `player_birth_evidence` rows the administrator was shown;
  - `data_issue_id` in an older audit row names a row only in the database it was written in;
  - the E2E covers the plan's direct reinstatement only, and the swap itself was not run.
- **Deployment:**
  - migration 120 and `db:privileges` land before the application code (the ISSUE-027 order);
  - a DEV deploy is refused at the ISSUE-339 gate unless approved with
    `-ExpectedLedgerBefore <n> -ExpectedLedgerAfter 120`; with that approval `db:migrate` applies 120;
  - `tools/v2/gap029-ops/profile.production.env` expects 120 (pending `119_… 120_…` over production's 118).

## issues.md: AFLDB-ISSUE-419 (append under "Owner questions" / "Next")

- **Cycle 23 Dec (stream P, branch `claude/c23-421`):**
  - **Q2 (manual reopen): addressed by the implementation, owner to confirm.** The page has an audited "Reopen this
    acceptance" with a required reason:
    - it needs the same permission as accepting;
    - it writes `auth_audit_log` `data_issue.reopened` and, for a birth date, `data_edits`;
    - a per-row "Decision history" reads from the ledger.
  - **Q3 (promotion carry-over): addressed by AFLDB-ISSUE-421's implementation, owner to confirm.**
  - **Q4 (transactional record of an acceptance): addressed by the implementation, owner to confirm.** The ledger row
    commits in the same transaction as the resolution; `auth_audit_log` stays the activity log.
  - **R2-L1 fixed:** the decision block is sticky at the left edge, capped to the viewport, and wraps. It measured
    x=25.6, w=342, right=367.6 at 390 px in 4 of 4 states.
- **Open item (from AFLDB-ISSUE-421 review RP §4): the residual loss.**
  - **What:** before the next production promotion, the owner runs the read-only count in `docs/production-promotion.md`
    §3 on production. It counts resolved `dob_conflict` / `unlinked_player_with_games` rows with a human resolution and
    no `details.acceptance.adjudication_id`.
  - **Remedy:** each row found is re-accepted through the page before the freeze, or the owner lists it as an accepted
    loss.
  - **Gate:** `--phase pre-cutover` refuses on any such row unless that exact count is acknowledged.
  - **Status:** production has not been read. Shared DEV held 0 rows of either type (review RP).
- **Still open, owner decisions:**
  - Q1 (adopt the source date): recommended no;
  - Q5 (`dob_internal_conflict`): recommended deferral.
- **Caution stands:** do not accept on production until migration 120 is deployed and the owner has confirmed Q3.

## IssuesIndex.md

- Remove AFLDB-ISSUE-421 on merge.
- AFLDB-ISSUE-419 line: "Open · Medium · Admin / data quality. Page, acceptance, audited reopen and decision history
  on `claude/c23-421` (migration 120, with ISSUE-421). Next: merge plus DEV deploy with the approved n→120 migration
  transition; owner confirms Q2-Q4, answers Q1 and Q5, and runs the residual-loss count on production before the next
  promotion."

## CHANGELOG.md (Unreleased)

- **Player discrepancy decisions survive a rebuild and promotion (AFLDB-ISSUE-421, AFLDB-ISSUE-419).**
  - Migration 120 adds the append-only `data_issue_adjudications` ledger:
    - it is keyed on stable identity with an evidence fingerprint;
    - it is reinstated on promotion;
    - triggers refuse UPDATE and DELETE, and refuse a reopen that does not reverse an acceptance.
  - The new `tools/migration/replay_data_issue_adjudications.ts` re-applies each standing acceptance after a
    promotion, keeping the original administrator and reason.
    - It leaves changed evidence open, and it never undoes a concurrent reopen.
    - The new `--phase adjudications` promotion check refuses while a replay is outstanding.
    - `--phase pre-cutover` lists and refuses the human resolutions a promotion would lose.
  - The discrepancies page:
    - gains an audited reopen and a per-row decision history;
    - shows a "not yet replayed" state and banner;
    - no longer hides the decision text behind the table scroll at 390 px.
  - A birth-date acceptance needs the player to hold exactly one durable identity.
