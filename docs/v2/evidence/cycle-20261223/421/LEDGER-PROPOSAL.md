# Stream P ledger proposal (issues.md / IssuesIndex.md / CHANGELOG.md)

The coordinator integrates this text. Stream P edited none of the three files and allocated no issue ID.

Proposed resolution of AFLDB-ISSUE-421: **resolve on merge of `claude/c23-421`**. The isolated E2E supports it: a
real rebuild, the real promotion plan's truncate, reinstate and resync, the post-promotion replay, unchanged imports
and a changed-evidence case, all on Node 22.23.2 on streamanator. See RETURN.md section 4. Deployment is a separate
owner step, because it carries migration 120.

AFLDB-ISSUE-419 stays **open**. Its code part is done, but Q1 and Q5 are owner product decisions (RETURN.md section 5).
Its Q2, Q3 and Q4 are answered by this branch.

---

## issues.md: AFLDB-ISSUE-421 (replace the status line and add below "Next")

**Resolved on merge (proposed) · Medium · Data / promotion · opened 23 December 2026** (independent review RE of
AFLDB-ISSUE-419, finding MED-1; fixed by cycle stream P, branch `claude/c23-421`, migration 120; not in CAND-M)

- **Root cause (traced):**
  - `data_issues` is import-writable (migration 001, registered by 045) and has no promotion-inventory entry, so a
    promotion keeps the rebuilt copy.
  - The writers honour only resolved rows in the same database:
    - `backlog_issues.sql` reads the latest resolved non-writer resolution;
    - the birth-date passes read the adjudicated fingerprints of the same `entity_id`.
  - So every human resolution came back open after a rebuild and promotion, and `players.dob_disputed` was set again.
  - Reproduced end to end. A real unbridged rebuild holds 3,523 `data_issues`, all of them open, with no acceptance
    and no ledger.
- **Fix (owner option (a), keyed on stable identity plus an evidence fingerprint):**
  - Migration **120** (`src/db/migrations/120_data_issue_adjudications.sql`) adds `data_issue_adjudications`, an
    append-only ledger of administrator decisions:
    - `accepted`, or an audited `reopened` that names the row it supersedes;
    - keyed on the stable subject:
      - backlog: `draftguru-person:<player_url>`;
      - birth date: the player's durable identity, `afltables:<profile path>` or `manual_admin_edit:<token>`;
    - the adjudicated evidence is stored by value with an md5 fingerprint (CHECK enforced);
    - the original administrator and reason are kept;
    - grants: SELECT, INSERT and sequence USAGE to afldb_import; app read through `grant_app_read`; no role holds
      UPDATE, DELETE or TRUNCATE.
  - Both acceptances write the ledger row in the same transaction as the `data_issues` resolution. A transaction
    advisory lock serialises one subject.
  - A birth-date acceptance is refused for a player without exactly one durable identity.
  - Promotion:
    - `tools/db/promotion-inventory.ts` reinstates the ledger in every environment (no lineage column);
    - `tools/migration/replay_data_issue_adjudications.ts` (dry run by default; `--apply`; `--json`) re-applies each
      standing acceptance after the `players` override replay, but only when the same subject presents covered
      evidence;
    - documented in `docs/production-promotion.md` §1 and §8;
    - outcomes: `applied`, `already_applied`, `evidence_changed`, `no_open_issue`, `reopened`,
      `unresolved_identity`, `ambiguous_identity`. The last four leave the row open and list it, never guessing;
    - the replay writes no ledger, `data_edits` or `auth_audit_log` row, and keeps the original administrator and
      reason (`details.acceptance`, with the ledger id and a `replayed` marker).
  - An audited reopen (owner principle "reversible through an audited process"):
    - appends a `reopened` ledger row;
    - marks the accepted row `details.reopened` and opens a fresh row;
    - for a birth date, writes `data_edits` (`dob_conflict_reopened`) and recomputes `dob_disputed`;
    - writes the `auth_audit_log` row `data_issue.reopened`;
    - the three birth-date passes treat a reopened adjudication as no longer adjudicated.
