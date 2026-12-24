# ISSUE-351 C8 r3 and r4: production reboot pre-check (precondition B22), 24 Dec 2026, cycle c24b stream 351

**PREPARED AND SIMULATED; UNDATED; NOT REVIEWED BY ASTRA; NOT RUN ON PRODUCTION; NOT APPROVED FOR RELEASE.** Authority: owner instruction of 24 Dec 2026, section 4 B22.
CAND-M `3439bb3f` is unchanged. **§6 and §7 record what came later the same day (OD-16 decided, then its review; §7 has the current tested commit); earlier sections stand as written.**

## 1. What changed

| Role | Commit |
|---|---|
| Predecessor (C8 r2), intact | `b924365b74e92c3d3907be04c87581b750e22299`, manifest `004d0814…` |
| C8 r3, superseded, never used | `ee9aa209c6e84650cae541267fd7e7c107b26ce4`, manifest `0eacb74a…` |
| **`SREV4` (C8 r4)** | **`f60ee471d1fabd71cad41a65f4c558b7566b8de3`**, manifest **`f47ad693fcbeebf9f1721109740474be205d520fe3b318dfe37c28ea486fe3be`** (15 members, 16 entries) |
| First tested commit for r4 | `8a70d8b2b673cb9bee755e8541b83e941470ebc2` |
| **Tested commit T** | **`70bd202cec8dc753287f9696614801f8974c69a8`** (review round 2: RUNBOOK and simulation only; `scripts/` and `SREV4` unchanged) |

One new member against C8 r2, `r1-reboot-check.sh` (`6f4f1e23…`). The other fourteen are byte-identical: [C8-r4.diff](C8-r4.diff) is the new file and one manifest line. RUNBOOK gains
rows 0r and 7r, §4b and §5 item 14.

### C8 r4: why r3 was replaced

The internal review rev-351 (not Astra) found that r3 **could print PASS when it had not been able to read something**, and called a cron reboot inside the window a DECISION. The author then searched every other
probe for the same class of error.

| Found | In r3 | In r4 |
|---|---|---|
| M-1 (review) | `apt-config` exits 0 with only a warning when a drop-in is unreadable; the warning was discarded, so PASS, or a STOP was lost | any stderr output from any probed tool is UNKNOWN |
| M-2 (review) | a cron reboot or upgrade line was a DECISION, though its time was never read | STOP, whenever it runs |
| L-1 (review) | an unsearchable `cron.d`, or a dangling link in it, was skipped | UNKNOWN |
| L-2 (review) | `cron.hourly` to `cron.monthly` were not read | read, with `anacrontab` |
| L-3 (review) | a reboot unit running now has no next run, so its timer was skipped | the unit's state is read first: STOP |
| L-4, L-5 (review) | the RUNBOOK did not tell the operator to read the "other timers" line, and said nothing remains before row 5 | both corrected |
| I-1 (review) | a later needrestart file could undo the hold unseen | the last setting counts |
| **Author's search** | **a stopped `afldb` or PostgreSQL still answers its last InvocationID** (seen with the real `systemctl`), so row 7r could say "no restart" | the unit must also be active |
| Author's search | `pgrep` finds nothing when `arm` cannot see root's processes | `/proc/1` must be readable first |
| Author's search | unsearchable `/run/systemd/shutdown`, kernel hook or needrestart directories; a dangling kernel image; a NUL byte hiding a cron line; an escaped unit name; an unreadable unit due later | each is UNKNOWN, or a DECISION for the unit due later |
| Author's search | a missing `grep`, `sed`, `sort`, `tail`, `head`, `tr` or `cut` could read as "no match" | a self-test of all seven runs first (a run on DEV with file writes disabled gave the same answers, so a full `/tmp` does not hide a match) |

### Review round 2 (RUNBOOK, simulation and records only)

| Found | Done |
|---|---|
| R2-M1: a healthy production could not pass row 0r, because `droplet-agent-update.timer` is always due and can install a package | §4b lists the 22 timers on record and what each runs; **OD-16 is an open owner decision** (pause it, or go on under conditions); the simulation holds the 7 Dec list, with the timer active, installing and paused. Production's installed copy was not read |
| R2-L1: no way out of a STOP with a harmless cause | §4b says when a STOP may be cleared and by whom: only by a new run without it; only the owner may call a cause harmless |
| R2-L2, R2-L3, N6: neutrally named cron jobs, some restart forms and a running neutral unit are not reported | disclosed in §4b and held as LIMIT cases in the simulation. **Owed at the next script revision** |

## 2. How it answers the owner's list

