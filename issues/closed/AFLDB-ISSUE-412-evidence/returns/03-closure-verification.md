# Return 03: afldb-closure, verification of claude/issue-412 at 5703e50d (ISSUE-412)

The orchestrator persisted this verbatim on receipt, before any further dispatch.

---

CLOSURE VERIFICATION for AFLDB-ISSUE-412 (worktree D:\dev\afldb-issue-412, branch claude/issue-412)

Baseline ref: faef8899 (origin/main) diffed to 5703e50d (records head). Code head d1a4eb7a. I re-read everything from disk and re-ran what I was authorised to run.

SUMMARY
- Checks 1, 3, 6 and 7: PASS (check 7 only partly, see below).
- Checks 2, 4 and 5: PASS with LOW or INFO notes.
- No finding is CRIT or HIGH. The only MED is F-001: the records say "fix merged", but nothing is merged yet.
- There is no weakened assertion, no undisclosed edit and no secret.
- Four things are unverified or unperformed. The caveats are listed under "Unverified or unperformed" below.

CHECK 1 – Edit reconciliation: PASS
- `git diff --name-only faef8899..5703e50d` gives 116 paths. 51 of them are under `issues/open/AFLDB-ISSUE-412-evidence/`, which the brief excludes.
- The other 65 equal the intended list exactly. There are no extras and none missing.
  - Docs and config: CHANGELOG.md, README.md, IssuesIndex.md, issues.md, docs/deployment.md, docs/testing.md (new), docs/v2/isolated-rebuild.md, issues/open/AFLDB-ISSUE-412.md (new) and package.json.
  - Tooling: tools/dev/preflight-core.ts, tools/dev/preflight.ts and tools/dev/test-preflight-core.ts (new), plus tests/source-snapshots.ts (new).
  - Tests: 36 `tests/*.test.ts` files and 16 `tests/integration/*.test.ts` files.
- `git diff --name-status` shows only four Added files (docs/testing.md, the runbook, tests/source-snapshots.ts, tools/dev/test-preflight-core.ts). Everything else is Modified.
- Nothing under `src/`, `packages/`, `src/db/migrations/` or `deploy/` changed (grep returned empty), so production behaviour is untouched.

CHECK 2 – No weakened coverage: PASS
- I read the full diff of all 52 test files plus workflow-preflight.
- Added skip, runIf, only, todo or catch lines are exactly the declared ones:
  - `prune-not-found.test.ts` has 4 `skipIf(process.platform !== 'linux'…)` tests (diff lines 840, 843, 846, 849). All four have `[requires Linux: …]` titles.
  - `b1a-successor-lib.test.ts` R1 is a `describe.skipIf(platform !== 'linux')` titled `R1 [requires Linux: POSIX directory modes]`.
  - The `b1a` P10 test has `{ timeout: win32 ? 300_000 : undefined }`.
  - The `external-grids-import` title now names `AFLDB_LEGACY_SQLITE` and its `skipIf` is unchanged.
  - The two `settle-afltables` describes have `{ shuffle: false }`.
- No assertion was deleted or loosened.
  - The only removed `expect` lines are the 11 `db-test-rebuild` sites, which changed `result.stderr` to `childOutput(result.stderr)` in the message argument only. The assertions are identical.
  - The `venue-records` early return became `expect(pair).toBeDefined()`, which is stricter.
- Added throws and expects:
  - `venue-records` throws "NEEDS_SEEDED_BASE" when its seed rows are missing.
  - `coach-reconciliation` and `v2-coleman-publication` have improved error messages.
  - `settle-afl-api` `afterAll` now has an unconditional `finally`. Its club_seasons delete is now keyed by `legacy_club_hist`, which is equivalent or more thorough.
- Converted skips now fail. This is shown by `final/summary-a4-bare-novenv-nosrc-final.txt` (Linux, no venv, no sources), which lists failures in draftguru-acquisition (11), draftguru-import (8), fitzroy-core-import (4), club-list-sources (5), current-season-import (3), reference-data (5), v2-brownlow-production-correction (2) and a `<file-level>` failure for coach-reconciliation naming psycopg.
  - I confirmed v2-brownlow's two failures myself on Windows, with the "Required git-ignored source snapshot is missing" message.
  - I checked by reading that the `draftguru-import` `itPy` wrapper's callbacks are all synchronous. There are no un-awaited async tests.
  - The a4 run is a Linux run and I did not execute it myself (§9).

CHECK 3 – Typecheck and lint: PASS
- `npx tsc --noEmit -p tsconfig.json` gave no output and exit 0.
- `npm run -s lint:gate` printed "338 error(s) in 43 file(s) now; the ratchet baseline allows 338 in 43. Lint gate: PASSED".

