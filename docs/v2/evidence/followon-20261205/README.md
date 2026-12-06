# Follow-on run, 5 December 2026

**Authority (owner, 5 Dec 2026):** publish the four decisions; implement ISSUE-357; find the earliest valid sequence for
348 → 350 → 332; advance 352, 362, 351, 367 and 376. Scoped Git/GitHub (branches, worktrees, commits, pushes, PRs) and
focused tests on streamanator in isolated disposable workspaces without sudo are authorised. Production installation, database
disposal, endpoint nomination, release, reboot, merges and tag moves stay separate decisions. **Production release and R6 stay
NO-GO.** Nothing in this run contacted production, the running DEV app or the DEV database.

## Pull requests

| PR | Kind | Head as opened, 5 Dec | Current head, 6 Dec | Content |
|---|---|---|---|---|
| #15 | records | `d687d19a` | `5e341f9a` (6 Dec review: PASS; its LOWs fixed) | The owner's four decisions of 5 Dec, as given (base `main` `f66286c3`) |
| #16 | sealed-plan candidate | `9f8d2f49` | `c2dc18b9` (Astra PASS) | ISSUE-348 runner re-seal candidate, **not approved** |
| #17 | implementation | `d2efbcf1` | `7b0f7e92` (code `3f3b8da0`, tested at `95eec11f`; residual accepted by the owner 6 Dec; independent re-review PASS at `7b0f7e92`, 6 Dec; installation not approved) | ISSUE-357 P1–P11, install kit and trial evidence |
| this PR | records | — | the head carrying this line (6 Dec review: PASS; its LOWs fixed) | Trackers and this evidence, stacked on #15 |

## Records

- `sequence-348-350-332/SEQUENCE.md`: why each 348, 350 and 332 step is dated, the earliest feasible dates, owner wording,
  and the DEV rehearsals (logs in `logs/`).
- `five-issues/FIVE-ISSUES.md`: 351, 352, 362, 367 and 376 (logs in `351/`, `352/`, `dev-tests/`; scripts in `host-scripts/`).
- PR #16's own evidence: `docs/v2/evidence/issue348-reseal-20261205/` on that branch.

## Results by issue (none closed; no recorded closure criterion is met)

| Issue | Done 5 Dec | Next event or decision |
|---|---|---|
| 348 | F-1 (MED): sealed runner pins stale for revisions carrying `1d3b3f19`/`2bec8060`: `verify` rc 3 at `f66286c3` (not at every published revision: `731a5025` still matches the original pins). Re-seal candidate PR #16 (runner `2a702f55…`): one rehearsal through the runner itself on a copy of the 5 Dec backup. Its five evidence files were missing from the first reviewed commit (`9f8d2f49`) and were added afterwards; **Astra PASSED the candidate rehearsal at `5b7480c4` and again at `c2dc18b9` (6 Dec)**: runner hash matches the transcript, both digest checks matched, post-load compare 146 passes and 0 failures, the second load stopped with exit 5. The earlier 5 Dec loads (reh1, reh2) bypassed the runner's `verify` | Owner approves the production re-seal and the load, and names an attended load date before the 2026 draft is entered (a review PASS is not that approval) |
| 350 | I350 opening rehearsed after the 348 load: G0 10 → `COMMITTED_VERIFIED` → G0 0, idempotent | Owner decides whether to amend D-350-1, which dates the **opening** (otherwise Mon 15 Feb 2027 at the earliest). The read-only capture is not dated by D-350-1: the owner packet allows it a few days before the opening (`OWNER-PACKET.md:125`), and moving it from the planned 19 Feb is the owner's change of plan, not an amendment |
| 332 | G0, G0c and G2 instruments rehearsed; G0b liveness reading: last six hourly runs OK and no non-zero result since the 22 Nov install in the lines sampled; continuity over the 13 days was not checked (`SEQUENCE.md`) | Owner's written G0b record |
| 351 | Wrapper 89/89; DEV rehearsal all seven scenarios PASS | Nomination (deferred); first host-dependent action `QUALIFY-OFFHOST.md:92-95` |
| 352 | R7 query rehearsed on a disposable PG16 fixture; F-1 (MED): a database whose `stats_reset` is NULL is held under the existing rule; production's values are unknown (the fixture shows PostgreSQL 16 behaviour on a disposable cluster only), so how many are held is not predicted | D-HO-7 at R7 under the existing rule, which already allows retention or a written per-database explanation; no amendment is required (optional evidence improvement: D-1) |
| 357 | PR #17. Current timing (accepted by Astra, 6 Dec): the review-fixed script `f4ebfb73…` at `f19c4fc5`, non-root DEV Vitest 35/35, wrapper run directly (not through a systemd unit) deleted 138,000 eligible entries in **105.93 s**, exit 0, 0 eligible on the repeat, 54,220 files left. Superseded history: the 136 s trial timed the earlier script `04e0c6a0…` (not the bytes to install); the PR #11 script failed (1,139 s) | Astra's third review of `f19c4fc5` was FAIL (1 HIGH, 2 MED, 1 LOW); fixes `be777fd4` passed 37/37 non-root on DEV (transcript committed); the owner accepted the **P3 hash `f4ebfb73…`** in writing on 6 Dec. **Fourth review (6 Dec):** the independent review of `db6f19ff` was FAIL (1 MED: the directory-identity guarantee was overstated; the pinned prune opens each prefix by pathname under a root string, so a real directory put at a component of that path during a run receives the remaining prefixes, while a symlink is refused; 2 LOW); PR #15 PASS; PR #18 PASS (LOWs fixed). Fixes at `95eec11f` (code `3f3b8da0`; prune script unchanged; DEV 39/39 non-root, transcript committed; timed trial not repeated). **The owner accepted the residual in writing, 6 Dec** (verbatim in the PR's evidence README §9, recorded at `7b0f7e92`, records only; the code fix is not taken). **Independent re-review of `7b0f7e92`: PASS (6 Dec).** **Next:** the owner's installation approval (given by neither the acceptance nor the PASS) |
| 362 | deploy-release 64/64; R5 helper pin intact | R5 review (Option 1 or 2) |
| 367 | 17/17, negative control 6/17 | Production acceptance through the successor release (waits on 351) |
| 376 | 156/156, negative control 12 ISSUE-376 cases fail | As 367 |

