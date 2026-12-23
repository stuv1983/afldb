# Stream P return: AFLDB-ISSUE-421 (data_issues decisions across rebuild and promotion) + AFLDB-ISSUE-419 (Q1-Q5)

**Status: DONE, after review RP rework** (23 Dec 2026).
- Pushed head on `claude/c23-421`: the last code commit is `4cdafe8c`, followed by the round 2 doc fix `92d50ef5` and an evidence commit (its SHA is in the handback). Review RP round 2: MERGE.
- Previous handback head: `7a957ba4`.
- Review RP of `7a957ba4`: MERGE-WITH-FIXES (0 CRIT/HIGH, 3 MED, 6 LOW). Its findings are dispositioned in section 0.
- There is no PR; the coordinator opens it.
- Nothing is merged, and no shared database, service or production system was touched.

**Workspaces:**
- Windows worktree `D:\dev\afldb-c23-421`, branch `claude/c23-421`, from origin/main `8aaf8be0`.
- Linux workspace `/mnt/ssd/afldb-cycle-20261223/P`, with a private cluster on 127.0.0.1:55710 and an app on port 3640.

**Migration: 120, `src/db/migrations/120_data_issue_adjudications.sql`.** It is kept, and changed in this round: two
triggers (LOW-3).
- **DEV deploy:** a normal DEV deploy of a main that contains 120 is refused at the ISSUE-339 gate unless approved with
  `-ExpectedLedgerBefore N -ExpectedLedgerAfter 120`. With that approval it applies 120 through `db:migrate` and then
  runs `db:privileges`.
- **CAND-M:** 120 is not in CAND-M `3439bb3f`, which is unchanged.

**Proposal: resolve ISSUE-421 on merge.** All three of review RP §4's conditions now hold: MED-1 is fixed, MED-2 is
enforced, and the MED-3 gate exists. ISSUE-419 stays open, for the owner to confirm Q2-Q4, answer Q1 and Q5, and run
the production residual count. See LEDGER-PROPOSAL.md.

---

## 0. Review RP: disposition per finding

