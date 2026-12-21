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

Filled in as each step closes; see the sections below.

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
- **Inventory:** `REQUIRED_SOURCE_SNAPSHOTS` in `tools/dev/test-preflight-core.ts`, with provenance in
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
  - R1 COMMITTED is Linux only: `r1-state.sh:29` runs `mkdir -p -m 700`, which Git Bash on NTFS refuses ("cannot change
    permissions"). It is declared as above.
  - P10 historical scenarios is **not** a defect: it took about 110 s under Git Bash against the 30 s budget, and passed
    with a longer one. It now gets 300 s on win32 only. Its assertions are unchanged.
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