| Asked for | Where |
|---|---|
| Maintenance schedules | every systemd timer (by name and by what it runs), `/etc/crontab`, `anacrontab`, `cron.d` and `cron.hourly` to `cron.monthly`; root's and other users' crontabs, `at` jobs and provider notices as an OWNER line, because `arm` cannot read them |
| Automatic upgrade behaviour | `Automatic-Reboot`, `apt-daily-upgrade.timer`, a package manager running now, the PostgreSQL blacklist |
| Kernel update handling | running kernel against the newest installed one of the same flavour |
| Pending reboot indicators | `/run/reboot-required` (and whether anything on the host would write it), logind's scheduled shutdown |
| Restart risks | the needrestart hold for `afldb` and PostgreSQL; a token that changes if the host reboots or either service restarts between rows 0r and 7r |
| Expected results, STOP conditions, recovery | RUNBOOK §4b |

Results are PASS, DECISION (the owner must write a decision) or STOP. A probe that is missing, fails, writes to stderr, cannot read something or answers unexpectedly is UNKNOWN and counts as STOP. A cut connection prints no result line, which is
also a STOP.

**Expect DECISION, not PASS, on production** if nothing has changed since 24 Nov 2026, when a reboot was pending with six kernel packages. Production has not been re-read.

## 3. Validation

| Check | Where | Result | Exit |
|---|---|---|---|
| [reboot-check-test.sh](../../release-18a018d6-successor-20261201/rehearsal/reboot-check/reboot-check-test.sh): stubbed PATH and fixture files, the final script bytes | streamanator | **156 passed, 0 failed** (80 in r3, 145 before round 2). Added: real permission failures, and the real `apt-config`, `systemctl`, `busctl` and `pgrep` driven into their own errors; [transcript](../../release-18a018d6-successor-20261201/evidence/reboot-check/c8r4-t3-run.txt); the two rows below, run on the same script bytes before round 2, are in [c8r4-run.txt](../../release-18a018d6-successor-20261201/evidence/reboot-check/c8r4-run.txt) | 0 |
| Mutation control: twelve deliberate defects | streamanator | 12 of 12 caught | n/a |
| Live run on DEV, read-only, with only the host name stubbed | streamanator | `DECISION: 5 item(s)`, matching DEV's known settings; `promote` with the same token: unchanged | 3, 3 |
| `printed-check` at T | workstation | **82 passed, 0 failed** (78 before; rows 0r and 7r add four) | 0 |
| `succ4-block-test` at T | workstation | **13 of 13** | 0 |
| `m119` at `8a70d8b2` (not repeated: `scripts/` is unchanged) | streamanator, isolated PostgreSQL 16 | **180 passed, 0 failed** | 0 |

All rows used the final script bytes (`6f4f1e23…`). `printed-check` and `succ4` read `git -C /d/dev/afldb archive <SREV4>`, so that workstation path must exist, be a readable Git repository and
hold the `SREV4` commit. Its branch, HEAD and files do not matter to these checks, so moving it to `main` is safe once the merge is fetched there. On the sitting day §0a also needs its HEAD at PREP.
Limits: the "production" fixture is modelled on the November records, not captured from production. The DEV capture lacks what six household timers run (marked `(not captured)`).

