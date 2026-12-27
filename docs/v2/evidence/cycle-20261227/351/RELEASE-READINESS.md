# ISSUE-351 production release readiness, 27 December 2026 (cycle c1227, stream 351)

**NOT READY. NOT APPROVED. No sitting date exists.** Supersedes, for planning, [the 26 December document](../../cycle-20261226/351/RELEASE-READINESS.md), which stays as a record.
Production was not contacted. CAND-M `3439bb3f` is frozen and unchanged; `main` is `b5fcd051`.

## 1. Where it stands

* **Direction from the owner (27 December, second instruction):** no purchase of a disk, VPS, NAS or storage subscription. Use the storage already attached to the home server, streamanator. "I have not yet accepted additional backup risk."
  **D-R2, OD-1 and G0 are therefore still open.** An earlier instruction of the same day had preferred a new external disk; that is withdrawn.
* **OD-1 is no longer "buy an endpoint". It is "which backup policy does the owner adopt?"** The four options are in the decision paper of stream backup-arch, [OWNER-DECISION-PAPER.md](../backup-zero/OWNER-DECISION-PAPER.md) (main `93ed8955e767da793cfefa1f03ad71e335ab6231`, SHA-256 `82c145dbcd5a1dafd3ae1d48e8b5fef708a9d88183a35f884e057cc3434257b8`). **Its section 3 is the only source for the option 4 rule and its section 4 for the risks.** If this document and the paper differ, the paper is right about the options and this one about the release.
* **As the rules stand, no disk on streamanator can open the release gate**, however many there are. G0 needs a copy on a machine that streamanator's `arm` account cannot control. Either such a machine is found among what the owner already owns (option 1), or the owner changes the rule (options 2 to 4).
* The release scripts are unchanged: `SREV4` `f60ee471d1fabd71cad41a65f4c558b7566b8de3`, manifest `f47ad693fcbeebf9f1721109740474be205d520fe3b318dfe37c28ea486fe3be`. Last tested commit T: `cb4b74038612663b8381bb18f95894c18f19ef5b`.
* The owner decided OD-11 on 27 December: [record](OD-11-RECORD.md). It removes the pressure of the 1 January date, not any requirement.

## 2. Every outstanding blocker

X = the first day of building the off-host endpoint, whatever it is. "Change" is against 26 December.

