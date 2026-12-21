# AFLDB-ISSUE-412: test infrastructure and regression reliability (runbook and record)

Opened 21 Dec 2026 from the owner's request ([verbatim](AFLDB-ISSUE-412-evidence/plan/OWNER-REQUEST.md)). It follows on
from the ISSUE-388 P6 final validation worker (`ab7f5459`), whose suite results could not separate defects from environment.
It builds on ISSUE-363 (resolved 22 Nov) and does not reopen it or ISSUE-388.

- **Plan:** rev 1 at [plan/PLAN-rev1.md](AFLDB-ISSUE-412-evidence/plan/PLAN-rev1.md). The launch review returned
  PASS-WITH-MED (F-001..F-012 MED, F-013 LOW; [return](AFLDB-ISSUE-412-evidence/plan/01-reviewer-plan-review-rev1.md)).
  Rev 2 is rev 1 with every MED applied and the rulings D1-D4. The rows below are rev 2.
- **Rulings (reviewer, binding):**
  - D1: Windows-only failures get an explicit skip keyed on `process.platform`, with the reason in the title, only after a
    portability attempt fails.
  - D2: `AFLDB_TEST_PYTHON` is retired with no alias.
  - D3: the seed-tier check lives in the preflight only.
  - D4: schema-only stays a declared base for the suites designed for it, never the general one.
