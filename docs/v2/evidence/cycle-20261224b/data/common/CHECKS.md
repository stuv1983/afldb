# Checks, stream data (c24b)

**Corrected 24 Dec 2026 by the cycle coordinator, with the owner's approval,** from the raw host logs and the round 2 independent review. The version at `9124ba59`
described round 1 only and wrongly said that later commits changed only this file. That version stays in Git history; no raw log or transcript was altered.

**Corrected again 24 Dec 2026 in the cycle's records PR** (review round 3, R3-L1, R3-L2 and R3-I2): run 3's revision and exit codes, the seven induced faults, the
other DEV reads and the synthetic 419 figure. No raw log or transcript was altered.

streamanator, Node v22.23.2, through the cycle semaphore. The semaphore's own exit code is that of the wrapper script, so results below come from each tool's log.

## Suite runs, in order

| Run | Head | DB-free suite (passed / failed / skipped) | Log |
|---|---|---|---|
| 1 | `61967f42` | exit 1; **void**: the command lost the integration exclude and the source snapshots were not staged | `chk-unit.txt` |
| 2 | `af75c348` | **exit 1: 14,966 / 1 / 25** (14,992) | `chk-unit2.json` |
| 2, failed file alone | `af75c348` | `tests/db-test-rebuild.test.ts`: 1,221 / 0 / 1 | `chk-rebuild-alone.txt` |
| 3 | `8af6c6c8` | exit 0: **15,038 / 0 / 23** (15,061) | `chk-unit3.json`; session output |

- **Run 2's failure** was a 30 s timeout in the case that walks the whole `node_modules` tree, which took 45.7 s while other jobs ran. Host load is the likely cause; it is not proven.
- **Run 3's revision and exit code** come from the command's own output, kept in the stream's session transcript (24 Dec, 10:06:51Z): it names head `8af6c6c8`, and exit 0 for the
  suite, the typecheck and the lint gate. The host logs do not name the revision. Review round 3 found this.
- After run 3 only Markdown files under `docs/` changed. No full suite ran at the branch's final head.

## Other checks

| Check | Head | Result |
|---|---|---|
| Typecheck | `61967f42`, `af75c348` | exit 0 |
| Typecheck | `8af6c6c8` | exit 0 (session output); also exit 0 in the independent reviewer's own run |
| Lint gate | `61967f42`, `af75c348`, `8af6c6c8` | passed: 338 errors in 43 files, equal to the ratchet baseline (existing debt, not clean lint) |
| Production build | `61967f42` | exit 0, BUILD_ID `VWMXyNqvBO_Em42BqNYje`. **Not repeated later**; no file under `src/` changed after `9124ba59` |
| Integration suites | - | not run by this stream. The reviewer ran `dob-enrichment-issues` (37 / 0 / 0) and `privileges` (47 / 0 / 0) at `9124ba59`, on private databases |

## Skips

- **Run 2 (25):** `special-records-replay-parity` 19, `v2-brownlow-production-correction` 2, and 1 each in `db-test-rebuild`, `external-grids-import`, `fitzroy-acquisition`,
  `fitzroy-core-import`. The one more than in c24 was `fitzroy-acquisition`: the snapshot `c2-2026-final-ladder-v1` was not staged.
- **Run 3 (23):** `special-records-replay-parity` 19, and 1 each in `db-test-rebuild`, `external-grids-import`, `fitzroy-core-import`, `workflow-preflight` (Windows only, came with main).
  With the ladder snapshot staged and the 2025 rehearsal root set, the `fitzroy-acquisition` and two `v2-brownlow-production-correction` cases ran.

## What kind of evidence the 409, 419 and 426 records hold

| Kind | What |
|---|---|
| Executed for real, read-only | against shared DEV: the 409 census, `plan`, `state` and the fingerprints; the DEV dumps; the 419 preconditions and gate `plan` |
| Executed on private copies | the 409 change, its exact rollback and refusals; the last-resort restore; both 419 kinds through the real page (the backlog case with one synthetic source figure); the 426 export and disposition sheet (synthetic rows) |
| Simulated faults | the connection lost during COMMIT, and the two failing renames (`psql` was wrapped). The scripts' reactions are real, the faults are not |
| Induced faults | the seven scenarios in `409/results/faults.txt`, on private clones, with the scripts as they were before the review: a row already present; a changed coach row; a failing COMMIT, a surplus write and a changed old row (each by a clone-only trigger); a writer killed on purpose; a COMMIT that outlasts the wait |
| Replaced in rehearsal | the `sudo -u postgres psql` calls inside `candidate` and `swap` |
| Never executed | the `systemctl` steps, the `curl` health check, the `cmp` step added to the 426 procedure, and every write to shared DEV or production |
