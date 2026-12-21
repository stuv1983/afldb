# AFLDB-ISSUE-412 round 2: reviewer plan review of PLAN-r2.md (rev 1)

Reviewer: `afldb-reviewer`, Duty A (plan review at launch), 22 Dec 2026. Read-only: no shell, Git, SQL, SSH or test
command was run. Every claim below was checked against files in the worktree `D:\dev\afldb-issue-412b`; nothing outside
it was opened. No quarantined or retained-derivative path was opened, listed or hashed.

**Verdict: PASS-WITH-MED. No CRIT, no HIGH.** Thirteen MED findings, each with a binding amendment. The run may start
once the orchestrator has folded the amendments into the plan (rev 2). R2-001 changes the step order and must be applied
before any test run.

## 1. Rulings asked for

| Question | Ruling |
|---|---|
| Is every known copy of the two 014218 snapshots a retained derivative? | **Yes, on the records.** The season was "acquired read-only, once" inside the WSL store (`docs/v2/brownlow-authentic-reconciliation-2026-10-20.md:19-22`), exported from a copy of that store (`docs/v2/linux-verification-2026-10-28.md:340-341`), and re-described as retained in the gap006 artefact folder (`docs/v2/brownlow-fixture-prerequisite-f-bro-1-2026-11-01.md:11`). One acquisition means every copy descends from it. The link from the close-20261108 copy to those artefacts is an inference (`OPEN-ISSUES-CLOSURE-RUN-20261108.md:384` says only "tarball of the local working tree"); record it as an inference, which the single acquisition makes safe. |
| Is stopping the PR #90 staging right? | **Yes.** `xfer/` is named by the owner and holds `fixture-root.tar`; the close-20261108 directory is the same bytes. "Do not ... copy ... retained derivatives" covers it. The conservative reading is the correct one; the owner can narrow it, an agent cannot. |
| Is the S9 decision rule sound? | **Yes**, with R2-003 and R2-004. |
| Is a fresh bounded acquisition from the public AFL API within section 7? | **No.** Section 7 lists no provider access. The precedent treats a provider capture as a specifically authorised act ("the one authorised bounded provider capture was not needed and was not made", F-BRO-1 doc :11). This run writes the recipe and stops. |
| How do the two stage B0 tests present with the snapshot withheld? | **Declared, title-named skip, counted as BLOCKED**, behind an explicit opt-in only. See R2-002. Not a failing test. |
| G-c: is exact set equality within the owner's authority? | **Yes**, with the disclosure in R2-005 and the specification in R2-006. |
| OD-5: is a per-file opt-in into the rb family safe? | **Only in the constrained form of R2-007.** The plan's wording ("sweep and drop guards extended") is not acceptable as written. |
| Phase B: is a private cluster with a database named `afldb_test` legitimate? | **Yes**, the guard is satisfied without change and the shared database is not touched, provided the runner meets R2-008. |
| May ISSUE-412 close with the Brownlow residual moved to its own issue? | **Yes, conditionally.** See section 4. |

## 2. Findings

### Brownlow (P-1, S9)

**R2-001 MED (sequencing; owner prohibition at risk). A routine DB-free run can open and copy the withheld snapshot.**
- Evidence: `tests/v2-brownlow-production-correction.test.ts:121` defaults `retainedRoot` to the checkout root. `:129`
  loads the snapshot from it and `:141` runs `cpSync` on it.
