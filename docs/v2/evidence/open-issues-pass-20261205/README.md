# Open-issue work pass, 5 Dec 2026 (records only; no production, DEV or endpoint contact)

Branch `claude/open-issues-pass-records-20261205`, based on `main` =
`e5c8d9e6ea6566aa1dd8d06ea322c9f744e8751e`. That is PR #13's merge commit (5 Dec 2026), with parents `0ace82f6` and the reviewed
head `b1840ae8`, and its tree equals `b1840ae8`'s. The tag `afldb-gate-reviewed` was deliberately not moved: object `96f19c3f`
still peels to `0ace82f6` (read 5 Dec). Scope: the nine open issues. Production release and R6 stay **NO-GO**.
No issue meets its recorded closure criterion, so **none is closed**.

New artefacts in this directory:

- `QUALIFICATION-RECORD-TEMPLATE.md` (351): the record skeleton QUALIFY-OFFHOST §4 step 1 describes in prose only. It names no host and holds no pin.
- `ISSUE-357-OPERATING-PROPOSAL.md` (357): P1–P11 for owner approval or amendment.
- `ISSUE-352-R7-PREPARATION.md` (352): the per-database record query and the R7 approval text that the records require but did not hold.

| Issue | Work completed this pass | Evidence | Remaining dependency | Next action (owner / date) |
|---|---|---|---|---|
| 332 | Criteria re-checked; nothing to prepare. G0b reconciled against its exact criterion (§ "332: G0b" below): its closing evidence is present as of 22 Nov, but no record marks the row closed | `SITTING-A1-A2-20261122.md:15`, `:88-90`; `docs/v2/afl-api-2027-season-operations-successor-2026-11-02.md` row G0b | G0 via 350; G0c; G1–G7 | G0 at the 350 opening, due by 2027-03-10 (owner) |
| 348 | Criteria re-checked; fully prepared | `issue348-acquisition/LOAD-WINDOW-PROPOSAL.md` §3a/§4, `SEALED-PLAN.md`, `i348-postload-check.sh`, `DECISIONS-20261122f.md` §3-4 | Refresh and re-seal against the newest verified off-host dump (must be near the window); write approval; load; post-load checks | Owner, on or after 7 Jan: refresh, approval, attended load Tue 12 Jan 2027 11:00 |
| 350 | Criteria re-checked; fully prepared. **Found a dependency conflict** (below) | `R8-OPENING-PLAN-2027-DRAFT.md` §2a; `issues.md` ISSUE-350 | Execution approval; G0; G0c; **the ordering decision D-350-R** | Owner: decide D-350-R; capture Fri 19 Feb 2027, opening Tue 23 Feb 2027 11:00 |
| 351 | Records establish **no eligible endpoint candidate**; qualification-record template prepared | `…/review-fixes-r9-20261128/offhost/QUALIFY-OFFHOST.md:25-64`; `qualify-before-sitting-20261204/README.md` §2 | Owner nomination of a machine meeting Q1–Q5; production Phases 0–2 (date-independent, nomination-independent) | Owner: the nomination decision (below), and Phases 0–2 at any time |
| 352 | R7 preparation added; stale "waiting on weekly verification" lines corrected | closeout §6; `ISSUE-352-R7-PREPARATION.md` | D-HO-7 written decision and an attended R7 sitting | Owner, on or after Thu 7 Jan 2027 |
| 357 | Operating proposal P1–P11 prepared | `ISSUE-357-OPERATING-PROPOSAL.md`; `tools/maintenance/prune-not-found.sh` (`15a97b6a…`), `tests/prune-not-found.test.ts` | Owner approval; then units, wrapper and disk-status script (reviewed PR); install; Phases A/B; test alarm | Owner: approve or amend P1–P11 |
| 362 | Criteria re-checked; fully prepared | `R5-RETENTION-PROPOSAL.md` §4-§5 (options, approval text, expected paths, pinned helper `ba5ccc17…`) | R5 review and the disposal decision; masking ships with the successor release (inert) | Owner, on or after Thu 7 Jan 2027 |
| 367 | Criteria re-checked; fully prepared except re-dating | successor `RUNBOOK.md:21-23` adopts the historical §5; rows 4, 11, 14 carry `<UNACCEPTED_YEARS>`; P1 printed `none` on 24 Nov | Successor release of CAND `a21eeb05` (waits on 351), then §5 | Owner: 351 nomination, then a date |
| 376 | Criteria re-checked; fully prepared (no live check by design; §5.1 test evidence) | successor `RUNBOOK.md:21-23`; historical `RUNBOOK.md:520` | Same successor release, then §5 | As 367 |

