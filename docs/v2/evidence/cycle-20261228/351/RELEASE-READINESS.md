# ISSUE-351 production release readiness, 28 December 2026 (cycle c1228, stream 351)

**NOT READY. NOT APPROVED. No sitting date exists.** Replaces the [27 December document](../../cycle-20261227/351/RELEASE-READINESS.md) for the state, the blockers and the timeline. Its sections 3 (gate against streamanator), 4.4 (checklists per option), 8 and 10 still hold and are not repeated here.
Production was not contacted. CAND-M `3439bb3f`, `SREV4` `f60ee471`, its manifest `f47ad693…` and every pin and tag are unchanged. `main` is `153df69c`. Refreshed 28 December, 22:40Z.

## 1. What changed since 27 December

| Subject | Now |
|---|---|
| Backup policy | The owner **prefers option 4 "for continued engineering, preparation and isolated qualification"**, with existing equipment only. The current text is [OWNER-DECISION](../backup/OWNER-DECISION.md) (**NOT ACCEPTED**, commit `c02658ae`); it replaces the paper of 27 December. **D-R2, OD-1 and G0 stay open** and no additional risk is accepted. Installing, scheduled jobs, changing production's backup, merging the changed acceptance rule and recording a risk acceptance are not authorised |
| Backup tool | limits for the server's check, the comparison of every table, the workstation copy and one [installation runbook](../../../../runbooks/backup-installation.md) are merged (PR #186, #187, #190). **Nothing is installed**; the open items of OWNER-DECISION section 1 come first |
| Restart (ISSUE-446) | corrected on `main` (PR #181, #184), **not in CAND-M**: section 4a |
| `d4p4`, the missing scenario | **cause proved: the harness, not the release script** ([REHEARSALS](REHEARSALS.md) section 1). Harness corrected, no expectation loosened. **`d4p4` now 22 of 22 in one run, `qbs` 7 of 7**, both in emulated machines |
| Tested commit | the harness file changed, so the tested commit is now T `e7de7cfd397b89ee3a280f394fd4df4841ef77e4`. RUNBOOK and scripts are the same bytes as at `cb4b7403` |
| B21 | PASS, 28 December 22:40Z, 27 origin branches, none with a migration 121 or above ([output](B21-ref-check.txt)) |
| Astra | the 27 December packet named a commit of the option 4 draft that is **not on GitHub**. Corrected in the [new packet](ASTRA-C10-PACKET.md) |
| Replacing CAND-M | would now bring 96 first-parent merges and 443 files outside `docs/`, `documentation/`, the issue ledger and `*.md` (27 December: 69 and 289) |

## 2. What option 4 means for the release

1. **Nothing about the gate has changed.** streamanator is refused and the owner-held copy is not accepted: G0 answers STOP under every option until the owner signs and the reviewed change is merged.
2. **Preparation no longer waits for the signature.** The owner authorised preparing the verifier change. Work that can start now, on an unmerged branch:

| Work (row 1b) | Where | State |
|---|---|---|
| wrapper and gate checker accept the class "owner-held copy" | proposal branch, `option-4/` | written, reviewed internally, unmerged (89 / 0, 68 of 68, 23 of 23 on 27 December; the files it patches have not changed since) |
| row 0 asks for the policy file instead of the endpoint pin | `r1-ready.sh`, input 5: today it accepts only `QUALIFIED-ENDPOINT` | **not written** |
| row N judges the next morning's own file | the G0 call of `ws-gate-g0` needs `--local-copy`; `r1-next-morning.sh` recognises "not judged" by the words "no qualified off-host endpoint" | **not written** |
| owner steps `ws-v7`, `ws-accept`; RUNBOOK rows 0, 1 and N | `OWNER-PROCEDURE.md`, RUNBOOK | **not written** |
| new pins, harness cases, then a new `SREV4` | packet | after the above, internal review and Astra |

3. **Still only on the owner's word:** the personal gate call and its transcript, no route from streamanator into the workstation, that the disk is internal, and the date of production's last weekly restore.
4. The class has preparations a to d and nine conditions; the text is OWNER-DECISION section 1. In short: Phases 0 to 4 done; the 03:10 pull switched in the same session as Phase 3 and a new dump arrived; production's administration key replaced; archives healthy, workstation copy at most 3 days old, **a decryption check passed in the last 7 days** (27 December: 35).

**What the merged backup work changes for the release**

| | Affected? |
|---|---|
| G0, the verifier, the option 4 draft, `SREV4`, CAND-M | **no.** The gate reads one plain file on the workstation and compares its checksum with production's answer. It runs nothing of the archive tool and believes none of its receipts. The nine conditions are word for word those of 27 December |
| Preparation d | **yes:** 7 days instead of 35, so the check has to be a routine before a sitting is named |
| Loss after a takeover of streamanator and loss of production | **Nothing is installed, so nothing has improved yet:** "until then every copy outside production is in the care of one computer" (OWNER-DECISION section 10, no. 1). The design of 27 December would have given about 5 weeks with a monthly test on the workstation, up to about 100 days with only the quarterly test. **Once installed, with the new check, it would be** about 5 days when the check is done when asked, about 9 at the alarm, one more for each day it is skipped. The server's own tests do not lower this figure; only the check on the workstation does. **These figures would hold only once production's administration key is replaced and gone from streamanator, and only if production was not already changed before** |
| The text the owner signs, and the Astra packet | **yes:** both name OWNER-DECISION by commit and SHA-256. If that file changes again, take both anew before anyone signs or sends. The Astra package also becomes stale when `main` changes PINS, the RUNBOOK or another file that [the list](ASTRA-FILES.tsv) pins for its current text, when a migration other than 120 is added, or when the candidate changes |

## 3. Every outstanding blocker

Numbers as on 27 December. X = the first working day after the owner has signed a policy.

| # | Item | Who | Needs | State on 28 Dec |
|---|---|---|---|---|
| 1 | **Backup policy** (D-R2, OD-1): wording B of OWNER-DECISION section 9 | owner | the current revision | **open.** Option 4 preferred for engineering only. Wording A (installation; it accepts risks 5, 6, 8 and 9 for the backups) can be given first; B has no effect without it |
| 1b | Gate change for option 4: section 2 | coordinator, Astra, then the owner's separate approval to merge | preparation: nothing. Merge: 1 | verifier part written; row scripts not |
| 2a | Before the installation: the transfer step of the nightly pull bounded **and its running copy replaced** (OWNER-DECISION section 10, no. 7). The five low findings of the archive tool are done: corrected, reviewed and merged (PR #190, program commit `2ddeb9a7`) | coordinator, then owner | the owner's yes to no. 7 | **transfer step open** |
| 2 | Archive and workstation copy installed by the runbook, whole dumps opened with the real key, **seven accepted nights** (option 1: the endpoint ready) | owner, two attended sessions | wording A, 2a, 4b | not installed |
| 3 | Production Phases 0 to 3, with the 03:10 pull switched in the same session | owner, on production | OD-4; the installation first (its runbook asks for that, and for no Phase within two days of it) | open. Phase 0's root console has never been shown to work |
| 4 | A new dump has arrived the next morning (option 1: the first genuine 03:10 night with candidate evidence) | owner | 3 | open |
| 4b | Preparation c: production's administration key replaced. **First of all backup steps**, at the latest before step 7 of the installation runbook | owner, on production | a check of what uses it | open; OWNER-DECISION section 10, no. 6 |
| 5 | Signed policy file committed for the named sitting (option 1: qualification and second reader) | owner | 1, 1b, 10 | open |
| 6 | Production Phase 4 (OD-3) | owner, on production | 3 | open |
| 7 | **OD-12**, migration 119's grant | owner | nothing | pending: section 4 |
| 8 | OD-7, OD-7a (application-tree pin; DEV evidence for Classic) | owner | nothing | open |
| 9 | Early read-only reboot check on production (B22) | owner | nothing | prepared, simulated only |
| 10 | Sitting date and window (OD-2) | owner | a view of 1 to 6 | open |
| 11a | Script gaps of RUNBOOK §4b, in their own reviewed `SREV4`; with it one wording fix in §4c and, if this comes first, the `/tmp` check (else 11b) | coordinator | OD-6 answer on whether they can wait | not started. Best made together with 1b: one new `SREV4` instead of two |
| 11b | Dated revision: seven literals, the G0 date rule, new pins. **In any case, whether 11a waits or not: the one-line `/tmp` check of section 4a goes into the RUNBOOK before its row 5 (P2)** | coordinator | 10, 11a, 1b | not started |
| 12 | All harnesses at the dated revision, `d4p4` and `qbs` included | coordinator | 11b | see [REHEARSALS](REHEARSALS.md) for how each runs; measured: about an hour and a half for those two, no special rights |
| 13 | **Astra's review (C10)**, parts 1 and 2 | Astra, asked by the owner (OD-6) | part 1: nothing | [packet](ASTRA-C10-PACKET.md) and [message](ASTRA-HANDOFF-MESSAGE.md) current, **not sent**. The changes of 28 December were reviewed internally in two rounds (MERGE-WITH-FIXES, then MERGE with 7 low; corrected) |
| 14 | Approval file, merge commit, tag move, `main` frozen (OD-15) | owner | 5 to 8, 11 to 13 | open |
| 15 | The day before: free disk and memory reading (OD-14), **and the `/tmp` check of section 4a** | owner | – | open |
| 16, 17 | The sitting; row N the next morning; deletion of the plain dumps recorded | owner and Claude | all above | none scheduled |
| 18 | Afterwards: OD-11-F1 (ISSUE-410 on production), D-R4 records, data steps under their own approvals | coordinator, owner | 17 | open |

## 4. The other conditions, reviewed

| | Finding |
|---|---|
| **Release verifier** | Astra's PASS of 4 December covers the verify packet and `QUALIFY-OFFHOST.md`; both unchanged. The dated revision changes only its date rule. Option 4 changes the wrapper and the checker, so that PASS does not cover it |
| **OD-12** | unchanged: migration 119 lets the public database role read two internal tables. [Reconciliation](../../cycle-20261224b/351/OD-12-RECONCILIATION.md). **Recommendation unchanged: accept, with the revoke (ISSUE-425) required in the next release.** Its alternative, a new candidate, has grown again (section 1). See also section 5, last point |
| **B22**, reboot check | script and harness unchanged since 195 / 0 on 27 December, so not repeated. Production's reboot state was last read on 24 November |
| **Phases 0 to 4** | unchanged. Phase 0 and the reboot check need no policy and no endpoint: they can be done first. Phase 3 and the pull switch belong in one session |
| **Dated packet** | unchanged requirements: exactly seven literals in six scripts, the date rule in `afldb-verify-call.sh`, the pins that follow. Anything else in that difference is a reason to reject it |
| **Rollback** | unchanged and rehearsed in isolation: back to the retained `7d92042f`, migration 119 stays. `op-rollback-drift` is part of `d4p4`. **Not proved:** a rollback on production itself, and that the retained release is still intact there (last read 22 December) |
| **B21** | rule stays until row N closes: no migration 121 or above on any origin branch |

## 4a. The restart correction and CAND-M: an owner decision

**The pin `SUP_NEW` is right and stays.** It is the SHA-256 of `deploy/server-cluster.mjs` **at CAND-M** (`4e8ea9b5…`). The packet compares it with the candidate's own file and with the release that serves afterwards, never with `main` (`4d57a83b…`). It would change only with a new candidate.

What CAND-M lacks: the correction of ISSUE-446. When the service stops, CAND-M's supervisor, like the one serving today, starts workers again for a few seconds, and the old build answers in between. The [rehearsal](../446/README.md) of 58 restarts lost no answered write, never mixed two builds after the first new answer,
and rated the risk low. **Production's own service, with 2 workers, was not rehearsed.**

**A new candidate would not change the sitting's own restart:** the supervisor being stopped there is the one of `7d92042f`. It would help from the next restart on, a rollback included.

| Choice | Consequence |
|---|---|
| **Keep CAND-M** (recommended) | nothing is redone. The restart of the sitting, a rollback from CAND-M and any restart until the next release show the old behaviour: the old build may answer for about 3.5 s in the restart, 5 s on a kept connection. That is no failed deployment and no rollback trigger; an old answer **after** the first new one would be. P5 judges after the restart, by the running process. Caddy may go on answering 503 for up to about 40 s after a restart (17 of 58 in the rehearsal). The correction ships with the next production release, which ISSUE-332 and ISSUE-384 need anyway |
| New candidate from today's `main` | the correction and everything else merged since (96 first-parent merges); migration 120 ships as well. All candidate pins (`SUP_NEW` in three row scripts, `rehearse-d4.sh` and PINS among them), a new `SREV4`, every harness, the internal review of the whole difference and Astra's part 1 start again |
| New candidate: CAND-M with only the restart correction | a small difference, but a build that no host has served, a new branch beside `main`, and the same pins, harnesses and reviews again |

**Not in CAND-M either: the start check of PR #183.** CAND-M's `deploy/release.mjs` does nothing and exits 0 when it is started through a path that contains a symbolic link (tried on the DEV host, 28 December). `r1-p5-accept.sh` and `r1-rollback.sh` start it from a private directory under `/tmp`. If `/tmp` or `TMPDIR` were a link on
production:

* **A rollback would not happen.** Its `verify` and `rollback` steps would do nothing and exit 0; the script then sees that the links have not moved and stops. The new release would go on serving, and the owner would meet this in an emergency.
* P5 would print `PASS 1` without a check. Its check 2 repeats the same status in a form that works.

So nothing false would be accepted, but the way back would be blocked. A linked `/tmp` is unusual, but production's has not been read. **The owner checks it the day before (row 15 above), and again before RUNBOOK row 5 (P2) on the day,** signed in to production as `arm` in the same way as the rows are run:

```bash
readlink -f /tmp; echo "TMPDIR=${TMPDIR:-none}"      # READ-ONLY. Go on only if it prints exactly /tmp and TMPDIR=none
```

Anything else: no sitting until it is understood. The RUNBOOK does not have this check yet; it goes in with the dated revision (11b) at the latest.

## 5. Timeline: ranges, not dates

**No date is promised or proposed.** Working days, one step after the other unless noted. The figures are planning estimates; only the rehearsal time is measured.

| Block | Needs | Working days |
|---|---|---|
| A. Row scripts for option 4 and the §4b gaps, one new `SREV4`, internal review | nothing; can start now | 3 to 6, before X |
| B. Astra part 1 | the owner sends it; can start now | unknown; 3 assumed at best, 8 with a round of findings, before X |
| C. From X: key replacement, two installation sessions, seven accepted nights, then Phases 0 to 4 and a new dump | wordings A and B, 2a done, the owner's presence | 10 to 13 |
| D. Dated revision, all harnesses, internal review | A, C, a chosen date | 1 to 3 |
| E. Astra part 2 | D | 3 to 8 |
| F. Approval, freeze, then the sitting; row N the next morning | E | 1 to 3 |

**From X to the sitting: about 15 to 27 working days**, if A, B and 2a are finished before X. If they are not, add what is left of them. The lower end of block C: key on day 1 (the replaced key must first survive a nightly pull), server on day 2, workstation on day 3, the seven nights end on day 8, Phases 0 to 3 on day 9, the new dump and Phase 4 on day 10.
(The document of 27 December and the first version of this one did not count the seven nights.) For a signature that takes effect on Monday 4 January, that is **from about 22 January to about 10 February 2027**; 26 January is a holiday. Each week without a signature moves both ends by a week.

What this rests on: Astra answers within the assumed time; the root console works the first time; the seven nights are not set back to zero by a failure; no reboot of production falls in the window. Option 1 with a ready computer takes about as long. Options 2 and 3 are not faster.

**Two later limits make a long delay costly:**
* ISSUE-332 and ISSUE-384 need **another** production release, after CAND-M, before Round 1 on 17 March 2027. That is the date that counts; ISSUE-350 is closed and sets no limit (2027 is open on production since 21 December). Under option 4 each sitting needs its own policy file, and the class ends on 30 June 2027.
* So if no policy is signed by about the middle of January, two sittings before 17 March become doubtful. **Then the choice of CAND-M itself should be put to the owner again.** Today the recommendation stays: keep CAND-M.

## 6. Owner decisions, most urgent first

| Decision | Options | Recommendation | If deferred |
|---|---|---|---|
| **Replace production's administration key** (OWNER-DECISION section 10, no. 6) | now; or later | now. It needs no policy and costs nothing | no figure for a takeover holds, and the installation waits |
| **OD-1 with D-R2:** the policy | options 1 to 4 | first answer whether a spare, separate computer exists: option 1 gives up nothing. Otherwise option 4: wording A, later wording B, both from OWNER-DECISION at its current commit. **A changes no gate, but it does accept four risks for the backups:** 5 (every copy of the recovery key or its passphrase lost: the encrypted copies are useless), 6 (personal data in three more places, on a release day unencrypted on the workstation for up to 3 days), 8 (the recovery key is used often on the workstation) and 9 (the check opens files from streamanator with administrator rights). It also states that 3, 4, 7 and 10 remain and are known. B accepts all ten, for the gate | no sitting is possible; both ends of the range move |
| **OD-6:** send Astra part 1 | now; or everything later | after this branch is merged with a merge commit, and while OWNER-DECISION still has the SHA-256 that the packet names | findings arrive late, when they cost most |
| **OD-3, OD-4:** production Phases 0 to 4 | name days; or not | try the root console and the reboot check first; neither needs a policy | C cannot start |
| **OD-12:** migration 119 | accept with a required revoke; or decline and replace the candidate | accept | no approval, tag or sitting |
| **The option 4 draft on GitHub** | publish the current draft for Astra; or leave it local. An older draft (`53790bfb`) is on origin | publish it when Astra is asked to judge the wording, or remove the old one. Publishing is not merging | Astra can judge the rule in the paper, not the code |
| **Restart correction and CAND-M** | keep; new candidate from `main`; CAND-M plus the correction | keep: section 4a | the packet stays valid for CAND-M |
| OD-2, OD-7, OD-7a, OD-14, OD-15 | as [recorded on 22 December](../../overnight-20261222/351/OWNER-DECISIONS.md), without its dates | OD-2 after row 4; others unchanged | needed by rows 8, 10, 14, 15 |

Already decided, not reopened: OD-11 and OD-16. Neither approves a sitting.