| # | Item | Who | Needs | State on 27 Dec | Change |
|---|---|---|---|---|---|
| 1 | **Backup policy** (OD-1, D-R2): option 1, 2, 3 or 4 | owner | the decision paper | **open; starts the clock.** Section 4 | a policy, no longer a purchase |
| 1b | Only for options 2 to 4: the gate amendment reviewed and merged, and row 0, row N, `ws-v7` and `ws-accept` changed to match, as a new `SREV4` | coordinator, Astra | 1 | verifier part prepared, **unmerged**: section 7. The row scripts are not written | new |
| 2 | Endpoint ready: an owned computer (option 1), or streamanator prepared (2 to 4) | owner | 1 | the 24 Dec [checklist](../../cycle-20261224b/351/ENDPOINT-CHECKLIST.md) C to L applies to either. A and B are for a VPS; section 4.4 replaces them. Its five script hashes still match `main` | adapted |
| 3 | Production Phases 0–3, M's key and firewall line | owner, on production | OD-4; 2 for the key | open. Phase 0's root console has never been shown to work | none |
| 4 | First genuine 03:10 night and candidate evidence | cron, owner | 2, 3 | open | none |
| 5 | Qualification record (option 1) or signed policy file (2 to 4), second reader, commit | owner, second reader | 4 | open; no second reader is named | none |
| 6 | Production Phase 4 (OD-3) | owner, on production | 3 | open; G0 needs it on any endpoint | none |
| 7 | **OD-12**, migration 119's grant | owner | nothing | **pending**: [reconciliation](../../cycle-20261224b/351/OD-12-RECONCILIATION.md) | replacement now larger (section 6, row 5) |
| 8 | OD-7 and OD-7a (application-tree pin; DEV evidence for Classic) | owner | nothing | open; rests on the 22 December observation | none |
| 9 | Early read-only reboot check on production | owner | nothing | prepared and simulated; **not run on production** | none |
| 10 | Sitting date and window (OD-2) | owner | a view of 1–6 | open | none |
| 11a | **Script gaps from RUNBOOK §4b**: cron jobs under neutral names, three restart forms, a neutral unit that is running now | coordinator | OD-6 answer on whether they can wait | **owed in their own reviewed `SREV4`, before the dated one.** No date in section 5 includes this work | **was missing from this table** (review L-1) |
| 11b | Dated C8 revision: seven literals, the G0 date rule, new pins | coordinator | 10, 11a; every other merge done | not started; it needs the date | none |
| 12a | At the dated revision: `rehearse-d4`, `m119` (its dated branch), printed-check, `succ4`, `reboot-check-test`, `qbs-wrapper-test`, `qbs-redate-export-test` | coordinator | 11b | none needs special permission. All passed at the undated revision | **now complete** (review L-2) |
| 12b | `d4p4` at the dated revision | coordinator | 11b | open. At the undated revision, without special rights: 17 of 22 in ordinary containers, 21 of 22 in emulated machines. Each scenario passed once, no run passed all ([REHEARSALS](REHEARSALS.md)) | nearly covered without special rights |
| 12c | `qbs-run` at the dated revision | coordinator | 11b | open. At the undated revision it passed in emulated machines, without special rights (7 of 7, 26 December). Last pass of the committed form 4 December at `d2515d58`; its inputs are unchanged | covered without special rights, in emulated machines only |
| 13 | **Astra's review (C10)** | Astra, asked by the owner (OD-6) | part 1: nothing; part 2: 5, 11, 12 | [packet](ASTRA-C10-PACKET.md) and [message](ASTRA-HANDOFF-MESSAGE.md) rebuilt for the new direction; **not sent** | rebuilt |
| 14 | Approval file, merge commit, tag move, `main` frozen (OD-15) | owner | 5–8, 11–13 | open | none |
| 15 | Free disk and memory reading the day before (OD-14) | owner | none | open | none |
| 16 | The sitting, rows 0 to 15 | owner and Claude | all above | none scheduled | none |
| 17 | Row N the next morning | owner | 16 | – | none |
| 18 | After the release: **OD-11-F1, ISSUE-410 checked on production**; D-R4 records; data steps under their own approvals | coordinator, owner | 17 | open, tracked in the [OD-11 record](OD-11-RECORD.md) | now a named follow-up |

## 3. The gate against streamanator and its disks

### 3.1 Which requirements fail

| Requirement (QUALIFY-OFFHOST section 1) | Result | Why; what a disk changes |
|---|---|---|
| Q1 not on streamanator | **fails** | the endpoint is streamanator. More disks change nothing |
| Q2 storage streamanator does not mount | **fails** | streamanator controls every disk attached to it, mounted or not |
| Q3 credentials `arm` never held | **fails** | `arm` administers the host, and automated sessions use its key |
| Q4 no administrative route from streamanator | **fails** | it is its own route |
| Q5 pull account not root-equivalent | **fails today** | `arm` is in `sudo`, `docker` and `lxd` (read again 26 Dec 20:32Z). It could pass if the owner removes all three |
| Q6 verifier installed by the endpoint's own admin path | **fails today** | needs an administrator who does not come from `arm` |
| Q7 a scheduled 03:10 night with receipts | not met yet | needs the r10 pull scripts and production Phase 3. The only one time alone can solve |

Four of seven fail by definition, so no work on streamanator can change them. The owner's decision of 5 December, still in force, requires Q1 to Q5 for the endpoint.

### 3.2 What is checked by program, and what only by record

