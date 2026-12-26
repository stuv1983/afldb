# ISSUE-351 production release readiness, 27 December 2026 (cycle c1227, stream 351)

**NOT READY. NOT APPROVED. No sitting date exists.** Supersedes, for planning, [the 26 December document](../../cycle-20261226/351/RELEASE-READINESS.md), which stays as a record.
Production was not contacted. CAND-M `3439bb3f` is frozen and unchanged; `main` is `b5fcd051`.

## 1. Where it stands

* **New direction from the owner (27 December):** use the existing home server, streamanator, with a new external USB disk, and no further VPS if a self-hosted solution is achievable. The owner added: "This is NOT acceptance of the previously identified
  account compromise risk." **D-R2, OD-1 and G0 are therefore still open.**
* **The disk alone does not open the release gate.** G0 needs a copy on a machine that streamanator's `arm` account cannot control. A disk on streamanator, or two, is controlled by that account while connected. The disk is worth buying for recovery (ISSUE-352).
  **Waiting for it does not delay the release, and installing it does not start the release clock.**
* **A self-hosted way that meets the rules as written exists: a second computer the owner already owns** (not HomePi). It costs nothing extra, needs no provider answer and no change to the verifier. No record says whether such a machine exists, so **that is the first question for the owner.**
* The release scripts are unchanged: `SREV4` `f60ee471d1fabd71cad41a65f4c558b7566b8de3`, manifest `f47ad693fcbeebf9f1721109740474be205d520fe3b318dfe37c28ea486fe3be`. Last tested commit T: `40423c0158ff07724b4137e9dfc5c61bf131c45c`.
* The owner decided OD-11 on 27 December: [record](OD-11-RECORD.md). It removes the pressure of the 1 January date, not any requirement.

## 2. Every outstanding blocker

X = the first day of building the off-host endpoint, whatever it is. "Change" is against 26 December.

| # | Item | Who | Needs | State on 27 Dec | Change |
|---|---|---|---|---|---|
| 1 | **Endpoint decision** (OD-1, D-R2): which machine | owner | nothing | **open; starts the clock.** Section 4 | VPS no longer the default |
| 2 | Endpoint build | owner | 1 | the 24 Dec [checklist](../../cycle-20261224b/351/ENDPOINT-CHECKLIST.md) C to L applies to any machine. A and B are for a VPS; section 4.4 replaces them for an owned computer. Its five script hashes still match `main` | adapted |
| 3 | Production Phases 0–3, M's key and firewall line | owner, on production | OD-4; 2 for the key | open. Phase 0's root console has never been shown to work | none |
| 4 | First genuine 03:10 night and candidate evidence | cron, owner | 2, 3 | open | none |
| 5 | Qualification record, second reader, pin | owner, second reader | 4 | open; no second reader is named | none |
| 6 | Production Phase 4 (OD-3) | owner, on production | 3 | open; G0 needs it on any endpoint | none |
| 7 | **OD-12**, migration 119's grant | owner | nothing | **pending**: [reconciliation](../../cycle-20261224b/351/OD-12-RECONCILIATION.md) | replacement now larger (section 6, row 5) |
| 8 | OD-7 and OD-7a (application-tree pin; DEV evidence for Classic) | owner | nothing | open; rests on the 22 December observation | none |
| 9 | Early read-only reboot check on production | owner | nothing | prepared and simulated; **not run on production** | none |
| 10 | Sitting date and window (OD-2) | owner | a view of 1–6 | open | none |
| 11a | **Script gaps from RUNBOOK §4b**: cron jobs under neutral names, three restart forms, a neutral unit that is running now | coordinator | OD-6 answer on whether they can wait | **owed in their own reviewed `SREV4`, before the dated one.** No date in section 5 includes this work | **was missing from this table** (review L-1) |
| 11b | Dated C8 revision: seven literals, the G0 date rule, new pins | coordinator | 10, 11a; every other merge done | not started; it needs the date | none |
| 12a | At the dated revision: `rehearse-d4`, `m119` (its dated branch), printed-check, `succ4`, `reboot-check-test`, `qbs-wrapper-test`, `qbs-redate-export-test` | coordinator | 11b | none needs special permission. All passed at the undated revision | **now complete** (review L-2) |
| 12b | `d4p4` at the dated revision | coordinator | 11b | see [REHEARSALS](REHEARSALS.md) | see there |
| 12c | `qbs-run` at the dated revision | coordinator | 11b | see [REHEARSALS](REHEARSALS.md) | see there |
| 13 | **Astra's review (C10)** | Astra, asked by the owner (OD-6) | part 1: nothing; part 2: 5, 11, 12 | [packet](ASTRA-C10-PACKET.md) and [message](ASTRA-HANDOFF-MESSAGE.md) rebuilt for the new direction; **not sent** | rebuilt |
| 14 | Approval file, merge commit, tag move, `main` frozen (OD-15) | owner | 5–8, 11–13 | open | none |
| 15 | Free disk and memory reading the day before (OD-14) | owner | none | open | none |
| 16 | The sitting, rows 0 to 15 | owner and Claude | all above | none scheduled | none |
| 17 | Row N the next morning | owner | 16 | – | none |
| 18 | After the release: **OD-11-F1, ISSUE-410 checked on production**; D-R4 records; data steps under their own approvals | coordinator, owner | 17 | open, tracked in the [OD-11 record](OD-11-RECORD.md) | now a named follow-up |

