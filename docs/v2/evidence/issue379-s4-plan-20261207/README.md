# ISSUE-379 S4 on production, 7 Dec 2026: plan MATCHES `f3f120ef…`; repair EXECUTED 22:00 AEDT, verified, no rollback

The read-only plan (20:38) is recorded first; the executed sitting (22:00) follows in "S4 sitting".

**Authority.** Owner, 7 Dec 2026 (in chat): "I authorise the read-only production S4 plan against the post-348 database using the
rehearsed repair script pinned at 2d09dacd…. Compare the full plan digest with
f3f120ef6d1d6a0b3fcecb740c36c76adeecc0a100bfa295fea6bd46a007a7c0. Expect 425 Brisbane rows, 423 updates (146 Bears, 277 Lions),
Hilton and Notting left NULL, and zero problems. If anything differs, report the discrepancy and stop there." No apply, dry-run
apply, verify, rollback or other write was run.

## What ran

- **Code:** `git archive c54dc198 tools/rebuild/draftguru tools/migration data/reference docs/rebuild-manifests/draftguru`
  (tar sha256 `bc236f287173e788babcd763d5f4fed6e2c5b76e51a3d43b0e22365c5df2f813`), uploaded to the new production directory
  `/home/arm/ops/i379-s4-plan-20261207/` (0700). Pins checked on the host before connecting: `repair_brisbane_clubs.py`
  `2d09dacd199f2d9cddc506741f93d5cd667af5c99ca6d84e1d2f64794426987c`, `import_draftguru.py`
  `261e75e89f3551e324b29a7b690568afba11e3b25ac45bb9d1ad6c5c02d5b764`, `draftguru-contract.json`
  `1d3e38ffe45ee4c648d548f94d837710525843234348c51232a0dbd990269bca`: all OK. Python 3.12.3, psycopg 3.3.4 (the production venv).
- **Connection:** `repair_brisbane_clubs.py plan --expect-database afldb_prod --out …/plan-20261207.json` as `afldb_import` (DSN
  read from the production `.env` into the child environment only; role and database asserted before use), inside the tool's own
  `SET TRANSACTION READ ONLY`, with `PGOPTIONS` `default_transaction_read_only=on`. Probes before and after as `afldb_backup`,
  READ ONLY.
- **Driver:** `scripts/s4-plan2.sh` (run), `scripts/s4-plan.sh` (first attempt). Output `raw/s4-plan.out`.

**First attempt (disclosed):** at 20:37:33 AEDT the first archive (`tools/` only, tar `6a2e6ca8…`) lacked `data/reference/clubs.json`,
and the tool refused (`missing clubs reference`) before building a plan (`raw/s4-plan-attempt1.out`). The before/after probes are
identical (`max(import_batches.id)` 119). The archive was rebuilt with the reference data and re-run at 20:38:12.

## Result (20:38:13 AEDT)

| Item | Expected | Production |
|---|---|---|
| target | `afldb_prod` as `afldb_import` | `afldb_prod` as `afldb_import`, port 5432, PostgreSQL 16.15 |
| rule sha256 | `b44d9fa0…` | `b44d9fa04874ce0c5b330fb35a05358622a01003172b4e761b59840790f65446` |
| population ('Brisbane') | 425 | **425** |
| to update | 423 = 146 Bears + 277 Lions | **423 = 146 brisbane-bears + 277 brisbane-lions** |
| already correct | 0 | **0** |
| left NULL by rule | 2: 1978 Rory Hilton, 2001 Tim Notting (1996 National) | **2: (1978, rory_hilton, 1996, national), (2001, tim_notting, 1996, national)** |
| problems | 0 | **0** (`PLAN: OK`, rc 0) |
| rows 6823, 6824, 6826 | planned to Lions | **in the Lions id list** |
| **plan sha256** | `f3f120ef6d1d6a0b3fcecb740c36c76adeecc0a100bfa295fea6bd46a007a7c0` | **`f3f120ef6d1d6a0b3fcecb740c36c76adeecc0a100bfa295fea6bd46a007a7c0`: MATCHES** |

