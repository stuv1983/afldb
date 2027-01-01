# The migration row and the writer guard in one run; what the clear now proves

ISSUE-351, 30 December 2026, C8 r8. Script: [cr-run.sh](../../release-18a018d6-successor-20261201/rehearsal/combined/cr-run.sh); [result lines](results-combined.txt), [the guard alone](results-guard.txt). **70 of 70 checks passed**, on the DEV host, in a disposable cluster. No production socket, no shared database, not the DEV service.

## Real, and stood in for

| Real | Stood in for |
|---|---|
| the shipped guard and migration scripts, byte for byte | the row wrappers: the harness calls the same functions in the same order |
| the backup and migration runner and migration 119 of `3439bb3f`, with `main` at the published base that holds 120 | a synthetic database, so sizes and durations mean nothing |
| PostgreSQL 16, reached by the guard through a **Unix socket with peer authentication** | the peer is this user, mapped to the test superuser; on production root runs `runuser -u postgres` |
| a systemd service with real starts, invocation ids and journal | this user's service manager and a small program in place of the two releases; its health asks the database, and the new one needs what 119 grants |
| a real login and write of `afldb_import` | the release link and `events.log` are written by the harness, not by `release.mjs promote`; that part is covered by `rehearse-d4` |
| the kill of the scripts at chosen points | seconds instead of 30 minutes before a clear; the six transcripts are written by the harness |

## What ran

| Sequence | Result |
|---|---|
| release serves at 118; SET; STATE from another process; backup; 119; guard still set; new release; acceptance; CLEAR; import role writes; roles exactly as before | passed |
| migration refused: no guard, no backup of this row, other bytes | nothing changed, guard kept; `clear aborted` opens |
| the migration's transaction fails in the database | rolled back to 118, refs restored, guard kept; repeated with success under the same guard |
| migrated, then the new release does not start | both clears refused; back to the old release, which serves at 119 |
| activated, then acceptance fails: an error in the journal, health failing after an earlier pass, a restart after acceptance, a begun rollback | each refused, although the transcripts said PASS |
| rollback at 119 | both clears refused, import role refused, public read works |
| SET and CLEAR killed before and after their transaction; row 5a killed between its two ref changes | the state is always complete: not set, or set with its marker; a new session reads it and goes on |
| operator reconnects | every call is a new process with nothing remembered; STATE prints the token again |
| database down, then restarted | UNKNOWN while down, nothing sent; afterwards the same guard |
| recovery at 119 with another build of `3439bb3f` | `ALREADY APPLIED`, accepted, cleared with the first sitting's token |
| recovery with **another candidate** | **refused.** The script does not know it. The next candidate's packet must take the guard over; not built |

## What the clear proves

| Row | Before (r7) | Now (r8) | Still the owner's word |
|---|---|---|---|
| 10 P5 | one status pass on record | the last status pass is this start's, and no activation or rollback follows it | — |
| 11 raw head | transcript | the transcript names the release and the start it looked at, before and after | that it passed |
| 12 observation | transcript | four ticks in the file, all of this start; **the host asks health four times and reads the journal** | the ticks over 30 minutes |
| 13 public smoke | transcript | **the host serves the new build and not the old one** | the answers at the public address |
| 14 browser | transcript | the full count | that the owner saw it pass |
| 15 journal | transcript | **the host reads the journal itself**, from the service's start | — |

Refused and tested: a missing file, a file older than four hours or older than the last row 10, another build, another start, three ticks of four, a failure before or after a pass in one file, journal entries, a check that fails now although it passed.
The owner's own command, with the token, the release, the start and the evidence, is still needed. **The evidence does not prove who made the files:** somebody with the workstation could write them.
