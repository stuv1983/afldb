# ISSUE-351 production release readiness, 24 December 2026 (cycle c24b, stream 351)

**Superseded for planning by [the 26 December document](../../cycle-20261226/351/RELEASE-READINESS.md); kept as a record.**

**NOT READY. NOT APPROVED. No sitting date exists.** Supersedes, for planning, [the c24 document](../../cycle-20261224/351/RELEASE-READINESS.md), which stays as a record.
Production was not contacted. CAND-M `3439bb3f` is frozen and unchanged.

## 1. Where it stands

* **The release cannot safely happen before 1 January 2027.** The owner has accepted the ISSUE-410 display limitation until the next release ([OD-11](OD-11-RECORD.md)). That
  acceptance waives nothing else.
* **The first thing it waits for is the off-host backup endpoint.** No purchase is authorised, and G0 refuses to pass without a qualified endpoint.
* **Two blockers from c24 are closed in preparation:** B21 (branch archival and deletion) and B22 (reboot pre-check, now part of the packet as C8 r4).
* Current packet pins: `SREV4` `f60ee471d1fabd71cad41a65f4c558b7566b8de3`, manifest `f47ad693fcbeebf9f1721109740474be205d520fe3b318dfe37c28ea486fe3be`
  ([change record](C8-R3-CHANGE-RECORD.md)).

## 2. What remains

X = the day the owner authorises the endpoint purchase. "c24" gives the old row number.

| # | Item | Who | Needs | c24 | State |
|---|---|---|---|---|---|
| 1 | Endpoint decision and purchase (OD-1), with the Q2 basis | owner | nothing | B1 | **open; starts the clock** |
| 2 | Endpoint account and build | owner | 1 | B2, B3 | [checklist](ENDPOINT-CHECKLIST.md) A–H |
| 3 | Production Phases 0–3 and M's key and firewall line | owner, on production | OD-4; 2 for the key | B4, B5 | open. Phase 0's root console has never been shown to work |
| 4 | First genuine 03:10 night and candidate evidence | cron, owner | 2, 3 | B6 | open |
| 5 | Qualification record, second reader, pin | owner, second reader | 4 | B7 | open |
| 6 | Production Phase 4 (OD-3) | owner, on production | 3 | B12 | open; G0 needs it |
| 7 | **OD-12**, migration 119's grant | owner | nothing | B14 | **pending**: [reconciliation](OD-12-RECONCILIATION.md) |
| 8 | OD-7 and OD-7a (application-tree pin; DEV evidence for Classic) | owner | nothing | B13 | open |
| 9 | Early read-only reboot check on production (`r1-reboot-check.sh start`), and a reboot in an owned window if it says so | owner | nothing | B22 | prepared, not run. The last record (24 Nov) showed a pending reboot. In a sitting, the owner first pauses the droplet agent's update timer (OD-16, decided) |
| 10 | Sitting date and window (OD-2) | owner | a view of 1–6 | B8 | open |
| 11 | Dated C8 revision: seven literals, the G0 date rule, new pins | coordinator | 10; every other merge done | B9 | not started; it needs the date |
| 12 | Harnesses at the dated revision, including `rehearse-d4`, `d4p4`, `g0date` | coordinator | 11; **authorisation for docker and user units** | B10 | owed |
| 13 | **Astra's review (C10)** | Astra, asked by the owner (OD-6) | part 1: nothing; part 2: 5, 11, 12 | B11 | [packet](ASTRA-C10-PACKET.md) ready for the owner to send; not sent |
| 14 | Approval file, merge commit, tag move, `main` frozen (OD-15) | owner | 5–8, 11–13 | B16 | open |
| 15 | Free disk and memory reading the day before (OD-14) | owner | none | B17 | open |
| 16 | The sitting, rows 0 to 15 | owner and Claude | all above | B18 | none scheduled |
| 17 | Row N the next morning | owner | 16 | B19 | |
| 18 | After the release: D-R4 records, ISSUE-410 production check, data steps under their own approvals | coordinator, owner | 17 | B20 | |

Closed since c24, or already closed: **B15**, the serving release's `migrationHead`, was read on 22 Dec (118, as expected;
[PROD-LEDGER](../../overnight-20261222/coord/PROD-LEDGER.md)); c24 listed it as open. P1 reads it again on the day.

## 3. B21: branches, and the rule that remains

The coordinator archived and deleted `claude/c24-425` (`f8290d19`), `claude/c24-426-schema` (`f90f591c`) and `claude/c24-426` (`bf3d09ef`) on 24 Dec, about 07:03Z, after checking each bundle against
the remote and restoring it to a fresh clone. This stream did not repeat that; it checked the result.

Row 0's own ref check, run at 2026-12-24T07:19Z in an isolated clone of `origin` ([output](B21-ref-check.txt)): **PASS**. `CAND-M..main` differs by exactly the excluded migration 120; 11
refs hold one file per migration name and number; no branch on `origin` carries a migration numbered 121 or above; the three deleted branches are absent.

**Rule until row N closes: no migration numbered 121 or above on any `origin` branch, and no change to 120 or earlier.** Row 0 and row 5a stop the release if one reaches `main`, or if any branch collides.
(2 January 2027: the owner made one exception, for the draft pull request of ISSUE-452; that branch leaves `origin` before the freeze: [record](../../cycle-20270102/MIGRATION-ORDER.md).)
A non-colliding 121 on an unmerged branch would pass the check, so that part of the rule depends on people. The result is true for that moment; row 0 repeats it.

