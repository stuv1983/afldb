# Astra review packet C10, part 1: the CAND-M production release (ISSUE-351), 27 December 2026

**Replaces the 26 December packet, which was never sent.** The scripts under review are the same bytes. What changed: the direction for the backup endpoint (2.7), one RUNBOOK sentence in section 4c, the rehearsals in section 4 and
the revisions below.

**This is a request for an external review. Astra has not reviewed or approved anything in 2.1 to 2.5 or 2.8.** One part was passed by Astra earlier: the verify packet, on 4 December (2.6). Every other review
named below was internal (another agent in this project), and none replaces Astra's. Production has not been changed or contacted for this packet. Nothing here approves a release.

Repository: `https://github.com/stuv1983/afldb.git`. Every file to read is in [ASTRA-FILES.tsv](ASTRA-FILES.tsv) with its Git revision and SHA-256 (116 files). In a clone:

```bash
bash docs/v2/evidence/cycle-20261227/351/verify-astra-files.sh      # last line must be: ASTRA FILES PASS 116
```

## 1. The release in short

AFLDB production serves revision `7d92042f`, with 118 database migrations. This release would build and serve **CAND-M `3439bb3f3c5ebb369deb05b47315a0f8be7c8310`** (tree `2a75e8b5`), which adds
migration 119. The site keeps its Classic design. The owner runs the sitting from a RUNBOOK of numbered rows; each row sends one script, taken from one pinned commit, to the server. Before it, the gate
"G0" checks that a recent production backup exists on an independent machine. A rollback returns to the retained `7d92042f` release and leaves migration 119 applied.

| Name | Meaning | Value |
|---|---|---|
| CAND-M | the frozen release candidate | `3439bb3f3c5ebb369deb05b47315a0f8be7c8310` |
| PREP | reviewed `main` on the day; it is read, never built | `b5fcd051…` when this was written |
| `SREV4` | the commit the row scripts are staged from | `f60ee471d1fabd71cad41a65f4c558b7566b8de3` |
| Manifest | SHA-256 of `scripts/SHA256SUMS` at `SREV4` (15 members) | `f47ad693fcbeebf9f1721109740474be205d520fe3b318dfe37c28ea486fe3be` |
| Tested commit | RUNBOOK and harnesses | `cb4b74038612663b8381bb18f95894c18f19ef5b` |
| `P_VERIFY` | the G0 verify packet's manifest | `f0b2da80e48af15eca47902063bb22122d932a28b0fa75bd4557f1cd155834f2` |

The packet directory is `docs/v2/evidence/release-18a018d6-successor-20261201/`. Its name is historical.

## 2. What to review now

### 2.1 Item 8b: the re-pin to CAND-M (`0da4fe66` to `bb6bcb24`)

`git diff 0da4fe66 bb6bcb24 -- docs/v2/evidence/release-18a018d6-successor-20261201/scripts/` (15 files, +219 −128; also `REPIN.diff`).

* Does row 5 (P2) allow exactly five kinds of sensitive change, each pinned to its bytes, and refuse any other?
* Is it sound to pin the candidate's application tree to itself (`TREE_APP_CAND`), given that DEV did not serve that exact commit?
* Do P1, P3 and P3b together prove the build is Classic, chosen from the database?
* Does rollback always print its restart instruction, even when its ledger check fails?

### 2.2 C8 logic and fix A′ (`bb6bcb24` to `b924365b`)

`git diff bb6bcb24 b924365b -- …/scripts/` (also `C8.diff`). `main` holds migration 120, which CAND-M does not ship, so the migration tool refused to run row 5a. Fix A′ briefly points the
production checkout's `refs/remotes/origin/main` at CAND-M while row 5a runs, after proving that the only difference is migration 120 with exact bytes.

* **This is a new kind of production write: two Git refs, for the length of the row.** Is that acceptable, and is it always undone?
* Can the refs be left open by a dropped connection, a signal, `kill -9` or a concurrent `git fetch`, and is the repair right?
* Can anything except exactly migration 120 get through the exclusion?
* Is a success line ever printed before the refs are restored?

