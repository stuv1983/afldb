# Owner decision packet, 8 Dec 2026 (records; nothing executed on production)

Source instruction: the owner's message of 8 Dec 2026, which approves D-R1, confirms the ISSUE-350 dates, approves the ISSUE-387
install behind its gate, and asks for this packet. This file holds what the owner signs or supplies; the re-pin itself is
recorded inside the release packet.

## 1. D-R1 recorded: release candidate

**Owner (verbatim): "I approve D-R1: use 24a21815 as the successor release candidate and start the re-pin session now. ... Keep the
release pinned to 24a21815 unless I explicitly change it."**

- CAND5 = **`24a21815706dbff29991bb2bdd32cab253f498db`**, the merge of PR #34; parents `4a79a93d`, `d9374293`.
- **Reviewed?** Not yet independently, in the gate's sense. The tag `afldb-gate-reviewed` (object `96f19c3f`) peels to
  `0ace82f682795985b17542363b7c396896c4af7b` (4 Dec). The application changes from the old candidate `a21eeb05` to CAND5 are
  35 code files and migration 119 ([successor-repin-20261208](../successor-repin-20261208/README.md) §1). Each was reviewed in its
  own PR and verified on DEV, but none has an independent release review. The re-pinned packet and that delta need one before §6
  approval.
- **24a21815 → main `9b4931dd`:** both are on main (`24a21815` is an ancestor). The changed files are `IssuesIndex.md`, `issues.md` and
  `docs/v2/evidence/successor-repin-20261208/*` only. No code, migration, dependency or deploy file changed, so nothing there
  invalidates CAND5. Merge commits that touch only records do not move the candidate.

## 2. D-R2: off-host endpoint (ISSUE-351)

**Assessment against the documented requirements:** none of the machines with evidence qualifies.

| Machine | Q1–Q5 result | Evidence |
|---|---|---|
| streamanator | fails Q3/Q4: `arm` is root-equivalent (`sudo`, `docker`, `lxd`); the wrapper's `DENY_RE` refuses it | QUALIFY-OFFHOST §0 |
| production | refused by the wrapper (it is the source) | — |
| USB drive | not a host; hangs off streamanator (fails Q2) | — |
| HomePi | outside this project (owner) | closeout 4 Dec §6 |

No other machine appears in the records. This pass did not scan the owner's network.

**What the owner must supply to nominate one (copy and fill):**

```
D-R2 nomination, ISSUE-351 off-host endpoint
Host name: ________   Address (LAN IP or public DNS/IP): ________
Kind: physical / VM (hypervisor: ________ ; its admin accounts and API credentials never held by streamanator)
Administered by: ________ (person), from: owner workstation / the host itself only
Q1  physical, or a VM whose hypervisor admin and API credentials streamanator never held: yes / no
Q2  findmnt and lsblk show only local devices (no NFS/SMB/iSCSI/Ceph or other network storage on ANY mount);
    /mnt/ssd/afldb-offhost-prod will be on one of them: yes / no
Q3  administered only with keys/passwords created on the owner workstation or on this host, none ever held by streamanator's arm: yes / no
Q4  streamanator has no administrative route in and no account on it: yes / no
Q5  can host a non-privileged local pull account `arm` that passes the R8 owner checks (group D not applicable): yes / no
Root console reachable: yes / no      OS: Debian / Ubuntu ____ with /usr/bin/python3.12: yes / no
Time zone Australia/Melbourne: yes / no      Cron available: yes / no
```

The kinds of host that could qualify: (a) a small physical machine on the owner's network, administered only from the
workstation, which is not HomePi and uses no storage that streamanator mounts; (b) a VPS in a cloud account whose credentials
streamanator never held, with local disk only.

**What follows a nomination**, in the order of [open-issues-pass-20261205](../open-issues-pass-20261205/README.md) "351":

1. production Phases 0–2 (no nomination needed);
2. provisioning with the Q1–Q5 evidence;
3. the verifier install on production (Phase 3) and on the host;
4. the pull install under the forced `rrsync -ro` key;
5. the first genuine scheduled 03:10 receipt;
6. `candidate-version` and `candidate-g0` (each exit 3 COMPLETE);
7. the qualification record (template), a second reader, and the owner's `QREV` pin commit;
8. merge, tag, then `ws-v7` and `ws-3.13`;
9. independent review.

Release preparation that needs no endpoint continues (the re-pin, §1).

## 3. D-R3: proposed attended release window

The date cannot be exact yet: it depends on the endpoint's first genuine 03:10 receipt (§2 step 5). **Proposed rule and times:**

- **Earliest date:** the first weekday, other than a Tuesday, at least **2 days** after the qualifying 03:10 receipt, once the
  qualification record is pinned and the re-pinned packet is reviewed. That gap leaves time to re-date the packet and the G0
  bundle, review them, and reinstall the bundle.
- **Excluded dates:** Fri 19 Feb (the ISSUE-350 capture), Tue 23 Feb (the 2027 opening), and Tuesdays generally (the 10:00–10:30
  weekly owned window, ISSUE-351 D-HO-1).