| Checked by program | Where |
|---|---|
| the endpoint is not named streamanator, not at its address, and does not use its host key | wrapper `afldb-verify-call.sh`: `DENY_RE`, `qual_endpoint`, `qual_hostkey` |
| a pin exists, is well formed, and its record has the stated SHA-256; no pin means `OWNER VERDICT G0 STOP` | wrapper |
| the pin is committed, reviewed, current, and the one the calls used | gate checker `afldb-gate-accept.sh`, `--pin-rev` |
| dispatch at 03:10 by cron, receipt, completion, and a fresh hash equal to production's | wrapper, five evidence fields |
| production's owner checks after Phase 4 | gate checker |
| **Only by record and second reader** | **Q1 to Q5 themselves.** QUALIFY-OFFHOST says so: "The wrapper cannot check them" |

So a program would not notice a machine that is independent in name only. That is why the second reader is a blocker and not a formality.

### 3.3 What a contract change has to say

For options 2 to 4 the rule itself changes. **None of this is accepted.** Exact wording and code are on the branch of section 7.

| | Options 2 and 3 | Option 4, "owner-held copy" |
|---|---|---|
| Who gives the evidence | streamanator | **the owner's workstation**: it hashes the file on its own disk and compares with production's authenticated answer. Nothing streamanator says is used |
| Can streamanator's `arm` make the gate pass? | **yes** | **no, but only once production Phases 0 to 4 are done and pass that day, and production's administration key has been removed from streamanator and replaced.** While that key works, someone on streamanator can change production before the dump is made, and the checksum then matches a bad dump |
| Can it destroy the copy? | yes | no, if nothing on streamanator can reach the workstation |
| Q1 to Q5 | Q1 to Q5 set aside: Q1 to Q4 fail, Q5 by record | not met: there is no endpoint. The workstation both judges and holds the copy |
| Q6, Q7, the 03:10 records | **not met today, and still required before a sitting** | not used: they would be streamanator's word. The hash alone proves it is that day's dump |
| Label on every result | `self-hosted-not-independent` | `endpoint=owner-held-copy independent-storage=yes independent-administration=no` |
| Production's half of G0, the owner checks, freshness, access epoch, review binding | kept | kept |
| Ends | at most a year after signing; one file per sitting | 30 June 2027 at the latest, or when an endpoint is qualified; one file per sitting |

**What option 4 gives up:** the workstation is a single point of trust. Whoever controls it can make the gate pass, and automated sessions already run there under the owner's account. The owner makes the gate call personally and keeps the transcript; that is a promise, not a barrier. The paper's section 4 lists **all seven risks** the owner would accept, among them: up to about 5 weeks of data or more lost after a takeover of streamanator together with a loss of production, useless archives if every recovery key is lost, and unencrypted personal data on the workstation for up to 3 days.

All three need new script pins, changed row scripts (row 1b), and Astra's review as a change to the acceptance rules.

## 4. The options, and what each means for the release

The architecture, costs and risks of each option are the paper's subject, not this document's. Merged facts from the first round: `docs/v2/evidence/cycle-20261227/backup/ARCHITECTURE.md`; its purchase advice is withdrawn.

### 4.1 Comparison

| Option | Does the gate change? | What the release still needs | What is given up | Extra money |
|---|---|---|---|---|
| **1. Keep every requirement** | no | **a second computer the owner already owns** (not HomePi, not the workstation), qualified as written: rows 2 to 6. No record says whether one exists. **If none exists, the release stays blocked** | nothing | none |
| **2. streamanator as it is, improved** | yes | rows 1b to 6 on streamanator | independence of the receipt and of the copy. One disk | none |
| **3. streamanator, several of its physical disks** | yes, the same change | as 2, and the second-disk copy installed, rehearsed and checked | independence, as 2. One failed disk is covered | none |
| **4. Strongest combination, with a copy on the workstation** (the paper recommends it) | yes, **another change**: section 3.3 | rows 1b, 3, 5 (policy file) and 6; the encrypted archive and the copy job to the workstation, installed and tested; production's administration key replaced; the 03:10 pull switched to the new directory and seen to work. **Rows 2 and 4 fall away**: no endpoint, no qualifying night | a separate administrator. The workstation judges and holds the copy. The seven risks of the paper's section 4 | none |

