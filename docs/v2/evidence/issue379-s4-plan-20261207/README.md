# ISSUE-379 S4: read-only production plan after the ISSUE-348 load, 7 Dec 2026: MATCHES `f3f120ef…`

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