`data_edits` rows on the population: 3 (information; the three protected 2009 rows). Plan file `raw/plan-20261207.json` sha256
`490585224bdbe36b540d193ee4d96b9949234e8755f9ed1f1f3d36cbac5dc829` (it embeds the target; public draft data, no credentials).

**No write.** Probe before and after: `max(import_batches.id)` 119 (the ISSUE-348 load, completed 20:03:39), 0 running batches,
`draft_picks` 6,853, 'Brisbane' 425 with 0 non-NULL `club_id`, rows 6823/6824/6826 `club_id` NULL.

## Left on production

`/home/arm/ops/i379-s4-plan-20261207/` (0700): both archives, the extracted `code/` and `code2/`, `plan-20261207.json`. Kept for the
S4 sitting (the pins are re-checked there) and its disposal decision.

Credential scan of this directory: no DSN, password or token values; the scripts name `PGPASSWORD` only as a variable filled from the
production `.env` at run time.

## S4 sitting (EXECUTED, 7 Dec 2026, 22:00:15–22:00:57 AEDT)

**Authority.** The owner's approval of 7 Dec 2026, pasted verbatim from runbook §1l (window Mon 7 Dec 22:00–23:00 AEDT, `apply` to
start by 22:40), then "go ahead at 22:00". Scripts in `sitting/scripts/` (`lib.sh` + `a.sh`, `offhost.sh`, `lib.sh` + `b.sh`); raw
output in `sitting/raw/`. Three production SSH sessions for the sitting (A, the off-host step's marker write, B) plus downloads; none
was retried.

| Step | Time (AEDT) | Result | Raw |
|---|---|---|---|
| A gate | 22:00:15 | window OK; six writer units inactive; 0 running batches; `max(import_batches.id)` 119; tar `bc236f28…` and the three pins OK; `code2/` equal to a fresh extraction of the tar | `a.out` |
| Fresh post-348 backup | 22:00:16–26 | `backup.sh --dir /home/arm/backups/afldb-i379-s4-pre-20261207T110016Z --keep 1000` rc 0, 29M in 10 s, "archive readable, 1651 objects"; `afldb_prod-20261207-220016.dump` sha256 **`8f2743d769d94c903ec0ec5204d19312fe784b1de210d3907b23117e111f8548`** (sidecar beside it) | `a.out` |
| Off-host copy | 22:00:27–42 | streamanator `/mnt/ssd/afldb-i379-s4-pre-20261207T110016Z/` (0700, files 0600): `sha256sum -c` OK; `pg_restore --list` rc 0, `dbname: afldb_prod`, created 22:00:16 AEDT, 1,651 non-comment list entries; marker `s4x/offhost.ok` written only after both; workstation staging copy deleted. Not restored | `offhost.out` |
| B gate | 22:00:51 | window, writers, 0 running batches, max batch 119, pins, off-host marker = backup sidecar hash | `b.out` |
| Before-state | 22:00:52 | `draft_picks` 6,853 rows snapshotted (id, club, md5 of every other column); ISSUE-348 surface digest **= `expected-post.txt`** (no drift since the load) | `digest-before.txt` |
| `plan --out` (read-only) | 22:00:53 | rc 0; **plan sha256 `f3f120ef…a7c0`**; 425 / 423 (146 Bears, 277 Lions) / 0 already correct / 2 NULL (1978 Hilton, 2001 Notting) / 0 problems / 6823, 6824, 6826 to Lions; rule `b44d9fa0…`; checker PASS; plan file `490585224…` (byte-equal to the 20:38 plan) | `plan-sitting.json` |
| Pre-apply checks query | 22:00:53 | 'Brisbane' 425 NULL; `draft_picks` 6,853; protected rows NULL; batch 119 | `checks-pre.out` |
| Final gate | 22:00:53 | window (< 22:40), writers, 0 running batches, max batch still 119 | `b.out` |
| `apply --dry-run` | 22:00:53 | "423 rows would change; after-state to update = 0, problems = 0; rolled back" | `apply-dry.out` |
| **`apply --expect-plan-sha256 f3f120ef…`** | 22:00:54 | **`APPLY: COMMITTED 423 rows; import_batches.id = 120`** (`repair_brisbane_clubs.py`, `draft_picks`, completed 22:00:54.97) | `apply.out` |
| `verify` | 22:00:55 | **RULE-CONSISTENT** (423 already correct, 2 NULL by rule; the residual plan digest of an all-correct state is `3e11dc5e…`) | `verify.out` |
| `apply` again | 22:00:55 | **NOTHING TO APPLY**, no batch row | `apply-again.out` |
| Read-only checks | 22:00:55 | 'Brisbane': **146 `club_id` 2, 277 `club_id` 3, 2 NULL = ids 1978, 2001**; `draft_picks` 6,853; 6823/6824/6826 = 3; max batch 120 = 119 + 1 | `checks.out` |
| Column diff | 22:00:56 | 6,853 → 6,853 rows, 0 added/removed; **0 rows with any column other than `club_id` changed**; 423 `club_id` changes = exactly the planned ids and clubs (NULL→2 146, NULL→3 277) | `b.out` |
| ISSUE-348 digest after | 22:00:57 | differs from `expected-post.txt` **in `facts_picks` only** (`8b3eac47…` → `8bdffe62…`) | `digest-after.txt` |

No rollback path ran (no post-apply check failed). The before/after row snapshots (`snap-pre.txt` `c6ffdfa1…`, `snap-post.txt`
`4077eef7…`) are kept outside the repository in `D:\tmp\afldb-i379-s4-prod-20261207\`; copies also stay on production in
`/home/arm/ops/i379-s4-plan-20261207/s4x/`.

**Page look (informational, not an approval condition; owner's signed-in beta session, 22:01 AEDT):** `/draft/2025` National pick 6
Daniel Annable (id 6709, Lions list) now shows club "Brisbane Lions" (at 21:12 it showed "Brisbane"); `/draft/1990` shows "Brisbane
Bears" for National picks 10, 15, 23 and 25 (David Ogg, Andrew Harrison, Ben Thomas, Peter Worsfold).

**Left in place (owner disposal):** production `/home/arm/ops/i379-s4-plan-20261207/` (archives, `code/`, `code2/`, plan files,
`s4x/` outputs and snapshots); the pre-repair backup `/home/arm/backups/afldb-i379-s4-pre-20261207T110016Z/`; its streamanator
copy `/mnt/ssd/afldb-i379-s4-pre-20261207T110016Z/`. Recovery, if ever wanted, is the rehearsed `rollback --plan
s4x/plan-sitting.json --expect-database afldb_prod --expect-plan-sha256 f3f120ef…` (dry run first), under a new owner approval: the
7 Dec approval covered rollback only if a post-apply check failed during that sitting, and none did. Restoring a backup is an owner
decision and was not demonstrated for either dump.

## Post-S4 read-only check (7 Dec 2026, 22:44:41–22:44:43 AEDT)

**Authority.** Owner, 7 Dec 2026 (in chat): "I authorise the read-only post-S4 production check." This followed a second S4
window approval (22:45–23:45 AEDT) that was **not used** because S4 had already committed at 22:00. One SSH session, not retried;
nothing written on the host or in the database. Script `sitting/scripts/postcheck.sh`, output `sitting/raw/postcheck.out`.

| Check | Result |
|---|---|
| Writer units | all six inactive |
| Staged tar and three pins | OK (hash only) |
| `s4x/` files newer than `digest-after.txt` | none |
| Import batches | 0 running; max 120; only 119 (`import_draftguru.py`, 20:03) and 120 (`repair_brisbane_clubs.py`, 22:00:54) since 119; one repair batch in total (120) |
| 'Brisbane' rows | 146 `club_id` 2, 277 `club_id` 3, 2 NULL = ids 1978, 2001; `draft_picks` 6,853; 6823/6824/6826 = 3 |
| `draft_picks` snapshot | sha256 `4077eef7…` = `snap-post.txt`: **identical** |
| ISSUE-348 surface digest | **identical** to `digest-after.txt` |
| `repair_brisbane_clubs.py verify` | **RULE-CONSISTENT**, 0 to update, residual plan sha256 `3e11dc5e…`, rc 0 |