## Date bases

| Date | Why it is dated | Can it move? |
|---|---|---|
| 348 load, Tue 12 Jan 2027 (proposed) | Owner window chosen around the owner's leave (26 Nov–6 Jan) plus a production write approval | Yes: to the first attended window after the owner's approvals (PR #16's review PASSED, 6 Dec) |
| 350 capture, Fri 19 Feb 2027 | Scheduling choice tied to the opening (every nightly drifts the plan); D-350-R (b) removed the release wait | Yes. D-350-1 dates the **opening**, not the capture: the capture is read-only and the owner packet permits capture and planning a few days before the opening (`OWNER-PACKET.md:125`), so an earlier capture does not by itself need D-350-1 amended. What binds it is the owner's plan (planned 19 Feb capture), the 348 load as prerequisite and re-deriving every pin at the serving revision; a capture much earlier than the opening drifts with every nightly |
| 350 opening, Tue 23 Feb 2027 (proposed) | Owner window D-350-1 (15 Feb–3 Mar) plus the product reason that an early opening shows an empty 2027 season publicly | Within 15 Feb–3 Mar without amending D-350-1 (the owner confirms the exact date); outside that window only by amending D-350-1 |
| 332 G0c | First nightly after the opening (05:00) | Moves with the opening |
| 332 G1–G3, G7 | Real rounds or the completed season | No |
| 352 R7, on or after Thu 7 Jan 2027 | Owner availability after leave | Yes, to any attended sitting the owner names in writing; D-HO-7 still needed |
| 362 R5 review, Thu 7 Jan 2027 | Earliest review date, chosen for leave cover; tokens dead since about 1 Dec | Yes, with production contact and an owner waiver |

## Left for owner disposal on streamanator

`/mnt/ssd/afldb-followon-20261205-seq` (1.8 GB; holds a copy of the production backup),
`/mnt/ssd/afldb-followon-20261205-seq-pg` (3.5 GB; cluster stopped), `/mnt/ssd/afldb-issue348-reseal-20261205` (545 MB).

## ISSUE-357

PR #17, head as opened, 5 Dec: `d2efbcf18933f4290068a68032ac49b074d837ad`; current head, 6 Dec: `95eec11f` (code `3f3b8da0`), after four review rounds (see the 357 row above and the PR's `docs/v2/evidence/issue357-impl-20261205/README.md` §6-§9). The table below is the 5 Dec trial at the opened head. Each pass ran once through the real unit on an isolated fixture of
1,015,220 files (12 GB) on streamanator:

| Script | Pass | Seeded / eligible | Elapsed | Exit | Files remaining | Re-run eligible |
|---|---|---|---|---|---|---|
| PR #11 `15a97b6a` | dry run | 138,000 / 138,000 | 514 s | 0 | 1,015,220 | — |
| PR #11 `15a97b6a` | `--delete` | 138,000 / 138,000 | **1,139 s (FAIL)** | 0 | 54,220 | 0 |
| batched `04e0c6a0` | dry run | 138,000 / 138,000 | 70 s | 0 | 1,015,220 | — |
| batched `04e0c6a0` | `--delete` | 138,000 / 138,000 | **136 s (PASS)** | 0 | 54,220 | **0** |

The raw journal lines are in PR #17: `docs/v2/evidence/issue357-impl-20261205/raw/stage3-original-script.log` and `stage5.log`.
Caveat: each timed pass followed a dry run, so the page cache was warm; a cold production run may be slower. The 300 s
threshold is met on DEV with about 2.2x headroom. The PR lists its departures from P1–P11:
- the batched script, with a new pinned sha256;
- a `reasons=` field and a stalled condition in the status line;
- `TimeoutStartSec=30min`;
- a timer-trigger fallback in the status script.

Three findings gate the installation, not this PR:
- F-1 (MED): the batched delete needs Astra review. The main session read it and found no defect.
- F-2 (MED): the production unit's sandbox has never run.
- F-3 (LOW): production's file count is unmeasured.