- **Investigation preserved:** [worker-ab7f5459/](AFLDB-ISSUE-412-evidence/worker-ab7f5459/) holds the verbatim final
  report, the summaries and helpers, short log extracts with line numbers, and `RAW-LOGS.sha256` for all 17 raw logs. Raw
  logs larger than 100 KB are not committed. They stay in `D:\tmp\test-infra-20261221\worker-logs\` until the owner
  disposes of them.

## 1. Rev 2 steps (all executed under the owner's section 2 authorisation)

| Id | Step | Verification |
|---|---|---|
| S0 | Plan review | PASS-WITH-MED |
| S1 | Records; worktree `D:\dev\afldb-issue-412` on `claude/issue-412` from `faef8899` | records committed |
| S2 | Fresh host workspace `/mnt/ssd/afldb-i412-tests-20261221T0647Z` and its own cluster (port 55712). `npm ci`. In-tree `.venv` from the hashed requirements. Read-only `cp -a` of the sources from the rem3 copies, hashed into `staged-sources.sha256` (975 files) | `git status --porcelain` empty after staging and after `.venv` |
| S3 | Linux baseline at `faef8899`, DB-free: (a) no venv, no sources; (b) venv only; (c) venv plus sources. Compare failing-test id sets with the worker's `b5974982` set (F-009) | section 3 |
| S4 | Converge every Python-backed suite on `resolveTestPython`. Retire `AFLDB_TEST_PYTHON`. Venv bootstrap documented. Preflight probes psycopg in the resolved interpreter (F-006) | section 4 |
| S5 | Missing-source suites fail explicitly, never skip or return. Inventory the remaining skip idioms (F-007) | section 5 |
| S6 | Windows/Linux: reproduce, find root causes, declare per D1 (F-011) | section 6 |
| S7 | Seeded base: tier S rebuild at the branch head inside `isolated-pg run`, then the DraftGuru bridge child imported into a copy, then `ANALYZE` (F-003, F-004). Never run vitest against the rb-named template. Runs use fresh non-rb copies, the per-file admin variables and `AFLDB_DRAFTGURU_BRIDGE`; `AFLDB_TEST_PER_FILE_DB_PREFIX` is never set (F-002). Template fingerprint taken before and after. Suite-to-base matrix (F-001). Rebuild failure branch (F-010) | section 7 |
| S8 | Isolation: settle-afltables and venue-records run alone, forward, reverse and shuffled, in shared and per-file modes, on schema-only and seeded copies. One parallel per-file run (F-011) | section 8 |
| S9 | `npm run test:preflight` (`preflight --mode test`) with unit tests; `test:unit` and `test:integration` scripts; the integration list includes DB-backed blocks outside `tests/integration` (F-008) | section 9 |
| S10 | Final validation; before/after table with skip ledger | section 10 |
| S11 | `docs/testing.md`; fix the stale sections 3 and 5 of `docs/v2/isolated-rebuild.md` (F-012); README; CHANGELOG | links resolve |
| S12 | Cleanup | section 11 |
| S13 | Closure and independent review; commit, push, PR, merge; no deployment | section 12 |

**Safety rules:**
- No DSN in argv: SQL goes through a node script that reads the environment inside `isolated-pg run`.
- Never execute the run-3/run-4 host scripts.
- Never `pgrep -af`, `ps aux`, `pkill -f`, `set -x`, `lxc` or `wsl`.
- Never touch production, the DEV app or database, a shared `afldb_test`, ISSUE-350's workspaces and evidence,
  RB-1 (read-only) or the rem3 copies (read-only).

## 2. Results

Summary in section 10 (before/after, skip ledger, blockers). Sections 3 to 9 hold each step's evidence.

## 3. Baseline at `faef8899` (S3, Linux)

Environment: streamanator, Node v22.23.2, Python 3.12.3. Runs used the full `vitest run` with no DSN set. The counts below
are for the 220 DB-free files. Each cell also has 101 integration files, which fail at load with "AFLDB_TEST_DATABASE_URL
must be set" (99) or "DATABASE_URL is not set" (2), so none of their tests ran.

| Cell | Passed | Failed | Skipped | File-level errors |
|---|---|---|---|---|
| (a) no `.venv`, no sources | 14,339 | 86 | 41 | 1 (`coach-reconciliation`, psycopg import) |
| (b) `.venv` only | 14,467 | 7 | 31 | 0 |
| (c) `.venv` and sources | 14,482 | 0 | 23 | 0 |

- **F-009, ruled out:** the worker's run at `b5974982` and cell (a) have **identical failing-id sets**: 188 `FAIL`
  ids each (86 tests plus 102 file-level), with none present in only one run. The extra 114 passes at `faef8899` are
  tests added by PRs #79-#89.
- **Cell (a), all 86 failures are environment:**
  - psycopg is missing (system `python3` was used): after-siren-normalisation 30, brownlow-season-artefact 15,
    father-son-reconciliation 11, sibling-reconciliation 12, height-reconciliation 10, reference-data 2.
  - Sources are missing: draftguru-acquisition 2, fitzroy-core-import 4.
- **Cell (b), all 7 failures are missing sources:** fitzRoy full-history 4, DraftGuru 3. The cell also had 8 silent skips
  for the same reason.
- **Cell (c):** 0 failures. **But one test passed vacuously.** "Stage B1 real-source person fixtures are faithful
  excerpts" returned early because `person-html-20260826/raw/persons` was absent from the rem3 copy (see section 5).

## 4. Python (S4)

- **Five resolution idioms, about 60 sites, now one:**
  - `AFLDB_PYTHON ?? .venv ?? system`
  - `PYTHON ?? system`
  - `AFLDB_PYTHON ?? system`
  - `AFLDB_TEST_PYTHON`
  - `resolveTestPython`

  Every Python-backed test (38 files) now calls `tests/python-interpreter.ts` `resolveTestPython`. Its order is
  `AFLDB_PYTHON`, then `PYTHON`, then `<root>/.venv`, then the system interpreter. `tests/db-test-rebuild.test.ts` is left
  as it is: its save/restore of those variables is the behaviour under test.
- **`AFLDB_TEST_PYTHON` is retired (D2).** `v2-coleman-publication` now uses `resolveTestPython`, and its "absence
  fails" messages name the resolution order. The preflight fails if `AFLDB_TEST_PYTHON` is set alone.
- **Declaration and bootstrap:** the existing hashed `tools/rebuild/python-runtime.requirements.txt` (psycopg 3.3.4),
  installed into an in-tree `.venv` with `--require-hashes` (`docs/testing.md` section 2). No global package was touched.
- **Verified on Linux** with no Python variable set (the `.venv` was found automatically). All seven named suites pass:
  after-siren-normalisation, brownlow-season-artefact, father-son-reconciliation, sibling-reconciliation,
  height-reconciliation, reference-data and coach-reconciliation. So does `v2-coleman-publication` on its schema-only
  base (section 7).
- **Skips converted to failures:** the remaining "skip when Python or psycopg is absent" gates in `club-list-sources`,
  `current-season-import`, `draftguru-import` and `reference-data`. Each file now also has one explicit
  interpreter/psycopg test whose message names the remedy.
- **Windows:** the pinned wheels are Linux cp312 only, so Windows needs an `AFLDB_PYTHON` of the operator's own. The
  preflight says so.

## 5. Source snapshots (S5)

- **What the two named suites are:** snapshot-contract tests that pin the counts and bytes of the accepted real
  snapshots. Synthetic data would test something else. Their logic already has synthetic coverage in the same files. They
  are kept.
- **Absence now fails, naming the path and the staging section, through `tests/source-snapshots.ts`:**
  - `fitzroy-core-import`: 8 `describe.skipIf(!canSpawn)`, 4 `it.skipIf(!canSpawn)` and 10 `it.runIf(canSpawn)`
    became plain tests. There are now three snapshot requirements and one explicit interpreter test.
  - `draftguru-acquisition`:
    - the `itPy`, `itCsvCorpus` and `itPyDriver` skips;
    - five `if (!existsSync(...)) return` early returns;
    - two `if (!counts) return`.
- **Same class elsewhere, also converted:**
  - `draftguru-import`: the snapshot skip `itPy`.
  - `coach-reconciliation`: the raw-bundle skip.
- **Also converted, found in the final skip ledger:**
  - `v2-brownlow-production-correction`: its two stage-B0 tests skipped unless `AFLDB_B0_RETAINED_ROOT` was set.
    They now read the snapshot `data/sources/afl_api/fixtures/afl-api-2025-2026-10-20-014218` from the checkout (or
    from that root) and fail when it is absent. The snapshot was staged read-only from
    `/mnt/ssd/afldb-close-20261108T061620Z`; the test itself checks the manifest pin and every file hash, and passed.
  - `external-grids-import`: the archive test reads the legacy `sports_data_lab` SQLite database, which is outside
    the repository. It is a declared optional input: the skip now names `AFLDB_LEGACY_SQLITE` in its title.
- **Inventory:** `REQUIRED_SOURCE_SNAPSHOTS` in `tools/dev/test-preflight-core.ts` (six snapshots), with provenance in
  `docs/testing.md` section 3.
- **Provenance found:**
  - The rem3 `person-html-20260826` copy is incomplete: it holds `sample.json` and `input/` only.
  - The complete 247-file snapshot is in `/mnt/ssd/afldb-close-20261108T061620Z` (also
    `/mnt/ssd/afldb-verify-20261108T002136Z`).
  - Both copies equal every pin in `issues/open/AFLDB-ISSUE-316-dp-proposal-20261025/validation/fixture-inputs.json`
    (247/247).
  - It was staged from there, read-only.
- **DraftGuru `annual-html-20260826` derived files:** `parsed/` and `http/` are not pinned by a manifest. Their sha256
  values are recorded in [draftguru-annual-html-20260826-derived.sha256](AFLDB-ISSUE-412-evidence/draftguru-annual-html-20260826-derived.sha256)
  (48 files).

## 6. Windows and Linux (S6, Node v26.13.1 on the workstation)

- **`prune-not-found`, 4 tests, Linux only (D1):**
  - Two use POSIX symlinks (`symlink EPERM`).
  - Two use chmod read-denial (on NTFS, chmod 0 leaves the file readable, so the step expected to fail does not).
  - The script itself is Linux-only.
  - These are now `skipIf(process.platform !== 'linux')`, with `[requires Linux: …]` in the title.
- **`b1a-successor-lib`:**
  - The R1 block (3 tests) is Linux only: `r1-state.sh:29` runs `mkdir -p -m 700`, which Git Bash on NTFS refuses
    ("cannot change permissions"), so the block STOPs before its probe. The first Windows run showed one case failing;
    a second showed a different one, because a case passed only when an earlier case had left the directory behind. The
    whole `describe` is declared as above.
  - P10 historical scenarios is **not** a defect: it took 112 s under Git Bash (measured in the final Windows run)
    against the 30 s budget, and passed with a longer one. It now gets 300 s on win32 only. Its assertions are unchanged.
  - Both pass on Linux under Node 22 and Node 26.
- **The convert-source-map "unhandled error", root cause found.**
  - The masked test is `tests/db-test-rebuild.test.ts`, "loads the runner-style CommonJS TypeScript path with real type
    transformation". It fails on Node 26 with `Cannot find module 'bound'`.
  - Its assertion message was the child's raw stderr, a Node stack through `node_modules/tsx/dist/register-*.cjs`.
  - Vitest parsed that message as the error's own stack and read the tsx bundle for a source map.
    `convert-source-map` then threw on a literal inline-map template inside the bundle ("Unexpected token").
  - The result: a real failure was reported as 0 failed tests plus 1 "unhandled error".
  - **Fix:** the eleven `expect(x.status, x.stderr)` sites in that describe now quote the child's stderr line by line
    (`childOutput`), so the failure is reported as a failed test.
  - **The underlying failure is a Node-major difference, not a platform one.** The test passes on Linux Node 22 and fails
    on Linux Node 26.13.1 (downloaded into the workspace, checksum verified). The rehearsal tool is bound to Node 22 on
    streamanator (ISSUE-320). The preflight warns on any Node major other than 22.
  - Recorded here as a known limitation (LOW). No production code changed.

## 7. Seeded integration base (S7)

- **Tier S rebuild at `faef8899`** in `isolated-pg run` on the workspace's own cluster (port 55712), into
  `afldb_v2_rb_i412_test`:
  - rc 0, 574 s, 30 stages, `AFLDB-FINAL-VALIDATION PASSED: 91 checks`, ledger 119;
  - no DSN in its output;
  - 97 tables (clubs 24, players 13,365, matches 17,056, seasons 131, draft_picks 6,810);
  - template content fingerprint `08d7b41ae3113f35b5b07456de15be65839a74d73e4cdcec06ca59417b6bd685`, taken before any copy.
- **Bridge (F-003, F-004):**
  - The child was exported read-only from the template against parent `-v3` (rc 0).
  - It was imported into the copy `afldb_v2_i412base_test` (rc 0; 5,057 persons, 6,810 picks, 3,559 bridge
    authorities, 1,493 unmatched), followed by `ANALYZE` (rc 0).
  - `git status --porcelain` was empty afterwards.
  - Vitest never ran against the rb template or the bridged base. Every run used a fresh `create-db --template` copy.
- **The schema-only base** is `create-db` plus `db:migrate:test` plus `db:privileges:test`.
- **Suite-to-base matrix (F-001):**

| Suites | Base | Result |
|---|---|---|
| The integration suite as a whole (104 files, per-file mode) | seeded, bridged | section 10 |
| `v2-coleman-publication` (28) | schema-only (its file refuses any Coleman 2001 row it did not create) | 28/28 |
| `settle-afl-api` OD-5 block (74) | an `afldb_v2_rb_*_test` copy of the seeded base, shared mode | 74/74 |
| `isolated-populated-lifecycle` (17), destructive | a fresh migrated rb copy plus `load_reference_data.py` (ISSUE-316 L7 recipe) | 17/17 |
| `db-promotion-receipts` (7) | the ISSUE-322 recipe (`afldb_v2_i322_base_test` plus its three template copies) | 7/7 |
| `import-role-match-lock` (1) | an rb copy of the seeded base, with its own import DSN set inside the child | 1/1 |
| `gridley-corpus` (1,213) | a copy of the tier P overlay (`tools/v2/rebuild-tier-p.ts`, rc 0) | 1,212/1,213; the one failure is G-c (known, ISSUE-118) |
| `v2-brownlow-production-correction`, `v2-brownlow-eligibility-2025-rehearsal` | clones of the retained 2025 Brownlow template | **not run: owner decision** (section 10, remaining blockers) |
| `settle-promotion-deadlock` Phase B (11) | the dedicated Windows `afldb_test` window runner | **blocked**: not a disposable database |
| `brownlow-pending-populated` (4) | a fresh copy of the seeded C2 base with `AFLDB_POPULATED_REHEARSAL_STATE=1` | 4/4; the copy's fingerprint afterwards equals the base (`ccb12288…`) (review F-104) |

- **The first two lifecycle attempts were refused correctly:**
  - On the seeded base: "the target must be a fresh migrated database".
  - On a migrated rb copy without reference data: "sources 'afl_api' … 'afltables' must both exist".
  - Both refusals are the suite's own guards, so neither was a defect. The third attempt, with the documented recipe,
    passed.
- **F-010 (rebuild failure branch):** not needed, because the rebuild passed first time.

## 8. Isolation (S8)

The worker saw `settle-afltables` skip 68 tests at one revision and pass them at the other, and one `venue-records`
test fail and then pass. Both ran on a schema-only database. Every run below used its own fresh copy
([final/iso-rc.txt](AFLDB-ISSUE-412-evidence/final/iso-rc.txt)).

| Run | Result |
|---|---|
| Schema-only, each alone | `settle-afltables` 85 skipped, with a clear `beforeAll` refusal ("fewer than two clubs with a legacy_club_hist"); `venue-records` 10 failed / 5 passed |
| Seeded, each alone | 85/85 and 15/15 |
| Seeded pair: default order, file shuffle (seeds 101 and 202), per-file | 100/100 each |
| Seeded pair, full shuffle (seed 303) | **28 failed** (see below) |
| Seeded pair after the fix, full shuffle (seeds 303 and 404) | 100/100 each |
| Seeded, per-file, files in parallel (`--fileParallelism --maxWorkers=4`): the pair plus `club-coach-records` and `match-admin-create` | 119/119 |

- **Root cause 1, a fixture leak (fixed).** `tests/integration/settle-afl-api.test.ts` commits two namespaced
  fixture clubs (`HOME_HIST` and `AWAY_HIST`) in `beforeAll`, before its precondition checks.
  - On a schema-only base the check "sources 'afl_api' and 'afltables' must both exist" throws.
  - `afterAll` then threw inside `cleanup()` (`matchKeyFor() was called before beforeAll() resolved…`), before
    reaching its club deletes.
  - So the two clubs stayed committed. Every later file in a shared run then saw two clubs with a legacy_club_hist,
    and `settle-afltables` ran instead of refusing.
  - Reproduced on a fresh schema-only copy: before 0 clubs; after `settle-afl-api` alone, 2 clubs (hist 2); then
    `settle-afltables` plus `venue-records` gave 9 failed / 74 passed / 17 skipped.
  - The worker's base and head runs differ in exactly this way: in the head run the seven `settle-afl-api*` files came
    before `settle-afltables`.
  - A walk over the other 23 files that ran before it in the worker's head run left 0 clubs after each
    ([final/iso-E-walk.txt](AFLDB-ISSUE-412-evidence/final/iso-E-walk.txt)).
  - **Fix:** the restoring steps of `afterAll` run inside `try`. A `finally` removes the two clubs, their
    `club_seasons` and their organisations by the suite's own keys, then closes the connection. The snapshot-identity
    assertion is unchanged.
  - After the fix, the same reproduction leaves 0 clubs, and the victims refuse cleanly: `settle-afltables` 85 skipped
    with its message; `venue-records` 10 failed, all with clear messages.
  - On its designed rb seeded copy the file still passes 74/74.
- **Root cause 2, ordered scenarios (fixed).** Two `describe` blocks in `settle-afltables` are ordered scenarios: a
  later test reads the state an earlier one committed (AFLDB-ISSUE-099 "the transaction against PostgreSQL" and
  ISSUE-122 S5 "the canonical applier").
  - Vitest's full shuffle (`--sequence.shuffle`) reorders tests inside a block and broke them (28 failures). File
    order alone never did.
  - **Fix:** both blocks declare `{ shuffle: false }`, with a comment explaining why. That is Vitest's per-suite
    option, honoured by the runner (`options.shuffle ?? suite.shuffle`).
  - Assertions are unchanged.
- **Root cause 3, a vacuous test (fixed).** In `venue-records`, the identity-pair test returned early
  (`if (!pair) return;`) when no pair was found. That is why it "passed" on one schema-only run.
  - It now asserts that the pair exists, with a message naming the seeded base.
  - The venue helpers throw one clear "needs the seeded integration base" error instead of a `TypeError`.
  - On the seeded base, all three identity pairs are present (North Melbourne/Kangaroos, Sydney/South Melbourne,
    Western Bulldogs/Footscray).
- **Per-file mode:** a file whose tests are all skipped never runs its `afterAll`. The global teardown reaps such
  databases and says so (`per-file databases: reaped …`). That is by design (`packages/testing/src/per-file-global-setup.ts`
  header). After every per-file run, 0 `afldb_v2_pf_*` databases remained.
- **Residue audit (per-file, seeded):** the only nonzero net residue is `import_batches` rows, from
  `draftguru-import` (29) and `first-kick-goal-reload-links` (27). These are append-only import audit rows, and no
  suite asserts on a global count of them. Recorded, LOW.

## 9. Test preflight and scripts (S9)

- **`npm run test:preflight`** (`tsx tools/dev/preflight.ts --mode test [--expect-base seeded|schema-only|any]`) prints
  READY/BLOCKED. It checks:
  - the Node major (22 expected; 26 warns);
  - the platform (Linux is authoritative);
  - the resolved Python and psycopg;
  - a lone `AFLDB_TEST_PYTHON`;
  - the six required source snapshots;
  - a `*_test` DSN (refused before connecting if not `_test` or if `afldb_dev`/`afldb_prod`);
  - the live `current_database()` and the seed tier, in a read-only session (D3);
  - the package scripts.
- **Logic** lives in `tools/dev/test-preflight-core.ts`, covered by 10 tests in `tests/workflow-preflight.test.ts`.
- **Scripts:**
  - `test:unit` = `vitest run --exclude "tests/integration/**"`.
  - `test:integration` = `tests/integration/` plus the two DB-backed files outside it (F-008).
  - `npm test` is unchanged.

## 10. Final validation (S10)

The branch head is `d1a4eb7a (code; later commits are records only)`; the run summaries, return codes, fingerprints, residue audits and preflight
outputs are in [final/](AFLDB-ISSUE-412-evidence/final/) (`final.sha256`); raw logs stayed on the host and were deleted
with the workspace (section 11). Linux: streamanator, Node v22.23.2, Python 3.12.3 with psycopg 3.3.4. No DSN was ever
on a command line.

**DB-free (`vitest run --exclude "tests/integration/**"`, 220 files):**

| Run | Passed | Failed | Skipped | Runner errors | Note |
|---|---|---|---|---|---|
| Before: worker, Linux, `b5974982` (full run, no DB) | 14,225 | 86 | 52 | 0 | 110 files failed: 101 integration files at load, 9 environment |
| Before: `faef8899`, cell (a), no `.venv`, no sources | 14,339 | 86 | 41 | 1 file-level | the same failing-id set as the worker |
| **After: `d1a4eb7a`, `.venv` and the six snapshots staged** | **14,506** | **0** | **21** | **0** | every skip declared (below) |
| After: `d1a4eb7a`, no `.venv`, no sources | 14,346 | 121 | 21 | 1 file-level | every failure names its prerequisite (below). Counted like cell (a): the full run's 32 skips include 11 in an integration file |
| Before: worker, Windows, `b5974982` | 14,037 | 92 | 233 | 1 unhandled error | |
| After: Windows (Node 26, no psycopg, no snapshots), `d1a4eb7a` | 14,157 | 122 | 209 | 0 (1 file-level: `coach-reconciliation`, naming psycopg) | Windows is not authoritative; all failures are the missing interpreter or snapshots, plus the Node 26 one ([summary](AFLDB-ISSUE-412-evidence/final/summary-windows-final2-nodb.txt)) |

**The DB-free skip ledger after the fix (21):**
- 20 are DB-backed blocks in two files outside `tests/integration/`. Each skip title says so:
  - `special-records-replay-parity`, 19 tests;
  - the `fitzroy-core-import` alias reference, 1 test.
  - Both run in the integration run: see below.
- 1 is `external-grids-import`'s legacy archive test, which needs `AFLDB_LEGACY_SQLITE`. The archive is outside the
  repository and is named in the title.

**Without `.venv` and sources, the failures are prerequisites, and each says so:**
- `Required git-ignored source snapshot is missing: <path>`.
- `<python> cannot import psycopg; see docs/testing.md section 2`. Every Python-backed suite has one such test, and
  `coach-reconciliation` names the remedy in its file-level error.
- `AFLDB_TEST_DATABASE_URL must be set` (99 integration files) or `DATABASE_URL is not set` (2).

**Test preflight on Linux** (`isolated-pg run <db> -- … preflight.ts --mode test`): on the seeded copy with
`--expect-base seeded`, READY (0 blockers; Node 22, Linux, `.venv` psycopg, six snapshots, migration parity 119/119,
tier seeded). On a schema-only copy with `--expect-base seeded`, BLOCKED ("schema-only (expected seeded)"). With
`--expect-base schema-only`, READY. No DSN in any output.

**Integration:**

| Run | Base | Files | Passed | Failed | Skipped | File-level |
|---|---|---|---|---|---|---|
| Before: worker, `b5974982`, shared | schema-only | 102 | 2,151 | 473 | 1,099 | 76 files failing (69 in setup) |
| **After: per-file, `f1b2bd2e`** | seeded and bridged | 104 | **3,772** | **4** | **90** | 3 (below) |
| After: shared mode, the same files | seeded and bridged | 104 | 3,772 | 4 | 90 | 3 (identical) |
| After: the three files changed since, per-file, `77ad6951` | seeded and bridged | 3 | 173 | 1 (OD-5, as above) | 0 | 0 |
| After: suites on their own bases | section 7 | 7 | Coleman 28, OD-5 74, lifecycle 17, receipts 7, lock 1, Brownlow pending 4, Gridley 1,212 | Gridley G-c 1 | 0 | 0 |

- **The four failures, all explained, none a regression:**
  - `gridley-corpus` 3 on the base: G-a and G-b need tier P, and pass there. G-c fails on every base (known,
    ISSUE-118).
  - `settle-afl-api` OD-5, 1: the block needs an `afldb_v2_rb_*_test` name, and passes 74/74 on one.
- **The three file-level refusals, all by design:**
  - `v2-coleman-publication` refuses a base that already holds Coleman 2001 rows. It passes 28/28 on schema-only (D4).
  - The two dedicated Brownlow suites await an owner decision (see below).
- **The integration skip ledger (90):**

  | Tests | File | Reason |
  |---|---|---|
  | 28 | Coleman | refusal on the seeded base; ran on its own base |
  | 17 | lifecycle | opt-in, destructive; ran on its own base |
  | 7 | receipts | needs its ISSUE-322 base; ran there |
  | 1 | match lock | needs its own import DSN; ran |
  | 11 | `settle-promotion-deadlock` | Phase B, Windows window runner; **blocked** |
  | 4 | `brownlow-pending-populated` | opt-in flag; ran 4/4 on its own copy |
  | 8 + 3 | the two Brownlow suites | **owner decision** (below) |
  | 7 | `release-gates` | `it.skip`, pre-existing: ISSUE-108 is waiting on Stage B3 |
  | 1 each | the two Gridley oracles | opt-in reports |
  | 1 | `special-records-lifecycle` | the complement case, which runs only without the restricted importer |
  | 1 | `data-editor` (5) D-257-9 | a runtime skip with a logged reason: no collision-free continuity rule in the seeded base |

- **Shared versus per-file:** shared mode left content changes in seven tables. Examples:
  - `import_batches` +56;
  - one `auth_users` row, the fixture admin of `special-records-replay-parity`, which upserts it and never deletes it;
  - content-only changes in `club_seasons`, `seasons`, `draft_picks`, `data_issues` and `player_achievements`.

  Per-file mode is the recommended mode (`docs/testing.md`). Recorded, LOW.
- **Template and base after every run:** the template is `08d7b41a…` and the bridged base is `ccb12288…`, both
  unchanged.

**Genuine regressions found: none.** Every change from before to after is either an environment prerequisite now
provided, or one of the test defects fixed in sections 4 to 8.

**Remaining blockers (exact missing inputs):**
- `tests/integration/v2-brownlow-production-correction.test.ts` (8) and
  `tests/integration/v2-brownlow-eligibility-2025-rehearsal.test.ts` (3) need clones of the retained 2025 Brownlow
  template.
  - **The inputs are present.** `/home/arm/afldb-v2-brownlowverify-20261028/xfer/` holds
    `afldb_v2_rb_brownlow2025_test.dump`, `fixture-root.tar` and `acquisition-014218.tar`. Its `SHA256SUMS` verified OK,
    read-only, on 21 Dec, and the values equal the 1 Nov pins (`docs/v2/gap006-release-readiness-2026-11-01.md`).
  - **Provenance:** exported on 28 Oct from a copy of the WSL store `AFLDB-V2-Rehearsal-20261020`
    (`docs/v2/linux-verification-2026-10-28.md` section 10). It is documented as non-production. ISSUE-331 has since
    quarantined and unregistered that store.
  - **Earlier use:** the clones were restored from these files under specific owner authority on 28 Oct, 1 Nov and
    14 Nov (8/8 and 3/3).
  - **Why not run here:** this run's brief excluded them because they derive from the ISSUE-331 store.
  - **The gate is an owner decision:** authorise their use for disposable test clones (the documented recipe, on a
    fresh isolated cluster), or not.
  - Review F-103 corrected the earlier wording ("no buildable base").
- `tests/integration/settle-promotion-deadlock.test.ts` Phase B (11): the dedicated Windows `afldb_test` window
  runner, which is not a disposable database.
- `tests/external-grids-import.test.ts` (1): `AFLDB_LEGACY_SQLITE` (`D:/dev/sports_data_lab/data/afl/afl.db`, absent
  on the workstation).

**Remaining infrastructure defects:**
- LOW: Node 26 only, `db-test-rebuild` "runner-style CommonJS" (`Cannot find module 'bound'`).
- LOW: shared-mode content drift (above).
- LOW: `import_batches` residue.

## 11. Closure and independent review (S13)

The returns are kept verbatim in [returns/](AFLDB-ISSUE-412-evidence/returns/).

**`afldb-closure`, at `5703e50d`: PASS. No CRIT or HIGH.**
- **Re-derived:**
  - The edit list: 65 files, exactly the intended ones, and nothing under `src/`, `packages/`, `deploy/` or the migrations.
  - No weakened assertion and no undeclared skip.
  - `tsc` and `lint:gate` (338/43).
  - The focused Windows run: only the 3 expected failures, and no unhandled error.
  - The records against the `final/` summaries.
  - A secret scan of the 6,090 added lines.
- **MED F-001, applied:** the records said "fix merged" before the merge. They now name the PR.
- **LOW F-002, applied:** the no-venv "after" row now counts skips like cell (a).
- **LOW F-003, applied:** the Windows summary is now in `final/`.
- **LOW F-004:** the same finding as review F-102, applied.
- **INFO F-005:** the six integration files edited during the check were this orchestrator's F-102 edits. They are disclosed and committed.

**`afldb-reviewer`, independent review of the test infrastructure and DB safety controls: PASS-WITH-MED. No CRIT or HIGH.**
- **Confirmed:**
  - The preflight refuses before connecting and reads in a read-only session.
  - No DSN is printed.
  - `--mode test` cannot inherit deploy defaults.
  - The `settle-afl-api` deletes reach only its own namespaced fixtures.
  - `{ shuffle: false }` is the right Vitest mechanism.
  - No coverage was weakened.
  - Keeping ISSUE-412 open is correct under §5.
- **All six MED findings were applied:**
  - **F-101:** `classifySeedTier` now calls a database schema-only only when every count is zero. Anything else is partial, so a schema-only base holding the leaked ISSUE-228 clubs is no longer READY. Two cases were added to `tests/workflow-preflight.test.ts` (71/71).
  - **F-102:** ten integration files gate Python blocks on psycopg: `admin-awards`, `admin-brownlow`, `admin-club-leadership`, `admin-draft`, `admin-fixtures`, `after-siren`, `awards-reload-links`, `data-editor`, `dob-enrichment-issues` and `draftguru-import`. Each now has one named prerequisite test, so its absence fails instead of only skipping. `draftguru-import` also requires its Stage A snapshot. On Linux the ten files gave 485 passed, 0 failed, 1 skipped (the data-dependent D-257-9 case, as before), per-file on a seeded copy at `097d4df0` ([summary](AFLDB-ISSUE-412-evidence/final/summary-final5-review-pf.txt)).
  - **F-103:** the Brownlow blocker was restated: the inputs are present and hash-verified, and their provenance and the owner gate are given (section 10).
  - **F-104:** `brownlow-pending-populated` ran 4/4 on a fresh copy of the seeded base. The copy's fingerprint afterwards equals the base. It is no longer listed as blocked.
  - **F-105:** `docs/testing.md` now says that `test:unit` and `test:integration` honour `.env`.
  - **F-106:** the ANALYZE step is now an exact command that reads the DSN from the environment inside `isolated-pg run`.
- **LOW, left as recorded (no work):**
  - F-107: an error from the `finally` deletes could mask the original teardown error.
  - F-108: preflight edge cases (no host or port refusal, an unreachable dev/prod check, an uncaught `decodeURIComponent`, no warning on an `rb` name).
  - F-110: `smallVenueId` reuses the "no matches with a venue" message.
  - `docs/v2/local-release-review.md:284` is a dated historical record and is left unchanged.
  - The cleanup commands in `docs/testing.md` now use `${W:?}` (F-109).

**Linux preflight with the new rule:** on the seeded copy with `--expect-base seeded`, READY; on a schema-only copy with `--expect-base schema-only`, READY; the same schema-only copy with `--expect-base seeded`, BLOCKED ([logs](AFLDB-ISSUE-412-evidence/final/preflight2-seeded.log)).

## 12. Cleanup (S12)

- **The original worker (`ab7f5459`):**
  - Its host workspace and its Windows clone were already absent when this run began. The stale activity indicator
    reflected no real process.
  - Its 14 scratchpad originals, their directory and the three `D:\tmp\afldb-i388-p6-winrun-*` files were deleted
    only after each was byte-compared with the recovered copies in `D:\tmp\test-infra-20261221\worker-logs\`.
- **The streamanator workspace:**
  - No vitest process remained.
  - `isolated-pg stop` stopped the cluster, and port 55712 was free afterwards.
  - These were deleted by literal path: `/mnt/ssd/afldb-i412-tests-20261221T0647Z`, its `-pg` cluster (every `afldb_v2_*` database in it) and the four `/home/arm/i412-*` files.
  - Reclaimed: 13,427,728,384 bytes on `/mnt/ssd` (about 12.5 GiB), plus about 279 MiB in `/home/arm`.
  - The ISSUE-350 workspace, RB-1, the rem3, backlog and close-20261108 sources, the DEV checkout and the retained
    Brownlow artefacts were not touched. The sources were only read.
- **The workstation:**
  - Deleted: the two git bundles (about 279 MiB) and two temporary backups of `node_modules` files, which had been
    used for a diagnostic probe, compared byte for byte and restored.
  - Retained for the owner: `D:\tmp\test-infra-20261221\` (26 MiB: owner request, worker report, transcript and raw
    logs, returns, Windows run logs).
  - The worktree `D:\dev\afldb-issue-412` stays until PR #90 is merged and the owner disposes of it.
- No background process, agent or database is left running.

## 13. Round 2 (22 Dec 2026): the PR #90 residuals, without historical environments

Owner request: [verbatim](AFLDB-ISSUE-412-evidence/plan/OWNER-REQUEST-r2.md). Plan
[PLAN-r2.md](AFLDB-ISSUE-412-evidence/plan/PLAN-r2.md); launch review PASS-WITH-MED (13 MED applied as rev 2, rulings
R2-001..R2-013, [return](AFLDB-ISSUE-412-evidence/plan/02-reviewer-plan-review-r2.md)). Branch `claude/issue-412-r2` from
`origin/main` `7eb4be3d`; worktree `D:\dev\afldb-issue-412b`. Linux: a fresh streamanator workspace
(`/mnt/ssd/afldb-i412r2-20261221T1751Z`, own cluster on port 55741, Node 22.23.2, Python 3.12.3 + psycopg in a `.venv`);
tier S rebuild `afldb_v2_rb_i412r2_test` rc 0 in 504 s, "AFLDB-FINAL-VALIDATION PASSED: 91 checks"; bridged and
analysed base `afldb_v2_i412r2base_test`; tier P overlay `afldb_v2_rb_i412r2p_overlay_test` (fingerprint `053847e5…2b58`).
No production, DEV application, `afldb_dev` or shared `afldb_test` contact; no ISSUE-331 material or ISSUE-350 workspace
touched; the withheld 014218 snapshot was absent from every checkout (checked before each run).

### 13.1 Outcomes by owner section

| § | Outcome | Evidence |
|---|---|---|
| 1 Brownlow | Template dependency removed. The 2025 AFL API snapshot is withheld (ISSUE-331 lineage), so it is no longer required: preflight reports it absent-as-expected. 6 of the 13 Brownlow cases run on clones of the clean seeded base (production-correction 5/5 runnable, eligibility 1/1; `tools/dev/prepare-brownlow-clean-clone.ts` resets the derived `match_id` on that clone); 7 are declared `[blocked: … AFLDB-ISSUE-413]` (5 integration, B1/B2 DB-free). No synthetic data stands in for a historical parity case. | [BROWNLOW-S9-DISPOSITION.md](AFLDB-ISSUE-412-evidence/final-r2/BROWNLOW-S9-DISPOSITION.md); new AFLDB-ISSUE-413 |
| 2 Gridley | G-a/G-b: tier P documented and detected (`--expect-base tier-p`, READY/BLOCKED; INFO line under `seeded`). G-c: obsolete test assumption; N7 asserts equality with the accepted ISSUE-373 residual (supersedes decision 7's "N7 unchanged", dated addenda on 118 and 373). Per-file on a tier P copy: 0 failures. OD-5: declared prerequisite plus a dedicated `rb`-named copy step; allowlist, `_test` and per-file prefix policy unchanged. | [GRIDLEY-GC-S7.md](AFLDB-ISSUE-412-evidence/final-r2/GRIDLEY-GC-S7.md); `docs/testing.md` §4 |
| 3 Phase B | 11/11 on a private Linux PG16 cluster (`tools/dev/run-issue265-phase-b.sh`, 338 s); runner proves its own cluster on three sessions before arming; cluster stopped, port free, workspace removed. Deviation (accepted, review F2-007): it loads the committed `sources` reference group the preflight needs. | [phase-b/](AFLDB-ISSUE-412-evidence/final-r2/phase-b/) |
| 4 Legacy archive | A legacy-schema archive is rebuilt from the tracked Gridley corpus and reproduces the 1,123 boards, 6,738/788 and the date range (4 tests). The real archive is opt-in only, with no default path into another project (F2-001). Real archive data is not needed. | `tests/external-grids-import.test.ts` |
| 5 Node / Windows | Node 22 is the only supported runtime. Node 26's CJS translator bypasses the guard's resolve hooks (a `.node` addon path was fail-open, S2-F1 HIGH); the guard now refuses non-22 majors (fix plan Candidate A; D1-N); requalification is AFLDB-ISSUE-414. The 122 Windows failures (123 records: 122 test ids plus the file-level `coach-reconciliation` failure, counted in the psycopg 101): 101 psycopg, 20 snapshots, 1 Node 26, 1 tzdata (0 Linux-only, 0 genuine). Final Windows run with prerequisites: 0 failed. | [plan/03](AFLDB-ISSUE-412-evidence/plan/03-reviewer-fixplan-node26-guard.md); [WINDOWS-122-BREAKDOWN.md](AFLDB-ISSUE-412-evidence/final-r2/WINDOWS-122-BREAKDOWN.md) |
| 6 Skips | Every skip reconciled: why, prerequisite, where it runs, legitimate or eliminable. | `docs/testing.md` §9 |
| 8 Validation | Below. | `final-r2/` |

### 13.2 Totals (Linux, Node 22.23.2; PR #90 for comparison)

| Run | Head | Files | Passed | Failed | Skipped | Blocked (in skipped) | Unexecuted |
|---|---|---|---|---|---|---|---|
| PR #90 DB-free | `d1a4eb7a` | 220 | 14,506 | 0 | 21 | 0 | 0 |
| **DB-free** | `65037a99` | 220 | **14,528** | **0** | **24** | 2 | 0 |
| PR #90 integration, per-file, seeded | `f1b2bd2e` | 104 | 3,772 | 4 | 90 | 11 | 0 |
| Integration, per-file, seeded (run 1, before S7/S9b) | `6f6ec98c` | 104 | 3,783 | 3 | 91 | 11 | 0 (3 file-level refusals, below) |
| Integration, per-file, seeded, FULL shuffle (run 2, seed 412022) | `5a4405bb` | 104 | 3,706 | 104 | 91 | 5 | 0 |
| **Integration, per-file, seeded, FILE shuffle (run 3, seed 412023)** | `65037a99` | 104 | **3,807** | **3** | **91** | 5 | 0 |
| **Integration, per-file, tier P copy** | `5a4405bb` | 104 | **3,810** | **0** | **91** | 5 | 0 |
| OD-5 step (`rb` copy) / same file on a non-`rb` copy | `65037a99` | 1 | 74 / 73 | 0 | 0 / 1 | 0 | 0 |
| Coleman (schema-only copy) | `65037a99` | 1 | 28 | 0 | 0 | 0 | 0 |
| Brownlow pending, populated | `65037a99` | 1 | 4 | 0 | 0 | 0 | 0 |
| Brownlow dedicated clones | `6213f6f9` + S9b | 2 | 6 | 0 | 5 | 5 | 0 |
| Phase B (private cluster) | `76c452c4` + S8b | 1 | 11 | 0 | 0 | 0 | 0 |
| Gridley on a tier P copy (dedicated) | `f3ed9f2b` + S7 | 1 | 1,221 | 0 | 0 | 0 | 0 |
| Windows DB-free (Node 26, venv, snapshots) | `1c7bc2c2` | 220 | 14,325 | 0 | 227 | 2 | 0 |

- **Unexecuted** = tests in files that did not load: none. `v2-coleman-publication` refuses the seeded base in its
  `beforeAll` (by design, D4); its 28 tests are counted skipped there and pass on schema-only. In run 1 (before S9b)
  the two Brownlow suites also refused in `beforeAll` ("Dedicated … clone required"), their 11 tests counted skipped;
  from S9b they are declared skips with no refusal. The tier P run's shell rc line was lost because its runner script was
  edited while it ran (bash reads scripts incrementally); its vitest JSON is complete and is the evidence.
- **Differences from PR #90, all explained.** DB-free: +25 tests added in round 2 (external-grids 4, gridley-compat 8,
  workflow-preflight 9, db-test-rebuild 4); skips +3 (B1/B2 now blocked, one non-22 inverse test). Integration: +11 tests
  added by PR #90's own commits after `f1b2bd2e` (`git diff f1b2bd2e 7eb4be3d`: 11 `it(` lines, 0 removed); +24 at the
  final head because `gridley-corpus` and the two Gridley oracles import `tests/gridley-compat.test.ts` (8 pure tests
  each); OD-5 moved from a failure to a declared dedicated-step skip; the Brownlow suites moved from file-level refusals
  to declared skips.
- **Failures:** the only integration failures at the final head are G-a, G-b and N7 on a base without tier P, which is by
  design (they need the overlay; on a tier P copy all pass). DB-free and Windows: 0.
- **Isolation and reproducibility:** run 3 (files in shuffled order, seed 412023) against run 1 (default order) on
  independent copies: identical status for every one of the 3,865 tests the two runs share (0 differences); the 36
  tests only in run 3 are the round-2 additions and retitled cases. Against the tier P copy the only differences are G-a,
  G-b and N7 (by design). Run 2 used Vitest's FULL shuffle (`--sequence.shuffle`, which also reorders tests inside a
  file): 101 failures beyond the three by-design Gridley ones, in 18 files whose `describe` blocks are ordered scenarios
  (admin-fixtures 19, admin-brownlow 16, admin-season-lists 15, v2-brownlow-eligibility 9, admin-draft 8, …; full list in
  `summary-integ2-seeded-fullshuffle-5a4405bb.txt`). That is intra-file test order, not cross-file isolation: every
  failing test passed in run 1 and on the tier P copy, and none of those files changed in round 2. Full shuffle of the
  whole list is therefore not a supported mode (documented in `docs/testing.md` §5); file shuffle is. per-file
  databases of fully skipped files are reaped at run end by the ledger (designed); 0 `afldb_v2_pf_*` remained after the
  last run. The base and overlay were only ever templates. The tier S rebuild passed the same 91 checks as PR #90.
- **Preflight matrix** ([preflight/](AFLDB-ISSUE-412-evidence/final-r2/preflight/)): READY on the complete environment
  (DB-free, seeded, tier-p) with the 014218 snapshot absent; BLOCKED for a seeded base expecting tier P, a schema-only base
  expecting seeded, a checkout with no venv and no snapshots (each missing snapshot named), and a Python without psycopg;
  schema-only expecting schema-only READY. No DSN in any output.

### 13.3 Reviews and findings

- Final independent review: PASS-WITH-MED, no CRIT/HIGH ([04-reviewer-final-review-r2.md](AFLDB-ISSUE-412-evidence/plan/04-reviewer-final-review-r2.md)).
  F2-001 (legacy default path) fixed; F2-002 (stale docs safety text) fixed; F2-003: the ISSUE-350 runner routes run from
  checkouts extracted from tarball `176a6df1…` at the pinned revision R (`issues/open/AFLDB-ISSUE-350.md` lines 171-172
  and 476), not from `main`, and the guard is installed only through `resolutionLaunch` (rebuild/rehearsal packaging,
  review F2-003), so merging the Node-major refusal cannot reach them (the workstation route runs Node 26 from that frozen checkout, and its stage tool does not install the guard).
  LOW F2-004..F2-006 recorded (reconcile dedicated steps on counts, not rc; HUP handling; tier P exact-64 signature,
  fail-closed). INFO F2-007..F2-010 noted.
- Found by the final Windows run and fixed: `tests/v2-season-seal.test.ts`'s writer inventory flagged the new clone-prep
  tool (it writes `brownlow_round_votes`); classified `offline`.
- Workers: S2-F4 (a worker ran `git checkout` on one file to revert its own instrumentation; disclosed, tree verified);
  F-S9b-1 LOW (vacuous NULL fingerprint) fixed.

### 13.4 Closure

AFLDB-ISSUE-412 **RESOLVED 22 Dec 2026**: every PR #90 residual is closed or re-homed. The Brownlow cases that need the
withheld 2025 data are AFLDB-ISSUE-413 (owner decision); guard requalification before any move off Node 22 is
AFLDB-ISSUE-414. ISSUE-118 and ISSUE-373 stay resolved (dated addenda).
