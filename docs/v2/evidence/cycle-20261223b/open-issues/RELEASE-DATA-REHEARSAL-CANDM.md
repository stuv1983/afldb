# Post-release data steps re-rehearsed at CAND-M on the 23 Dec production dump (ISSUE-383, 384, 408)

Cycle 23 Dec 2026 b, stream O. **No production contact. Nothing here ran on production, DEV or `afldb_test`.**
This record meets two conditions from `docs/v2/evidence/overnight-20261222/351/RELEASE-PACK.md` §10. The 383/384 steps must
be re-rehearsed "at CAND-M on a fresh dump before their own approval". The 408 PRODUCTION files had been "rehearsed on DEV
stand-ins only, never on a production-dump copy". Each step still needs its own owner approval and window after the CAND-M
release (OD-9; 408 packets §Preconditions).

## 1. Set-up
- **Code:** a `git archive` of CAND-M `3439bb3f` (frozen; nothing committed to it). The rehearsed files are byte-identical at
  CAND-M and `main` `79c755ae`. The exception is `src/lib/ingest/resolve-names.ts`, the B2-006 fix (TRIAGE §384), which
  these steps do not depend on. Hashes are in [`release-data-rehearsal/ev/00-pin.txt`](release-data-rehearsal/ev/00-pin.txt).
- **Data:** `/mnt/ssd/afldb-offhost-prod/afldb_prod-20261223-022301.dump`, the scheduled off-host pull of 23 Dec 02:23 AEDT.
  Its sha256 is `ea237dbb…9bd420`, the sidecar check is OK, and the pull log line is
  `2026-12-22T16:10:09Z VERIFIED … sha256=ea237dbb…`. `pg_restore --list` returned rc 0.
- **Restore:** into a NEW private cluster (127.0.0.1:55881, workspace mode 700, umask 077). The database was
  `afldb_v2_orel_test`, restored with `restore-dump.mjs` (`--no-owner --exit-on-error`, isolated-target check): exit 0, 44 s,
  0 stderr lines. The restore holds ledger 118, 97 tables and `import_batches` max 136.
- **Runtime:** Node 22.23.2, Python 3.12.3 + psycopg 3.3.4 (hash-pinned venv). The first-kick-goal extract is
  CRLF-normalised sha256 `8f234f3b…`, which equals the pin.
- **Scripts:** [`release-data-rehearsal/scripts/`](release-data-rehearsal/scripts/). `rel-steps.sh` is the 8 Dec
  `steps.sh`, with the same commands and the same `snap.py`/`diff.py`/`rb384.py`, plus a new `i408` stage. Snapshots hash
  every table in `public`, `staging` and `afldb_meta`, excluding the reload stamps. The JSON snapshots hold production rows,
  so they stay in the workspace; their hashes are in `ev/SNAPSHOTS.SHA256SUMS`.

## 2. Results against the expected write sets (`../../closeout-20261208/RELEASE-DATA-STEPS-383-384.md`)

