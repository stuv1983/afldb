# ISSUE-351 production release readiness, 26 December 2026 (cycle c1226, stream 351)

**NOT READY. NOT APPROVED. No sitting date exists.** Supersedes, for planning, [the 24 December document](../../cycle-20261224b/351/RELEASE-READINESS.md), which stays as a record.
Production was not contacted. CAND-M `3439bb3f` is frozen and unchanged; `main` is `95ccc05f`.

## 1. Where it stands

* **The release still waits for the owner to authorise the off-host backup endpoint (OD-1).** Nothing done in this cycle can replace that decision, and no release date can be given without it.
* The release scripts have not changed: `SREV4` `f60ee471d1fabd71cad41a65f4c558b7566b8de3`, manifest `f47ad693fcbeebf9f1721109740474be205d520fe3b318dfe37c28ea486fe3be`.
* **New tested commit T: `40423c0158ff07724b4137e9dfc5c61bf131c45c`.** It changes the RUNBOOK (review lows R5-L1 to R5-L3) and two test harnesses.
* **`rehearse-d4` was run for the first time since C8, and first failed: 478 passed, 60 failed.** The harness was out of date, not the scripts; see [REHEARSALS](REHEARSALS.md). After the correction: 541 passed, 0 failed, 0 skipped.
* This cycle's owner instruction makes no new ISSUE-351 decision. Section 5 lists what is open.

## 2. Every outstanding blocker

X = the day the owner authorises the endpoint purchase. Numbers are those of the 24 December table. "Change" is against that table.

| # | Item | Who | Needs | State on 26 Dec | Change |
|---|---|---|---|---|---|
| 1 | Endpoint decision and purchase (OD-1), with the Q2 basis | owner | nothing | **open; starts the clock** | none |
| 2 | Endpoint account and build | owner | 1 | [checklist](../../cycle-20261224b/351/ENDPOINT-CHECKLIST.md) A to H; its five script hashes still match `main` `95ccc05f` | re-checked |
| 3 | Production Phases 0–3, M's key and firewall line | owner, on production | OD-4; 2 for the key | open. Phase 0's root console has never been shown to work | none |
| 4 | First genuine 03:10 night and candidate evidence | cron, owner | 2, 3 | open | none |
| 5 | Qualification record, second reader, pin | owner, second reader | 4 | open; no second reader is named | none |
| 6 | Production Phase 4 (OD-3) | owner, on production | 3 | open; G0 needs it | none |
| 7 | **OD-12**, migration 119's grant | owner | nothing | **pending**: [reconciliation](../../cycle-20261224b/351/OD-12-RECONCILIATION.md); see section 3, row 9 | alternative now larger |
| 8 | OD-7 and OD-7a (application-tree pin; DEV evidence for Classic) | owner | nothing | open; see section 3, row 6 | wording |
| 9 | Early read-only reboot check on production, and a reboot in an owned window if it says so | owner | nothing | prepared, simulated, run read-only on DEV; **not run on production** | re-verified |
| 10 | Sitting date and window (OD-2) | owner | a view of 1–6 | open; the date recommended on 22 Dec (Wed 30 Dec) is no longer possible | outdated option removed |
| 11 | Dated C8 revision: seven literals, the G0 date rule, new pins | coordinator | 10; every other merge done | not started; it needs the date. Two steps of its procedure are corrected in section 3 | corrected |
| 12a | `rehearse-d4` | coordinator | nothing extra | **run without privileges at T**; to be repeated at the dated revision, by the same route | **no longer needs authorisation** |
| 12b | `d4p4` | coordinator | 11; **owner's authorisation for docker** | not run; root containers are essential to it. Reduced checks passed | narrowed |
| 12c | `g0date` | – | – | **superseded.** It cannot run at any current or dated revision. Its replacements ran and passed, except `qbs-run`, which needs docker | **removed as an item** |
| 13 | **Astra's review (C10)** | Astra, asked by the owner (OD-6) | part 1: nothing; part 2: 5, 11, 12 | [packet](ASTRA-C10-PACKET.md) and [message](ASTRA-HANDOFF-MESSAGE.md) rebuilt; **not sent** | rebuilt |
| 14 | Approval file, merge commit, tag move, `main` frozen (OD-15) | owner | 5–8, 11–13 | open | none |
| 15 | Free disk and memory reading the day before (OD-14) | owner | none | open | none |
| 16 | The sitting, rows 0 to 15 | owner and Claude | all above | none scheduled | none |
| 17 | Row N the next morning | owner | 16 | – | none |
| 18 | After the release: D-R4 records, ISSUE-410 production check, data steps under their own approvals | coordinator, owner | 17 | see section 6 | extended |

