# c24 stream K: Linux validation (24 Dec 2026)

**Setup**
- **Host:** streamanator, as `arm`, in `/mnt/ssd/afldb-cycle-20261224/K` only. No sudo; no host, DEV, `afldb_dev` or
  `afldb_test` change.
- **Checkout:** a fresh public clone of `claude/c24-bk` at **`d00547b87d0bd008dd4cce75db123680f9731e96`** (the code commit;
  later commits on the branch change documentation and evidence only). Stream V's recipe: staged `data/sources` snapshots,
  `npm ci`, the hashed `.venv`.
- **Runtime:** Node v22.23.2, npm 10.9.8, Python 3.12.3. No database variable and no `.env`. Heavy steps ran through `heavy.sh`.
- **Shell harnesses:** OpenSSH_9.6p1, rsync 3.2.8, PostgreSQL 16.16, each on private loopback ports and socket-only clusters,
  all stopped afterwards. The bytes run equal the committed bytes: `t-c24-components.sh` `4c932198…`, `t-c24-l7-restore.sh`
  `3d57d02b…`.

| Step | Command | Result | Exit |
|---|---|---|---|
| preflight | `npm run test:preflight` | ready | 0 |
| focused (first run, quiet host, 07:2x AEDT) | `vitest run tests/deploy-web-unit.test.ts` | **55 passed / 0 failed / 0 skipped** | 0 |
| focused (second run, host load ≈ 17–26) | same | 54 passed / **1 failed**: `V2-GAP-036 … src/lib/rollover/ is imported by no other src/ module` timed out at 30 s (it took 38.8 s). A load timeout in an existing test, not one of the new cases | 1 |
| focused L-6 | `vitest run tests/deploy-web-unit.test.ts -t "L-6"` | 8 passed; the other 47 were filtered out by `-t` and reported as skipped | 0 |
| typecheck | `npm run typecheck` | clean (725 s under load) | 0 |
| **DB-free suite** | `npm run test:unit` | **14,861 passed / 1 failed / 24 skipped** (221 files: 219 passed, 1 failed, 1 skipped). The failure is `tests/v2-module-boundaries.test.ts > ESLint no-restricted-imports … fires on forbidden imports`, which timed out at 60 s (74.9 s) under load | 1 |
| re-run of both timed-out files (load ≈ 6–7) | `vitest run tests/v2-module-boundaries.test.ts` (through `heavy.sh`), then `vitest run tests/deploy-web-unit.test.ts` (run directly, like the original focused step: its queued `heavy.sh` waiter was stopped) | **54 / 0 / 0** and **55 / 0 / 0** | 0 and 0 |
| L-6 negative control | the 8 L-6 cases against a stub detector that always prints an OK line and exits 0, in a throwaway `git worktree` of the clone (removed afterwards; the clone stayed clean) | **8 failed** / 47 filtered, as expected: the cases exercise the real script | 1 (expected) |
| `t-c24-components.sh` | `T_SSH_PORT=2280 T_PG_SRC=55910 T_PG_RV=55911 bash t-c24-components.sh <kit> <runs>` | **73 PASS / 0 FAIL** ([console](components-console.txt)) | 0 |
| `t-c24-l7-restore.sh` run 1 | phases A and B | 13 PASS / 1 FAIL, superseded ([console](l7-run1-console.txt)). The FAIL was a harness defect (`pg_restore --list \| grep -q` under `pipefail` gives 141) plus a wrong premise, now finding K-1. The expectation was corrected on documentary grounds (PostgreSQL 16 `pg_dump -O`), not to match output | 1 |
| `t-c24-l7-restore.sh` run 2 | `T_L7_CONSTRAIN=1 T_PG_SRC=55912 T_PG_RV=55913 T_PG_CTL=55914 heavy.sh … bash t-c24-l7-restore.sh <kit> <work> <dev-dump-copy>` | **15 PASS / 0 FAIL**: A, A control, B (K-1 asserted), C under 1 CPU / 700 MiB / no swap ([console](l7-run2-console.txt)) | 0 |

**Skips.** The 24 are the documented DB-free set (`docs/testing.md` §9), unchanged from c23b:
- 19 in `special-records-replay-parity`;
- 2 in `v2-brownlow-production-correction` (ISSUE-413);
- 1 each in `db-test-rebuild`, `external-grids-import` and `fitzroy-core-import`.

A skip is not a pass.

**Redaction.** The L-7 consoles replace every 64-hex value with `<host-only>`. The input is a copy of a DEV backup that holds DEV
authentication data, so its digests are compared on the host only (EQUAL, recorded in the console as "compared host-only"). The
DEV dump copies were deleted after the run. Hashes in `components-console.txt` are of scripts and of synthetic dumps only.

**Reading.** The full run had one failure, a load timeout in `v2-module-boundaries`; that file passes 54/0/0 on re-run at the same
revision. The focused file's second-run timeout (`V2-GAP-036`) also passes on re-run (55/0/0). Neither test touches this branch's
files. This is reported as one full run with one load timeout plus targeted re-runs. It is not a single clean full run.

**Logs.** `logs/nodb.txt` is the step log of both runs and the re-runs. Its 2,388 s for the module-boundaries re-run includes
about 39 minutes of semaphore queueing; the test itself ran 21:49:46Z to 21:50:02Z. `logs/unit-noroot-summary.txt` gives the
counts and the non-passing cases from the JSON report.

## Review RK fixes (24 Dec 2026, revision `a18a36bb`)

The review RK fixes change `tools/maintenance/offhost-receipt-check.sh`, add three L-6 cases (11 in all) and change the wording
of one harness case. Same host, clone and runtime as above. The clone was moved to `a18a36bb`, and the kit's receipt check and
harness were refreshed from it.

| Step | Command | Result | Exit |
|---|---|---|---|
| focused (`heavy.sh`) | `vitest run tests/deploy-web-unit.test.ts` | **58 passed / 0 failed / 0 skipped** (the run took 30 s; the logged 1,791 s includes semaphore queueing) | 0 |
| L-6 cases | `vitest run tests/deploy-web-unit.test.ts -t "L-6"` | 11 passed; the other 47 were filtered out by `-t` and reported as skipped | 0 |
| mutants ([log](logs/rk-mutants.txt)), each in a throwaway `git worktree` of the clone (removed; the clone stayed clean) | (a) the pre-fix script (`d00547b8`) under the new cases; (b) `age > MAX` changed to `>=`; (c) the cut-first-line drop disabled; (d) restored | (a) **2 failed** (the cut-window case and the stricter usage case); (b) **1 failed** (the 26 h boundary case); (c) **1 failed** (the cut-window case); (d) 11 passed | 1, 1, 1, 0 |
| `t-c24-components.sh` (`heavy.sh`), L-6 section J included | `T_SSH_PORT=2280 T_PG_SRC=55910 T_PG_RV=55911 bash t-c24-components.sh <kit> <runs>` | **73 PASS / 0 FAIL**, with the receipt check `eca1f6bb…` and the harness `3fcc0dff…` (both equal to the committed bytes). The run took 23:21:39Z–23:23:16Z; the logged 2,739 s includes queueing ([console](components-console-rk.txt)) | 0 |

The full DB-free suite was not re-run: the change is limited to this branch's own script, its own test block and evidence files.
