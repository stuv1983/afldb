# AFLDB-ISSUE-412 round 2: plan (rev 1)

Scope and authority: the owner request of 22 Dec 2026 (verbatim at `D:\tmp\test-infra-20261222\OWNER-REQUEST.md`, copied
into this folder at commit time). Worktree `D:\dev\afldb-issue-412b`, branch `claude/issue-412-r2`, from origin/main
`7eb4be3d` (PR #90 merge). CLAUDE.md §1-§14 govern. Authorised: scoped shell, Git/GitHub (push, PR, merge), SSH to
streamanator, isolated workspaces and clusters, disposable test databases, isolated dependency installs, test-infra
changes, focused fixes for confirmed ISSUE-118 defects, docs. Forbidden: production; deployment; writes to `afldb_dev` or
the shared `afldb_test`; ANY contact with ISSUE-331 quarantined material or retained derivatives (including
`/home/arm/afldb-v2-brownlowverify-20261028/`, `D:\tmp\afldb-v2-pg16`, `D:\afldb-retained\`,
`D:\tmp\afldb-gap006-brownlow-artifacts-20261101`); `wsl`; ISSUE-350 workspaces; `pgrep -af`, `ps aux`, `pkill -f`,
`set -x`, `lxc`; a DSN in argv.

## 0. Findings that shape the plan (from targeted reads, before any execution)

- **P-1 (Brownlow provenance, HIGH for the owner's intent).** Both 2025 AFL API snapshots the Brownlow suites need
  (`afl-api-2025-2026-10-20-014218` fixtures, 218 files; `afl-api-brownlow-2025-2026-10-20-014218`, 2 raw + manifest) were
  acquired once, on 20 Oct, inside the WSL store `AFLDB-V2-Rehearsal-20261020` (`docs/v2/brownlow-authentic-reconciliation-2026-10-20.md`
  "Provenance"), exported on 28 Oct as `fixture-root.tar` (`23cc8b76…`) and `acquisition-014218.tar` (`3ed1b46b…`)
  (`docs/v2/linux-verification-2026-10-28.md:341`), i.e. the same files as the refused `xfer/` set, retained also in
  `D:\tmp\afldb-gap006-brownlow-artifacts-20261101` (`docs/v2/brownlow-fixture-prerequisite-f-bro-1-2026-11-01.md:11`).
  The copy PR #90 staged, `/mnt/ssd/afldb-close-20261108T061620Z/data/sources/afl_api/fixtures/…`, sits in a workspace
  "built from a tarball of the local working tree" (`issues/open/OPEN-ISSUES-CLOSURE-RUN-20261108.md:384`), whose
  snapshot came from those artefacts. **Conclusion: every known copy is a retained derivative of the refused material.**
  Round 2 stops staging it and does not read, copy or hash any copy. The template itself was a clone of a
  "production pre-correction archive state" (`issues/closed/AFLDB-ISSUE-316.md:2365`) inside the quarantined store.
- **P-2 (G-c is ISSUE-373's accepted residual).** `issues.md` ISSUE-373 (resolved 22 Nov, owner option 1): N7 "writes
  the run report and has no failing cells" asserts the RAW strict-parity list is empty, so it fails by construction
  while the 118 owner-approved findings exist (78 approved deferrals + 40 approved brother differences), and the
  acceptance rule is "exactly these 118 findings over these 113 cells; any other is new". Classification candidate:
  **obsolete test assumption**, not an application defect, not wrong data.
- **P-3 (OD-5).** `reinstateAndReplay` -> `readRebuildMarker` and `setRebuildMarker` call `assertRebuildTargetName`
  (`tools/db/rebuild-test.ts:768`), an allowlist: `afldb_test`, `code_test_db`, and inside an isolated run
  `afldb_v2_hist_test` or `afldb_v2_rb_*_test`. Per-file copies are `afldb_v2_pf_*` and are refused. The allowlist is a
  destructive-operation safeguard in production tooling and is NOT to be relaxed.
- **P-4 (Phase B).** `settle-promotion-deadlock` requires `AFLDB_ISSUE265_PHASE=B`, a fresh `AFLDB_ISSUE265_ARMED_AT`,
  three DSNs, and a target guard: database exactly `afldb_test` (`TARGET_DB`, :1299), endpoint and three roles as
  declared, one server. The runner `D:\tmp\issue265\Invoke-Issue265PhaseB.ps1` is absent (never committed; its
  commands are in `issues/closed/AFLDB-ISSUE-265.md:2256-2330`).
- **P-5 (legacy archive).** `tests/external-grids-import.test.ts:596-630`: a full-archive parity check (1,123 boards,
  6,738 axis occurrences, 788 raw labels) of `import_external_grids.py --dry-run --no-db` against the 537 MB
  `sports_data_lab` SQLite. Synthetic SQLite fixtures already cover the importer's logic earlier in the file.
- **P-6 (Node 26).** `tests/db-test-rebuild.test.ts:573` fails on Node 26 only (`Cannot find module 'bound'`), in the
  rehearsal resolution hook's CommonJS TypeScript path.

## 1. Steps

| Id | Step | Owner | Verification |
|---|---|---|---|
| S0 | This plan; `afldb-reviewer` plan review; CRIT/HIGH to the coordinator | orchestrator | review return persisted |
| S1 | Linux workspace `/mnt/ssd/afldb-i412r2-<UTC>` with its own cluster/port (not 55712/55481 or any in use), `npm ci`, `.venv` (hashed), read-only staging of the five clean snapshots and the seed inputs (rem3, backlog, RB-1 copies) but **not** the 014218 snapshot; tier S rebuild into `afldb_v2_rb_i412r2_test`; bridge into `afldb_v2_i412r2base_test`; ANALYZE; tier P overlay into `afldb_v2_rb_i412r2p_test` | orchestrator | rebuild rc 0 + 91 checks; fingerprints |
| S2 | Node 26: root-cause `bound`; establish supported Node versions (engines, `.nvmrc`, deploy, ISSUE-320); fix a verified defect in the hook or the test harness, never by weakening the refusal tests | worker A | the describe passes on Node 22 and 26 (Linux), Windows Node 26 |
| S3 | Windows 122 breakdown from `D:\tmp\test-infra-20261221\win-final2-nodb.json` (categories: missing interpreter/psycopg, missing snapshots, deliberately Linux-only, Node 26, genuine cross-platform defect); then a fresh Windows run at the branch head; fix genuine defects only (ruling D1 of round 1 binds) | worker B | categorised table; Windows rerun summary |
| S4 | Legacy archive: purpose from git history and ISSUE-118 records; replace the external dependency with a small reproducible fixture built at test time from tracked data if that preserves the purpose; keep the full-archive parity as a separately documented optional check only if it genuinely needs the archive | worker C | test passes with no external path; skip ledger updated |
| S5 | OD-5: give the OD-5 block an rb-family database in the supported per-file workflow **without** changing `assertRebuildTargetName` or the per-file prefix policy (F-002); candidate designs ranked by the worker (e.g. a per-file opt-in that names that one file's copy inside the rb family, with the sweep and drop guards extended at least as strictly). Any change to `packages/testing` keeps every `_test`, marker, age and ledger check | worker D | OD-5 74/74 in the normal per-file run on S1's base; harness unit tests |
| S6 | Tier P in the workflow: a documented, scripted overlay step (docs/testing.md); `test:preflight --expect-base tier-p` (or equivalent) detects the overlay by a read-only, specific signal, with unit tests; G-a/G-b pass on it | worker E | preflight READY on tier P, BLOCKED on tier S with the reason; unit tests |
| S7 | G-c (ISSUE-118/373): re-derive the current finding set on tier P; if it equals exactly the accepted 118 (from the tracked `failing-cells-118.csv`), change N7 to assert set equality with that tracked list (any new or missing finding fails), leaving the raw report and `gridley-compat` pins unchanged; if it differs, stop and classify each difference | worker F (after S1) | N7 passes on tier P with equality; a deliberately perturbed list fails (unit-level) |
| S8 | Phase B: commit an in-repo Linux runner (replacing the absent Windows one) that provisions a **private, fresh** PG16 cluster in the workspace with a database literally named `afldb_test` (not the shared one), migrates it, creates the three roles, sets the endpoint/role expectations and arming stamp, and runs the 11 tests; no change to the test's guard. If the runner cannot be built safely, report the exact remaining requirement | worker G (after S1) | 11/11 or a precise blocker; cluster removed |
| S9 | Brownlow: document exact state, tables, data, scenarios (from the two suites and the rehearsal docs); establish whether a clean tier S base reproduces the 9,522 legacy 2025 round-vote rows; decide per suite: (a) synthetic fixtures if they preserve intent without faking historical parity, else (b) a clean recipe whose only missing input is a fresh, owner-authorised acquisition of the concluded 2025 season (exact commands, new label, what pins change); remove every pointer to the retained templates/`xfer`/close-20261108 copy from suites, preflight and docs; stage B0 DB-free tests (2) handled the same way | worker H (analysis), orchestrator decides | suites either run from clean inputs or are declared blocked on a named owner decision, never silently |
| S10 | Skip reconciliation table (90 + 21, plus changes from S2-S9) in the record and docs/testing.md | orchestrator | every group: why, prerequisite, runs elsewhere, legitimate, eliminable |
| S11 | Final validation on a fresh S1-style base: DB-free; seeded per-file integration; dedicated suites; preflight READY on complete and BLOCKED on four deliberately incomplete environments (no venv, no snapshots, schema-only, no tier P); isolation (two independent per-file runs, one shuffled); exact totals and PR #90 comparison | orchestrator | summaries in `final-r2/` |
| S12 | `afldb-closure` verification; focused independent `afldb-reviewer` review of the final diff; resolve material findings | closure, reviewer | returns persisted |
| S13 | Records: ISSUE-412 record §13+, `issues.md` 412/118 (+373 cross-ref), IssuesIndex + Open Issues table, CHANGELOG, docs/testing.md; resolve only on met criteria | orchestrator | links resolve |
| S14 | Commit, push, PR, merge; cleanup (workspaces/clusters by literal path; `D:\tmp\test-infra-20261221\`, `D:\dev\afldb-issue-412`, `claude/issue-412` local and remote after retention checks) | orchestrator | evidence in repo; port free |

Parallelism: S2-S6 run together on the workstation (file ownership disjoint: A `tests/db-test-rebuild.test.ts` and the
rehearsal hook; B Windows-only fixes outside the files of A, C, D, E; C `tests/external-grids-import.test.ts` and a
fixture builder; D `packages/testing/*` and `tests/integration/settle-afl-api.test.ts`; E `tools/dev/*preflight*`,
`tests/workflow-preflight.test.ts`, a tier P helper). S7-S9 after S1. Never more than five agents in flight. Records and
docs/testing.md are written by the orchestrator only.

## 2. Acceptance for closing ISSUE-412

Zero unexplained failures in the supported workflow; every skip reconciled; Node/Windows breakdown recorded; no
dependency on the retained templates or other historical environments. If S9 ends with "blocked on an owner-authorised
re-acquisition", ISSUE-412 may close only if that residual is moved to its own tracked issue with the exact recipe
(§5 criteria: a repeatable test problem); the reviewer is asked to rule on this.

## 3. Rev 2 (plan review PASS-WITH-MED, [02-reviewer-plan-review-r2.md](02-reviewer-plan-review-r2.md)); every MED applied

- **R2-001/002 (new S0b, before any test run):** the two DB-free stage B0 tests become an explicit opt-in gated on
  `AFLDB_B0_RETAINED_ROOT` (no checkout default), title-named `[blocked: …]`, counted as **blocked**; the 014218 entry
  leaves `REQUIRED_SOURCE_SNAPSHOTS` for a non-failing withheld-inputs line; S1 stages nothing under `afl_api/fixtures`
  and every run is preceded by an existence-only absence check. Recorded as a deliberate owner-driven exception to the
  PR #90 skip-to-failure conversion. The close-20261108 link is recorded as an inference.
- **R2-003/004:** Brownlow is decided per test case (8 + 3 + 2); historical-parity pins are never met synthetically; no
  name guard is relaxed; no acquisition is performed; three owner options go into a new residual issue.
- **R2-005/006:** G-c equality supersedes owner decision 7's "N7 unchanged" and is disclosed in dated 373/118 addenda;
  equality as specified in R2-006 (player in key, 118/113 counts, strict set only, no update path, CSV sha pinned with
  CRLF normalised, all other pins untouched, tier P only).
- **R2-007:** OD-5 takes the reviewer's **fallback**: no change to `packages/testing` or the rebuild tooling; a scripted
  dedicated step makes a named rb copy of the seeded base and runs the OD-5 block; in the per-file pass the one case is
  a title-named declared prerequisite naming that step.
- **R2-008:** Phase B runner conditions as listed in the review (own DSNs, no `.env`, refuse 5432/55432 and any existing
  listener, prove `data_directory` on all three sessions before arming, migrate + privileges only, literal-path removal;
  recorded as a Linux private-cluster run).
- **R2-009:** only the orchestrator runs Git; worker files are disjoint and bounded; the Windows rerun happens on a
  quiescent tree at a named commit.
- **R2-010:** a defect in the rehearsal resolution guard is HIGH and comes back for a fix plan; ISSUE-350 runner pinning
  is checked before merge.
- **R2-011:** S11 totals: passed + failed + skipped(declared, incl. blocked) = executed-file totals; "blocked" = declared
  skips awaiting an owner input; "unexecuted" = tests in files that did not load; routine per-file pass on the seeded
  (bridged) base, Gridley acceptance on tier P via the dedicated step; S1 and S11 base fingerprints compared; preflight
  READY with 014218 absent.
- **R2-012/013:** cleanup ordered checks as listed; acceptance criteria written into the ISSUE-412 entry first; runbook
  and evidence move to `issues/closed/` on resolution; residuals get their own IDs; CHANGELOG entries.
