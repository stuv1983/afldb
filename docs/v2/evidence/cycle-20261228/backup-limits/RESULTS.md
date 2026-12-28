# Results (AFLDB-ISSUE-352, 28 December 2026)

Host streamanator, kernel 6.8, Python 3.12, PostgreSQL 16, gpg 2.4.4, account without special rights.

## After the second review: a shortage of the host, an accepted change is shown, nothing goes on (program at `5914184b`, final tests at `4dfcf5bb`)

| Run, revision | Passed / failed / skipped | Exit |
|---|---|---|
| `harness.py`, `4dfcf5bb` | 130 / 0 / 0 | 0 |
| `pg_harness.py`, `5914184b` (the file is unchanged since) | 23 / 0 / 0 | 0 |
| `limits_harness.py`, `4dfcf5bb` | 49 / 0 / 0 | 0 |
| the same, three earlier versions | 47 / **1** / 0; 48 / 0 / 0; 48 / **1** / 0 (below) | 1; 0; 1 |
| the same in the third review, `a57d255d` | 48 / **1** / 0 (below) | 1 |
| `container_harness.py`, `5914184b` | 4 / 0 / 0 | 0 |
| `mutants.py`, only the 35 new or related of 163, `5914184b` | 32 caught, **3 survived** (below) | 1 |
| the 6 that concern left-over processes, `4dfcf5bb` | 6 caught | 0 |
| `tests/archive-tool.test.ts` and `tests/test-run.test.ts`, `4dfcf5bb` | 146 / 0 / 0 | 0 |

**Too few processes, real** (`test_too_few_processes`): other programs leave room for 1 to 15, or 40. `run` ends with 51 for 1 and with 0 above; the restore check with 51 up to 7 and
with 0 from 8. The first version of the correction gave 50 once: `initdb` then says that it found no PostgreSQL, and not why. The program now also reads the kernel's count of refused processes.
**The case itself failed now and then, twice in all:** once here (48 / 1 / 0, exit 1, `19 != 13`) and once in the review (48 / 1 / 0, exit 1, `9 != 15`), each time in its premise, the number of processes at the start.
The cause, found by the reviewer: Docker runs the health check of the image in the container, which adds exactly six processes for a moment. An earlier version of this page blamed ended processes of the case before; that was
wrong, and the wait for a steady count that came with it does not help against it. Both container harnesses now run without the health check; the assertion is the same.
A server that starts too slowly, or ends without a reason, is simulated.

**A left-over process.** A PostgreSQL process of an earlier test of this cycle computed on for ten hours after its server, the program and the test were gone. That test had killed the process
that does the restore. A PostgreSQL process that computes and never waits does not notice the end of its server. The program could leave this behind too, when only the process of the restore is
killed (as for lack of memory): inside a unit until the unit ends, outside for ever. Now the program ends it (`test_operation_killed_while_a_dump_computes`, real). When the program itself is killed,
only the unit helps, so the runbook forbids to start it without one. Every case of the harness now looks for processes that work in its folder, whatever their parent is.

**The three survivors** were the older ways of ending processes: the new one did their work and hid that they were missing. Their case now runs without the new one.

**After the third review (program at `2ddeb9a7`).** Two guards had no test: refusals of processes from before the start must not count, and left-over processes must also end when the program is stopped at the same moment.
Both have one now. The program also says in its log when it ended something, or when something does not end. The 10 mutants that concern these parts: 10 caught, exit 0; one of them was caught only because it broke the program, and was
rewritten afterwards. The four lanes are run at the commit that holds this page, so their results stand in the record of the cycle and not here. The full unit suite was not repeated for this change.

## After the review (the program at `1306a788`, the final tests at `9d31db5b`; `6afce826` is that with `origin/main` `f0274daf` merged)