**Options 2 and 3 are the same for the gate:** someone who controls streamanator can make it pass. **Option 4 is not:** once Phases 0 to 4 are done **and production's administration key is gone from streamanator and replaced**, that person can stop a release but not fake one. Until both are true, option 4 is no better for the gate.

A VPS and a storage bucket would also give independence. The owner has excluded both; they are not offered here.

### 4.2 Time

The gate waits for the owner's decision, two production sessions and Astra; options 1 to 3 also for one 03:10 night. Options 2 to 4 save building a machine but add row 1b, and option 4 also the archive, the workstation copy and the key replacement. **None is clearly faster than option 1 with a computer that is ready.** Section 5.

### 4.3 Which decision signs what

* **D-R2** chooses the rule (keep Q1 to Q5, or set them aside); **OD-1** names the machine. For option 1: "D-R2 and OD-1: I keep Q1 to Q5. The endpoint is my computer (name), which streamanator has never administered." The owner may write that only if it is true of the machine. For options 2 to 4: the wording in the paper.
* **G0** is not signed. It is a program's answer on the day, and stays STOP until then.

### 4.4 Checklist for the endpoint (replaces parts A and B of the 24 December checklist)

**Option 1, an owned computer**

- [ ] The machine is not streamanator, not HomePi, not a virtual machine on either, and not the workstation where the gate calls are made.
- [ ] Reinstalled from official Ubuntu 24.04 media written on the workstation. A machine that streamanator ever logged in to is reinstalled first, without exception.
- [ ] At least 20 GB free on an internal disk mounted at, or holding, `/mnt/ssd/afldb-offhost-prod`. No network filesystem on the machine at all, for any mount (Q2).
- [ ] Never opened to streamanator: no key, account, share or backup job from it. The household backup must not include this machine (Q3, Q4).
- [ ] The machine's own firewall admits SSH from the workstation's address only, on IPv4 and IPv6. The home network does not do this by itself (Q4).
- [ ] On and awake at 03:10 every night: sleep off, automatic restart after a power cut on, automatic reboot outside 02:30–04:00.
- [ ] The owner can sit at it: keyboard and screen for the root console and the paper fingerprint.
- [ ] Production's firewall admits the home's public address. If that address changes, the pull stops and alarms.
- [ ] Then parts C to L of the 24 December checklist, unchanged, reading "provider account" lines as not applicable.

The endpoint scripts were written and rehearsed for a VPS; **nobody has tried them on a home computer.** Allow a day for surprises. It stands in the same house as streamanator, which Q1 to Q7 allow.

**Options 2 and 3, streamanator**

- [ ] The policy is signed, and the amendment and the changed row scripts are reviewed and merged.
- [ ] `arm` is out of `sudo`, `docker` and `lxd`, or the signed text says that it is not.
- [ ] The r10 pull scripts and the verifier role are installed by an administrator who does not come from `arm` (Q6). **This changes a live backup job and is not authorised yet.** The working 03:10 pull stays until its replacement has run.
- [ ] A copy pulled to streamanator was fully restored into a disposable database within 35 days before the sitting.
- [ ] Option 3: the second-disk copy has run and been verified; its disk was identified as a separate physical device.
- [ ] Then parts C to L of the 24 December checklist where they do not conflict with the signed policy. **The conflicts have not been worked through line by line; that belongs to row 1b.**

**Option 4, the workstation** (a working list; section 3 of the paper is the rule)

Before the sitting, each done and recorded:

- [ ] The policy is signed, and the amendment and the changed row scripts are reviewed and merged with the owner's separate approval.
- [ ] Production Phases 0 to 4 are done.
- [ ] **In the same session as Phase 3, the 03:10 pull is switched to production's new directory, and the next morning a new dump has arrived.** Without this no nightly dump reaches streamanator or the workstation.
- [ ] **Production's administration key is removed from streamanator and replaced.**
- [ ] The archives report healthy, the newest workstation copy is at most 3 days old, and a decryption test passed in the last 35 days.
- [ ] No shared folder, login, remote control or backup job from streamanator reaches the workstation.
- [ ] Production's scheduled weekly restore succeeded within the 9 days before the sitting day. **The owner reads this on production and enters the date; no program checks that it ran.** G0 stops only on a recorded failure. For row N the date is still counted from the sitting day.