B21 (branches) and B22 (reboot check) remain closed in preparation, and were both checked again: section 4.

## 3. Outdated assumptions found

| # | Record says | Now | Effect |
|---|---|---|---|
| 1 | `g0date` is owed at the dated revision (24 Dec readiness row 12, C8 record §5 step 6, Astra packet §3) | It stops before contacting any host: the G0 core has had no date in it since 4 December, and `g0date` looks for one. Its replacements are named in the 4 December [record](../../qualify-before-sitting-20261204/README.md) | remove it from the plan; RUNBOOK §5 item 13(b) corrected |
| 2 | `rehearse-d4` needs special authorisation for user units | The units can be transient (`systemd-run --user`), which needs no privilege | runs in a normal cycle |
| 3 | `rehearse-d4` was updated for C8 and only its execution was owed | Two parts were missed: its fixture repositories did not satisfy row 0's ref check, and one count expected fourteen members | corrected in T |
| 4 | "The owner reinstalls the verify packet" at the re-dating (C8 record §5 step 4) | Nothing of this packet is installed yet. The first installation is in Phases 0–3. A re-dating changes the workstation wrapper and the manifest, not an installed file | one step fewer on production, if the packet is installed once |
| 5 | Sittings on 29, 30 or 31 December; ISSUE-383/384/408 data steps "week of 4 January" (22 Dec decisions) | not possible, as nothing is purchased | choose dates from section 4 |
| 6 | OD-7a: DEV serves CAND-M's application tree as Classic | DEV did so on 22 December (`210ebdc6e781-5U-E3z1ZQ8rxgktERSecF`). It now serves `a654b3836a3d-mDnU2GK8vzyCLKgdwG1p2`, which is later code | OD-7a must rest on that record; it cannot be observed again without a deployment |
| 7 | PREP is `20564bd0` | `main` is `95ccc05f`. RUNBOOK §0a reads PREP on the day | no script effect; the Astra packet is updated |
| 8 | DEV's test host is stable between runs | On 24 December at 19:42Z an unattended upgrade moved its C library from 8.13 to 8.14 of Ubuntu's 2.39 package and restarted PostgreSQL and `afldb`; on 25 December it rebooted itself | the `m119`, `d4p4` and build evidence predates that update. Production may have received the same one. If so a reboot is probably pending there: **likely, not proven**. Row 9 settles it |
| 9 | Replacing CAND-M would bring 42 merges and 172 non-record files (OD-12 record §5) | 59 first-parent merges and 221 non-record files, including fixture changes made this week | the replacement costs more to review; the recommendation to keep CAND-M is stronger |
| 10 | The next release after CAND-M is about ISSUE-425 | It must also carry ISSUE-429, 433 and 437 before production **first settles 2027 fixtures**. CAND-M contains none of them | section 6 |
| 11 | R7 (ISSUE-352) is on or after Thu 7 January, with no conflict noted | The earliest sitting example is also Thu 7 January | do not put them on one day; section 5 |
| 12 | Three pauses of the droplet agent's timer could be read as allowed; "not a known cause" and one exit row were unclear (R5-L1 to L3) | RUNBOOK §4c now gives one combined limit | corrected in T |

## 4. B21, B22 and the schedule

**B21.** Row 0's own ref check, run on 26 December (Melbourne) in an isolated scratch repository with [b21-check.sh](b21-check.sh): **PASS** ([output](B21-ref-check.txt)). `CAND-M..main` still differs by exactly migration 120;
11 refs agree; of 19 `origin` branches, including three new `c1226` ones and `claude/c24b-431`, none carries a migration numbered 121 or above. The result is true for that moment. **The rule stays until row N closes:**
no migration 121 or above on any `origin` branch. ISSUE-432's migration, approved by the owner, waits on a local branch for that reason.

**B22.** The simulation passed (195 of 195) and the unchanged script ran read-only on DEV against the real tools, with only the host name stubbed: DECISION with five items at `start` and at `promote`,
all matching DEV's known settings. It named the automatic reboot setting that did reboot DEV on 25 December. It has not run on production.