## Owner decisions, 5 Dec 2026

Given by the owner (Stu) in the session on 5 Dec 2026 after PR #14 merged (`f66286c3`), as recommendations and then
confirmed in the owner's words: "these are My decisions". The owner's table, verbatim:

| Decision | Recommendation |
|---|---|
| 351 endpoint | Defer nomination. The record identifies no eligible machine. Nominate a specific host once you can attest to Q1–Q5, including independent administration and local storage for every mount. |
| 357 P1–P11 | Approve implementation and review only. Keep the proposed 300-second threshold for the trial on roughly 138,000 aged entries. Require exit 0 and an immediate re-run finding zero eligible entries. Installation and retiring the beta gate remain separate owner decisions. |
| 352 Q5/D-HO-7 | Require a fresh written disposal decision. Q5 predates the instruction to retain the five databases pending a separate decision. Keep all five until the attended R7 sitting, review the per-database evidence there, and retain any database whose activity remains unexplained. |
| 350 D-350-R | Choose option B. Keep the 348 load as a prerequisite. At the planned 19 February capture, use the revision production actually serves and re-derive every pin. This lets the 2027 opening proceed independently of the undated 351 |

What each decision settles and what stays open:

- **350:** D-350-R is decided, option (b): the R8 capture on Fri 19 Feb 2027 uses the revision production actually serves then, with R and every pin re-derived; the ISSUE-348 load stays a prerequisite; the capture no longer waits for the 17822b29 promotion or its successor release, so the 2027 opening does not depend on the undated 351. The opening stays proposed for Tue 23 Feb 2027 11:00; execution approval, G0 and G0c remain.
- **351:** endpoint nomination deferred. No host is nominated; the owner will nominate a specific host once Q1–Q5 can be attested for it, including independent administration and only local storage for every mount. Release and R6 stay NO-GO.
- **352:** Q5 is not the D-HO-7 disposal decision; a fresh written disposal decision is required. All five databases are retained until the attended R7 sitting (on or after Thu 7 Jan 2027), where the per-database evidence is reviewed; any database whose activity remains unexplained is retained. D-HO-7 stays pending; archive-first and whether R7 waits for R6 are not decided.
- **357:** P1–P11 approved for implementation and review only. The timed-cleanup threshold is adopted: one `--delete` pass over about 138,000 aged entries exits 0 within 300 s, and an immediate re-run finds zero eligible entries (the trial has not been run). Installation and retiring the beta gate remain separate owner decisions; the gate stays on.

No issue closes on these decisions. Nothing was installed or run.

## 351: the nomination decision

**None of the machines the records consider is eligible:**

| Machine | Status | Source |
|---|---|---|
| streamanator / DEV | refused: its `arm` is root-equivalent (`sudo`, `docker`, `lxd`), and the wrapper's `DENY_RE` hard-codes the refusal | QUALIFY-OFFHOST §0 |
| production | refused by the wrapper | — |
| the USB drive | not an endpoint: it hangs off streamanator | — |
| HomePi | outside this project | closeout §6; `blockers.md` |

No other machine is named. QUALIFY-OFFHOST deliberately names no candidate.

**Decision for the owner.** Nominate one machine M, by host name and address, as ISSUE-351's off-host endpoint, attesting that M:

- **Q1:** is physical, or a VM on a hypervisor whose admin accounts and API credentials streamanator never held;
- **Q2:** uses no storage that streamanator mounts, exports or administers: `findmnt` and `lsblk` on M show only local devices
  (no NFS, SMB, iSCSI, Ceph or other network block or file storage, for any mount, not just the copy directory), and
  `/mnt/ssd/afldb-offhost-prod` is on one of those local devices (QUALIFY-OFFHOST §1 Q2);
- **Q3:** is administered only with keys and passwords created on the owner's workstation or on M, none ever held by streamanator's `arm`;
- **Q4:** gives streamanator no administrative route in and no account;
- **Q5:** can host a non-privileged local pull account `arm` that passes the R8 owner checks (group D accepted as not applicable);
- is reachable at a root console;
- runs Debian or Ubuntu cron with `/usr/bin/python3.12`, set to the `Australia/Melbourne` time zone.