On the day, and after:

- [ ] That day's dump lies unencrypted, under its own name, in one folder outside the archive: neither shared nor synchronised, readable by the owner's account only, on the workstation's own encrypted internal disk. An external Thunderbolt or eSATA enclosure can look internal to the program; that it is internal rests on the owner's word.
- [ ] After 03:10 the owner makes the gate call personally, in their own window, with `--local-copy <file>`, **and keeps the transcript**.
- [ ] The file stays until row N has passed. Row N needs its own file and its own check the next day.
- [ ] **Both files are deleted on the day row N passes, at the latest on day D + 3; if the sitting is cancelled, the same day. The deletion is recorded.** They hold accounts, password hashes and e-mail addresses.

## 5. Earliest release per option: conditional only

**Nobody has promised any of these times, and none is a commitment.** A = Astra's working days for the final review. X = the first working day after the owner's decision on which work starts. Each step is assumed to succeed first time.

Order for option 1: X build the computer; X+1 production Phases 0–3; X+2 the first 03:10 night, record, second reader; X+3 pin, Phase 4 and dated revision; Astra; one day for the approval; the sitting. For options 2 and 3, X is spent on row 1b and preparing streamanator instead of building. For option 4, X is spent on row 1b; X+1 on installing the archive and the workstation copy and on Phases 0–3 with the switched pull; X+2 on seeing the new dump arrive, the decryption test and the key replacement; X+3 on the policy file, Phase 4 and the dated revision. **This was counted again on 27 December: the first count left out the archive, its test and the key, and came out one day too early.**

| Option | Condition | Earliest sitting | If X is Mon 4 Jan and A is 3 | The same, with one round of findings |
|---|---|---|---|---|
| **1** | an owned, separate computer exists and is ready | X + 5 + A | Thu 14 Jan 2027 | Thu 21 Jan |
| **1** | no such computer | **none: blocked** | – | – |
| **2** | the owner signs option 2; row 1b takes one day | X + 5 + A | Thu 14 Jan | Thu 21 Jan |
| **3** | as 2, plus one day to install and check the second copy | X + 6 + A | Mon 18 Jan (Fri 15 would put row N on a Saturday) | Wed 27 Jan |
| **4** | the owner signs option 4; row 1b takes one day; the archive tool and the copy job are finished and reviewed before X, which they are not yet | X + 5 + A at best, **not before option 2** | Thu 14 Jan | Thu 21 Jan |

* The day counts for row 1b, the second copy and the workstation copy are assumptions, not measurements: the row scripts have not been changed and neither the archive nor a copy job has been installed. **One day between options is less than the uncertainty of any of them.** **Astra may need longer for options 2 to 4**, because the acceptance rule itself changes.
* One round of findings is one day to fix, one to review and three more for Astra. Astra's last review of this family went FAIL, FAIL, PASS, so the last column is as realistic as the one before it.
* **Not included in any date:** the §4b script revision (row 11a) with its own review, a reboot of production in its own window, and Astra's part 1, which should start earlier.
* Public holidays in Victoria: Mon 28 Dec, Fri 1 Jan, Tue 26 Jan. No one is assumed to be available on a weekend or holiday; the 03:10 job runs every day.

**If a policy is chosen in the first week of January, the second half of January is realistic; without that decision no date is.** Do not put the ISSUE-352 R7 step on the same day as the sitting.

## 6. Outdated assumptions found this time