### 2.3 C8 r4: the reboot pre-check, B22 (`b924365b` to `f60ee471`)

One new read-only script, `r1-reboot-check.sh`, used at rows 0r and 7r; RUNBOOK §4b and §4c. C8 r3 was a first version that an internal review sent back; it was never used. It exists because CAND-M's own host gate does not see scheduled reboots, automatic reboots, reboot timers or an overdue kernel.

* Can any missing file, unit or tool, or any cut connection, look like PASS?
* Is DECISION (go on only with the owner's written decision) right for a pending reboot, or should it be a STOP?
* Is anything that can reboot or restart the host missing from the checks? **Known gaps are listed in RUNBOOK §4b** and are owed at the next script revision. Can the release wait for them?
* **OD-16 was decided by the owner on 24 December:** "pause the droplet-agent-update timer for the release window". `droplet-agent-update.timer` runs hourly on production and can install a
  package. The owner stops it at row 0p and starts it again at row Z (RUNBOOK §4c). Is it certain to be started again on every way out, and is a forgotten restart visible enough? No script reports one; a
  printed check and the closing checklist do. Production's installed copy has not been read. The decision approves no sitting or date.
* An update that installs a new version starts the timer again by itself. §4c allows two pauses in one run of its steps, and one repeat of those steps in a sitting for any reason; after that the sitting ends. If row 8 has already promoted, the owner then decides at once between rollback and finishing the rows. Is that limit right?
* Is the rule in §4b for clearing a STOP strict enough?

### 2.4 B21: no colliding migration on any branch

Three branches, two of them holding migrations 121 and 122, were archived and deleted from `origin` on 24 December. Row 0's ref check then passed, and passed again on 26 and 27 December (`B21-ref-check.txt`, made by `b21-check.sh`). The rule until the morning after the
release: no migration numbered 121 or above on any `origin` branch.

* Is row 0 input 8 plus row 5a enough to enforce this? A non-colliding 121 on an unmerged branch passes.

### 2.5 Migration compatibility

* Going forward: 118 to 119 only. 119 grants `afldb_app` read access to two tables; it changes no data and has no down path.
* Rolling back: `7d92042f` runs on ledger 119, using an explicit schema-ahead acceptance. Is that safe, and is the wording clear enough under pressure?
* If a later row refuses after 119 is applied, the old release serves on 119, and a printed rule (D-R5), not a check, stops other data work. Is that enough?
* **OD-12 is an open owner decision:** whether to accept 119's grant at all. See `OD-12-RECONCILIATION.md`; `main` has moved since, so its alternative is now larger (`RELEASE-READINESS.md`, section 3). A view on it is welcome.

### 2.6 Verification manifest

* Section 0 stages the scripts from `SREV4` and refuses a wrong digest or a missing or extra file. Section 0a reads PREP on the day. Is there any way to run bytes that were not reviewed?
* **Already passed by you:** the verify packet at `P_VERIFY`, and the endpoint qualification rules, in your PASS at `7918ef7b7befd2a86ff80a665dc01943d648544c` (4 December, PR #12). Both are byte-identical today and are
  not installed. The notes in OWNER-PROCEDURE and QUALIFY-OFFHOST saying "NOT REVIEWED BY ASTRA" were written before that PASS. Part 2 will change this packet's date rule, and only that change will need you.

### 2.7 Backup endpoint: the direction has changed

**The owner will buy no machine, disk or storage subscription, and wants to use the disks already attached to the home server, streamanator.** The owner has **not accepted** the account compromise risk you identified, and has not chosen among the four options of the decision paper:

| Option | Effect on the gate |
|---|---|
| 1 | Q1 to Q7 stay. The endpoint is a second computer the owner already owns, separate from streamanator. If there is none, the release stays blocked |
| 2 | streamanator is accepted as a **non-independent** endpoint, one disk |
| 3 | as 2, with copies on several of its physical disks |
| 4 (the paper recommends it) | another class: **no endpoint**. The owner's workstation keeps the dump on its own encrypted disk, hashes it itself, and compares with production's authenticated G0a answer. Nothing streamanator says is used |

Q1 to Q7 and the verifier are unchanged today, and streamanator is still refused by both. The rule proposed for option 4 is section 3 of `docs/v2/evidence/cycle-20261227/backup-zero/OWNER-DECISION-PAPER.md` (main `93ed8955e767da793cfefa1f03ad71e335ab6231`, SHA-256 `82c145dbcd5a1dafd3ae1d48e8b5fef708a9d88183a35f884e057cc3434257b8`). Its section 4 holds the full risks. In short:

* Options 2 and 3: whoever controls streamanator's `arm` account can forge the receipt and alter every connected copy. More disks help against a failed disk, not against that.
* Option 4, all seven, none accepted yet:
  1. The workstation is a single point of trust and can make the gate say PASS. Automated sessions run there under the owner's account. The owner's personal gate call is the only control.
  2. No separate administrator or second machine confirms the backup. The date of production's last weekly restore, and that the copy lies on an internal disk, also rest on the owner's word.
  3. There is no third location: home and production lost together lose everything.
  4. After a takeover of streamanator combined with a loss of production, everything since the last copy proved good is lost: about 3 days, or up to about 5 weeks if useless files keep arriving, longer if decryption tests are skipped.
  5. If every copy of the recovery key is lost, the encrypted copies are useless.
  6. Personal data lies in three more places, encrypted, and on a release day unencrypted on the workstation for up to 3 days.
  7. Someone on streamanator can still read every new production dump through the read-only pull key.
* **Option 4 keeps streamanator from faking the gate only if production's administration key has been removed from streamanator and replaced, and Phases 0 to 4 are done.** While that key works, production can be changed before the dump is made, and the checksum then matches a bad dump. Replacing the key is a recorded preparation step; no program checks it.
* Conditions 5 to 8 of the option 4 rule rest on the owner's record, not on a program: the personal call and its transcript, no route from streamanator into the workstation, keeping the file until row N, and production's weekly restore within 9 days. The disk check cannot tell an external Thunderbolt or eSATA enclosure from an internal disk.
* All: `arm` on streamanator can log in to production and administers it until Phase 4 is done; everything except production stands in one house.

Please answer:

* Do you agree that no arrangement of disks on streamanator meets Q1 to Q4?
* Option 1: section 4.4 there replaces parts A and B of `ENDPOINT-CHECKLIST.md`. Does it meet Q1 to Q4 without weakening any? The computer would share a house, a router and a public address with streamanator, and the workstation that makes the gate calls would administer it and also hold a key to streamanator.
* Option 4: is it acceptable to replace the endpoint, for release G0 and row N only and until 30 June 2027, by a hash that the workstation computes itself? Which conditions would you add? What have we missed?
* Options 2 and 3: is a separately labelled `self-hosted-not-independent` result, with every other check kept, an honest way to record it?
* Drafts of both are on the unmerged branch `claude/c1227-351-verifier-proposal` (commit `f37eb1f24d7b3b7ff76c0fb5e64f856dc6d1b9db`, directory `docs/v2/evidence/cycle-20261227/351-verifier/`). They are not part of this release unless the owner approves one; if that happens it comes to you for a full review

### 2.8 Release acceptance

* Do rows 10 to 15 and the next morning's row N prove the release is good, and are the rollback triggers right?
* `RELEASE-READINESS.md` lists what is left. Is anything missing?

## 3. What cannot be reviewed yet (part 2)

| Item | Why not |
|---|---|
| The dated revision | no sitting date exists. It will change exactly seven literals in six scripts, the G0 date rule in `afldb-verify-call.sh`, and the pins that follow |
| `QUALIFIED-ENDPOINT` and its record, or a policy file for options 2 to 4 | the owner has not chosen a backup policy |
| `d4p4` and `qbs-run` | they need rights in containers that the owner has not authorised. Without them, `d4p4` passed 17 of 22 scenarios in ordinary containers and 21 of 22 in emulated machines; `qbs-run` passed in emulated machines, 7 of 7. Both must pass at the dated revision (`REHEARSALS.md`, section 2) |

**Dated-revision requirements:** `C8-CHANGE-RECORD.md` §5, as amended by `C8-R3-CHANGE-RECORD.md` §4 and by the 26 December `RELEASE-READINESS.md` section 3, rows 1 to 4. Part 2 will show `git diff f60ee471 <dated SREV4>` with only those seven lines; any fix of the §4b gaps comes first, as its own reviewed revision. If it shows anything else, reject it.

## 4. Evidence, and its limits

| Harness, at the tested commit unless `REHEARSALS.md` names an earlier one with identical inputs | Result |
|---|---|
| Row 5a on an isolated PostgreSQL 16, restored from a copy of the 22 December production backup (`m119`) | 180 passed, 0 failed (at `8a70d8b2`; the scripts are unchanged since) |
| Every printed RUNBOOK command, against a recording stand-in for SSH (`printed-check`) | 82 passed, 0 failed |
| The staging block, including tampered inputs (`succ4`) | 13 of 13 |
| Reboot pre-check simulation (`reboot-check-test`) | 195 passed, 0 failed, some of them recording known gaps, and including the printed OD-16 steps |
| The row scripts against real release tools and a user service (`rehearse-d4`), 26 December | 541 passed, 0 failed. The first run since C8 gave 478 passed, 60 failed, because the harness was out of date; the 26 December `REHEARSALS.md` explains each cause. **Please check that correction** |
| Access hold and use lease (`d4p4`), 27 December, ordinary containers | 17 of 22 scenarios passed, **5 failed** for want of the `SYS_PTRACE` right, not by a fault found in the scripts. 22 of 22 on 22 December with that right |
| The same (`d4p4`), 27 December, emulated machines without that right | **21 of 22**: the five above pass; `promote-checks` failed because ending the hold took 1 second instead of 0, likely the slow machine, not proven. The harness result is FAIL |
| The G0 gate end to end (`qbs-run`), 26 December, emulated machines, a day that is no sitting day | 7 of 7 scenarios passed. The committed form last passed on 4 December |
| The G0 wrapper and re-dating rules (`qbs-wrapper-test`, `qbs-redate-export-test`, `zone-rule-check`) | 89 tests, 15 of 15, 1,826 days: all passed |

`rehearse-d4` ran with temporary service units instead of unit files; the difference is committed. `g0date`, named in older records, is superseded and cannot run.

* No script in this packet has run on production in its current form.
* The branch `claude/c1227-351-verifier-proposal` is for a view only (2.7). The owner has not approved it, and no script in this packet contains it.
* The production-shaped fixture for the reboot check is modelled on November records. Production's reboot state has not been read since 24 November.
* Production's ledger and serving release were last read on 22 December and matched expectations.

Internal reviews, for context only: the re-pin (PASS-WITH-MED, fixed); the full release delta (READY-WITH-CONDITIONS, 0 critical, high or medium, 11 low); C8 r1 (MERGE-WITH-FIXES, fixed) and r2 (MERGE). C8 r3's reboot check
was MERGE-WITH-FIXES (2 medium, 7 low; all fixed in C8 r4). C8 r4 was MERGE-WITH-FIXES again (1 medium, 4 low), all in the RUNBOOK and records; they were
fixed and passed a third internal round (MERGE). The OD-16 steps were added after that; their review (round 4) was
MERGE-WITH-FIXES (1 medium, 4 low), fixed and passed in round 5 (MERGE, 3 low). Those three and the harness correction above were done on 26 December and reviewed internally (MERGE, 2 low; both corrected here). The changes of 27 December were reviewed internally (MERGE-WITH-FIXES, 3 medium, 6 low). The fixes are in this text; **their re-review was still open when this was written**. One low is left for the next RUNBOOK revision: the words "the timer steps end" in §4c do not mean that starting the timer again (steps 5 and 6) is dropped.

## 5. The answer we need

For **each** of 2.1 to 2.8: PASS, PASS WITH CONDITIONS or FAIL, with findings graded CRIT, HIGH, MED or LOW and a file and line for each. Please name the revision reviewed
(`SREV4` `f60ee471…`, manifest `f47ad693…`). A PASS covers those bytes only: a changed `SREV4` needs a new review of the difference. Part 1 passing does not approve the release. That also needs part 2 and the
owner's signed approval.