| Step | Expected (8 Dec, at `0fed73d1`, 7 Dec dump) | 23 Dec at CAND-M | Evidence |
|---|---|---|---|
| Migration 119 + privileges, re-run | `app_readable_tables` 55 → 57, ledger 118 → 119; app SELECT on `player_link_resolutions`, `data_overrides` false → true; re-run no-op | **identical** | `ev/10-*.txt`, `diff-S0-restored-S1-migrated.txt` |
| 383 `check`; wrong-database `apply` | pending, no problems; rc 2 "nothing was read" | **identical** | `ev/20-r383-pre.txt` |
| 383 `apply --dry-run` | nothing written | **no table changed** | `diff-S1-migrated-S2a-dryrun.txt` |
| 383 `apply`, `verify`, re-apply | COMMITTED 11 rows, 0 overrides; PASS; "state is done" | **identical** (batch 137) | `ev/21-r383-apply.txt` |
| 383 step write set | award 5 `first_season` 1987 → 1997; award 50 `bf-brisbane-bears` added (1987–1996, club 2); winners 1645–1655 re-keyed; one batch | **identical** (award id 50 again) | `diff-S1-migrated-S2b-stepped.txt` |
| `club_bf` reload | 752 rows, 744 linked, 20 awards; only 1648 (David Bain) → player 3468 and 1649 (Martin Leslie) → 9175 resolved | **identical** | `ev/22-*.txt`, `diff-S2b-stepped-S2c-reloaded.txt` |
| Second reload, `verify` | only `import_batches`; PASS | **identical** | `diff-S2c-reloaded-S2d-reloaded2.txt` |
| 384 dry run | extract `8f234f3b…` OK 334, manifest `72e348a2…` OK 334; "18 match(es) resolved one round later"; nothing written | **identical** | `ev/30-f384-dry.txt`, `diff-S2d-reloaded2-S3pre-dry.txt` |
| 384 `--apply` | 334 updated, 0 inserted, 0 deleted; one row: `player_achievements` 320 `match_id` 16829 → 16626; `data_issues` (41) re-recorded | **identical** (batch 140) | `ev/31-*.txt`, `diff-S2d-reloaded2-S3-fkg.txt` |
| 384 re-apply | no row change (`data_issues`, `import_batches` only) | **identical** | `diff-S3-fkg-S3b-fkg2.txt` |
| 383 rollback (clone) | dry run nothing; COMMITTED 11; second "state is pending"; awards = post-migration; the reload's 2 links remain | **identical** | `ev/40-rb383.txt`, `diff-S1-migrated-R383.txt` |
| 384 rollback (clone, `rb384.py`) | 1 row restored; `player_achievements` = pre-reload | **identical** | `ev/41-rb384.txt`, `diff-S2d-reloaded2-R384.txt` |

**Reading:** production data on 23 Dec gives the same write sets as on 7 Dec. The 8 Dec packet's commands, expected
outputs, stop conditions and rollback hold unchanged at CAND-M. No refresh of `RELEASE-DATA-STEPS-383-384.md` is needed
beyond this record. Its precondition "`AFLDB_OWNER_DATABASE_URL` present on production" is unchanged and is the owner's
check.

## 3. ISSUE-408: the PRODUCTION files, unmodified, on a production-dump stand-in

The stand-in is `CREATE DATABASE afldb_prod TEMPLATE afldb_v2_orel_test` inside the same private cluster. It is the
23 Dec production restore after migration 119 and the 383/384 steps, which is the state the packets would meet after the
release. **It is not production.** The files ran as `afldb_owner` with PG* environment variables, never a DSN on argv, and
without one byte changed (`ev/00-pin.txt` hashes = `main`).

