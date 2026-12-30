# ISSUE-351: one checklist from today to an accepted release (30 December 2026)

**NOT READY. NOT APPROVED. No sitting date exists.** CAND-M is frozen at `3439bb3f`; its scripts `f60ee471`, manifest and pins are unchanged. This replaces the blocker table of [28 December](../../cycle-20261228/351/RELEASE-READINESS.md) as the list to work from. Its sections 2, 4 and 4a hold (what option 4 means for the gate; the other conditions; the restart correction stays out of CAND-M).

| # | Done when | Who | Waits for |
|---|---|---|---|
| **Completed** | | | |
| 1 | [x] CAND-M built, tested, frozen; `d4p4` 22 of 22 and `qbs` 7 of 7 at the tested commit | – | – |
| 2 | [x] backup tool, workstation copy, bounded transfer with a hard limit, installation runbook | – | – |
| 3 | [x] verifier part of the option 4 gate written, unmerged | – | – |
| **Security** (private guide) | | | |
| 4 | [ ] a second way into production proved, then its administration key replaced | owner | nothing |
| 5 | [ ] production's settings recoverable, proved once | owner | 4 |
| **Outstanding engineering** | | | |
| 6 | [ ] row scripts for option 4 and the gaps of RUNBOOK §4b, in one new script revision; internal review | coordinator | nothing; 3 to 6 days |
| 7 | [ ] the `/tmp` check of section 4a in the RUNBOOK | coordinator | with 6 |
| **Backup installation** ([statements](../backup/APPROVALS.md)) | | | |
| 8 | [ ] bounded transfer | owner | A |
| 9 | [ ] server archive | owner | 4, 8, B |
| 10 | [ ] workstation copy and watch | owner | 9, C |
| 11 | [ ] seven nights accepted | owner | 10, D |
| **Owner decisions** | | | |
| 12 | [ ] OD-12, [statement](OD-12.md) | owner | nothing; by 15 January |
| 13 | [ ] OD-7, OD-7a: pin of the application tree; DEV evidence for Classic | owner | nothing |
| 14 | [ ] D-R2 with OD-1: the policy (E) | owner | 11 |
| 15 | [ ] G0: the verifier change (F) | owner | 6, 14, 18 |
| 16 | [ ] OD-3, OD-4: days for production Phases 0 to 4; OD-2: the sitting | owner | 9; 11 |
| **External review** | | | |
| 17 | [ ] Astra part 1: present scripts, and the wording of option 4 | owner sends | [message](ASTRA-MESSAGE.md), ready |
| 18 | [ ] Astra part 2: the dated scripts and the code of the verifier change | owner sends | 21 |
| **Checks only production can answer** | | | |
| 19 | [ ] reboot check B22, free disk and memory, last weekly restore, `/tmp` | owner | nothing for B22; the rest the day before |
| 20 | [ ] Phases 0 to 4, **the 03:10 pull switched in the same session as Phase 3**, and a new dump the next morning | owner | 9, 16 |
| **Rehearsals** | | | |
| 21 | [ ] dated revision, new pins, every harness again (about 1.5 hours for the two long ones) | coordinator | 6, 16 |
| **Sitting** | | | |
| 22 | [ ] policy file for the day, approval, merge commit, tag, `main` frozen | owner | 12 to 18, 20, 21 |
| 23 | [ ] decryption check passed within 7 days; that day's dump on the workstation; G0 | owner | 11, 15, 20 |
| 24 | [ ] the sitting by the RUNBOOK | owner and coordinator | 19, 22, 23 |
| **Afterwards** | | | |
| 25 | [ ] row N the next morning; plain dumps deleted and recorded | owner | 24 |
| 26 | [ ] ISSUE-410 on production; 367, 376 accepted; 383, 408 under their own approvals | owner | 25 |
| 27 | [ ] second release prepared from `main`: 332, 384, 429, 447 and 425's withdrawal | coordinator | 25 |

## Timeline

Planning figures, not promises. **No date is proposed.** Day 1 is the day you do the first security session and send A.

| Block | Working days |
|---|---|
| 4, 8, 9, 10: key, transfer, server, workstation | 3 to 4 |
| 11: seven nights | 7 to 10 calendar days |
| 14, 20: policy, Phases, new dump | 2 to 4 |
| 6 and 17: at the same time as the above | 6 to 14 |
| 21, 18, 22: dated scripts, Astra part 2, approval | 5 to 12 |

**Day 1 to the sitting: about 15 to 27 working days, if everything passes the first time.** With day 1 on Monday 4 January that is not before the last week of January; the middle of February is more likely, because row 6 is not written and Astra has not been asked.

**The date that counts is 17 March 2027.** It needs a second release after this one, about 2 to 3 weeks with a week in reserve. So if day 1 has not happened by about **15 January**, decide again whether CAND-M should still go out, or whether one release from `main` should replace both.

**Which of your actions shorten it most:** the first security session, sending Astra part 1, and statement A. None of the three needs the policy.