Missing evidence after nomination, in the order QBS §2 sets:

1. production Phases 0–2. These need no nomination and can be done now.
2. provisioning M with the Q1–Q5 evidence;
3. the one-time verifier install on production (Phase 3) and on M;
4. the pull install on M, under the forced `rrsync -ro` key;
5. the first genuine scheduled 03:10 receipt (not the first Sunday of October);
6. `candidate-version` and `candidate-g0`, each exit 3 COMPLETE;
7. the record (template here), hashed for the pin; then a second reader, and the owner's pin commit `QREV` (both recorded outside
   the hashed record, see the template's preamble);
8. merge, tag, then `ws-v7` and `ws-3.13`;
9. Astra's review.

Only after these do re-dating, review, approval and a sitting follow.

## 332: G0b against its exact criterion

**Criterion.** `docs/v2/afl-api-2027-season-operations-successor-2026-11-02.md`, row G0b. It was adopted 22 Nov (Q1), and its
trigger is "before Opening Round". The row closes on either of two routes: "The forced-command pull check runs hourly from the owner
host (streamanator) and one deliberate test alarm has arrived (procedure 04 §4); or a written owner record that the per-round manual
check (section 3) stands in for it". This pass assesses only the first (automated) route. The second, an owner substitution, is
untaken and remains open to the owner.

**22 Nov evidence** (`docs/v2/evidence/backlog-20261121/SITTING-A1-A2-20261122.md:15`, `:88-90`):

- the cron line `17 * * * *` was installed at 14:58:11 AEDT;
- the first scheduled run, at 15:17:01 AEDT, returned `rc=0 AFLDB_SETTLE_STATUS OK`;
- a deliberate test alarm from the cron environment at 14:58:17 (the unreachable path: ssh rc 255, wrapper rc 1) arrived in the
  owner's inbox, and the owner confirmed it.

An earlier channel-only test, at 2026-11-21T18:19:05Z, also arrived.

**What it proves.** On 22 Nov both clauses of the automated route held. The hourly forced-command check was installed and ran on schedule with an OK
read, and an alarm raised from the cron environment reached the owner through the chosen channel.

**What it does not prove:**

- that the job still runs hourly at Opening Round. This pass took no later reading.
- that a real FAILED or UNKNOWN settle status raises an alarm. The test used the unreachable path, although every non-zero exit
  takes the same alarm branch (`kits/afldb-settle-check.sh:5`).
- anything in the recorded blind spots: a reboot resets `Result`, `AMBIGUOUS:0` reads OK, and, if the installed nightly timer is
  not persistent, the check reads UNKNOWN only after a reboot and until that timer next fires (procedure 04 §8, lines 136-138).

**Status.** The closing evidence is present. No record marks G0b closed: `OPEN-ITEMS-AFTER-SITTINGS.md:101` lists 332 as "the
2027 reviews only" without naming the gate. Recording it closed is left to the owner, ideally with a liveness reading of the
hourly job taken before Opening Round. G0, G0c and G1–G7 stay open.

## 350: dependency conflict (D-350-R, owner decision)

- **The ledger:** `issues.md` (Open Issues row and the ISSUE-350 27 Nov block) makes the R8 capture conditional on "the 17822b29 promotion and the ISSUE-348 load".
- **The 17822b29 release:** deferred on 24 Nov.
- **Its successor:** the release of CAND `a21eeb05` is NO-GO until ISSUE-351's endpoint is nominated and qualified, which has no date.
- **The R8 plan:** its own rule (§2a) sets R to whatever production serves at capture. It records that `7d92042f`, the serving revision, already carries stage I350.

As written, the 2027 opening (G0 due 2027-03-10, Opening Round 2027-03-17) therefore waits on 351. The owner should choose one:

- **(a) Release first.** Keep the ordering. The opening waits for the successor release, which in turn waits on 351.
- **(b) Recommended.** The capture runs at whatever production serves on 19 Feb (`7d92042f` unless a successor release is promoted first), with every pin re-derived and the plan saying so. It still follows the 348 load.

This pass records the conflict and changes neither condition.

**Decided 5 Dec 2026 (owner): option (b).** See "Owner decisions, 5 Dec 2026" above.
