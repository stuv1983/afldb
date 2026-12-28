# Results (AFLDB-ISSUE-352, 28 December 2026)

Host streamanator, kernel 6.8, Python 3.12, PostgreSQL 16, gpg 2.4.4, account without special rights. Program and tests at `61a50a92`.

| Run | Passed / failed / skipped | Exit |
|---|---|---|
| `harness.py` (stand-ins for `pg_restore`, real files, real gpg) | 115 / 0 / 0 | 0 |
| `pg_harness.py` (real dumps and restores) | 16 / 0 / 0 | 0 |
| `limits_harness.py` (container: 400 MiB workspace, 2 GiB memory, no swap, 2 processors, 300 processes) | 33 / 0 / 0 (3 of them with a simulated condition) | 0 |
| `container_harness.py` (full, read-only, bind mount, absent) | 4 / 0 / 0 | 0 |
| `mutants.py` | @MUTANTS@ | @MUTEXIT@ |
| 300 restore checks stopped with SIGTERM at a random moment | all ended, longest 0.4 s | 0 |
| `tests/archive-tool.test.ts` | @VITEST@ | @VITESTEXIT@ |
| `npm run test:unit` | @UNIT@ | @UNITEXIT@ |
| typecheck; `lint:gate` (at `a5e170b0`; no TypeScript changed since) | pass; pass, no new errors | 0; 0 |
| `systemd-analyze verify` on all units and timers | the only finding is the program that is not installed | - |

## What each hostile dump reached

The workspace has 400 MiB. Outside it nothing grew, no process remained, the archive kept every byte and the older dump restored, after every case.

| The dump's code | Stopped by | Workspace at most | After |
|---|---|---|---|
| table; unlogged table; temporary table | 90 % of the workspace | 360; 361; 362 MiB | 3 to 4 s |
| indexes; large objects; server log | 90 % of the workspace | 362; 364; 364 MiB | 7; 13; 3 s |
| **table, the program's own watching taken out** | **the filesystem: no space left** | **400 MiB** | 4 s |
| write-ahead log | time (15 s in the test); PostgreSQL recycles it | 319 MiB | 15 s |
| sort files | `temp_file_limit` | 146 MiB | 3 s |
| memory | the kernel ended the process at 2 GiB | 49 MiB | 4 s |
| many tables | PostgreSQL's lock table | 56 MiB | 2 s |
| messages; endless loop | time (15 and 10 s in the test) | 47 MiB | 15; 10 s |

All twelve attacks ended with code 51. Sixty dumps with altered bytes: 28 refused as bad (22), 1 stopped at a limit (51), 31 archived. The last are readable
to the end, so `run` accepts them, as it must when the checksum matches; whether such a dump restores is what the daily restore check finds out.

## Size of the workspace

A synthetic database of 447 MiB with 106 tables (dump 81 MiB): workspace at most 880 MiB, 23 s. That is 21 % of 4 GiB. No copy of real data was used.

## Failures on the way

- Table attacks first stopped at `temp_file_limit` and never tested the size of the workspace; rewritten to fill what they name.
- The simulated runaway program could not read `/dev/zero` in the sandbox and did nothing; the case now also checks that it filled the workspace.
- Container set-up, three times: no init program in the image's place, too little space for the reserve, ended processes not collected.
- One case failed in one of two runs: the lost stop signal (README, section 1). **A fault of the program**, corrected.
- One mutant survived (`gpg failure ignored`): the new proof of each file hid that no test looked at gpg's own failure. The test now does.