**Owed, not run:** `rehearse-d4` (writes systemd user units and works outside this stream's permitted workspace and ports), `d4p4` and `g0date` (both need docker, not authorised). `rehearse-d4.sh`
was updated for the fifteenth member and for its two outdated row 5a guard cases; **those edits are syntax-checked only**. All three are owed at the dated revision.

## 4. Changes to the re-dating procedure

[C8-CHANGE-RECORD](../../cycle-20261224/351/C8-CHANGE-RECORD.md) §5 stands, with: step 4a is done (B21 is row 0 input 8, B22 is rows 0r and 7r); the predecessor for the dated diff is
`f60ee471`, not `b924365b`; the `rehearse-d4.sh` guard cases in step 6 are already corrected. `r1-reboot-check.sh` has no date literal: still exactly seven literals.

## 5. Residual risks (recorded, not accepted)

* Root's crontab, `at` jobs and provider maintenance are visible only to the owner.
* The check reads a moment. A person can schedule a reboot after row 7r. The token catches a reboot between the rows, not after.
* Timers are classified by name and command text; a script that reboots under an unrelated name is listed as "other timers due" but not stopped. Rows 0r and 7r make the operator explain each one.
* `arm`'s own crontab and systemd user timers are not read. Neither has unattended root.
* `droplet-agent-update.timer` can install a package during a sitting unless it is paused (OD-16, open).
* The gaps in RUNBOOK §4b (neutral cron names, three restart forms, a running neutral unit) stay until the next script revision.
* The check now stops on any warning, so a harmless one on production would also stop it. The early `start` run is the time to find that out.
* Recovery through GRUB or the provider console has never been verified on production.

## 6. After the merge of PR #138: OD-16 decided (24 Dec 2026, branch `claude/c24b-351b`)

The owner chose **option A**, typed in the coordinator session on 24 December 2026 and relayed to this stream by the coordinator: "pause the droplet-agent-update timer for the release window". This replaces
"OD-16, open" in §1 and the fifth risk in §5.

**Scope:** this one timer, stopped inside an approved release window and started again. No sitting, date, other timer, disabling or masking is approved. Options B and C are kept in
RUNBOOK §4b as history, not chosen. Nothing was run on production.

| Changed (`scripts/`, `SREV4` `f60ee471` and the manifest `f47ad693` are unchanged) | |
|---|---|
| RUNBOOK rows 0p and Z, §4c | numbered owner steps: read the state, stop the timer, confirm it is stopped and no update is running, check again before row 7r, start it again on every way out, confirm it is active with a next run; what a reboot does; the closing checklist |
| RUNBOOK rows 0r and 7r, §4a, §4b, §5 item 14 | the timer is expected to be paused in a sitting; the decision and the options as history |
| RUNBOOK §4b, `afldb-isr-prune` (review INFO R3-I1) | corrected: as shipped it is a dry run and deletes nothing; it deletes only with the Phase B drop-in, not checked on production |
| Simulation | [1b] label; new section [1c] runs the three printed §4c blocks: paused, update running, failed stop, forgotten or failed restart, missed check at restart, reboot, disabled, masked, not installed |

**Tested commit T is now `b1a446f49e7ed1c543fe45c9ca74d1936d7ed94c`.**

| Check at T | Where | Result | Exit |
|---|---|---|---|
| [reboot-check-test](../../release-18a018d6-successor-20261201/evidence/reboot-check/c8r4-t4-run.txt) | streamanator | **182 passed, 0 failed** | 0 |
| [printed-check](../../release-18a018d6-successor-20261201/evidence/printed/c8r4-t4-run.txt) | workstation | **82 passed, 0 failed** | 0 |
| [succ4-block-test](../../release-18a018d6-successor-20261201/evidence/succ4/c8r4-t4-run.txt) | workstation | **13 of 13** | 0 |
| `od16-state` against the real `systemctl` on DEV, read-only, with only the unit name replaced (no transcript kept) | streamanator | a running timer: `RUNNING`; a stopped but enabled one: `PAUSED`; the agent's own, not installed there: `STOP` | n/a |

`m119` was not repeated (`scripts/` unchanged).

**Limits.** `r1-reboot-check.sh` does not report a stopped timer, so a forgotten restart is visible only through `od16-state` and the closing checklist, which people must run. Late in
the window row 7r may not name a timer that is running again; that is why `od16-state` comes first there. The stop and start commands were simulated, not run on a real unit.
Production's installed timer has not been read; step 1 reads it on the day.

## 7. Internal review of the OD-16 steps (rev-351 round 4, 24 Dec 2026)

MERGE-WITH-FIXES: 1 MED, 4 LOW. All are in RUNBOOK §4c and rows 0p, 0r, 7r and Z, with simulation cases; `scripts/`, `SREV4` `f60ee471` and the manifest `f47ad693` are unchanged.

| Found | Done |
|---|---|
| R4-M1: an update that installs a new version starts the timer again, so the pause was undone and a healthy sitting stopped | RUNNING after a pause: pause **once** more. Still RUNNING after the second pause: STOP, no third pause, the sitting ends. A later reappearance at row 0r or 7r also allows one repeat, once in a sitting |
| R4-L1: which admin session | a second `[ADM-ROOT]` session while the hold is active; never the hold's terminal |
| R4-L2: a failed last update blocked closing | the timer counts as running; record it, look again after the next hourly run, close then. Before row 8 it stays a STOP |
| R4-L3: exits after row 8 | two rows added: a rollback that does not complete; a STOP at rows 9 to 15 where the release is kept or the decision deferred |
| R4-L4: a missed check does not run at once | it gets the random delay, so it usually starts within about 15 minutes, after RUNNING was printed; after a reboot, pause again without delay |

**Tested commit T is now `cd297d1e32412341f77f70d1f1ea08370741b02b`.**

| Check at T | Where | Result | Exit |
|---|---|---|---|
| [reboot-check-test](../../release-18a018d6-successor-20261201/evidence/reboot-check/c8r4-t5-run.txt) | streamanator | **192 passed, 0 failed** | 0 |
| [printed-check](../../release-18a018d6-successor-20261201/evidence/printed/c8r4-t5-run.txt) | workstation | **82 passed, 0 failed** | 0 |
| [succ4-block-test](../../release-18a018d6-successor-20261201/evidence/succ4/c8r4-t5-run.txt) | workstation | **13 of 13** | 0 |

The limits in §6 stand. That the package's install script restarts the timer comes from the public source; production's copy has not been read.