| Run, revision | Passed / failed / skipped | Exit |
|---|---|---|
| `harness.py`, `9d31db5b`; `6afce826` | 124 / 0 / 0; 125 / 0 / 0 | 0; 0 |
| `pg_harness.py`, `6b1484a6` | 18 / 0 / 0 | 0 |
| `limits_harness.py` (container: 400 MiB workspace, 20,000 files, 2 GiB memory, no swap, 2 processors, 300 processes), `6b1484a6` | 43 / 0 / 0 (3 with a simulated condition) | 0 |
| the same before the correction of the harness (below), `1306a788` | 40 / **3** / 0 | 1 |
| `container_harness.py`, `6b1484a6` | 4 / 0 / 0 | 0 |
| `mutants.py`, 146 mutants in six parts, `1306a788` | 145 caught, **1 survived** (below) | 1 (one part), 0 (five) |
| that one, with the corrected case | 4 of 4 runs caught | - |
| **`npm run test:unit`**, `9d31db5b`; `6afce826`, with the Python environment and complete snapshots | **15,536 / 0 / 27; 15,565 / 0 / 27** | 0; 0 |
| typecheck; `lint:gate`, both revisions | pass; pass | 0; 0 |
| `systemd-analyze verify` on all units and timers | the only finding is the program that is not installed | - |
| the unit's resource settings under `systemd-run --user` | the program reads 6 GiB, 0 and 100; outside a unit it reads a process limit of 84,084, which it now refuses | 0 |

**Every attack on space without the program's own watch:** all six and `test_limit_without_the_watch` ended with 51, workspace at most 400 of 400 MiB (384 for large objects, where PostgreSQL stopped when it could not
write its log). The server log took 301 s: PostgreSQL ignores that it can no longer write there, and ended at its next checkpoint. With the watch it takes 3 s.

**Failures on the way.** The first run left a file of the new case behind, and 29 later cases refused to start. In the second, three long cases reported 3, 5 and 19 MiB of growth outside the
workspace. It was the database of the harness itself, in the same `/tmp`: measured in one repeat, its files grew by 23.5 MiB and `/tmp` by 23, during its checkpoint after five minutes. It
now writes before each measurement; the assertion is the same. Likely also the cause of the 4 MiB that the review saw.

One mutant, `children outlive a stopped operation`, survived. Its case had passed or failed by timing ever since an operation hears a repeated stop signal and cleans up itself. The operation now ignores
the signal in that case; the mutant is then noticed in 4 of 4 runs. Such mutants also left idle processes of the test on the host, in this and the earlier round; they were ended one by one, and the
stand-in now ends by itself.

## Before the review

The program is the same from `61a50a92` on; later commits add tests and the guard in the watch script. Revision of each run: in the table.

| Run, revision | Passed / failed / skipped | Exit |
|---|---|---|
| `harness.py` (stand-ins for `pg_restore`, real files, real gpg), `61a50a92`; again inside `archive-tool.test.ts` below | 115 / 0 / 0 | 0 |
| `pg_harness.py` (real dumps and restores), final tests | 17 / 0 / 0 | 0 |
| `limits_harness.py` (container: 400 MiB workspace, 2 GiB memory, no swap, 2 processors, 300 processes), `61a50a92` | 33 / 0 / 0 (3 of them with a simulated condition) | 0 |
| the same, only the case added later and one attack, final tests | 2 / 0 / 0 | 0 |
| `container_harness.py` (full, read-only, bind mount, absent), `61a50a92` | 4 / 0 / 0 | 0 |
| `mutants.py`, 124 mutants, `61a50a92` | 122 caught, **2 survived** (below) | 1 |
| those 2, and 1 new one, with the final tests | 3 caught | - |
| 300 restore checks stopped with SIGTERM at a random moment, `61a50a92` | all ended, longest 0.4 s | 0 |
| `npm run test:unit`, `5d36a7d8`, in a clone without the Python environment and the source snapshots | 15,350 / **121** / 27; `archive-tool.test.ts` 124 / 0 / 0 | 1 |
| its 13 failed files again, with the environment and the snapshots | 1,156 / **6** / 1; the 6 lacked one half of a snapshot | 1 |
| the last file again, with the whole snapshot | 169 / 0 / 0 | 0 |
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
- Three mutants survived in all, each a missing test and not a fault of the program: `gpg failure ignored` (hidden by the new proof of each file), `proof of
  other bytes accepted`, and `restore not confined`: nothing noticed when `pg_restore`, `initdb` and `psql` lost their confinement, because the server has its own.
  `test_every_program_is_confined` now lets each program try to write outside.
- The 121 failures of the unit run are the set-up of the clone (docs/testing.md, sections 2 and 3), proved by the two repeats; none is in a file of this change.