## 4. Schedule

**Nobody has promised any of these times.** The table is the shortest order the dependencies allow, one step a day, each succeeding first time.

| Day | Step | Unverified |
|---|---|---|
| X | purchase, account, Q2 basis settled | account activation time; if a provider reply is needed, its turnaround (**r** days) |
| X+1 | build the endpoint | |
| X+2 | production Phases 0–3, M's key, pull schedule on | the root console (Phase 0); owner time |
| X+3 | 03:10 night, candidate evidence, record | first use of the real endpoint |
| X+4 | second reader and pin; Phase 4; dated C8 and its harnesses | second reader's availability; docker authorisation |
| X+4+A | Astra's review of the dated diff and pin (**A** days) | **Astra's turnaround is unknown** |
| X+5+A | approval, merge, tag, then the sitting | provider or host maintenance; a pending reboot |
| X+6+A | row N | |

**Earliest sitting: X + 5 + A + r, so X + 6 when Astra answers in one day and no provider reply is waited for.** Each failed night adds a day; each round of Astra findings adds a revision and another A. Sending
Astra part 1 now does not shorten the formula, but removes the largest risk to A.

**Calendar (Victoria).** Public holidays: Fri 25 Dec, Sat 26 Dec, Mon 28 Dec, Fri 1 Jan, Tue 26 Jan. Business days: Thu 24, Tue 29, Wed 30, Thu 31 Dec, then from Mon 4 Jan. **No one's
availability on a holiday or weekend is assumed.**

**Why not before 1 January.** With r = 0 and A = 1, a sitting on Thu 31 Dec needs X no later than Fri 25 Dec, with production work on Sun 27 and Astra on Wed 30. The purchase is not authorised, and that path runs through three public holidays.

| Example | X | Assumptions | Sitting | Row N |
|---|---|---|---|---|
| **1. Business days, quick answers** | Tue 29 Dec | owner decides Q2 without a reply (r = 0); Astra one business day | **Thu 7 Jan 2027** | Fri 8 Jan |
| **2. Business days, realistic waits** | Mon 4 Jan | provider reply in two business days; Astra three business days | **Tue 19 Jan 2027** | Wed 20 Jan |
| 3. Arithmetic floor only | Tue 29 Dec | every calendar day worked, including Fri 1 Jan and the weekend; r = 0, A = 1 | Mon 4 Jan 2027 | Tue 5 Jan |

* **Example 1:** Tue 29 purchase; Wed 30 build; Thu 31 production Phases 0–3; the pull runs nightly over the break; Mon 4 Jan, that morning's night is the evidence; Tue 5 second reader, pin, Phase 4,
  dated C8; Wed 6 Astra; Thu 7 approval and sitting.
* **Example 2** gives approval and the sitting separate days, so it is one business day longer than the formula. Mon 4 purchase; Wed 6 reply; Thu 7 build; Fri 8 production Phases 0–3; Mon 11 evidence; Tue 12 second reader, pin, Phase 4, dated C8; Wed 13 to Fri 15 Astra; Mon 18 approval, merge, tag; Tue 19
  sitting.

**Planning view: mid to late January if the purchase is authorised in the first week of January.** Example 2 is the better guide. It still assumes no Astra findings and no failed night, and slipping past it reaches the 26 January holiday.

## 5. Owner decisions, in the order they matter

**Made on 24 December 2026: OD-16, option A** (typed by the owner in the coordinator session; relayed to this stream by the coordinator): "pause the droplet-agent-update timer for the release window".
It covers stopping `droplet-agent-update.timer` inside the approved release window and starting it again afterwards ([RUNBOOK](../../release-18a018d6-successor-20261201/RUNBOOK.md)
rows 0p and Z, §4c). It approves no sitting, no date, no other timer, and no disabling or masking. **Still open:**

| Decision | Options | Recommendation | If deferred |
|---|---|---|---|
| **OD-1** endpoint | Vultr Melbourne `vc2-1c-1gb` (US$5 a month before GST); its bare-metal variant; Linode; no purchase | Vultr Melbourne, as already preferred | no release date can exist |
| **Q2 basis** | ask Vultr in writing; or accept its published wording | ask: it costs days, but binds the answer to this plan | the build cannot start |
| **OD-6** Astra | send part 1 now; or everything together later | send part 1 now ([message](ASTRA-HANDOFF-MESSAGE.md)) | findings arrive late, when they cost most |
| **OD-12** migration 119 | accept with a required follow-up; or decline and replace the candidate | accept with the follow-up | no approval, tag or sitting |
| **OD-3, OD-4** production Phases 0–4 | approve named days; or not | approve; try the root console early, since it needs no endpoint | the endpoint cannot receive its first night |
| **Owed harnesses** | authorise docker and user units on the DEV host for one run; or not | authorise at the dated revision | the dated packet stays partly untested |
| OD-2 date, OD-7/7a, OD-14, OD-15 | as [recorded on 22 Dec](../../overnight-20261222/351/OWNER-DECISIONS.md) | unchanged | needed by items 10, 11, 14 and 15 |
