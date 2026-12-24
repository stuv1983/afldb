# ISSUE-351 C8 r3: production reboot pre-check (precondition B22), 24 Dec 2026, cycle c24b stream 351

**PREPARED AND SIMULATED; UNDATED; NOT REVIEWED BY ASTRA; NOT RUN ON PRODUCTION; NOT APPROVED FOR RELEASE.** Authority: owner instruction of 24 Dec 2026, section 4 B22.
CAND-M `3439bb3f` is unchanged.

## 1. What changed

| Role | Commit |
|---|---|
| Predecessor (C8 r2), intact | `b924365b74e92c3d3907be04c87581b750e22299`, manifest `004d0814…` |
| **`SREV4` (C8 r3)** | **`ee9aa209c6e84650cae541267fd7e7c107b26ce4`**, manifest **`0eacb74a434fc43cb966f7b825b0fa1df32390927f19e3df082a61d21a6ddf03`** (15 members, 16 entries) |
| **Tested commit T** | **`3c079f3a14875c8f133a6e4f1d0c7cc2beefe74f`** (RUNBOOK and PINS name `SREV4`; harness changes) |

One new member, `r1-reboot-check.sh` (`dbf3575b…`). The other fourteen are byte-identical to C8 r2: [C8-r3.diff](C8-r3.diff) is the new file and one manifest line. An earlier commit,
`bea156af`, holds a first form of the script and was never pinned. RUNBOOK gains rows 0r and 7r, §4b and §5 item 14.

## 2. How it answers the owner's list

| Asked for | Where |
|---|---|
| Maintenance schedules | every systemd timer (by name and by what it runs), `/etc/crontab`, `/etc/cron.d`; root's crontab, `at` jobs and provider notices as an OWNER line, because `arm` cannot read them |
| Automatic upgrade behaviour | `Automatic-Reboot`, `apt-daily-upgrade.timer`, a package manager running now, the PostgreSQL blacklist |
| Kernel update handling | running kernel against the newest installed one of the same flavour |
| Pending reboot indicators | `/run/reboot-required` (and whether anything on the host would write it), logind's scheduled shutdown |
| Restart risks | the needrestart hold for `afldb` and PostgreSQL; a token that changes if the host reboots or either service restarts between rows 0r and 7r |
| Expected results, STOP conditions, recovery | RUNBOOK §4b |

Results are PASS, DECISION (the owner must write a decision) or STOP. A probe that is missing, fails or answers unexpectedly is UNKNOWN and counts as STOP. A cut connection prints no result line, which is
also a STOP.

**Expect DECISION, not PASS, on production** if nothing has changed since 24 Nov 2026, when a reboot was pending with six kernel packages. Production has not been re-read.

## 3. Validation

| Check | Where | Result | Exit |
|---|---|---|---|
| [reboot-check-test.sh](../../release-18a018d6-successor-20261201/rehearsal/reboot-check/reboot-check-test.sh): stubbed PATH and fixture files, the final script bytes | streamanator | **80 passed, 0 failed** (PASS, STOP found, STOP unknown, DECISION, usage and identity, truncation, real DEV output); [transcript](../../release-18a018d6-successor-20261201/evidence/reboot-check/c8r3-run.txt), which also holds the two rows below | 0 |
| Mutation control: six deliberate defects | streamanator | 6 of 6 caught. The first harness missed two; it was strengthened | n/a |
| Live run on DEV, read-only, with only the host name stubbed | streamanator | `DECISION: 5 item(s)`, matching DEV's known settings; `promote` with the same token: unchanged | 3, 3 |
| `printed-check` at T | workstation | **82 passed, 0 failed** (78 before; rows 0r and 7r add four) | 0 |
| `succ4-block-test` at T | workstation | **13 of 13** | 0 |
| `m119` at T | streamanator, isolated PostgreSQL 16 | **180 passed, 0 failed** (the same count as C8 r2) | 0 |

All rows used the final script bytes (`dbf3575b…`).
Limits: the "production" fixture is modelled on the November records, not captured from production. The DEV capture lacks what six household timers run (marked `(not captured)`).

**Owed, not run:** `rehearse-d4` (writes systemd user units and works outside this stream's permitted workspace and ports), `d4p4` and `g0date` (both need docker, not authorised). `rehearse-d4.sh`
was updated for the fifteenth member and for its two outdated row 5a guard cases; **those edits are syntax-checked only**. All three are owed at the dated revision.

## 4. Changes to the re-dating procedure

[C8-CHANGE-RECORD](../../cycle-20261224/351/C8-CHANGE-RECORD.md) §5 stands, with: step 4a is done (B21 is row 0 input 8, B22 is rows 0r and 7r); the predecessor for the dated diff is
`ee9aa209`, not `b924365b`; the `rehearse-d4.sh` guard cases in step 6 are already corrected. `r1-reboot-check.sh` has no date literal: still exactly seven literals.

## 5. Residual risks (recorded, not accepted)

* Root's crontab, `at` jobs and provider maintenance are visible only to the owner.
* The check reads a moment. A person can schedule a reboot after row 7r. The token catches a reboot between the rows, not after.
* Timers are classified by name and command text; a script that reboots under an unrelated name is listed as "other timers due" but not stopped. Read that line.
* Recovery through GRUB or the provider console has never been verified on production.