- **Times (AEDT, +11:00; valid to 4 Apr 2027):**
  - **start 10:30**;
  - P4 promotion **cutoff 11:30**, restart deadline **11:35**;
  - latest rollback start **12:15**;
  - **finish 12:30**.

  This is the same shape as the reviewed 24 Nov window. It stays clear of 03:10 (pull), 03:30 (verification restore) and the
  hourly :15–:19 monitor minutes for the promotion and restart.
- **Ordering inside the window:**
  1. P1;
  2. the migration-119 row: a fresh backup, then 118 → 119;
  3. P2 to P5;
  4. the 367/376 acceptance in P5, S9 and the browser row;
  5. after P5, and each under its own approval, the 383 then 384 data steps
     ([RELEASE-DATA-STEPS-383-384.md](../closeout-20261208/RELEASE-DATA-STEPS-383-384.md)).
- **Rollback conditions (as the packet defines them):**
  - Any P3/P3b/P4 STOP before promotion leaves production on `7d92042fd110-XWruOm_9nLCSMY8nGPqYU`. Migration 119, if already applied,
    stays; it is additive grants that the serving build tolerates.
  - After promotion, any P5 identity, acceptance or smoke failure, or a 5xx or health failure, means rollback with `r1-rollback.sh`
    to `7d92042f…`, started by 12:15, accepting the schema one migration ahead (`--accept-schema-ahead
    119_draftguru_gate_app_read.sql`).
  - The 383/384 data steps have their own rollbacks (`rollback`; `UPDATE … WHERE id = 320 AND match_id = 16626`).

The production execution approval text comes from the re-pinned RUNBOOK §6, filled with the pinned revision `24a21815…`, the new
`SREV`, the manifest pin and the dated window.

## 4. ISSUE-332 G0b: evidence and statement for signature

**Criterion** (`docs/v2/afl-api-2027-season-operations-successor-2026-11-02.md`:136, adopted 22 Nov): "The forced-command pull check
runs hourly from the owner host (streamanator) and one deliberate test alarm has arrived (procedure 04 §4); or a written owner
record that the per-round manual check (section 3) stands in for it." Trigger: before Opening Round.

**Retained evidence:**

- **22 Nov** (`backlog-20261121/SITTING-A1-A2-20261122.md`:15, :88-90): the cron line `17 * * * *` was installed at 14:58:11 AEDT, and the
  first scheduled run at 15:17:01 returned `rc=0 AFLDB_SETTLE_STATUS OK`. A deliberate test alarm, raised from the cron environment
  at 14:58:17, arrived in the owner's inbox and the owner confirmed it. An earlier channel test at 2026-11-21T18:19:05Z also arrived.
- **Continuity** ([closeout-20261208](../closeout-20261208/README.md) §5, re-read today): from the first scheduled run
  (2026-11-22T04:17:01Z) to **2026-12-08T03:17:01Z**, there were **380 of 384** expected hourly runs, all
  `rc=0 AFLDB_SETTLE_STATUS OK`. The only gap is 7 Dec 15:17Z → 20:17Z, the streamanator outage, now ISSUE-387.

**Limits (from [open-issues-pass-20261205](../open-issues-pass-20261205/README.md) "332"):**

- a real FAILED or UNKNOWN settle status was never induced; every non-zero exit takes the same alarm branch;
- the procedure 04 §8 blind spots stand: a reboot resets `Result`; `AMBIGUOUS:0` reads OK; a non-persistent nightly timer reads
  UNKNOWN only after a reboot;
- the owner-host-outage blind spot is ISSUE-387, whose catch-up alarm is being installed.

**Statement for the owner to sign:**

> ISSUE-332 G0b: I record G0b as met by the automated route. The forced-command check has run hourly from streamanator since
> 22 Nov 2026 (cron `17 * * * *`, first run 15:17 AEDT rc=0). The deliberate test alarm raised from the cron environment at 14:58:17
> AEDT on 22 Nov reached my inbox. On 8 Dec 2026, 380 of 384 expected hourly runs were present and all OK; the one gap was the
> 8 Dec streamanator outage, tracked in ISSUE-387. I accept the recorded limits: no real FAILED or UNKNOWN status was induced, and
> the procedure 04 §8 blind spots stand. A further liveness reading is taken with G0 before Opening Round. G0, G0c and G1–G7
> remain open.
> Signed: ________ Date: ________

## 5. ISSUE-350: owner confirmation recorded

**Owner (verbatim): "ISSUE-350: Keep Friday 19 February 2027 for capture. I confirm Tuesday 23 February 2027 at 11:00 AEDT as the
planned opening. Production execution remains subject to the refreshed plan and its approval."**

The opening date is now confirmed inside D-350-1's window (15 Feb – 3 Mar). Still needed:

- the 19 Feb read-only capture and re-derived plan;
- the execution approval of that refreshed plan;
- the opening itself;
- G0 (by 10 Mar), and G0c on the next nightly.

## 6. ISSUE-387 install (approved behind its gate) and cleanup