- Failure scenario: S1, S3 or S11 runs the DB-free suite in any workspace or clone whose git-ignored `data/sources`
  holds `afl-api-2025-2026-10-20-014218` (PR #90 staged one; the primary checkout was the tarball source). The run reads,
  hashes and copies a retained derivative. The plan says it "does not read, copy or hash any copy" but has no step that
  makes that true for a test run.
- Amendment: (a) the B0 gating change of R2-002 becomes step S0b, committed **before** any suite runs anywhere;
  (b) before every DB-free run, an existence-only check (no listing, no read) that the directory is absent in that
  workspace, recorded in the run log; (c) S1 staging names its five sources explicitly and excludes `afl_api/fixtures`
  from any recursive copy of a `data/sources` tree. The DraftGuru `person-html-20260826` copy in the close-20261108
  workspace is not Brownlow material and may still be staged (`docs/testing.md:85-88`); say so in the plan.
- If a staged copy is found in a workspace this run owns: do not delete it. Report it and ask the owner (section 5).

**R2-002 MED (missing design). B0 presentation and the preflight inventory.**
- Evidence: `tools/dev/test-preflight-core.ts:62-67` lists the snapshot in `REQUIRED_SOURCE_SNAPSHOTS`;
  `docs/testing.md:69` and `:90-91` point at the close-20261108 copy.
- Failure scenario: left as is, the two tests fail on every run and `test:preflight` can never report READY, so S11's
  "READY on complete" cannot pass and "zero failures" is unreachable. A permanently red test is also a standing
  incentive to stage the derivative.
- Ruling: PR #90's rule (absent required input fails) applies to inputs the supported workflow provides. This input is
  withheld by owner decision, so it is a different class. Amendment:
  1. The two tests (`:126`, `:136`) run only when `AFLDB_B0_RETAINED_ROOT` is set explicitly. Remove the checkout
     default. Otherwise `it.skipIf` with a title that names the blocker and the new issue ID.
  2. No assertion changes. The three pin-logic tests at `:104-117` need no snapshot and keep running.
  3. Move the entry out of `REQUIRED_SOURCE_SNAPSHOTS` into a separate withheld-inputs inventory. Preflight prints it
     as a non-failing "blocked by owner decision" line, so absence is still identified.
  4. The totals count these two as **blocked**, never as skipped-and-fine and never as passed.
  5. Record this as a deliberate, owner-driven exception to the PR #90 conversion, in the record and `docs/testing.md`.
- The two integration suites are the same class: blocked, named, never run in the routine pass.

**R2-003 MED (S9 option b). The pin is governed tooling, not test infrastructure.**
- Evidence: `tools/v2/brownlow-fixture-prerequisite.ts:49` pins the label and manifest sha256; the B0 approval
  statement names that manifest (F-BRO-1 doc :40). A fresh acquisition has a new label, new capture times and so a new
  manifest hash.
- Amendment: the recipe must state that a fresh acquisition requires an owner decision on re-pinning
  `FIXTURE_PREREQUISITE_PIN`, and that this run changes neither the pin nor the tool. Put three options to the owner:
  authorise the existing public-API snapshot bytes only (not the template); authorise a fresh bounded acquisition and
  re-pin; or neither.

**R2-004 MED (S9 granularity). Decide per case, not per suite.**
- Evidence: `issues/closed/AFLDB-ISSUE-316.md:2365` records 2 passed / 6 failed "on every available database" and lists
  the needed state: 9,522 NULL-`match_id` rows, 207 staged sets, 12 durable legacy identities, the Brownlow snapshot.
  The suite pins 9,522 (`tests/integration/v2-brownlow-production-correction.test.ts:78`), 621 (`:108`), 8,901 (`:110`)
  and 207 (`:142`), and hard-codes the database name (`:23`, `:51`).
- These pins are historical parity. Synthetic rows that reproduce the counts would fake it: not permitted. Synthetic
  fixtures are legitimate only for a case whose assertions are mechanism-only.
- Amendment: S9's table has one row per test case (8 + 3 + 2) with: state needed, whether a clean tier S or tier P base
  supplies it (measured, read-only), and the disposition. Any case that runs from clean inputs runs; the rest are
  blocked by name. Do not relax the database-name guard to get there.

### G-c (P-2, S7)

**R2-005 MED (authority and disclosure). S7 reverses a recorded owner decision.**
- Evidence: `issues.md:56236` offered option (2) "an N7 approved-subtraction gate change"; the owner chose option 1;
  `issues.md:56241` records "Not changed (by decision): `tests/integration/gridley-corpus.test.ts` (N7)".
- Ruling: the 22 Dec request is later, names this failure, lists "obsolete test assumption" as an outcome and authorises
  a scoped fix from authoritative evidence and existing requirements. The requirement exists: `issues.md:56240` ("exactly
  these 118 findings over these 113 cells; any other ... is new"). Equality encodes that rule; it is stricter than the
  declined option 2, which only subtracted. Within authority.
- Amendment: the ISSUE-373 and ISSUE-118 addenda and the final report state in terms that decision 7's "N7 unchanged"
  clause is superseded under the 22 Dec authorisation, so the owner can object. ISSUE-118 and 373 are closed: dated
  addenda only, no reopening, no IssuesIndex row.

**R2-006 MED (missing specification). Equality is stronger only if specified this way.**
- Today N7 (`tests/integration/gridley-corpus.test.ts:832-834`) is red on every base, so a 119th finding changes
  nothing observable. Equality detects a new and a vanished finding. It is weaker in these cases unless excluded:
  1. **Key.** Board, cell, category, blocking criterion and, for `criterion disagreement`, the Gridley player id. The
     CSV carries these (`failing-cells-118.csv:1`). Five cells hold two findings that differ only by player
     (`ACCEPTED-RESIDUAL-118.md:16-18`); a key without the player hides a third player on those cells.
  2. **Count.** Assert 118 findings and 113 distinct cells as well as set equality, so duplicates cannot collapse.
  3. **Diagnostic mode.** `:832` drops `DATA_GAPS` categories when `AFLDB_GRIDLEY_DIAGNOSTIC=1`. Equality applies to
     the strict set in an acceptance run; a diagnostic run must not pass by comparing a reduced set to the full list.
  4. **No update path.** The test reads the tracked file and never writes or regenerates it. Pin its sha256
     (`ab7c94ab…39bb1`, the LF blob, `ACCEPTED-RESIDUAL-118.md:3`) and normalise CRLF before hashing, or Windows fails.
  5. **Untouched.** The 4 s slow-cell assertion (`:836`), the report, G-b (`:839-843`) and every `gridley-compat` pin
     (`tests/gridley-compat.test.ts:58-59`, `:79`, `:103`, `:154`, `:208`, `:227`) stay as they are.
  6. **Base.** Equality holds on tier P only (tier S gives 183, `issues.md:56233`). See R2-011 for which base the
     routine run uses.
- Acceptance: N7 passes on tier P; a unit-level case with one added, one removed and one player-swapped finding fails
  each time. If the re-derived set differs from the 118, stop, as the plan says.

### OD-5 (P-3, S5)

**R2-007 MED (safeguard design). Constrain the design; do not leave it to the worker.**
- Evidence: `assertRebuildTargetName` is an allowlist (`tools/db/rebuild-test.ts:768-794`); the rb family is admitted
  only inside an isolated run (`:788`, pattern `:304`). One test needs it (`tests/integration/settle-afl-api.test.ts:5615`,
  `setRebuildMarker`, rolled back). `PER_FILE_PREFIX_PATTERN` already admits the prefix `afldb_v2_rb_`
  (`packages/testing/src/per-file-db-policy.ts:31`), so the env variable could do this today; the round-1 rule forbids it.
- Hazards in the plan's sketch:
  1. The reaper and the sweep take the prefix from the environment (`per-file-db.ts:263`, `:386`). An rb-named copy
     under the default prefix is refused by `assertPerFileDroppable` and never dropped: a leak.
  2. Extending the sweep to `LIKE 'afldb_v2_rb_%'` (`:395`) puts the tier S template and the tier P database of the
     same cluster in the candidate list. The marker comment is copied from the base (`:193`) and cannot tell them
     apart; only the generated name shape protects them from `DROP DATABASE ... WITH (FORCE)` (`:401`).
- Binding constraints for any per-file opt-in:
  - C1. No change to `tools/db/rebuild-test.ts`, to `rebuild_afl_api_adjudications.ts`, or to how
    `AFLDB_TEST_PER_FILE_DB_PREFIX` is validated. The env variable is still never set.
  - C2. The opt-in is a code constant naming exactly one test path. It is not environment-driven.
  - C3. The name carries a literal token no operator database uses, for example
    `afldb_v2_rb_pf_<stamp>_<pid>_<nonce>_test`, with its own exact pattern, added beside the existing checks.
  - C4. **No pattern-driven drop ever matches an rb-family name.** The age-based sweep is not extended. Only the
    creating process and the ledger reaper may drop such a copy, each requiring the exact shape, `_test`, not the base
    and membership of the created set or ledger. A crashed run leaves a named leak that the sweep reports and never
    drops; the operator removes it by literal name.
  - C5. Every new refusal has a pure unit test in `tests/dsn-policy.test.ts`, including: an operator-style rb name is
    never droppable or sweepable; the base is never droppable; a pf-shaped name under the rb token from another process
    is refused outside the ledger.
  - C6. Stop and escalate if the worker needs anything beyond C1-C5.
- **Fallback, and the safest design of all:** no change to `packages/testing`. The supported workflow gains one
  scripted dedicated step that makes a named rb copy of the seeded base through `isolated-pg` and runs the OD-5 block
  on it in shared mode (round 1 did this by hand, 74/74). In the per-file pass the one test is a title-named declared
  prerequisite that names the step. This costs one reconciled skip that runs elsewhere and touches no safeguard. If
  C1-C5 cannot be met cleanly, take the fallback; it satisfies "resolve the dependency" and "preserve all safety checks".
- Acceptance: OD-5 74/74 in the supported workflow; the template and tier P fingerprints unchanged after the run; a
  killed run leaves the rb databases of the cluster intact; the focused review in S12 covers this diff by name.

### Phase B (P-4, S8)

**R2-008 MED (runner hazards). Legitimate, with these conditions.**
- Evidence: the guard requires the name `afldb_test` at the runner-declared endpoint, the three roles and one server
  (`tests/integration/settle-promotion-deadlock.test.ts:57-61`, `:1299`, `:1314`, `:1695-1732`). A private cluster
  meets it unchanged. Nothing in the guard identifies the shared database other than the endpoint the runner declares,
  so the runner is the safeguard.
- Failure scenario: the runner inherits a DSN, or declares a port where the shared `afldb_test` answers. The name guard
  passes and the test commits season-2078 rows and runs its deletes (`:1420-1517`) on the shared database.
- Conditions:
  1. The runner builds all three DSNs itself from a port it allocated. It never reads them from the environment or a
     `.env`; the workspace must hold no `.env` (the vitest scripts honour one).
  2. It refuses ports 5432 and 55432 and any port with a listener before it starts its own postmaster, and refuses an
     existing data directory.
  3. Before it sets `AFLDB_ISSUE265_ARMED_AT`, it proves on each of the three sessions that `data_directory` is its own
     workspace path and that the cluster carries its unique run tag. Any mismatch aborts before arming.
  4. `tools/v2/isolated-pg.ts` admits only `afldb_v2_*_test` names (`tools/db/rebuild-test.ts:291-293`), so this
     cluster is provisioned separately. Keep that script small, loopback-only, and under the S12 review by name.
  5. `afldb_test` is also an allowlisted rebuild target (`tools/db/rebuild-test.ts:261`). The runner invokes migrate and
     privileges only, never the rebuild, and unsets every database variable on exit.
  6. Stop the cluster and remove it by literal path; confirm the port is free.
  7. The record says plainly: this is a Linux private-cluster run on an unseeded migrated database, not the original
     Windows window run on the shared database. If the cases need seeded reference rows, report that as the remaining
     requirement instead of loading data ad hoc.
  8. Per-file mode is off for this run. Only the header comment of the test may change (the absent runner path).

### Sequencing, validation, records, cleanup

**R2-009 MED (parallelism). Five writers in one worktree, and a full run on a moving tree.**
- S3 asks for "a fresh Windows run at the branch head" while A, C, D and E are editing the same worktree. It will see
  half-applied edits and report failures that are nobody's. B's ownership ("Windows-only fixes outside the files of A,
  C, D, E") is unbounded.
- Amendment: S3 is split. The breakdown of the recorded 122 runs in parallel (read-only). The fresh Windows run happens
  on a quiescent tree at a named commit after S2, S4, S5 and S6 have returned. Workers run only their own focused files.
  Only the orchestrator runs Git. B proposes fixes as a list; the orchestrator assigns each file.
- `tests/workflow-preflight.test.ts` and `tools/dev/test-preflight-core.ts` are edited by S6 and again by R2-002. Do
  R2-002 first (S0b), then S6.

**R2-010 MED (S2 scope). The Node 26 failure sits on a resolution security boundary.**
- Evidence: the failing case (`tests/db-test-rebuild.test.ts:573-578`) drives `tools/v2/rehearsal-resolution-guard.mjs`
  through `tools/v2/rehearsal-package.mjs`. The neighbouring cases (`:579-599`) are the refusals.
- Amendment: root cause first. A fixture-side defect is fixed in the test. A defect in the guard itself is graded HIGH
  and comes back for a fix plan before any edit; "loads on Node 26" must not be reached by widening what the guard
  resolves. Before merging any change to those two files, confirm from the ISSUE-350 record that its retained runner
  workspaces are pinned checkouts that a merge to `main` cannot reach. No `engines` field with strict enforcement.

**R2-011 MED (S11 acceptance). Section 8 is not fully checkable as written.**
  1. **Totals.** Define the ledger so it adds up: collected = passed + failed + skipped; blocked is a named subset of
     skipped plus file-level refusals; unexecuted = files or suites never launched. Each blocked or unexecuted group
     names its issue.
  2. **Base.** State which base the routine seeded pass uses. With G-a, G-b and N7 needing tier P, either the whole
     pass runs on tier P or `gridley-corpus` is a dedicated step on it. Preflight must then match that choice.
  3. **Reproducibility.** Assert it: the S11 base is a second independent build, and its fingerprint is compared with
     S1's (any difference explained); the two per-file runs give identical per-test outcomes.
  4. **Preflight.** "READY on complete" is checked with the 014218 snapshot absent, and one more incomplete case is
     added: the withheld-input line present while the result stays READY.
  5. S12's focused review names the `packages/testing` diff, the Phase B runner and the N7 change. The records written
     in S13 are in the diff that is reviewed, or get a short second pass (round 1 F-001 was a records defect).

**R2-012 MED (S14 cleanup). "After retention checks" is not a check.**
- Failure scenarios: removing `D:\dev\afldb-issue-412` deletes an untracked `.codex/` or an ignored file found nowhere
  else; a recursive delete follows a `node_modules` junction into another checkout; this worktree's own `node_modules`
  resolves into the directory being removed; S3's source file `win-final2-nodb.json` is deleted with
  `D:\tmp\test-infra-20261221\` before it is in the repository.
- Amendment, in order, each recorded: (1) the evidence this round cites is committed and merged first; (2) list
  untracked and ignored files of the worktree; any `.codex/` content stops the removal of that worktree; (3) junctions
  are unlinked, never recursed, and no other worktree resolves into it; (4) no process has it as working directory;
  (5) PR #90 may be a squash merge, so prove the branch by tree or patch equivalence, not ancestry; (6) a staged
  014218 copy found there is a retained derivative: report it and ask before deleting that worktree (R2-001).

**R2-013 MED (work implied, not stated).**
  - ISSUE-412 has no written acceptance criteria (`issues.md:57495` says only why it stays open). Write the criteria
    of plan section 2 into the entry before claiming them met.
  - On resolution the runbook and its evidence folder (this file included) move to `issues/closed/` and links are
    re-checked (CLAUDE.md §5).
  - Each residual (Brownlow inputs; Phase B if not 11/11; the legacy archive if it stays external) gets its own issue,
    with ID taken by a targeted heading search, in `issues.md`, the Open Issues table and `IssuesIndex.md`.
  - Cleanup happens after the merge, so its record needs a second small records commit or goes in the final report.
  - `CHANGELOG.md` entries: the N7 change, the workflow and preflight change, any `packages/testing` change.

**R2-014 LOW (no work).** The plan says 218 fixture files; the records say 217 (F-BRO-1 doc :11). N7's title "has no
failing cells" will misdescribe it. S4 should confirm the synthetic cases really cover the importer before calling the
archive check optional.

## 3. What the repository does not contradict

P-3's reading of the allowlist, P-4's guard description, P-6's location and the line references in P-1 were each
confirmed at the cited lines. P-2's account of ISSUE-373 matches `issues.md:56230-56242`.

## 4. Closure ruling (plan section 2)

ISSUE-412 may be resolved with the Brownlow residual in its own issue when all of these hold: the criteria are written
first (R2-013); no suite, preflight entry or document points at the templates, `xfer/` or the close-20261108 snapshot;
the 11 integration and 2 DB-free tests are reported as blocked, with the count, never as passed; the new issue carries
the per-case table, the recipe and the three owner options of R2-003. §5's "if only part is fixed, keep it open" is
met because what remains is an owner decision on an input, not unfinished ISSUE-412 work. The same test applies to
Phase B and the legacy archive. Present the closure as a decision taken under the owner's section 9, stated in the
final report.

## 5. Items for the owner (final report, not a stop)

- The three Brownlow options of R2-003.
- That N7 now asserts equality, superseding decision 7's "N7 unchanged" clause (R2-005).
- Any staged 014218 copy found in a workspace or worktree this run would otherwise delete (R2-001, R2-012).

## 6. Self-check

Read from disk: the plan, the owner request, the five provenance records at the cited lines, both Brownlow suites'
relevant ranges, N7 and the `gridley-compat` pins, the ISSUE-373 entry, the accepted-residual files, the rebuild
allowlist, the marker functions, the per-file policy and the drop, reaper and sweep call sites, the Phase B gate and
guard, the Node 26 case, and the preflight inventory. Not verified, and marked as such above: that the base's database
comment equals the isolated marker; that `isolated-pg` refuses the name `afldb_test` (inferred from
`rebuild-test.ts:291-293`); how the ISSUE-350 runner relates to the rehearsal guard; the contents of any path outside
this worktree.