- **Validation (streamanator, Node 22.23.2, private cluster on 127.0.0.1:55710, revision `4348de60`):** see the
  stream P record, [docs/v2/evidence/cycle-20261223/421/](docs/v2/evidence/cycle-20261223/421/). The exact numbers
  are in RETURN.md section 4. In outline:
  - E2E: 7 acceptances and 1 reopen through the real mutation functions;
  - real DraftGuru and birth-date imports unchanged, with the ledger and `data_issues` byte-identical;
  - a second real rebuild loses every decision (the defect);
  - the real promotion plan reinstates the ledger byte-for-byte;
  - the replay gives `applied` 6 and `reopened` 1, then `already_applied` 6 on a second run and after unchanged
    imports, with no duplicate open issue;
  - changed evidence gives `evidence_changed` 2 (the rows stay open and `dob_disputed` is set again);
  - focused integration, the full DB-free suite, typecheck and the lint gate all pass.
- **Not covered (recorded, no change):**
  - resolutions not made through the AFLDB-ISSUE-419 page (operator SQL, settle or afl_api acknowledgements, and v1
    acceptances made before the ledger) are still lost on promotion. Before the next production promotion, a
    read-only count of resolved `data_issues` by `issue_type` and resolution prefix on the live database tells
    whether any exist;
  - the E2E replays the plan's direct reinstatement only. The staged lineage tables (`data_edits` among them) were
    outside it, and the swap itself was not run.
- **Deployment:**
  - migration 120 and `db:privileges` must land before the application code (the ISSUE-027 order);
  - a normal DEV deploy of a main that contains 120 is refused at the ISSUE-339 gate ("unapproved pending:
    120_data_issue_adjudications.sql") unless it is approved with `-ExpectedLedgerBefore <n> -ExpectedLedgerAfter
    120`; with that approval `db:migrate` applies 120 to afldb_dev automatically;
  - `tools/v2/gap029-ops/profile.production.env` now expects 120 (pending `119_… 120_…` over production's 118).
- **Resolved on merge** (proposed): the code, the migration and the replay procedure. Production use waits for the DEV
  and production deployment of migration 120.

## issues.md: AFLDB-ISSUE-419 (append under "Owner questions" / "Next")

- **Cycle 23 Dec (stream P, branch `claude/c23-421`):**
  - **Q2 implemented:** an audited "Reopen this acceptance" with a required reason:
    - same permissions as accepting: `data.playerLinks` for backlog, `data.dataEditor` for birth dates;
    - every reopen writes `auth_audit_log` `data_issue.reopened`; a birth-date reopen also writes `data_edits`;
    - the earlier acceptance stays visible as superseded in a per-row "Decision history", read from the ledger, which
      marks each decision standing, evidence changed, reopened or superseded.
  - **Q3 closed by AFLDB-ISSUE-421.**
  - **Q4 closed:** the acceptance is recorded transactionally in `data_issue_adjudications`.
  - **R2-L1 fixed:** the decision block is sticky at the left edge, capped to the viewport and wraps. Playwright at
    390 px measured x=25.6, w=342, right=367.6 in 4 of 4 states (`docs/v2/evidence/cycle-20261223/419/ui/`).
- **Still open:**
  - **Q1** (an "adopt the source date" action): recommended no;
  - **Q5** (`dob_internal_conflict`, no acceptance path): recommended deferral until its writer has an adjudication
    rule;
  - see stream P RETURN.md section 5.
- **Caution lifted on merge and deployment of migration 120:** acceptances now survive a rebuild and promotion,
  provided the promotion runs the documented replay.

## IssuesIndex.md

- Remove AFLDB-ISSUE-421 on merge.
- AFLDB-ISSUE-419 line: "Open · Medium · Admin / data quality. Page, acceptance, audited reopen and decision history
  on `claude/c23-421` (migration 120, with ISSUE-421). Next: merge plus DEV deploy with the approved 119→120 (or
  n→120) migration transition; owner answers Q1 and Q5."

## CHANGELOG.md (Unreleased)

- **Player discrepancy decisions survive a rebuild and promotion (AFLDB-ISSUE-421, AFLDB-ISSUE-419).**
  - Migration 120 adds the append-only `data_issue_adjudications` ledger. It is keyed on stable identity with an
    evidence fingerprint, and it is reinstated on promotion.
  - The new `tools/migration/replay_data_issue_adjudications.ts` re-applies each standing acceptance after a
    promotion, keeping the original administrator and reason. It leaves changed evidence open for re-evaluation.
  - The discrepancies page gains an audited reopen and a per-row decision history.
  - At 390 px the decision text no longer sits behind the table scroll.
  - A birth-date acceptance now needs the player to hold exactly one durable identity.