**Schedule. Nobody has promised any of these times.** The order is unchanged: X purchase, X+1 build, X+2 production Phases 0–3, X+3 first 03:10 night, X+4 second reader, pin, Phase 4 and dated revision, then Astra's
review (**A** days), then approval and sitting. A provider reply on Q2 adds **r** days. **Earliest sitting: X + 5 + A + r**, each step succeeding first time.

Victorian public holidays: Mon 28 Dec, Fri 1 Jan, Tue 26 Jan. **No one's availability on a weekend or holiday is assumed.** Business days are Tue 29 to Thu 31 December, then from Mon 4 January.

| Example | X | Assumptions | Sitting | Row N |
|---|---|---|---|---|
| Earliest on business days | Tue 29 Dec | Q2 decided without a reply; Astra one business day; no fault anywhere; production work on Thu 31 Dec | Thu 7 Jan 2027 | Fri 8 Jan |
| **Planning case** | Mon 4 Jan | reply in two business days; Astra three business days; no findings | Tue 19 Jan 2027 | Wed 20 Jan |
| Planning case with one round of Astra findings | Mon 4 Jan | as above, then one day to fix, one to review, three for Astra | Wed 27 Jan 2027 | Thu 28 Jan |
| Decision a week later, no findings | Mon 11 Jan | as the planning case | Wed 27 Jan 2027 | Thu 28 Jan |

**Plan for the second half of January if the purchase is authorised in the first week of January.** Astra's last review of this family went FAIL, FAIL, PASS, so the third line is as realistic as the second. A failed
night adds a day. Not in any example: a reboot of production in its own window (row 9), which should happen before the freeze.

## 5. Owner decisions, in the order they matter

| Decision | Options | Recommendation | If deferred |
|---|---|---|---|
| **OD-1** endpoint | Vultr Melbourne `vc2-1c-1gb` (US$5 a month before GST, as recorded on 24 Dec); its bare-metal variant; Linode; no purchase | Vultr Melbourne | no release date can exist; each day moves every date above by a day |
| **Q2 basis** | ask Vultr in writing; or accept its published wording | ask: it costs days, but binds the answer to this plan | the endpoint build cannot start |
| **OD-6** Astra | send part 1 now; or everything later | send part 1 on the first business day after this branch is merged ([message](ASTRA-HANDOFF-MESSAGE.md)) | findings arrive late, when they cost most |
| **OD-12** migration 119 | accept with a required follow-up; or decline and replace the candidate | accept with the follow-up | no approval, tag or sitting |
| **OD-3, OD-4** production Phases 0–4 | approve named days; or not | approve; try the root console and the read-only reboot check early, since neither needs the endpoint | the endpoint cannot receive its first night |
| **Docker for `d4p4` and `qbs-run`** | authorise one run of each on the DEV host at the dated revision; or accept the reduced checks | authorise. Docker access equals root on that host, so it needs your word | what [REHEARSALS](REHEARSALS.md) lists stays unproved |
| **R7 date (ISSUE-352)** | Thu 7 January; or after row N | after row N: production stays unchanged before the release, and the two sittings cannot collide. D-HO-7 itself still needs your written decision | nothing is dropped; the five old databases stay |
| OD-2 date, OD-7/7a, OD-14, OD-15 | as [recorded on 22 Dec](../../overnight-20261222/351/OWNER-DECISIONS.md), without its dates | OD-2: choose after row 4; the others unchanged | needed by items 8, 10, 14 and 15 |

Already decided, not reopened: OD-11 (ISSUE-410 limitation until the release) and OD-16 (pause the droplet agent's update timer for the release window). Neither approves a sitting.

## 6. After this release

1. Row N, then the D-R4 records and the ISSUE-410 check.
2. ISSUE-432's migration may then be renumbered if needed, reviewed and pushed.
3. **The next release** must carry ISSUE-425 (a) and (c), if OD-12 is accepted as recommended, and ISSUE-429, 433 and 437. **Until that release serves, do not settle 2027 fixtures on production.** No scheduled job does it; a person
   must run it, so this is a rule and not a check.
4. ISSUE-383/384, ISSUE-408 and ISSUE-409 data steps on production, each under its own approval. ISSUE-409's correction this week was on DEV only.