| Check | Result | Evidence |
|---|---|---|
| Gate: `00` without `production_packet_approved` | `STOP: … not set`, quit; nothing written | `ev/50-i408-pre.txt`, `diff-P0-standin-P0b-gates.txt` |
| Gate: `01` with `production_packet_approved=no` | `STOP: … not true`, quit; nothing written | same |
| Pre-check `01-hof-verify` (read-only) | the 10 target rows in their before-state. 3 players shared by active rows (5335 ×2, 5744 ×3, 7600 ×2). No overrides, audit rows, link decision or actor present. Outside-target fingerprints: hall_of_fame 333 `415b79f3…`, data_overrides 165 `ea3f040c…`, player_link_resolutions 0 | `ev/50-i408-pre.txt` |
| Pre-check `02-coach-verify` | 11 sides without a coach. Adamson has no match row. Carr (23) and Fraser (16) hold their 2026 assignments, as the packet states for production ("NOT in it on production") | same |
| `00` apply | `ACTOR CREATED: auth_users.id 5 (system-data-corrections@afldb.com), role super_admin, disabled, no password, no TOTP` | `ev/51-i408-00-01.txt` |
| `01` apply, verify | `APPLIED: 10 hall_of_fame rows updated (row count unchanged at 343), 6 overrides, 10 audit …`. Write set: `auth_users` 4 → 5, `data_edits` +10, `data_overrides` +6, `hall_of_fame` 10 rows changed, `player_link_resolutions` 0 → 1 | `diff-P0b-gates-P1-hof.txt` |
| `02` apply, verify | `D APPLIED: 11 match_coaches + 11 data_overrides + 11 data_edits`; `G APPLIED: 4 coaches + 4 players display_name …`; `COACH REPAIR VERIFIED IN TRANSACTION: match_coaches 32470 -> 32481`. Write set: `coaches` 4, `players` 4, `match_coaches` +11, `data_overrides` +19, `data_edits` +19 | `ev/52-i408-02.txt`, `diff-P1-hof-P2-coach.txt` |
| Repeat 00, 01, 02 | `ACTOR VERIFIED, UNCHANGED`; `ALREADY APPLIED` (01); `ALREADY APPLIED, 0 writes` (02); **no table changed** | `ev/53-i408-repeat.txt`, `diff-P2-coach-P2b-repeat.txt` |
| Rollback 02, 01, 00 | `D ROLLED BACK …`, `G ROLLED BACK …`, `COACH ROLLBACK VERIFIED IN TRANSACTION`; `ROLLED BACK: 10 hall_of_fame rows restored`; `ACTOR REMOVED` | `ev/54-i408-rollback.txt` |
| End state | **equal to the stand-in before any step** (every table, stamps excluded) | `diff-P0-standin-P3-rolledback.txt` |
| `02` rollback again, after the actor was removed | `ERROR: STOP: 0 auth_users rows match system-data-corrections@afldb.com; run the actor step`, rc 3, nothing written | `ev/54-i408-rollback.txt` |

The last row is an artefact of this harness's order. The packets roll back 02 before removing the actor, so a repeated
02 rollback after `00-actor-PROD-rollback.sql` refuses. That is fail-closed, and the end-state diff above was taken after
it. The repeat-rollback no-op with the actor present was covered by the 21 Dec DEV stand-in rehearsal
(`../../issue-404-406-20261220/data-repair/0{1-hof,2-coach}-REHEARSAL.md`) and is not re-claimed here.

**Auth-table digests redacted after capture (review RO2 M-1, 23 Dec 2026).** The verify scripts print md5 fingerprints
of `auth_users` and `auth_sessions`. On production data, the `auth_users excluding the actor` digest could be used to
confirm candidate admin email addresses offline. In the committed `ev/50-i408-pre.txt`, `ev/51-i408-00-01.txt`,
`ev/52-i408-02.txt` and `ev/rel-steps.log.txt`, every such digest is replaced by a `[redacted after capture …]` note:
`auth_users excluding the actor`, `auth_sessions (all)` and `auth_users full`. The row counts are kept. Before redaction,
the `auth_users excluding the actor` and `auth_sessions (all)` digests were compared and found equal at P0b and P1, so
the 01 apply touched neither. The `auth_users full` digest changed from 4 to 5 rows by the actor row alone. The committed
files therefore no longer hash-match the workspace originals in `/mnt/ssd/afldb-cycle-20261223b/O/rel/ev`. No hash list
in this record covers them; `ev/SNAPSHOTS.SHA256SUMS` covers only the uncommitted JSON snapshots.

**Reading:** on production-shaped data the 408 files behave as their packets state. The before-state matched, so neither
apply hit its "already reflects a change" STOP. Applies, repeats and the full rollback are exact. The only data the actor
step creates is the disabled, password-less, TOTP-less attribution row, in a disposable database. **Unchanged preconditions
for production:** the CAND-M release live first (it contains `3d3b89fb`), a fresh restore-verified backup, and owner
approval and a window. The packet's optional `\set actor_email` choice also remains.

## 4. Resources
The workspace `/mnt/ssd/afldb-cycle-20261223b/O/rel` (3.7 GB, mode 700) holds a production-data restore and JSON snapshots.
Its cluster on 55881 is **stopped**. The stream return lists it, with the removal command for the coordinator once the
review no longer needs it.