## 3. The gate against streamanator plus an external disk

### 3.1 Which requirements fail

| Requirement (QUALIFY-OFFHOST section 1) | Result | Why; what a disk changes |
|---|---|---|
| Q1 not on streamanator | **fails** | the endpoint is streamanator. A disk changes nothing |
| Q2 storage streamanator does not mount | **fails** | streamanator mounts the disk. A second, unplugged disk is out of its reach, but cannot receive the 03:10 copy |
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

### 3.3 What a contract change would have to say

If the owner wanted streamanator to serve as the endpoint, all of this would be needed. **None of it is accepted, and the owner said on 27 December that the risk is not accepted.**

1. The owner sets aside the 5 December decision in writing, for one named sitting and the morning after it.
2. The text says plainly: Q1 to Q4 are not met; whoever controls streamanator can forge the receipt and destroy the copies; the external disk does not change that.
3. The verifier never calls it qualified. It prints its own label, needs its own file and its own option, expires by itself, and serves no other gate.
4. New script pins (`P_VERIFY`, the checker's pin, `SREV4`), changes to row 0, row N and `ws-v7`, and Astra's review of the change as a change to the acceptance rules.

Items 3 and part of 4 are prepared for review only, on a separate branch: section 7.

## 4. The options, and what each means for the release

Facts and costs are from stream backup-arch, `docs/v2/evidence/cycle-20261227/backup/ARCHITECTURE.md` (branch `claude/c1227-backup-arch-b`, read at `02edd2cc`; its second review was still open then). Its option names are used here.
Its recommendation is **one 1 TB disk, plus one copy that streamanator cannot change: F1 first, else E, else D.** That recommendation is about recovery. The table below is about the release.

### 4.1 Comparison

| Option | What G0 still needs | After the disk is installed | Who must decide | Verdict for the release |
|---|---|---|---|---|
| **A**: one disk on streamanator | everything: rows 1 to 6 stay open | **never opens the gate** | purchase only (ISSUE-352) | recovery only |
| **F1**: A, plus a second computer the owner owns that pulls from production itself | rows 2 to 6 as written | the disk is not needed: the computer uses under 10 GB of its own. **X is the day that computer is ready to build** | owner: name the machine (OD-1, D-R2); a second reader | **recommended.** No fee, no rule change, no provider reply. The same machine also gives the recovery copy |
| **E**: A, plus an immutable bucket | everything, **unless the contract is changed (CC-1)** | never opens the gate by itself | owner: provider account; for the gate, a new rule | recovery: second choice. Release: see CC-1 |
| **D**: two disks, one unplugged | everything | **never opens the gate** | purchase, and a monthly swap with a check on another computer | recovery only, third choice |
| VPS | rows 2 to 6 as written | not related | owner: purchase, and the Q2 basis | meets the rules; no longer the default. The fallback with the least new work if no computer exists |
| **CC-1**: a locked bucket object as the receipt (needs E) | rows 3 and 6; an upload step and a verifier class, neither of which exists; Astra; the owner's signature | not related | owner: the new rule in ARCHITECTURE section 5, and a new account | possible, slower than F1 or a VPS. Loses Q1 to Q7 as evidence and puts the trust in the provider and the workstation |
| **CC-2**: streamanator accepted for one sitting | rows 3, 4 and 6 on streamanator, plus section 3.3. **First: `arm` out of `sudo`, `docker`, `lxd` and `adm`, and an unplugged copy of the sitting day's dump** | the gate does not read the disk; it could hold that unplugged copy | owner: the signed decision in [D-R2-OPTIONS](../../overnight-20261222/351/D-R2-OPTIONS.md) section 8. Two gate uses, not after 31 January 2027 | **not recommended.** It gives up independence, the owner has said the risk is not accepted, and it is **not faster** than F1 |

### 4.2 Time

The gate never waits for a disk. It waits for an endpoint, two production sessions, one night and two reviews.

* **F1 and a VPS** follow section 5 as it stands. A VPS adds the provider's reply on Q2.
* **CC-2** saves the build of one machine, but adds the changes to `arm`'s groups, a script change and its review by Astra. No time advantage.
* **CC-1** adds the upload step, a new verifier class, their tests and reviews. Nothing of it is written, so no time can be given.

### 4.3 Which decision signs what

* **D-R2** chooses the class of endpoint; **OD-1** names the machine. F1 needs both, in one sentence: "D-R2 and OD-1: I keep Q1 to Q5. The endpoint is my computer (name), which streamanator has never administered." The owner may write that only if it is true of the machine.
* **G0** is not signed. It is a program's answer on the day, and stays STOP until then.
* **Buying the disk** decides none of them.

### 4.4 Checklist for an owned computer (replaces parts A and B of the 24 December checklist)

- [ ] The machine is not streamanator, not HomePi, not a virtual machine on either, and not the workstation where the gate calls are made.
- [ ] Reinstalled from official Ubuntu 24.04 media written on the workstation. A machine that streamanator ever logged in to is reinstalled first, without exception.
- [ ] At least 20 GB free on an internal disk mounted at, or holding, `/mnt/ssd/afldb-offhost-prod`. No network filesystem on the machine at all, for any mount (Q2).
- [ ] Never opened to streamanator: no key, account, share or backup job from it. The household backup must not include this machine (Q3, Q4).
- [ ] The machine's own firewall admits SSH from the workstation's address only, on IPv4 and IPv6. The home network does not do this by itself (Q4).
- [ ] On and awake at 03:10 every night: sleep off, automatic restart after a power cut on, automatic reboot outside 02:30–04:00.
- [ ] The owner can sit at it: keyboard and screen for the root console and the paper fingerprint.
- [ ] Production's firewall admits the home's public address. If that address changes, the pull stops and alarms. **streamanator uses the same address today, likely; not checked here.**
- [ ] Keeps a longer history than the pull's 30 files, by the 30 daily, 12 weekly, 12 monthly rule (ARCHITECTURE section 2): otherwise bad new dumps would push the good ones out in about 26 days. This is for recovery, not for the gate.
- [ ] Then parts C to L of the 24 December checklist, unchanged, reading "provider account" lines as not applicable.

**The endpoint scripts and runbooks were written and rehearsed for a VPS; nobody has tried them on a home computer.** Allow a day for surprises.

What F1 does not give: it stands in the same house as streamanator, so one fire or theft can take both. Q1 to Q7 allow that. Production's own copies are elsewhere.

## 5. Timeline: conditional only

**Nobody has promised any of these times, and none is a commitment.** Order: X build the endpoint; X+1 production Phases 0–3; X+2 the first 03:10 night, record, second reader; X+3 pin, Phase 4 and dated revision; then Astra's review (**A** days),
one day for the approval, and the sitting. **Earliest sitting: X + 5 + A** in working days, each step succeeding first time. A VPS adds the provider's reply. A failed night adds a day.

**Not included in any date:** the §4b script revision (row 11a) with its own review, a reboot of production in its own window, and Astra's part 1, which should start earlier.

Public holidays in Victoria: Mon 28 Dec, Fri 1 Jan, Tue 26 Jan. No one is assumed to be available on a weekend or holiday; the 03:10 job runs every day.

| Example | X | Assumptions | Sitting | Row N |
|---|---|---|---|---|
| Earliest imaginable | Wed 30 Dec | the owner names a computer that is ready; production work on Thu 31 Dec; Astra one business day; no fault | Thu 7 Jan 2027 | Fri 8 Jan |
| **Planning case** | Mon 4 Jan | Astra three business days; no findings | Thu 14 Jan 2027 | Fri 15 Jan |
| Planning case with one round of findings | Mon 4 Jan | one day to fix, one to review, three more for Astra | Thu 21 Jan 2027 | Fri 22 Jan |
| Decision a week later, no findings | Mon 11 Jan | as the planning case | Thu 21 Jan 2027 | Fri 22 Jan |

**If the endpoint is decided in the first week of January, the second half of January is realistic; without that decision no date is.** Astra's last review of this family went FAIL, FAIL, PASS, so the third line is as realistic as the second. With row 11a included, add its review time. Do not put the ISSUE-352 R7 step on the same day as the sitting.

## 6. Outdated assumptions found this time

| # | Record says | Now | Effect |
|---|---|---|---|
| 1 | "Vultr Melbourne is retained as the preferred option" (24 and 26 Dec); OD-1 is a purchase | the owner prefers no VPS | OD-1 becomes "which machine". The Q2 provider question exists only for a VPS |
| 2 | OD-11 is conditional on the release missing 1 January | decided without that condition on 27 Dec | new record; the old one is marked superseded |
| 3 | `d4p4` and `qbs-run` wait for the owner's docker authorisation | the owner authorised non-privileged containers only | [REHEARSALS](REHEARSALS.md) |
| 4 | The blocker table is complete | rows 11a and 12a were not | corrected above |
| 5 | Replacing CAND-M would bring 59 merges and 221 non-record files | 69 first-parent merges and 289 files, by the same count | the recommendation to keep CAND-M is stronger again |
| 6 | DEV serves `a654b383…` | DEV serves `ef78be21cfed-269cml85JbJifzk4IrNIR` | none; OD-7a rests on 22 December |

## 7. The prepared verifier change (review only)

Branch `claude/c1227-351-verifier-proposal`, `docs/v2/evidence/cycle-20261227/351-verifier/`: two patches for option CC-2 with their tests. No code was prepared for CC-1: it depends on a provider's interface that cannot be tested without an account. **It must never be merged into the verifier without the owner's explicit approval.** The branch changes no live
script: the patches are applied only to a scratch copy inside the tests. Without a signed acceptance file, streamanator is still refused, exactly as today. **This exists so that the owner can see what the alternative really is, not because it is recommended.**

## 8. B21, B22, migration 119, rollback and sequence

* **B21** (no colliding migration on any branch): see [the output](B21-ref-check.txt). The rule stays until row N closes: no migration numbered 121 or above on any `origin` branch.
* **B22** (reboot check): simulation result in [REHEARSALS](REHEARSALS.md). Not run on production.
* **Migration 119** goes 118 to 119 only, adds read access to two tables for `afldb_app`, and changes no data. OD-12 is still the owner's to decide.
* **Rollback** returns to the retained `7d92042f` and leaves 119 applied. Unchanged since 26 December.
* **Sequence** of production work: Phase 0 (root console) and the reboot check first, since neither needs the endpoint; then Phases 1–3; the first night; Phase 4; then the release rows. One endpoint decision does not shorten this.

## 9. Owner decisions, in the order they matter

| Decision | Options | Recommendation | If deferred |
|---|---|---|---|
| **OD-1 with D-R2**: which endpoint | (1) a computer you own (F1); (2) a VPS; (3) CC-1; (4) CC-2 | **(1) if you have one.** If not, (2) is the only other option that meets the rules as written; (3) and (4) change them | no release date can exist |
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
