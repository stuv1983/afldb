# ISSUE-350: 2027 season opened on production (Mon 21 Dec 2026)

**Outcome: COMMITTED_VERIFIED, ACCEPTED, G0 OPEN.** The audited I350 opening was applied once to `afldb_prod` at
2026-12-21T05:42:31Z (16:42 AEDT) on the workstation runner route, at execution revision `7d92042fd11010eaa20966e2f49ae7a93e286568`.
It wrote exactly the approved set. ISSUE-350 stays **OPEN until G0c** (the first nightly after the opening, Tue 22 Dec 05:06 AEDT).
The runbook is [issues/open/AFLDB-ISSUE-350.md](../../../../issues/open/AFLDB-ISSUE-350.md) (revision 5).

| Evidence class | Content | Files |
|---|---|---|
| **OWNER DECISION** | D-350-1 amended to permit today (§1); O-11 execution approval (§1) | this page |
| **BINDING (GENUINE_PRODUCTION)** | capture, restore-verified backup, plan, approval, apply, accept (§2–§4) | `logs/prepare-20261221.log`, `logs/approve-20261221.log`, `logs/apply-20261221.log`, `logs/accept-20261221.log`, `run/` |
| **PRODUCTION READ-ONLY** | G0, step 9 season refresh, release status (§5); health (§7) | `logs/g0-step9.sh`, `logs/g0-step9-20261221.log`, `logs/health-20261221.log` |
| **STREAMANATOR READ-ONLY** | G0b liveness reading (§6) | `logs/g0b-liveness-20261221.log` |
| **NOT VERIFIED** | signed-in public pages (§8): **VISUAL: UNVERIFIED**, owner browser observation requested | n/a |

The capture dump, its provenance and the full apply output (`apply-out-1.json`, sha256
`8e52674e15ad2760b5dbee58c9cc01dc90b18fac9f30f46944f01dbb7426e4fc`, before-state of every seasons, clubs and organisations row) are
private recovery evidence and are not in the repository (§9). `SHA256SUMS` covers every other file in this folder.

## 1. Owner decisions

**D-350-1 amendment (owner, 21 Dec 2026 04:43Z, excerpt):** "I amend D-350-1 to permit the 2027 production season opening today,
Monday 21 December 2026, or at the earliest subsequent permitted operational window. This supersedes the Wednesday 23 December scheduling
requirement, including the Wednesday-specific preparation and application times. Retain all genuine operational safeguards, exclusion
windows, backup requirements, expiry limits, monitoring requirements and execution approval gates." The same message authorised the
production preparation sitting (runbook rev 4 §5 steps -1, 0 and 1).

**O-11 (owner, 21 Dec 2026 05:40Z, verbatim):**

> O-11 APPROVED. I approve D-350-1: apply, once, to afldb_prod (database OID 66668, system identifier 7674454702926115004) the
> digest-pinned I350 plan 94b7c325adf367e8b352fe1be09769c5939592f38f5c8abfca2acc91595ce745, run I350-20261221T052214Z, at execution
> revision 7d92042fd11010eaa20966e2f49ae7a93e286568, after backup f9f3cec34538b25048c57d27822e02a3326b48489be3f103ed3e82e0147c118f
> (restore evidence e9dc147b9e73e1dfff835c11414635e6be49b4ef60538304ab23cefadf2701e5; evidence class GENUINE_PRODUCTION):
>
> INSERT one 2027 seasons row with every measured column NULL; last_season 2027 on clubs and club_organizations ids
> [1,3,4,5,6,9,10,11,12,13,15,16,17,18,20,21,23,24]; one audit import_batches row.
>
> Nothing else.
>
> No retry and no automatic restore; reversal only by my separate decision.
>
> Approval window: from now until 2026-12-21T10:00:00Z (21:00 AEDT).
>
> Proceed at the earliest permitted execution time, provided all existing safeguards and preconditions remain satisfied.
>
> Continue through acceptance, G0 verification, season refresh, G0b liveness verification, production health checks and public-facing
> spot checks.
>
> Complete all authorised documentation, tracking and records PR work following successful acceptance.
>
> Retain the required recovery evidence and workspaces pending G0c.
>
> Report the final execution outcome, actual write counts, post-application digest, worker verification and remaining G0c requirements.
>
> Do not execute unrelated production changes.

The statement the runner recorded (`run/approval-statement-20261221T054213689Z.txt`, `run/approval.json`) names the same digest,
revision, target, backup, restore evidence, class and write set. Its window is `2026-12-21T05:41:13.689Z` (the runner's clock minus
60 s, after the owner's message) until `2026-12-21T10:00:00Z`, inside both printed limits (plan expiry 2026-12-22T05:24:14.975Z;
approvals before 2026-12-22T05:02:14.822Z).