CHECK 4 – Focused DB-free tests on Windows (Node 26, no psycopg, no snapshots): PASS as expected
- Command: `npx vitest run tests/workflow-preflight.test.ts tests/prune-not-found.test.ts tests/b1a-successor-lib.test.ts tests/external-grids-import.test.ts tests/v2-brownlow-production-correction.test.ts tests/db-test-rebuild.test.ts`.
- Result: Test Files 2 failed | 4 passed (6). Tests 3 failed | 1338 passed | 42 skipped (1383). Duration 499 s. Exit 1.
- The three failures are exactly the expected ones:
  - `db-test-rebuild`: "loads the runner-style CommonJS TypeScript path with real type transformation", with `Cannot find module 'bound'` shown as `child|`-prefixed text. It is reported as a failed TEST, with no "Unhandled error" and no convert-source-map error (grepped: none).
  - `v2-brownlow-production-correction`: 2 failures with "Required git-ignored source snapshot is missing: …afl-api-2025-2026-10-20-014218" (from `requireSourceSnapshot`, tests/source-snapshots.ts:17).
- All 71 workflow-preflight tests passed.
- prune-not-found and b1a pass, with the declared Linux-only tests skipped.
  - In a separate verbose run, the four `[requires Linux: …]` prune tests showed as skipped.
  - Many other prune tests also skip on Windows. Those skips are not from this change and are not title-declared.
  - The external-grids archive test is skipped, and its title names `AFLDB_LEGACY_SQLITE`.
- I did not itemise the 42 skips per file, only the above.

CHECK 5 – Records consistency: PASS, with F-002 and F-003 (both LOW)
- `final.sha256`: run from inside `final/`, all 29 files report OK.
  - From the evidence root the paths fail only because the file is relative to `final/`.
  - `draftguru-annual-html-20260826-derived.sha256` lists gitignored `data/sources` paths, so I could not verify it (unverifiable here).
