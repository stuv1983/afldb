# Five issues (351, 352, 362, 367, 376): follow-on validation, 5 Dec 2026

Revision under test: `origin/main` = `f66286c3f1f061a2c5230ad9fe9a9c68614f562f` (PR #14 merge), unchanged during the run. Every run
below used DEV `streamanator` (`arm@10.0.40.100`, key `afldb_dev`) in run-owned disposable workspaces under `/mnt/ssd`, without
`sudo`, or the workstation. **No production contact of any kind. The DEV app service and DEV database were not touched.** Nothing
was installed, released, rebooted, merged, tagged or disposed. All five ISSUE-352 databases are untouched (they exist only on
production; the R7 fixture below recreates their *names*, empty, in a throwaway cluster). No code change was needed, so no branch,
commit or PR was created. The tracking files (`issues.md`, `IssuesIndex.md`, `blockers.md`, `CHANGELOG.md`) were not edited.

**Closure result: no issue meets its recorded closure criteria today.** For 367 and 376 the fix criterion is re-verified at `main`,
and the remaining criterion is production acceptance, which is outside today's authority.

Disposable workspaces, all removed at the end (`ls -d /mnt/ssd/afldb-followon-20261205*` afterwards lists only the sibling
agent's `-seq` folders; ports 61605/61606 free):

| Workspace | Purpose | Script (LF sha256) |
|---|---|---|
| `/mnt/ssd/afldb-followon-20261205-five` (+ `-pg`, isolated cluster 127.0.0.1:61605, `tools/v2/isolated-pg.ts`) | 362/367/376 focused tests and negative controls | `host-scripts/five.sh` `eb61e1a1…a12c` |
| `/mnt/ssd/afldb-followon-20261205-r7pg` (raw PG 16 cluster, Unix socket only, `listen_addresses=''`, port 61606) | 352 R7 record-query fixture | `host-scripts/r7.sh` `cb4b390e…9fd7` |
| `qbs-r7v-fo5.*` (created and removed by `qbs-run.sh`) | 351 qualification rehearsal | `qualify-before-sitting-20261204/qbs-run.sh` at `f66286c3` |

Test database for 367: the hash-verified rebuild dump `afldb_v2_rb_rem3-6d5388ea.dump` (`d8397aab…`) restored into
`afldb_v2_fo5_main_test`; `migrate.ts --target test`: "118 migration file(s), 118 already applied" (rc 0); `privileges.ts` rc 0;
`ISOLATED TARGET OK` (`dev-tests/five-db.log`).

## Why the 7 January 2027 date exists (352 and 362)

It is an **owner-availability date**, not an elapsed-time, observation or retention requirement:

- The owner recorded leave **Thu 26 Nov 2026 - Wed 6 Jan 2027 inclusive, available from Thu 7 Jan 2027**
  (`docs/v2/evidence/backlog-20261121/r6-kernel-check-20261122/README.md:3-5`, owner decision 4 of 22 Nov; `issues.md` ISSUE-351
  2026-11-22 entry).
- **352 (R7):** "Earliest: **an attended owner sitting on or after Thu 7 Jan 2027**" (`r6-kernel-check-20261122/README.md:128-130`;
  `DECISIONS-20261122d.md:65`; `issues.md:55327` at `f66286c3`). Both R7 actions are owner `sudo` steps on production
  (`OWNER-PACKET.md:482-490`), so the date is simply the first day the owner said they could attend.
- **362 (R5):** "Thu 7 Jan 2027 is the EARLIEST DISPOSAL REVIEW DATE, not a disposal date" (`R5-RETENTION-PROPOSAL.md:11-13`,
  owner decision 3, round 4). Option 1's rationale is again the leave: "the six weeks of leave are covered for incident review"
  (`R5-RETENTION-PROPOSAL.md:86-87`). The only true elapsed-time facts are (a) every credential in the logs is dead by about
  1 Dec 2026 (`:78`), already past, and (b) Option 2's 90-day Caddy horizon, **on or after Mon 22 Feb 2027** (`:86`), which is later,
  not earlier.

**Could either move earlier?** Yes, technically: nothing in the records needs time to elapse before 7 Jan, and the owner gave
written decisions on 5 Dec, so is evidently reachable. Consequences:

- **352:** an earlier R7 is an irreversible drop (recovery "None, except the optional archive", `OWNER-PACKET.md:488`), still needs
  the fresh written D-HO-7 decision (owner, 5 Dec: Q5 is not D-HO-7), the undecided archive-first and R7-after-R6 questions, and
  production `sudo` access by the owner. Per finding F-1 below, all five databases would very probably HOLD at any sitting under the
  current rule, so an earlier sitting gains nothing unless the owner first decides how a NULL `stats_reset` is resolved.
- **362:** an earlier R5 review needs production contact (the helper is piped to production and run by the owner as root,
  `r5-20270107/r5-retained-paths.sh:4-10`) and shortens the incident-review cover that Option 1 assumed for the leave period.
  Disposal remains a separate approval either way.
- **Proposed replacement if the owner wants to move them:** none is proposed by date; the honest replacement is "the first attended
  owner sitting the owner nominates", which only the owner can set. Recommendation: keep 7 Jan unless the owner explicitly ends the
  leave constraint in writing.

## AFLDB-ISSUE-352 (scheduled backup, off-host recovery; D-HO-7)

**Closure criteria (`issues.md` ISSUE-352 "Remaining"):** (1) one captured scheduled weekly verification restore with that night's
backup and pull, **met** 4 Dec for 25 Nov and 2 Dec (closeout §3); (2) **D-HO-7 at R7**, open. R7 acceptance: the probe lists only
`afldb_prod` and `afldb_restore_test` (`ISSUE-352-R7-PREPARATION.md` §4).

**Work done today:** the R7 per-database record query, previously "inspected, never executed" (`ISSUE-352-R7-PREPARATION.md:42-44`; `:39-41` at `f66286c3`, before PR #15),
was executed for the first time, **verbatim** (lines 45-62 at `f66286c3`, block sha256 `59218a1b…51e2`, passed to `psql -c` as the
same single string), against a disposable PostgreSQL 16.15 cluster with the seven production names recreated empty plus a decoy
`afldbXprod_decoy`. Log: `352/r7-fixture-run.log` (overall rc 0; 0 FATAL/PANIC lines).

| Scenario | Result |
|---|---|
| S1 fresh | Output shape confirmed: 11 columns, 7 rows, then the 2-row tablespace table (PG 16 `psql -c` prints both results). `connections`/`sessions`/`xact_commit` 0; **`stats_reset` NULL for every database**; `last_file_write_base` populated |
| S2 one `SELECT 1` session to `afldb_prod_auth_recovery` | that row: `sessions` 1, `xact_commit` 2; `afldb_prod` stays 0, confirming the record query (connected to `postgres`) adds no sessions |
| S3 a write + CHECKPOINT | `sessions` 1, bytes grow; `last_file_write_base` also moved for databases nobody touched (checkpoint flush), see F-2 |
| S4 relation in a new tablespace | second query lists `fo5_ts` with its location: the HOLD trigger works |
| S5 `pg_stat_reset()` in one database | only that row gets a `stats_reset` timestamp |
| S6 clean (fast) restart | counters and `stats_reset` survive |
| S7 immediate (crash-style) restart | **every counter returns to 0 and every `stats_reset`, including S5's, returns to NULL** |
| S8 session held open | `connections` 1: the STOP rule works |
| S9 filters | `LIKE 'afldb_prod%'` matches the decoy; the literal-prefix filter does not, as §2/§4 argue |
| S10 the R7 form `dropdb --if-exists <exact name>` x5 | all rc 0 (hyphenated names need no quoting); §4 acceptance lists exactly `afldb_prod`, `afldb_restore_test` |

**Findings**

- **F-1 (MED).** On PostgreSQL 16, `pg_stat_database.stats_reset` is NULL for any database never explicitly reset (S1), and an
  unclean restart wipes `sessions`/`xact_commit` back to 0 while leaving `stats_reset` NULL (S7). So at the sitting (a) the HOLD rule
  "`stats_reset` is NULL" (`ISSUE-352-R7-PREPARATION.md` §2, "Proceed only if") fires for every database whose value is actually NULL. **Production's values are unknown** (the fixture is a fresh PG16 cluster:
  fresh databases NULL, an explicit reset sets a timestamp for that database, a clean restart keeps it, crash recovery clears
  it), so "all five will HOLD" is conditional on all five returning NULL, not a prediction. (b) A NULL `stats_reset` with
  `sessions` 0 cannot show that a database was unused since the 21 Nov probe. The rule is fail-closed and **needs no amendment
  to reach the safe outcome**: the preparation record already lets the owner give a written per-database explanation or
  simply retain the database (`ISSUE-352-R7-PREPARATION.md:98-100`; `:95-97` at `f66286c3`). What a NULL leaves short is only the evidence that would
  justify a **drop**; retaining is always available under the existing rule. (An earlier version of this finding said the
  resolution menu "has no option that fits a NULL"; that overstated it and is withdrawn.) Optional improvement to the evidence
  for a drop, not a required rule change (not applied; the prep record is not this folder's): add
  `pg_postmaster_start_time()` to the record and state that, with `stats_reset` NULL, counters cover at most the period since the
  last unclean server start, which the owner must establish from the PostgreSQL log (lines "database system was not properly shut
  down" / "redo starts") or accept in writing. Owner decision needed (D-1 below).
- **F-2 (INFO).** `last_file_write_base` moves on databases with no session (a checkpoint flushed create-time pages, S3, `afldb_prod`
  14:08:43 → 14:08:44). §2 already warns about autovacuum; checkpoints belong in the same caveat.
- **F-3 (INFO).** The literal prefix `left(datname::text,10) = 'afldb_prod'` also lists any `afldb_prod…` name (for example
  `afldb_production`); that is the intended conservative behaviour for §4.

**Remaining:** the owner's fresh written D-HO-7 decision; archive-first and R7-after-R6 decisions; the attended R7 sitting with the
§2 record on production. **Single next event:** owner decision D-1 (how a NULL `stats_reset` is resolved), then D-HO-7 at an attended
sitting on or after Thu 7 Jan 2027.

## AFLDB-ISSUE-362 (auth and log hygiene)

**Closure criteria (`issues.md` ISSUE-362):** "Resolve when the live Caddy runs the filter and the old logs are handled." The R4
filter is live (A2, 22 Nov); the old logs are retained restricted (R5) pending the review and a separate disposal decision. The
trace masking (`3afdf767`, in `17822b29`) ships, inert, with the next application release.

**Work done today (DEV, disposable checkout of `f66286c3`):**

- `tests/deploy-release.test.ts`: **64/64 pass, rc 0**, including "request tracing logs a route class, never the raw URL: a
  synthetic path/query sentinel is absent from the trace" (`dev-tests/t362-deploy-release.log`).
- R5 helper pin re-checked: `git show f66286c3:docs/v2/evidence/backlog-20261121/r5-20270107/r5-retained-paths.sh | tr -d '\r' |
  sha256sum` = `ba5ccc178387849a846063040952dbccf922aeddae3b435b23218949da7398ed`, equal to `R5-RETENTION-PROPOSAL.md:120`. Its
  scratch-directory dry run (22 Nov, `r6-20261125/dry-run-20261122e.log` run 3) applies unchanged because the bytes are unchanged.

**Remaining:** the R5 review on production and the owner's disposal choice (Option 1 or 2, `R5-RETENTION-PROPOSAL.md` §5 approval
text). **Single next event:** the owner's R5 review sitting, on or after Thu 7 Jan 2027 (date basis above).

## AFLDB-ISSUE-367 (unaccepted Brownlow votes on public views)

**Closure criteria (`issues.md` ISSUE-367 closeout 27 Nov; `issues/open/AFLDB-ISSUE-367.md`):** correction criterion met by test
evidence; **production acceptance (release runbook §5) not met**: needs a re-prepared, newly approved attended release, that day's
G0, promotion, then §5. No owner decision allows a published-scope closure.

**Fix present:** `2ebfb2da` is an ancestor of `f66286c3`; `src/app/brownlow/[year]/page.tsx`, `src/app/sitemap.ts`,
`src/db/queries/brownlow.ts` and the test are unchanged since (`git diff --stat 2ebfb2da f66286c3` empty).

**Work done today (DEV, isolated cluster):**

| Run | Result | Log |
|---|---|---|
| `tests/integration/brownlow-pending-projection.test.ts` at `f66286c3` | **17/17 pass, rc 0** | `dev-tests/t367-main.log` |
| Negative control: `page.tsx` and `sitemap.ts` from `2ebfb2da^` (`d4c4d760`), test at main | **6 failed / 11 passed, rc 1**, the six ISSUE-367 cases (no-rows, not_applicable, partial+unpublished, pending, accepted-with-no-poller, withdrawn acceptance) | `dev-tests/t367-neg.log` |

This reproduces the recorded 17/17 vs 6/17 exactly. The files were restored and re-hashed equal to `f66286c3` afterwards.

**Remaining:** production acceptance only. **Single next event:** the successor release (CAND `a21eeb05`, which waits on ISSUE-351's
endpoint), re-dated and owner-approved, then §5. No PR: there is no missing fix.

## AFLDB-ISSUE-376 (award correction fan-out omits player profiles)

**Closure criteria (`issues.md` ISSUE-376 closeout 27 Nov):** correction criterion met (Astra's two-worker run); production release
acceptance not met (the same release as 367; the live check confirms deployment and the unchanged season-only fan-out).

**Fix present:** `805c55fd` is an ancestor of `f66286c3`. One later change touches `season-revalidation.ts` (`2bec8060`, the
anonymous-reply guard), with its own test.

**Work done today (DEV):**

| Run | Result | Log |
|---|---|---|
| `tests/settle-season-revalidation.test.ts` + `tests/v2-coleman-projection.test.ts` at `f66286c3` | **156/156 pass, rc 0** | `dev-tests/t376-main.log` |
| Negative control: the three source files from `805c55fd^` (`0eb61367`), tests at main | **13 failed / 143 passed, rc 1**: 12 are the ISSUE-376 cases (bounded/validated `playerPaths`, both profiles invalidated, retry with the next season, the coleman fan-out case); the 13th, "does not count a reply missing its clustered worker identity", belongs to `2bec8060` and fails only because the revert also removes that later guard | `dev-tests/t376-neg.log` |

Not re-run: the two-worker production-build harness (Astra's run is the criterion's evidence). **Remaining / next event:** as 367.

## AFLDB-ISSUE-351 (unattended upgrades; promote/rollback window; off-host endpoint)

**Closure criteria (`issues.md` ISSUE-351):** the host policy installed and verified (`needrestart -r l`, `apt-config dump`,
`release.mjs host-gate --strict`); R6 reboot acceptance; and, for the release gate, a qualified independent off-host endpoint
(`QUALIFY-OFFHOST.md`). None is met; release and R6 are NO-GO; nomination is deferred by the owner (5 Dec).

**Work done today:** re-validated the date-independent qualification bytes at current `main`:

- Workstation: `qbs-wrapper-test.sh` → **`QBS LOCAL RESULT PASS (89 tests)`**, exit 0; wrapper under test `7e412281…604d`, the same
  bytes as the 4 Dec run (`351/local-qbs-at-f66286c3.log`).
- DEV: `R7V_IMAGE=r7v-sysd-t67c80882:1 bash qbs-run.sh f66286c3… fo5` (exit 0) on today's non-sitting date →
  **`QBS DEV RESULT PASS (non-sitting day 2026-12-05: c1 c2 c3 c4 r1 r2 r3 PASS; REV f66286c3…)`**. The real timer, cron job,
  `offhost-pull.sh`, dispatcher and cores ran in containers; c2 `candidate-g0 2026-12-05` exit 3 with
  `dispatch-at=2026-12-05T03:16:02Z received-at=…03:16:06Z complete-at=…03:16:06Z`; r3 exit 0 with the unchanged installed bundle
  `a3682630…21c6`, the same `BUNDLE_SHA` as the 4 Dec qbs2 run. Cleanup: 2 containers removed, 0 left, workspace removed; the
  borrowed image is kept (`351/dev/fo5-summary.log`, `fo5-console.txt`, `fo5-inputs.log`, `fo5-candidate.log`, `fo5-release.log`,
  `fo5-setup.log`; no key material in any log).

**The first action that genuinely needs a nominated host:** `QUALIFY-OFFHOST.md:92-95` (§2 step 1): a root login on M's own console
and recording M's ed25519 host-key fingerprint on paper (the pin's `hostkey=`), preceded by the owner's Q1–Q5 attestation for M
(the nomination itself). Everything before it in QBS §2 is **step 1, production Phases 0–2** (`qualify-before-sitting-20261204/README.md`
§2 row 1): nomination-independent but owner `sudo` work on production, so outside today's authority. Nothing before that step is
left for Claude to do on DEV.

**Remaining:** Phases 0–2 (owner, production, any time); nomination; QBS §2 steps 2–9; re-dating and an approved sitting.
**Single next event:** the owner's nomination of M (deferred), or, independently, the owner's Phases 0–2.

## Owner decisions needed

- **D-1 (352), optional, not a gate:** add the F-1 evidence improvement (record `pg_postmaster_start_time()`; support a drop despite a NULL `stats_reset` by establishing the last
  unclean start from the PostgreSQL log or by written acceptance), or keep the rule as written: it holds each database whose production value is NULL (values unknown) and already allows retention or a written explanation.
- **D-HO-7 (352):** the fresh written disposal decision, archive-first, and whether R7 waits for R6 (unchanged, pending).
- **R5 (362):** Option 1 or 2 at the review; whether to hold the review before 7 Jan (only if the leave constraint is lifted in writing).
- **351:** nomination (deferred) and production Phases 0–2.
- **367/376:** none new; they follow the 351-dependent successor release.