| Finding | Disposition | Where |
|---|---|---|
| **MED-1** replay vs concurrent reopen | **Fixed.**<br>- `replayBacklog` and `replayDob` take their row locks (the mutations' order), then `ADJUDICATION_SUBJECT_LOCK_SQL`, then re-read `ADJUDICATION_HEAD_SQL` (`stillHead`). If the head is no longer the same `accepted` id they apply nothing, with the new outcome **`superseded`**.<br>- `RESOLVE_SQL` adds `a.decision = 'accepted' AND NOT EXISTS (… n.supersedes_id = a.id)`; 0 rows is `superseded`, not a throw.<br>- **Race test:** a held, uncommitted import-role reopen; the replay is proven blocked on its lock through `pg_locks`; then the reopen commits. Expected outcome `superseded`, with the reopened row left open. **It fails on the pre-fix code:** mutation run §4.5. | `tools/migration/replay_data_issue_adjudications.ts`; `src/lib/data-issue-adjudication.ts`; `tests/integration/draftguru-import.test.ts` |
| **MED-2** replay documented, not enforced | **Fixed. The enforcement is a new read-only promotion-check phase, `--phase adjudications`** (live database only, both environments, no freeze record).<br>- It refuses while any standing acceptance is replayable but unapplied. The rule is `REPLAYABLE_ACCEPTANCES_SQL`, the replay's own `applied` rule, read-only.<br>- **Why not `--phase production`:** it runs BEFORE §8's post-promotion replays (the `players` override replay must precede the discrepancy replay, because a replayed date is part of the evidence). So `--phase production` reports the count as **INFO**, naming the step, and the new phase is the gate after the replays.<br>- **Procedure:** `docs/production-promotion.md` §8 step 1 and §13 (DEV), and the acceptance checklist.<br>- **Page:** a banner ("N recorded acceptance(s) are not yet applied on this database …"), and a distinct state `awaiting_replay` ("not yet replayed on this database"), which wins over "changed evidence".<br>- Tests: DB-free gate, phase, wiring and label tests; an integration case where the prediction names the acceptance before the replay and nothing after; E2E gates before and after the replay; a UI capture (§4.4). | `tools/db/promotion-check.ts`, `tools/db/promotion-inventory.ts`, `src/db/queries/player-discrepancies.ts`, `page.tsx`, `docs/production-promotion.md`, `tests/db-promotion-check.test.ts`, `tests/player-link-mutations.test.ts` |
| **MED-3** residual-loss gate | **Fixed.** `--phase pre-cutover` runs `gateUnledgeredResolutions` (`UNLEDGERED_RESOLUTIONS_SQL`):<br>- it lists every resolved `unlinked_player_with_games` / `dob_conflict` row with a human resolution and no `details.acceptance.adjudication_id`. Excluded: writer resolutions, `linked to player …`, and reopened rows. Every resolved `dob_conflict` counts, because the birth-date passes delete and never resolve;<br>- it **REFUSES** while there is one, unless `--acknowledge-unledgered-resolutions <n>` matches exactly. It is then a WARN that still lists the rows;<br>- the same read-only SQL is in `docs/production-promotion.md` §3, to run **before** the freeze, while re-accepting through the page is still possible; a DB-free test pins the runbook's predicate to the code;<br>- **no backfill in migration 120**;<br>- production has not been read. That count is the owner's open item. | same files |
| **LOW-1** reopen after a token-only player gains an AFL Tables identity | **Fixed.** The reopen reads the subject from the ledger row named by `details.acceptance.adjudication_id`, and requires that it still resolves to exactly this player (`subjectPlayersSql`, now shared with the replay). Otherwise it refuses with an accurate message.<br>Integration case: token acceptance, then an AFL Tables profile is attached, then the reopen succeeds under the recorded `manual_admin_edit:` subject. Unit refusal cases are included. | `player-discrepancies.ts`; `tests/integration/dob-enrichment-issues.test.ts`; `tests/player-link-mutations.test.ts` |
| **LOW-2** database-local audit ids | **Fixed.** `auth_audit_log` details now carry `subjectKey` on accept and reopen, and the mutations return it. §8 states that `data_issue_id` / `issueId` name a row only in the database they were written in. | `actions.ts`, `player-discrepancies.ts`, docs §8 |
| **LOW-3** append-only by grants only | **Fixed.**<br>- `data_issue_adjudications_append_only`: BEFORE UPDATE OR DELETE, FOR EACH STATEMENT, refusing every role including the owner (migration 116's pattern). TRUNCATE stays allowed, because the promotion's one TRUNCATE empties the candidate copy.<br>- `data_issue_adjudications_reopen_supersedes_acceptance`: AFTER INSERT, FOR EACH ROW. A reopen must supersede an `accepted` row. It fires at end of statement, so a COPY in any order is checked.<br>- Rollback note in the migration.<br>- **The E2E found a defect in the first version** (`b2677109`): pg_restore runs with an empty search_path and the check named the table unqualified, so the promotion's reinstatement failed. Fixed in `efe3a3d8`: the table is schema-qualified and the search_path pinned. A test inserts a reopen under an empty search_path (§4.2).<br>- Test cleanups lift the trigger inside one owner transaction. | migration 120; `tests/integration/privileges.test.ts` |
| **LOW-4** two unchanged-evidence paths reopen | **Documented, not changed.** Both fail safe. §8 now states that every `evidence_changed` after a promotion needs a human look, and describes both paths. No integration case was added for them (time); they are listed as known limits. | docs §8 |
| **LOW-5** replay CLI guards | **Fixed.**<br>- `--expect-database <name>` refuses a mismatch before anything is read. Proven in the E2E: `--expect-database afldb_prod` on the candidate gave rc 1, "nothing was read or written".<br>- `lock_timeout` 5 s and `statement_timeout` 300 s.<br>- `parseReplayArgs` is exported and unit-tested.<br>- The runbook commands use the flag. | replay tool; docs §8; `tests/player-link-mutations.test.ts` |
| **LOW-6** evidence shown but not bound | **Documented as a stated decision** in §8: it matches the writers' own rule. | docs §8 |
| INFO-5 comment | Fixed (`ADJUDICATION_HEAD_SQL` is not a row lock). | lib |
| Ledger wording | **Softened.**<br>- Q2, Q3 and Q4 are "addressed by the implementation, owner to confirm".<br>- "Caution lifted" is removed; the caution stands until 120 is deployed and the owner confirms Q3.<br>- No owner question is recorded as settled. | LEDGER-PROPOSAL.md |
| Migration 120 | Kept. Changed only by the two triggers. | |

Known residual, not a finding: the DOB acceptance (issue, then player, then subject lock) and the DOB reopen (issue,
then subject lock, then player) take their locks in different orders. Both already existed. A collision needs a writer
to file a new open row in between, and ends in a detected deadlock (40P01), which the admin path maps to the retryable
"busy" message and which rolls a replay back whole. Nothing is silently written.

### 0a. Review RP round 2 (MERGE): doc and ledger fixes only, no code change

- **R2-LOW-1, fixed** in `docs/production-promotion.md` §3.
  - **Problem:** the residual-count query ran `psql "$AFLDB_BACKUP_DATABASE_URL"`, which put the password DSN in
    psql's argv.
  - **Fix:** it now sources `.env` in a subshell, splits the DSN without echoing it, exports `PGPASSWORD` and gives
    psql a password-free DSN, with the SQL in a quoted heredoc. This is the style of the existing owner prechecks
    (e.g. `docs/v2/evidence/backlog-20261121/a1a2-20261124/a1-p1-precheck.sh`).
  - The sentence now states what does reach argv (host, port, user and database name) and what does not (the
    password).
  - The SQL text is unchanged, so the test that pins the runbook SQL to the code still passes (§4.6).
- **R2-LOW-2, recorded as a follow-up** in LEDGER-PROPOSAL.md: move the player row lock above the subject lock in
  `reopenDiscrepancyLocked`. It is not changed in this round.
- **ISSUE-421 status line** now names the open owner item: the production residual-loss count.

## 1. Findings

Unchanged from the first handback, except where section 0 says otherwise.

**Root cause:**
- `data_issues` is import-writable, and a promotion keeps the rebuilt copy.
- The writers honour a human decision only as a resolved row in the same database.
- So every acceptance came back open, and `dob_disputed` was set again.
- Reproduced end to end again in this round: the rebuild holds every row open, with 0 accepted and 0 ledger rows.

**Design:**
- an append-only, production-owned ledger, keyed on stable identity and the adjudicated evidence by value;
- reinstated on promotion;
- replayed after the `players` override replay;
- an acceptance is applied only to the same subject presenting covered evidence;
- an audited reopen.

**Found and fixed during validation:**
- F-1 (`777f9d45`, advisory lock instead of FOR UPDATE);
- F-2 (`4348de60`, `->`/`@>` precedence);
- F-3 (inventories moved to 120);
- **F-4 (`efe3a3d8`, this round):** the new reopen trigger failed the pg_restore reinstatement under an empty
  search_path.

Coordinator note (stream R, the `player-discrepancies.ts` header) was addressed in the first round.

**ISSUE-419 Q1-Q5:**
- Q1: not built (owner).
- Q2: audited reopen implemented.
- Q3: equals ISSUE-421.
- Q4: transactional ledger record.
- Q5: not covered (owner).
- Q2-Q4 are addressed by the implementation, owner to confirm.
- R2-L1 fixed (first round, 4 of 4 at 390 px).

## 2. Changes

Against `8aaf8be0`: 84 files changed, +5,780 / -175 at `4cdafe8c` (this includes the round-1 evidence already committed). This round (`7a957ba4..4cdafe8c`): 15 source and test files.
- `src/lib/data-issue-adjudication.ts`:
  - outcome `superseded`;
  - `subjectPlayersSql` and `playerProfileCountSql` (shared);
  - `REPLAYABLE_ACCEPTANCES_SQL` (MED-2), and `UNLEDGERED_RESOLUTIONS_SQL` with its writer-resolution constants (MED-3);
  - INFO-5 comment.
- `tools/migration/replay_data_issue_adjudications.ts`:
  - `stillHead` re-check and the guarded `RESOLVE_SQL` (MED-1);
  - `parseReplayArgs`, `--expect-database`, lock and statement timeouts (LOW-5).
- `src/db/migrations/120_data_issue_adjudications.sql`: the two triggers and their functions (LOW-3, F-4), and the
  rollback note.
- `src/db/queries/player-discrepancies.ts`:
  - `awaiting_replay` state and `awaitingReplay` counts (MED-2);
  - the reopen follows the ledger subject (LOW-1);
  - `subjectKey` in results (LOW-2).
- `src/app/admin/player-links/discrepancies/{page.tsx, actions.ts}`: banner and label (MED-2); `subjectKey` in audit
  details (LOW-2).
- `tools/db/promotion-check.ts`:
  - `gateAdjudicationReplay`, `gateUnledgeredResolutions`;
  - the standalone `--phase adjudications`;
  - `--acknowledge-unledgered-resolutions` (pre-cutover only);
  - production INFO;
  - usage header.
- `tools/db/promotion-inventory.ts`: the `adjudications` phase (live only) and two acceptance-checklist items.
- `docs/production-promotion.md`:
  - §3: the before-freeze residual count with the exact read-only SQL;
  - §5: the pre-cutover gate;
  - §8: `--expect-database`, `--phase adjudications`, locks, and the known limits (LOW-2, LOW-4, LOW-6);
  - §13: the DEV command.
- **Tests (extended, no new files):**
  - `tests/db-promotion-check.test.ts`: new describe, 4 cases;
  - `tests/player-link-mutations.test.ts`: reopen mock, LOW-1 refusals, `subjectKey`, label states, CLI guards;
  - `tests/integration/draftguru-import.test.ts`: MED-1 race test; MED-2/MED-3 SQL checks in the rebuilt case;
    trigger-aware cleanup;
  - `tests/integration/dob-enrichment-issues.test.ts`: LOW-1 case; trigger-aware cleanup;
  - `tests/integration/privileges.test.ts`: trigger definitions, owner UPDATE/DELETE refused, reopen-of-reopen refused,
    restore search_path.

## 3. Commits and branch

`claude/c23-421`, pushed with `git push` (no force, nothing to main).

| Commit | Content |
|---|---|
| `15435116` … `7a957ba4` | first round (see the earlier RETURN in `421/RETURN-round1.md`) |
| `b2677109` | review RP fixes: MED-1, MED-2, MED-3, LOW-1/2/3/5, docs |
| `efe3a3d8` | F-4: reopen trigger schema-qualified, search_path pinned; restore-path test |
| `4cdafe8c` | banner command wraps at 390 px (found by the MED-2 capture) |
| `c68b4591` | docs: cycle evidence r3 (`421/r3/`, `421/r3-attempt1/`, `419/ui-r3/`), harness, RETURN and LEDGER-PROPOSAL copies |
| `92d50ef5` | docs: §3 residual count keeps the password out of psql's argv (R2-LOW-1) |
| (evidence commit, SHA in the handback) | round 2 doc-check evidence, RETURN and LEDGER-PROPOSAL copies |

## 4. Tests

Host streamanator, Node v22.23.2, `.venv` Python 3.12. Final code head **`4cdafe8c`**; the DB-backed runs are at `efe3a3d8` (see the revision note). Harness: `421/scripts/` (`chain-all.sh`, which runs `chain6.sh`,
`chain8.sh` and `chain7.sh`). Every database is a disposable `afldb_v2_*_test` on the private cluster.

### 4.1 Final runs

| Check | Command (harness) | Passed / failed / skipped | Exit | Revision |
|---|---|---|---|---|
| DB-free suite | `vitest run --exclude "tests/integration/**"` (`checks.sh r4`) | **14,780 / 0 / 24** (files 220 passed, 1 skipped: `special-records-replay-parity`, the known 24) | 0 (820 s) | `4cdafe8c` |
| Typecheck | `npx tsc --noEmit -p tsconfig.json` | clean | 0 | `4cdafe8c` |
| Lint gate | `npm run lint:gate` | PASSED (ratchet: 338 errors in 43 files = baseline; existing debt, not clean lint) | 0 | `4cdafe8c` |
| Focused integration | per-file DBs on a copy of the bridged base (`itest.sh pf r3`): draftguru-import 35, dob-enrichment-issues 31, privileges 46, admin-draft 56, draft-linkage 11, release-gates 87 | **266 / 0 / 7** (the 7 are `db-promotion-receipts`, which needs its own templates and runs as the receipts row) | 0 (1,587 s) | `efe3a3d8` |
| Receipts | `db-promotion-receipts.test.ts` with its i322 templates (`receipts.sh r3`) | **7 / 0 / 0** | 0 | `efe3a3d8` |
| E2E survival | `e2e.sh` live, rebuild, promote, changed + `compare.cjs` (§4.3) | **12 / 12** checks true; every stage rc 0 except the intended negative | 0 | `efe3a3d8` |
| MED-1 mutation | `chain8.sh` (§4.5) | **34 / 1 / 0**: the one failure is the target | 1 (expected) | `efe3a3d8` mutated, then restored (status 0) |
| UI | `ui.sh` banner mode, production build (§4.4) | banner and label present, 0 console errors | 0 | `4cdafe8c` |

**Revision note.** The DB-backed rows ran at `efe3a3d8`. `4cdafe8c` changes one JSX attribute only (`style={{ overflowWrap: 'anywhere' }}` on the banner's command span). It touches no SQL, no query and no tool, so the DB-free, typecheck, lint and UI rows were re-run at `4cdafe8c` and the integration, receipts and E2E rows were not. The DB-free suite gave the same counts at `efe3a3d8` (`unit-r3`: 14,780 / 0 / 24).

### 4.2 Earlier runs in this round (failures found and fixed, not hidden)

- **Chain6 attempt 1 at `b2677109`:**
  - bases rebuilt (rc 0), E2E live (rc 0), E2E second rebuild (rc 0, 601 s);
  - promote failed: **`cand-reinstate` rc 1**, `pg_restore: COPY failed for table "data_issue_adjudications": relation
    "data_issue_adjudications" does not exist … PL/pgSQL function public.check_data_issue_adjudication_reopen()`;
  - the candidate's ledger stayed empty, so the replay and both gates saw 0 subjects;
  - stopped by PID, and the evidence was kept as `421/r3-attempt1/`;
  - fixed in `efe3a3d8` (F-4), then everything re-run from the bases.
- **Local Windows (non-authoritative):** typecheck clean. `db-promotion-check`, `player-link-mutations` and
  `gap029-ops`: 843 passed. The 5 `reference-data` Python cases fail because psycopg is missing locally.

### 4.3 E2E (real rebuild, real promotion plan, replay, gates, changed evidence)

Fresh, from scratch, at `efe3a3d8`:
- Bases were rebuilt from scratch, because migration 120 changed (`base.sh resume`: real rebuild, then the bridged base).
- **live:**
  - 7 acceptances plus 1 audited reopen;
  - re-imports (DraftGuru, DOB) left the ledger byte-identical;
  - the dry-run replay gave already_applied 6, reopened 1;
  - **gates: replay PASS (pending 0), unledgered PASS (0)**.
- **rebuild:** a real unbridged rebuild (601 s, AFLDB-FINAL-VALIDATION PASSED 91 checks). It has 0 ledger rows and 0 accepted rows, which is the ISSUE-421 loss.
- **promote:**
  - steps: real plan, dumps, then the plan's line 77 `pg_restore --data-only --single-transaction --table=data_issue_adjudications` (rc 0 after F-4), resync, privileges, overrides;
  - **`gates-before`: replay FAIL, pending 6** ("6 standing acceptance(s) are replayable but not applied: the discrepancy replay was skipped", listing ledger ids 1-6);
  - **`--expect-database afldb_prod` on the candidate: rc 1**, "connected to afldb_v2_p421cand_test, not the expected afldb_prod; nothing was read or written";
  - dry run, then apply: applied 6, reopened 1, superseded 0;
  - **`gates-after`: replay PASS (0), unledgered PASS (0)**;
  - second replay already_applied 6; re-imports then replay already_applied 6.
- **changed** (a mutated DraftGuru count and DOB assertion): applied 4, **evidence_changed 2**, reopened 1. Gates PASS: the changed ones are not counted as pending, by design.
- **compare: 12/12 true.** Among the checks:
  - ledger reinstated byte-for-byte, and appended to by nothing;
  - every fingerprint verifies;
  - the candidate's decisions equal live's;
  - birth dates and `dob_disputed` equal;
  - idempotent second replay;
  - no duplicate open issues;
  - `data_edits` and `auth_audit_log` unchanged by the replay.
- Files: `421/r3/e2e.txt`, `421/r3/e2e/gates-*.json`, `421/r3/e2e-compare.json`.

### 4.4 UI (MED-2 banner and "not yet replayed" label)

Production build at `4cdafe8c`, on a copy of the PRE-REPLAY candidate (`afldb_v2_p421pre_test`), with a synthetic admin. Viewports 1440 and 390 px, the discrepancies page.
- **Banner present at both widths:**
  - 6 acceptances "not yet applied on this database";
  - box at 390 px: x=16, w=358, within the 390 px viewport.
- **Labels, with every decision history opened:**
  - "not yet replayed on this database" × 6;
  - "does not cover the current evidence" (changed evidence) × 0;
  - the label box at 390 px: x=25.6, w=342.
- Console errors 0; off-host requests 0; the unauthenticated GET is redirected to login (307).
- **The first capture, at `efe3a3d8`, found a defect:** the banner's command path ran past the right edge at 390 px (`419/ui-r3/before-wrap-fix/10-banner-390-view.png`). Fixed in `4cdafe8c`. The re-capture shows it wrapping inside the notice (`419/ui-r3/10-banner-390-view.png`).
- Seen, not changed: the long DraftGuru URL under a person's name is clipped at the row edge at 390 px. This is the existing table behaviour from round 1, not part of this change.
- Images:
  - `419/ui-r3/10-banner-1440-view.png`, `10-banner-390-view.png`;
  - `11-awaiting-replay-1440-view.png`, `12-awaiting-replay-390-view.png`;
  - `ui-banner-results.json`.

### 4.5 MED-1 mutation check (the race test fails without the fix)

`chain8.sh` mutated the replay back to the pre-fix behaviour:
- `stillHead` returns `true`;
- the `NOT EXISTS (… supersedes_id = a.id)` guard is removed from `RESOLVE_SQL`;
- diff: `421/r3/logs/mutation.diff`.

It then ran `tests/integration/draftguru-import.test.ts` on a private copy of the base:
- **34 passed, 1 failed, rc 1**;
- the failure is `keeps an administrator acceptance through an unchanged re-import and reopens on changed games (AFLDB-ISSUE-419)`, which holds the race case: `AssertionError: expected [ 'applied' ] to deeply equal [ 'superseded' ]`. Without the fix, the replay re-resolves a subject an administrator has just reopened;
- the file was restored from git: status 0, head `efe3a3d8`.

The unmutated run passes it (35/0/0, §4.1). Log: `421/r3/mutation.txt`; report `421/r3/reports/mutation-draftguru-import.json`.

### 4.6 Round 2 doc fix (R2-LOW-1)

Host streamanator, Node v22.23.2, revision `92d50ef5` (the doc fix).
- **The §3 block, run verbatim** (`r2check.sh`, extracted to `r2-runbook-block.sh`). It used a FAKE `psql` and a
  throwaway `.env` with a test DSN whose password needs URL-decoding (`s3cr%2Ft`); no database was involved.
  - psql argv was `-X -v ON_ERROR_STOP=1 -d postgresql://afldb_backup@127.0.0.1:5432/afldb_prod`. **No password
    appears in argv: PASS.**
  - `PGPASSWORD` was decoded and exported: PASS.
  - `PGOPTIONS=-c default_transaction_read_only=on`.
  - The SQL arrived on stdin, from `BEGIN READ ONLY;` to `ROLLBACK;` (16 lines).
  - The block exited with rc 0, and the parent shell has no `PGPASSWORD` afterwards.
  - The fake directory was removed.
- **DB-free doc tests:** `db-promotion-check` (including the runbook-SQL pin), `current-season-import`,
  `data-overrides-source-contract` and `issue246-retire-issue109-fixture`, which are every test that reads
  `docs/production-promotion.md`. Result: **4 files, 1,013 passed / 0 failed / 0 skipped, rc 0.**
- Evidence: `421/r3/r2-doc.txt`, `logs/r2-doc-tests.log`, `reports/r2-doc-tests.json`.
- Everything else in §4.1 is unchanged: `92d50ef5` changes only `docs/production-promotion.md`.

## 5. Blockers and owner decisions (none recorded as made)

1. **Deploying migration 120** (unchanged): the approved DEV transition; 120 plus `db:privileges` before the code. If
   CAND-M (119) is released first, a follow-up moves the profile base to 119 and the pending list to 120 (review RP
   INFO-1: put that in the CAND-M release record).
2. **Migration number:** 120 is taken here. The coordinator confirmed T and X add none; O is still to be checked.
3. **The residual-loss count on production** (MED-3), before the next promotion: the §3 read-only SQL. Re-accept each
   row found, or the owner records an accepted loss and passes the count to `--phase pre-cutover`.
4. **Q1:** recommended (a), no adopt action.
5. **Q5:** recommended (a), defer.
6. **Q2-Q4:** owner to confirm the implementation.
7. **Ledger privilege shape** (app read of the ledger): unchanged, owner may prefer no app read.

## 6. Evidence

Committed under `docs/v2/evidence/cycle-20261223/`:
- `421/r3/`: this round's chain logs, stage files, state, replay and gate JSON, reports, and the mutation log and diff;
- `421/r3-attempt1/`: the failed attempt (F-4);
- `419/ui-r3/`: the banner screenshots and `ui-banner-results.json`;
- `421/scripts/`: the harness, updated;
- `421/RETURN-round1.md`: the first-round RETURN.

The first round's evidence is unchanged. Not committed: dumps and the synthetic admin credentials.

## 7. Resources (all created by stream P this cycle)

**Windows:**
- worktree `D:\dev\afldb-c23-421`, branch `claude/c23-421` (pushed);
- `D:\tmp\cycle-20261223\returns\P\`: RETURN.md, LEDGER-PROPOSAL.md, `scripts/`, bundles `p4.bundle` … `p6.bundle`, `ui-r3/`, and `r3/` (with `out-r3.tgz`). All created this cycle.

**Linux, `/mnt/ssd/afldb-cycle-20261223/P/`:**
- `src` (detached at `4cdafe8c`, clean), `in/*.bundle`, `scripts/`, `bridge/`, `e2e/` (dumps, not committed), `evidence*/` (incl. `evidence-r3`, `evidence-r3-attempt1`), `out-r3.tgz`;
- the private cluster `afldb_v2_isolated` on 127.0.0.1:55710 is **stopped**. Its disposable databases are all `afldb_v2_*p421*_test`: live, cand, pre, chg, rb_p421b, ui, plus the round-1 ones. `p421base` and `rb_p421` were dropped and rebuilt this round; `p421mut` was created and dropped.

**Stopped and verified:** port 3640 is free, no P server is running, and the chain processes have ended. The chain6 attempt 1 and the queued chain were stopped by PID (`killtree.sh`).

**Not touched:** shared `afldb_dev`, `afldb_test`, DEV services, production, CAND-M, and every quarantined path.

**Cleanup:** the owner or coordinator may drop the `afldb_v2_*p421*_test` databases and remove `/mnt/ssd/afldb-cycle-20261223/P` after the merge. Stream P deleted nothing it did not create.

## 8. LEDGER-PROPOSAL

`D:\tmp\cycle-20261223\returns\P\LEDGER-PROPOSAL.md`, with a copy in `421/`. It proposes:
- ISSUE-421 RESOLVED on merge;
- ISSUE-419 open, with the residual count as its open item and Q2-Q4 for the owner to confirm;
- the IssuesIndex lines and the CHANGELOG entry.