## 2. Timeline (UTC; AEDT = UTC+11)

| Time | Step | Result |
|---|---|---|
| by 04:48 | §5 step -1 (fresh shell, no `GAP029_*`, node v26.13.1, runner clean at R, tarball `176a6df1…8d3fbc`) | PASS (preparing session) |
| 04:44 | §5 step 0: `release.mjs status` | `7d92042fd110-XWruOm_9nLCSMY8nGPqYU`, revision R, STATUS PASS |
| 05:21:00–05:24:43 | §5 step 1: `prepare` (upload + prep, preflight, ONE capture, restore-assemble on streamanator, plan) | PREPARATION COMPLETE, class GENUINE_PRODUCTION |
| 05:40:02 | O-11 given | §1 |
| 05:42:00 | step -1 re-checked; local hashes of plan, manifest, backup, restore evidence and dump re-computed | all equal to the approved values |
| 05:42:17 | `approve --expires 2026-12-21T10:00:00Z` | MANIFEST VERIFY PASS; APPROVAL WRITTEN |
| 05:42:30–05:42:34 | `apply` (one detached run; gates: manifest, capture, approval, no conflicting writer) | **WRAPPER OUTCOME COMMITTED_VERIFIED (exit 0)**; post-run probe PLANNED RESULT PRESENT |
| 05:42:51 | `accept` | state OPEN, 0 problems, audit batch present; **ACCEPTED** |
| 05:43:19 | G0 (`season-opening-check.ts`, serving checkout) | **exit 0 OPEN** |
| 05:43:20 | step 9 `revalidate-season.ts --season 2027` | **2/2 worker(s) reached (1,2)**, exit 0 |
| 05:43:21 | `release.mjs status` | STATUS PASS, health 200 database ok |
| 05:44:17 | G0b liveness reading (streamanator) | 694/698, all present OK; 4 missing = the known 7 Dec outage |

Capture and apply were outside every runbook no-go window (02:10–02:40, 04:50–05:45 settle, 05:45–07:15 apt AEDT, the Tuesday slot,
and :15–:20). No 5-minute writer timer is enabled on production (Brownlow and afltables timers disabled; capture log P1).

## 3. Binding inputs

| Item | Value |
|---|---|
| Run | `I350-20261221T052214Z` |
| Target | `afldb_prod`, OID 66668, system identifier 7674454702926115004, cluster 16/main, as `afldb_backup` (equal to R8) |
| Ledger | 118 rows, last `118_fixtures_unconfirmed_participants.sql`, unchanged across the capture (digest `573594e9…`) |
| Backup | `afldb_prod-20261221T052214Z.dump`, 30,048,807 bytes, sha256 `f9f3cec34538b25048c57d27822e02a3326b48489be3f103ed3e82e0147c118f`, captured 2026-12-21T05:22:14.822Z, pg_dump exit 0, no stderr |
| Restore evidence | sha256 `e9dc147b9e73e1dfff835c11414635e6be49b4ef60538304ab23cefadf2701e5`; restored 05:23:26Z into `afldb_v2_gap029_i350_20261221_052214_rst_test` (isolated cluster, streamanator port 55493), ledger 118, 1651 archive entries; DEV services unchanged |
| Backup evidence | `backup.json` sha256 `e6fc4600844d5d6f16984ee670e81ab342c620c0858d81db206046d37fdcda79`, seal `a58ebdcc…` |
| Plan | digest `94b7c325adf367e8b352fe1be09769c5939592f38f5c8abfca2acc91595ce745`, file sha256 `5c7cba772386581595684b161395b07dca86b8db86b8afe2841780785c1c5122`; state NOT_OPEN; manifest sha256 `4e6d716b…e6ae3` |
| Contract | `seasons.json` `1368e9b1…629b0`, `clubs.json` `9aaa8d46…74f32` (equal to the §7 pins) |
| Baseline digest | `de1f574beadbd52ce6a1c02f37adc9754a126c859dfd335728c06447c5464a1c` (equal to the §7 reference) |
| Reversal ids | `reverse-opening.sql` (sha256 `063768e4…`) club and organisation lists = the plan's 18 ids (checked by the preparing session) |

## 4. Actual writes (from the apply output)

| Write | Count |
|---|---|
| `seasons` INSERT (2027) | **1** (`seasonInserted` true) |
| `clubs.last_season` 2026 → 2027 | **18** (`clubsUpdated`), ids `[1,3,4,5,6,9,10,11,12,13,15,16,17,18,20,21,23,24]` |
| `club_organizations.last_season` 2026 → 2027 | **18** (`orgsUpdated`), same ids |
| audit `import_batches` INSERT | **1** (batch id 135; batches 127 → 128, max id 134 → 135) |
| `recordsUpdated` | 36 (18 + 18) |
| Anything else | none (no DELETE, no `first_season`, no closed identity, no `club_seasons`) |