- Numbers match the summaries, with some exceptions noted under the LOW findings below:
  - DB-free after: `summary-final4-nodb` gives 220 files, 14,506 passed, 0 failed, 21 skipped (external-grids 1, fitzroy 1, special-records 19). It matches the runbook section 10, `docs/testing.md` section 6, the issues.md entry, the Open Issues row, the IssuesIndex row and the CHANGELOG.
  - Baseline section 3: cells a, b and c (14,339/86, 14,467/7, 14,482/0) match `summary-a`, `summary-b` and `summary-c`. The skipped 41, 31 and 23 are the 220-file DB-free figures (the summaries' 52, 42 and 34 minus the 11 `settle-promotion-deadlock` integration skips).
  - Integration: `final-seeded-pf` and `final-seeded-sh` both give 104 files, 3,772 passed, 4 failed, 90 skipped. The 90-row skip ledger sums to 90 and matches the per-file skip map.
  - `final3-changed-pf` gives 3 files, 173 passed, 1 failed (OD-5). `final-gridley-tierp` gives 1,212 passed, 1 failed. The 3 file-level refusals match the stated reasons.
  - `final/iso-rc.txt` agrees with the narrative: the Coleman 28/28 schema-only and OD-5 74/74 results match, and the per-file parallel run P gave 119 passed.
  - "Open 18" in IssuesIndex matches its list of 18 issue numbers. "10 unit tests" matches the 10 `it` blocks in the new describe. "eleven sites" matches the 11 `childOutput` replacements.
- Relative markdown links checked: docs/testing.md (0 links), the runbook (8), the issues.md entry (2), the IssuesIndex rows (1 each), README (1), docs/deployment.md (6) and docs/v2/isolated-rebuild.md (2). None are broken.

CHECK 6 – Secrets: PASS
- I scanned all 6,090 added lines of `git diff faef8899..5703e50d`, including the evidence folder.
- DSN, token and key patterns hit only the placeholders `u:pw@h` and `postgres://u:pw@h…`, `p%40ss`, and the path `superuser.pw` (a path, not a value). No real password, token, private IP or email address appears.

CHECK 7 – API surface: PASS on the export scan; the registry api-diff was NOT performed
- New exports exist only in `tests/source-snapshots.ts` (`requireSourceSnapshot`) and `tools/dev/test-preflight-core.ts` (EXPECTED_NODE_MAJOR, SourceSnapshot, REQUIRED_SOURCE_SNAPSHOTS, nodeVersionFinding, PythonProbe, pythonFinding, retiredPythonEnvFinding, snapshotFindings, platformFinding, testDsnProblems, TestBaseTier, SeedCounts, SEED_COUNTS_SQL, classifySeedTier, ExpectedBase, seedTierFinding).
- Existing exported types were widened, with no removals: `PreflightMode` gains `'test'`, and `PreflightOptions` gains `expectBase`.
- The worktree has no `.phaneslight/registry`, and the cli has no help or diff command I could run. I did not regenerate any baseline. The check is manual (grep of exports only).

FINDINGS
- F-001 MED – issues.md:111, issues.md:57495, IssuesIndex.md:52 and IssuesIndex.md:189 say "fix merged", "The fix is merged" and "fix merged". Branch `claude/issue-412` is the only branch containing 5703e50d, and origin/main is still faef8899. The wording is premature and should read "committed on branch" until the PR is merged (S13 is still pending).
- F-002 LOW – issues/open/AFLDB-ISSUE-412.md:287 against :289 (section 10 DB-free table).
  - The "Before, cell (a)" row (skipped 41) is a 220-file DB-free figure.
  - The "After, no venv/no sources" row (skipped 32) is the full-run figure from `summary-a4`, which includes 11 integration `settle-promotion-deadlock` skips (the DB-free equivalent is 21).
  - The two rows use different bases and are not like-for-like.
- F-003 LOW – issues/open/AFLDB-ISSUE-412.md:291. The Windows "After" figures (14,157 passed, 122 failed, 209 skipped, 0 runner errors) have no summary file in `final/`, and the full suite was out of my authorisation. I only independently reproduced the focused subset (check 4).
- F-004 LOW – psycopg-gated skip idioms remain in integration files (for example `admin-awards.test.ts:1358` `describe.runIf(canReplay)`, `admin-club-leadership` runIf blocks, `admin-draft.test.ts:1294`, `admin-fixtures` runIf blocks, `admin-brownlow.test.ts:546`, `awards-reload-links.test.ts:387`).
  - Without psycopg these skip silently. They are not in the S5 inventory.
  - docs/testing.md:192 says "Every skip has a declared reason", which is overstated for them.
  - Mitigation: `npm run test:preflight` FAILs when psycopg is missing.
  - Uncommitted working-tree edits that appear to address this are described next (F-005).
- F-005 INFO (drift note) – while I was verifying, uncommitted modifications appeared in 6 integration files: admin-awards, after-siren, awards-reload-links, data-editor, dob-enrichment-issues and draftguru-import.
  - They add an "AFLDB-ISSUE-412: the resolved Python imports psycopg" test (+49 lines).
  - The working tree was clean at the start of my run. I did not write them.
  - My verdict covers committed head 5703e50d only. tsc, lint and vitest were run before these edits appeared, so they are unverified by me. The orchestrator should confirm they are intended and commit them.
- F-006 INFO – `resolveTestPython` now consults the legacy `PYTHON` variable before the in-tree `.venv`. Previously the integration files and several tests used AFLDB_PYTHON, then `.venv`, then system. `AFLDB_TEST_PYTHON` is retired, as the CHANGELOG discloses. A host with `PYTHON` set would now bypass the venv.
- F-007 INFO – `v2-brownlow-production-correction` second test: the copy of the retained snapshot is narrowed from the whole `data/` to the fixture directory plus `data/reference`. Assertions are unchanged.
- F-008 INFO – the `db-test-rebuild` Node 26 `Cannot find module 'bound'` failure is the recorded LOW and was seen as expected.
- F-009 INFO – the exported-type widening of `PreflightMode` and `PreflightOptions`, and the `tools/dev/preflight.ts` import from `../../tests/python-interpreter` (tooling depending on tests).

FILES I WROTE
- No repository file was written or modified. `.phaneslight/registry/` was not touched.
- Scratch files (outside the repo) are in `C:\Users\stuar\AppData\Local\Temp\claude\s\783726690487\scratchpad\`: vitest.out, links.js, full.diff, added.txt and t.diff.

PROCESSES
- I started exactly one background process, the Windows vitest run for check 4. It finished (exit 0 from the wrapper) and its completion notification was received. Nothing is left running.
- I ran no git write command, no integration test, no SSH, no SQL and no DSN on any command line. I ran no pgrep, ps, pkill, wsl or lxc.

UNVERIFIED OR UNPERFORMED
- Phaneslight registry api-diff (check 7): unperformed, because no baseline exists in this worktree.
- All Linux and integration runs: I did not run them, so I rely on the sha256-verified summaries.
- Windows full-suite "After" numbers: unverified (F-003).
- DraftGuru derived sha256 file (48 files under gitignored `data/sources`): unverifiable here.
- The uncommitted edits from F-005: unverified.
