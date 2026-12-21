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
