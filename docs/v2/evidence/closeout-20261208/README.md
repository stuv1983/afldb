# Closeout pass, 8 December 2026

Owner brief (8 Dec 2026): close every issue whose recorded criteria can be met; prepare the rest up to publication,
deployment, production execution, an external dependency or a future observation. Authorised: local Git, shell, SSH to
streamanator, read-only GitHub, local branches and commits, and disposable databases on streamanator. **Not authorised:**
push, PR publication, merge, deployment, persistent DEV or production changes. Nothing in this pass touched production,
`afldb_dev`, `afldb_test`, DEV's checkout, services, timers, crontab or `.env`.

Branch `claude/closeout-20261208` (worktree `D:\dev\afldb-closeout-20261208`), from `origin/main` `0fed73d1`.

## 1. Baseline (8 Dec 2026, 09:00 AEDT)

- `origin/main` = `0fed73d17e1283675751c162d1f31ee872113543` (PR #29 merge; tree `fbfbae90`). No open PR carries
  unmerged issue work; local main in `D:\dev\afldb-i379` was at `641c8c32` with an older, superseded copy of the 385/386
  records (left untouched).
- The merge and DEV deploy records of ISSUE-385/386 were uncommitted in `D:\dev\afldb-issue-385`; carried over as the
  first commit of this branch (the source worktree is left as it was).
- **Open in the ledger (12):** 332, 350, 351, 352, 357, 362, 367, 376, 379, 383, 384, 385. 382 and 386 are resolved
  (386 on 8 Dec); `IssuesIndex.md` still listed 382 as open (fixed in this pass).
- Production serves `7d92042fd110-XWruOm_9nLCSMY8nGPqYU` (checkout `17822b29`), ledger 118. DEV serves `0fed73d1`
  (build `7XGnYaTxKFx_34CKcRX_A`), ledger 119.

## 2. Working list (criterion → who/what can satisfy it)

| Issue | Remaining closure criterion | Satisfied by | This pass |
|---|---|---|---|
| 332 | G0 (2027 season open on production, by 2027-03-10), G0c (first nightly after it without `season_row_missing`), later G1–G7; G0b needs the owner's written record | 2027 opening (350); owner | G0b per-hour continuity read (§5) |
| 350 | the 2027 opening operation on production inside D-350-1's window (15 Feb – 3 Mar 2027), capture planned Fri 19 Feb | owner-approved sitting, Feb 2027 | none possible |
| 351 | an independently administered off-host endpoint, qualified; then the successor release and R6 | owner nomination | outage evidence (§4) |
| 352 | D-HO-7 at R7, an attended owner sitting on or after Thu 7 Jan 2027 | owner | missed-pull evidence (§4) |
| 357 | 14-day dry-run assessment no earlier than Sun 20 Dec 2026 (after 13:37 AEDT); Phase B separate | date, then owner | none possible |
| 362 | R5 disposal review on or after Thu 7 Jan 2027 (Option 1 or 2) | date, owner | recommendation |
| 367 | production §5 acceptance after the successor release | release (waits on 351) | release rehearsal (§3) |
| 376 | production §5 acceptance after the successor release | release (waits on 351) | release rehearsal (§3) |
| 379 | retention review of the ISSUE-348 and S4 files and backups; close-out | owner | LOW test done (§3.5); inventory (§6) |
| 383 | production: deploy, re-key step, club_bf reload, page and Grid Solver check | release + data approval | rehearsed on production data (§3.2) |
| 384 | production first-kick-goal reload with the next release | release + data approval | rehearsed on production data (§3.3) |
| 385 | operator adds `AFLDB_DEV_DATABASE_URL` (`afldb_app`) to DEV `.env`; read-only gate run through it | operator | none possible (credential is operator-only) |

## 3. Release-data rehearsal on the latest production dump (streamanator, disposable)

Workspace `/mnt/ssd/afldb/workspaces/closeout-rel-20261208` (3.1 GB; cluster 127.0.0.1:55811, **stopped**). Pin checkout:
`git archive` of `0fed73d1` from the DEV clone (read-only there). Base: the 7 Dec 22:00 pre-S4 production dump
`afldb_prod-20261207-220016.dump` (sha256 `8f2743d7…48548`, sidecar OK, `pg_restore --list` rc 0) restored into
`afldb_v2_rel20261208_test`: exit 0, 0 stderr lines; ledger 118; `import_batches` max 119 (S4's batch 120 is not in it;
S4 touches only `draft_picks.club_id`, which no step below reads or writes). Snapshots (`snap.py`): every table in
`public`, `staging`, `afldb_meta` hashed over each row's jsonb minus `updated_at` and `import_batch_id`, plus row detail of
the Brisbane awards and winners and all `player_achievements`. Scripts and outputs: `release-rehearsal/` (`SHA256SUMS`;
the JSON snapshots stay on streamanator, hashed in `ev/SNAPSHOTS.SHA256SUMS`).

### 3.1 Migration 119 (ISSUE-385, production part)

`migrate --target test`: 1 pending, applied in 11 ms; `privileges.ts` rc 0; re-run "Nothing to apply". Write set
(`diff-S0-restored-S1-migrated.txt`): `afldb_meta.app_readable_tables` 55 → 57, `schema_migrations` 118 → 119, nothing
else. `afldb_app` SELECT on `player_link_resolutions` and `data_overrides` false → true.

### 3.2 ISSUE-383 re-key step and club_bf reload

`rekey_brisbane_bears_bf.py`: `check` pending, no problems; `apply --expect-database afldb_prod` on the copy REFUSED rc 2,
"nothing was read"; `apply --dry-run` wrote nothing (no table changed); `apply` COMMITTED 11 rows, 0 overrides (batch
120); `verify` PASS; re-apply "state is done; nothing written". Step write set: awards id 5 (`bf-brisbane`)
`first_season` 1987 → 1997; award 50 `bf-brisbane-bears` "Brisbane Bears Club Champion" 1987–1996, club 2, added; ids
1645–1655 `award_id` 5 → 50 and `source_record_id` `bf-brisbane:<season>:<n>` → `bf-brisbane-bears:<season>:<n>`, ids
unchanged; one `import_batches` row.

`import_awards.py --groups club_bf`: dry run 752 source rows, 20 awards; reload rc 0 (752, 744 linked, 20 awards, batch
121). **Write set of the reload, beyond the stamps: 1648 (David Bain) `unmatched` → `resolved`, player 3468; 1649 (Martin
Leslie) → `resolved`, player 9175.** Cause: ISSUE-381's `20f9137c` gave both an AFL Tables path in
`data/awards/player-identity.csv` (six identity rows changed since `17822b29`). These are the players DEV's human
decisions chose on 7 Dec. A second reload changed nothing but `import_batches`; `verify` still PASS.

### 3.3 ISSUE-384 first-kick-goal reload

Pinned extract `8f234f3b…` and manifest `72e348a2…` OK; dry run rc 0, nothing written. `--apply`: 334 updated, 0 inserted,
0 deleted (batch 123); "18 match(es) resolved one round later than the source's label". **Write set: one row,
`player_achievements` 320 (fkg-320, Isaac Kako, 2025) `match_id` 16829 → 16626**, which confirms the ledger's prediction for
production. fkg-331..334 are unchanged (already on the right matches on production). Re-apply: no row change.
`data_issues` (41 rows) is re-recorded on every run with a fresh `detected_at`, the no-op re-run included, so it is
not a write of the fix.

### 3.4 Rollbacks (template clones of the final state)

- 383 step `rollback`: dry run wrote nothing; COMMITTED 11 rows, 0 overrides; a second rollback "state is pending;
  nothing written"; `awards` equal to the post-migration state. Not reversed by the step: the two links of §3.2, which
  come from the reload (a code rollback plus a pre-383 club_bf reload reverts them).
- 384: `rb384.py` (one transaction as `afldb_import`; each UPDATE must find the after-value) restored `match_id` 16626 →
  16829 on id 320; `player_achievements` then equal to the pre-reload state.

### 3.5 ISSUE-379 LOW item

`tests/integration/grid-solver.test.ts -t "drafted_by_club_never_played"` on a clone of the production restore: 2 passed,
226 skipped (`ev/50-grid-solver-903.txt`). The case's own guard (`linked draft selections are required`, count > 0)
held, so the equivalence was exercised on production-shaped data.

## 4. streamanator outage, 8 Dec 2026 (new ISSUE-387)

`last -x`: boot 7 Dec 03:01:26 AEDT (unattended-upgrades reboot at 03:00, kernel 151 → 155); the previous boot's journal ends
at **8 Dec 02:38:11 AEDT** with no shutdown record (unclean stop); next boot 06:48:47. Effects, all silent (no alarm in
`alarms.log`, last entry 6 Dec):
- `afldb-settle-check.sh` (:17 hourly): 4 runs missed (16:17Z–19:17Z).
- `afldb-disk-check.sh` (:47 hourly): 4 runs missed.
- `afldb-offhost-pull-daily.sh` (03:10): the 8 Dec run never started; `offhost-pull.log` ends 7 Dec 03:10; the newest
  off-host copy is `afldb_prod-20261207-022145.dump`. The pull is `rsync --ignore-existing` over the whole source, so the
  9 Dec 03:10 run should backfill the 8 Dec dump if production still holds it (future observation).
Each monitor alarms only when it runs and fails; nothing alarms when it does not run. Also noted: streamanator's
`Unattended-Upgrade::Automatic-Reboot-Time "03:00"` (reboots on 21 Nov, 4 Dec and 7 Dec each took under a minute; none
overlapped 03:10 or :17).

## 5. ISSUE-332 G0b: per-hour continuity of `settle-check.log`

From the first scheduled run (22 Nov 04:17:01Z) to 7 Dec 22:17:01Z: 375 runs of 379 expected hours, all
`rc=0 AFLDB_SETTLE_STATUS OK`; exactly one gap, 7 Dec 15:17Z → 20:17Z (4 hours, §4). The only non-OK line is the 21 Nov
deliberate test alarm. This is the per-hour check the 5 Dec record said a continuity claim needs; it does not close G0b
(the owner's written record does).

## 6. ISSUE-379 retention inventory (measured 8 Dec; nothing deleted)

| Item | Where | Size | Purpose |
|---|---|---|---|
| ISSUE-348 pre-load backup `afldb_prod-20261207-200230.dump` | production `/home/arm/backups/afldb-i348-preload-20261207T090230Z/`; copy streamanator `/mnt/ssd/afldb-i348-preload-20261207T090230Z` | 29 MB each | rollback base for the 348 load |
| S4 pre-write backup `afldb_prod-20261207-220016.dump` (`8f2743d7…`) | production `/home/arm/backups/afldb-i379-s4-pre-20261207T110016Z/`; copy streamanator `/mnt/ssd/afldb-i379-s4-pre-20261207T110016Z` | 29 MB each | rollback base for S4; base of §3 |
| 348 load ops directory | production `/home/arm/ops/i348` | not measured (no production access) | runner, transfer tar, logs |
| S4 staged code | production `/home/arm/ops/i379-s4-plan-20261207` | not measured | `code2` (tar `bc236f28…`) |
| 348 re-seal candidate workspace | streamanator `/mnt/ssd/afldb-issue348-reseal-20261205` | 815 MB | 5 Dec rehearsal |
| 5 Dec follow-on sequence workspace and cluster | streamanator `/mnt/ssd/afldb-followon-20261205-seq`, `-seq-pg` (stopped) | 1.6 GB, 3.5 GB | 5 Dec rehearsal, holds a production backup copy |
| S4 sitting snapshots | workstation `D:\tmp\afldb-i379-s4-prod-20261207` | 544 KB | before/after snapshots |

The evidence each supports is already recorded in `docs/v2/evidence/issue348-load-20261207/` and
`docs/v2/evidence/issue379-s4-plan-20261207/`. Recommendation: §7 of the final handoff.

## 7. Other workspaces created or retained (for disposal decisions)

- `/mnt/ssd/afldb/workspaces/closeout-rel-20261208` (this pass; 3.1 GB, cluster stopped; holds restored production data).
- `/mnt/ssd/afldb/workspaces/i385-dev-deploy-20261208` (2.7 GB; DEV backup and rollback tar of `zTVWpf05…`, retained by
  the 8 Dec record).
- `~/closeout-rel-stage` on streamanator (the uploaded scripts; 20 KB).

## 8. Owner decisions executed after the pass (8 Dec 2026)

- **Item 3** ("I approve item 3: delete the workspaces"): deleted `/mnt/ssd/afldb/workspaces/closeout-rel-20261208`, `/mnt/ssd/afldb/workspaces/i385-dev-deploy-20261208` and `~/closeout-rel-stage` after checking that no cluster or process used them; DEV's checkout unchanged (`0fed73d1`, no tracked changes). The rehearsal's JSON snapshots are gone; their hashes remain in `release-rehearsal/ev/SNAPSHOTS.SHA256SUMS`.
- **Item 2** ("I approve item 2: retention as recommended"): executed as recorded in the ISSUE-379 entry; ISSUE-379 resolved.

## 9. ISSUE-387 option B: install procedure (prepared, NOT executed; needs owner approval)

On streamanator as `arm`, after the 9 Dec 03:10 pull has an `END … rc=0` line (otherwise the first run alarms on the stale pull):

0. **Install gate (added 8 Dec, later):** `bash install-gate.sh` ([`i387/install-gate.sh`](i387/install-gate.sh), read-only) must print `VERDICT GO`. It checks G1 the installed kit is still `c6467ff4…` with no `.pre-387` copy; G2 a pull run started on or after 2026-12-08T16:00Z (the 9 Dec 03:10 AEDT run) ended `rc=0`, with no failed `END` after it; G3 that run `VERIFIED` an `afldb_prod-20261209-*.dump`; G4 the newest good pull is under 24 h old; G5 the last `settle-check.log` line is under 90 min old; G6 the minute is not :15–:19. It also reports, without gating, whether the 8 Dec dump was backfilled (ISSUE-352) and any `alarms.log` entry after the 8 Dec probe, which must be read before installing. **That evidence, G1–G6 PASS, is what permits the install.** If G2 or G3 fails, do not install: the pull itself is the problem (ISSUE-352), and the old kit stays in place.
1. Confirm the installed file is the old kit: `sha256sum ~/afldb-ops/afldb-settle-check.sh` = `c6467ff492afe0e1f28117baf5c4fa2a38edaf8e8f13bf3cacd72ef22b224896`; keep it as `~/afldb-ops/state/afldb-settle-check.sh.pre-387` (`cp -p`).
2. Copy `deploy/afldb-settle-check.sh` from the merged commit (`c9edcd15`) to `~/afldb-ops/afldb-settle-check.sh` and keep the installed file's mode, **700** (measured 8 Dec; this line said 644 before, which was wrong); `sha256sum` = `8e3afb35d384e21e74a10910b80dd8724cf61d88e72d16d2fdec3f83e8954c56`. Not between :15 and :19 past the hour. The crontab line stays as is (cron runs it with `/bin/sh`, so the mode does not matter to cron).
3. Deliberate test (no production SSH): a temp state dir holding `settle-check.log` with one line three hours old and a copy of `offhost-pull.log`; a stub `ssh` first on `PATH` that prints `AFLDB_SETTLE_STATUS OK`; run the installed script with `AFLDB_OPS_STATE=<temp>` and the crontab's `AFLDB_ALARM_CMD`. Expect exit 1 and one email "AFLDB monitor gap detected …". The owner confirms receipt; then remove the temp dir.
4. Watch the next :17 run: a new `rc=0` line in `settle-check.log`, nothing new in `settle-catchup.log`.

Rollback: copy `state/afldb-settle-check.sh.pre-387` back (sha256 `c6467ff4…`). The new state files (`settle-catchup.log`, `settle-catchup-pull.alarmed`) are ignored by the old script.

**Rehearsal of this procedure, 8 Dec 2026 10:33 AEDT (disposable, streamanator `/mnt/ssd/afldb/workspaces/i387-install-rehearsal-20261208`, 396 KB):** steps 1–4 and the rollback run against a copy of `~/afldb-ops` and copies of the real logs, with a stub `ssh` and a stub alarm command that writes to a file (no email sent). [`i387/rehearse.sh`](i387/rehearse.sh) → [`i387/rehearsal.out`](i387/rehearsal.out): **24/24 PASS**. T0, installing now (before the 9 Dec pull), exits 1 with one alarm, "last successful off-host pull ended 2026-12-06T16:10:08Z" (31 h), and does not repeat it the next hour: this is why the install waits for the pull. T1, after a good pull (synthetic `END … rc=0` at 8 Dec 16:10Z), exits 0 with no alarm. T2, the step 3 deliberate test, exits 1 with exactly one message, subject "AFLDB monitor gap detected at …", "180 min ago (limit 120 min): hourly runs were missed", and no pull finding. T3, step 4, exits 0 with `settle-catchup.log` unchanged. Rollback restores `c6467ff4…` and the old kit exits 0 on the new state files. The real kit, `settle-check.log`, `offhost-pull.log`, `alarms.log` and the crontab hash the same before and after. The gate itself: [`i387/gate-test.out`](i387/gate-test.out), NO-GO on the real state at 10:34 AEDT (G2–G4: no 9 Dec run yet, last good pull 31 h old), GO on a synthetic good-pull fixture, NO-GO when a later failed `END` follows. Hashes: [`i387/SHA256SUMS`](i387/SHA256SUMS). The real deliberate test (step 3, real `alarm-email.sh`) and the owner's receipt are still needed.

## 10. Item 5 executed: ISSUE-385 DEV setup (8 Dec 2026)

Owner: "I approve item 5: the 385 DEV setup". `AFLDB_DEV_DATABASE_URL` added to DEV's `.env` from the existing `afldb_app` `DATABASE_URL` on the host (backup `.env.bak-pre385-20261207T232429Z`); read-only gate plan through it: [`i385/gate-plan-dev-20261207T232429Z.txt`](i385/gate-plan-dev-20261207T232429Z.txt). Details and the expected REFUSED verdict: the ISSUE-385 entry in `issues.md`. ISSUE-385 resolved.

## 11. Open-issues work pass, 8 Dec 2026 (later; branch `claude/open-issues-20261208` from `96e937ae`)

Owner brief: work every open issue as far as existing approvals allow; local commits and disposable streamanator work
only. Nothing installed, deployed, pushed or written on DEV or production. Open: 332, 350, 351, 352, 357, 362, 367, 376,
383, 384, 387; none closed.

- **387:** §9 rehearsed (24/24) and gated by [`i387/install-gate.sh`](i387/install-gate.sh); details in §9 and the
  ISSUE-387 entry.
- **357:** [`i357/assess-phase-a.sh`](i357/assess-phase-a.sh), the 20 Dec assessment summariser, tested on fixtures
  ([`i357/SHA256SUMS`](i357/SHA256SUMS)).
- **383/384:** [`RELEASE-DATA-STEPS-383-384.md`](RELEASE-DATA-STEPS-383-384.md), the production data steps after the
  successor release.
- **Handoff items 6–9** (332 G0b record, 362 R5 option, 350 date, 351 endpoint) are owner decisions not yet given;
  nothing in this pass depends on them except the release chain behind 351.