| # | Record says | Now | Effect |
|---|---|---|---|
| 1 | "Vultr Melbourne is retained as the preferred option" (24 and 26 Dec); OD-1 is a purchase | the owner will buy nothing | OD-1 becomes "which backup policy". The Q2 provider question lapses |
| 2 | OD-11 is conditional on the release missing 1 January | decided without that condition on 27 Dec | new record; the old one is marked superseded |
| 3 | `d4p4` and `qbs-run` wait for the owner's docker authorisation | the owner authorised non-privileged containers only | [REHEARSALS](REHEARSALS.md) |
| 4 | The blocker table is complete | rows 11a and 12a were not | corrected above |
| 5 | Replacing CAND-M would bring 59 merges and 221 non-record files | 69 first-parent merges and 289 files, by the same count | the recommendation to keep CAND-M is stronger again |
| 6 | DEV serves `a654b383…` | DEV serves `ef78be21cfed-269cml85JbJifzk4IrNIR` | none; OD-7a rests on 22 December |

## 7. The prepared gate amendment (review only)

Branch `claude/c1227-351-verifier-proposal`, `docs/v2/evidence/cycle-20261227/351-verifier/`: `AMENDMENT.md` (rules kept and set aside, what is lost, the policy files) and two separate sets of patches with their tests: `option-4/` and `options-2-3/`. Approving option 4 does not bring in any code that accepts streamanator. **It must never be merged without the owner's explicit approval.** The branch changes no live
script: the patches are applied only to a scratch copy inside the tests. Without a signed policy file streamanator is still refused, exactly as today, and with one every control that is not amended still stops the gate. **It exists so that the owner can choose on real wording. It recommends nothing.**

## 8. B21, B22, migration 119, rollback and sequence

* **B21** (no colliding migration on any branch): see [the output](B21-ref-check.txt). The rule stays until row N closes: no migration numbered 121 or above on any `origin` branch.
* **B22** (reboot check): simulation result in [REHEARSALS](REHEARSALS.md). Not run on production.
* **Migration 119** goes 118 to 119 only, adds read access to two tables for `afldb_app`, and changes no data. OD-12 is still the owner's to decide.
* **Rollback** returns to the retained `7d92042f` and leaves 119 applied. Unchanged since 26 December.
* **Sequence** of production work: Phase 0 (root console) and the reboot check first, since neither needs the endpoint; then Phases 1–3; the first night; Phase 4; then the release rows. One endpoint decision does not shorten this.

## 9. Owner decisions, in the order they matter

| Decision | Options | Recommendation | If deferred |
|---|---|---|---|
| **OD-1 with D-R2**: which backup policy | options 1 to 4 of the decision paper | the paper's. For the release alone: **option 1 if you own a spare, separate computer**, since it costs nothing and gives up nothing; otherwise **option 4** is the least weak of the three that change the rule, and gives up a separate administrator | no release date can exist |
| **OD-6** Astra | send part 1 now; or everything later | send part 1 on the first business day after this branch is merged | findings arrive late, when they cost most |
| **OD-12** migration 119 | accept with a required follow-up; or decline and replace the candidate | accept with the follow-up | no approval, tag or sitting |
| **OD-3, OD-4** production Phases 0–4 | approve named days; or not | approve; try the root console and the read-only reboot check early | the endpoint cannot receive its first night |
| **Second reader** for the qualification | name a person | someone other than whoever builds the machine | the pin cannot be made |
| **R7 date (ISSUE-352)** | Thu 7 January; or after row N | after row N. D-HO-7 still needs your written decision | nothing is dropped |
| OD-2 date, OD-7 and 7a, OD-14, OD-15 | as [recorded on 22 Dec](../../overnight-20261222/351/OWNER-DECISIONS.md), without its dates | OD-2 after row 4; others unchanged | needed by rows 8, 10, 14 and 15 |

Already decided, not reopened: OD-11 and OD-16. Neither approves a sitting.

## 10. After this release

1. Row N, then OD-11-F1 (ISSUE-410 on production) and the D-R4 records.
2. ISSUE-432's migration may then be renumbered if needed, reviewed and pushed.
3. **The next release** must carry ISSUE-425 (a) and (c), if OD-12 is accepted as recommended, and ISSUE-429, 433 and 437. **Until that release serves, do not settle 2027 fixtures on production.** This is a rule, not a check.
4. ISSUE-383/384, ISSUE-408 and ISSUE-409 data steps on production, each under its own approval.