**Post-application surface digest:** `803bd8362789dcca4308e53c2e9ff6b617eb9c2064ad904feaccb36e808808fb`, equal to the rehearsed "after"
value (§7). Outcome file `run/outcome.json` (tool log sha256 `8de8b640…759db4`); apply lock `started 2026-12-21T05:42:31Z pid 1340359
by arm@afldb-prod`.

## 5. G0 and step 9 (one production session, `logs/g0-step9.sh`)

G0 JSON: verdict OPEN, exit 0, season 2027, identity `afldb_prod`/66668/7674454702926115004, ledger 118, seasonRow present,
openIdentities 18, clubsToChange 0, orgsToChange 0, problems [], maxYear 2027, identityResolvedForYear 18, listPrevious 18, listYear 18,
surfaceDigest `803bd836…`, import batches n 128 / max id 135. Every G0 criterion in runbook §14 F is met.

Step 9: `REVALIDATED season 2027: 2/2 worker(s) reached (1,2) in 2 request(s).` exit 0 (run from the serving checkout `17822b29`, as
mapped in runbook §16). No restart.

## 6. G0b liveness (ISSUE-332)

`g0b-liveness.sh` on streamanator at 05:44Z: window 2026-11-22T04:17Z .. 2026-12-21T05:17Z, expected 698, present 694, present OK 694,
missing 4 (2026-12-07T16:17Z–19:17Z, the one recorded outage), no NOT OK line; last line `2026-12-21T05:17:02Z rc=0 AFLDB_SETTLE_STATUS OK`.

## 7. Production health

`release.mjs status` (05:43:21Z): current `7d92042fd110-XWruOm_9nLCSMY8nGPqYU`, health 200 status ok database ok, build manifest 200,
memory 581 MB, STATUS PASS. `afldb.service` active, NRestarts 0, active since 22 Nov; `afldb-settle-afl-api.timer` active, next run
Tue 2026-12-22 05:06:35 AEDT. Not evidence: the `arm` user cannot read the app journal ("-- No entries --" with the group hint), and a
localhost probe on port 3000 returned 000 (not the app's port); neither was pursued further.

## 8. Public pages

Unauthenticated, every page is behind the beta gate: `/seasons/2027`, `/seasons/2026`, `/brownlow/2027` and `/clubs` return 307 to
`/beta?from=…`; `/api/health` returns 200. The signed-in check of runbook §14 F (`/seasons/2027` the empty "Season in progress" page;
`/seasons/2026` "2027 →"; `/brownlow/2027` 404; `/clubs` 18 ranges ending 2027) is **VISUAL: UNVERIFIED** and requested from the owner
as `OWNER-BROWSER-350`, never recorded as an automated pass.

## 9. Retained pending G0c (no cleanup without the owner's authorisation)

- Workstation `D:\tmp\i350-20261223` (runner, tarball, `runs/I350-20261221T052214Z` with the capture dump and `post-apply/`).
- Production `/home/arm/ops/gap029-stages/7d92042f` (pinned checkout and run directory with `apply.lock`, `outcome.json`) and the
  capture `/home/arm/backups/afldb/gap029-I350-20261221T052214Z`. Never delete or edit the lock or outcome files.
- streamanator `/mnt/ssd/afldb-i350-20261223` (`rw/`, `evidence-private/i350_20261221_052214`, the restored database on the stopped
  isolated cluster).
- Worktree `D:\dev\afldb-issue-350`.

## 10. Remaining: G0c and after

- **G0c** (runbook §14 H, from about 07:30 AEDT Tue 22 Dec): the 05:06 AEDT `afldb-settle-afl-api` run ended `Result=success`; a completed
  settle batch for 2027 with no `season_row_missing`; the hourly ISSUE-332 check OK. One read-only production session
  (`docs/v2/evidence/issue350-preparation-20261221/scripts/g0c-prod-readonly.sh`) plus `g0b-liveness.sh` on streamanator.
- `OWNER-BROWSER-350` (§8).
- Reversal (`reverse-opening.sql`, as `afldb_owner`) stays available only by the owner's separate decision and only while no 2027 match,
  club-season or staging match exists (until 17–18 Mar 2027 at the earliest).
- ISSUE-350 resolves after G0c passes; ISSUE-332 G0 is recorded OPEN (21 Dec 2026); G0c, G1–G7 stay with 332.