**Owner (verbatim): "I approve the documented install after the Wednesday 9 December 03:10 AEDT pull completes, provided the recorded
gate prints GO and the target and script match the reviewed packet."**

**8 Dec, later: `i387-install.sh` was revised after the independent review (C-01). The new bytes are sha256 `435e7245…57abff`; this approval was given for the documented install and the first form `112d65c2…`, and is not treated as covering the revision. The replacement approval text is in [review-fixes-20261208](../review-fixes-20261208/README.md) §6.**

**8 Dec, evening: the owner gave the replacement approval** for installer `435e7245a73b5ca839eb8a032a015ef5edbbfa3df2c46b1584feb12e7357abff` (commit `0da4fe66`), including its automatic restore of the verified old kit. It is quoted in full, with the owner's conditions for the run, in [closeout-20261208b](../closeout-20261208b/README.md) §1. The install is pending the 9 Dec pull; the steps are in [I387-LIVE-INSTALL-HANDOFF.md](../closeout-20261208b/I387-LIVE-INSTALL-HANDOFF.md).

The install is prepared in [closeout-20261208](../closeout-20261208/README.md) §9. The gate is `i387/install-gate.sh` (G1–G6). The
reviewed script is `deploy/afldb-settle-check.sh` at `c9edcd15`, sha256 `8e3afb35…`, merged in PR #32. The result is recorded in §7 once it runs.

**Cleanup approval (verbatim): "Retain cand5-check-20261208 through the re-pin checks. Once you have verified its exact path,
retained any unique evidence and confirmed no process or remaining step needs it, I approve deleting that workspace alone."**

**Second cleanup approval (8 Dec 2026, verbatim): "delete the m119 workspace too once it's done".** This covers
`/mnt/ssd/afldb/workspaces/repin-cand5-m119-20261208T041823Z`, the migration-119 rehearsal workspace the re-pin run left in
place. It is deleted only after the re-pin agent has finished, using the same checks as `cand5-check-20261208`: the exact
path is verified, any unique evidence is kept and nothing still uses the workspace. No other workspace is covered.

## 7. Execution record

(Filled in as steps run.)

**Re-pin finished (8 Dec, about 15:20 AEDT).** The work is on branch `claude/successor-repin-20261208`, local only, with HEAD
`c692772a`. The tested revision T is `d78cd80f`. The new script set is `95cb6bb4` (SREV4) with manifest `71bac8c4…6d74392`.
I re-checked the manifest myself with `sha256sum -c --strict`: no failures, the tree is clean and no script changed between
`95cb6bb4` and HEAD. All harness results at T passed:

| Harness | Result |
|---|---|
| succ4 | 13/13 |
| printed | 72/0 |
| D4 rehearsal | 473/0 |
| phase 4 | 22/22 |
| m119 (new) | 29/0 |

Details are in the branch's `evidence/repin-cand5-20261208/README.md`.

**m119 workspace deleted (8 Dec 15:32 AEDT), under the second cleanup approval.** The workspace was
`/mnt/ssd/afldb/workspaces/repin-cand5-m119-20261208T041823Z` (2.0 GB, the `cand5-m119-1` run), and the deletion succeeded
(rc 0). Before deleting I checked:

- The path resolved to itself.
- No `postmaster.pid` was present and no process or open file used it.
- Its `m119-host.sh` matched the committed harness (`fd3705fa…`).
- Its state values were already in the committed `cand5-m119-1-run.txt`.

The rest of the workspace was a backup copy of production data and generic `initdb` output, neither worth keeping.

**The other three m119 workspaces were deleted at 15:33 AEDT on 8 Dec**, under the owner's third approval (verbatim):
"delete the other three m119 workspaces too". Each was about 2 GB, and each deletion returned rc 0:

- `repin-cand5-m119-20261208T042825Z`, the final `cand5-m119-2` run;
- `repin-cand5-m119-dry-20261208T040532Z`;
- `repin-cand5-m119-dry-20261208T040351Z`.

Before deleting, I made the same checks on each:

- the path resolved to itself;
- there was no `postmaster.pid` and no open file;
- the only process matches were my own check command;
- `m119-host.sh` matched `fd3705fa…`.

None of the three is reused: `m119-run.sh` always creates a new workspace.

Dry run 1 was the only one holding unique evidence. It had the defective `r1-m119-migrate.sh` (`79286393…`, the SIGPIPE
defect F-101) and its 118-state `state.txt`, and the dry-run logs were never committed. Both were saved in
[`m119-dry1-defect.txt`](m119-dry1-defect.txt), together with the diff to the fixed script `512c4080…`.

After the deletion, `/mnt/ssd` is 49% used. Of the re-pin workspaces, only `cand5-check-20261208` and its script remain.

**`cand5-check-20261208` kept.** A remaining step still needs it. The committed harness `rehearsal/m119/m119-host.sh:25`
links its clone's `node_modules` to `/mnt/ssd/afldb/workspaces/cand5-check-20261208/src/node_modules`, and the re-pinned
packet must be re-rehearsed once it is dated (re-pin blocker b). The owner's condition "no process or remaining step needs
it" is therefore not met.
