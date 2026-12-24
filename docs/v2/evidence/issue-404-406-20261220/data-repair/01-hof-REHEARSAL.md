# AFLDB-ISSUE-404: Hall of Fame repair, rehearsal record

Date: 21 Dec 2026 (host clock 20 Dec 2026 16:48Z+). Host: DEV host (`arm@10.0.40.100`), PostgreSQL 16.16.
Raw output: `01-hof-REHEARSAL-transcript.txt`.

## 1. Where and on what

* Workspace: `/mnt/ssd/afldb-i404-hof-20261220T1648/` (mode 700, own files only).
* A **private cluster** in `<workspace>/pgdata`: `initdb` with `-A trust`, `listen_addresses=''` (unix socket only, in `<workspace>/sock`), port 55497, `fsync=off`. It cannot be reached over the network and has no connection to the DEV application cluster.
* Data: `pg_dump -Fc` of `afldb_dev` taken **read-only** on 21 Dec (sha256 `16398b1c3237...6547`, 39,176,855 bytes), restored with `pg_restore --no-owner --no-privileges` into `afldb_i404_hof_rehearsal` (main run) and `afldb_i404_hofrb_rehearsal` (rollback and negative tests). The dump was taken because the 19 Dec backup directory named in my brief no longer exists on the host. A temporary stand-in named `afldb_prod` was created **inside the private cluster only** to exercise the production-packet files and dropped immediately.
* **No write to `afldb_dev`** at any point: the only DEV-cluster statements were the read-only SELECT sessions (`default_transaction_read_only=on`) and the read-only `pg_dump`.
* The importer ran against the private-cluster socket DSN (no password, no secret), with `AFLDB_SKIP_DOTENV=1` and the repo CSV copied to the workspace (sha256 `44acd8cd...9812`, identical to the worktree file).

## 2. Before-state (from the dump; matches the live DEV read-only capture)

343 rows, all active, 34 legends, 245 linked / 98 unlinked; 0 hall_of_fame `data_overrides`, 0 hall_of_fame `data_edits`; 1 hall_of_fame `player_link_resolutions` row (target 173); 5 `auth_users` (ids 4, 10, 13, 19, 21; admin 21 disabled, untouched); no `system-data-corrections@` row.

## 3. Results

| Step | Result |
|---|---|
| Actor `00-actor-apply.sql`, first run | `ACTOR CREATED` (auth_users.id 40 in that copy), disabled, no password, no TOTP, no counter, no temp flag, no sessions, `super_admin` |
| Actor, second run | `ACTOR VERIFIED, UNCHANGED ... 0 writes` |
| `01-hof-apply.sql`, first run | all 10 rows `before`; `APPLIED`: 10 rows, 6 overrides, 10 audit rows, 1 link decision; row count 343 unchanged |
| `01-hof-apply.sql`, second run | all 10 rows `after`; `ALREADY APPLIED ... nothing written` (exit 0) |
| `01-hof-verify.sql` after apply | total 343, active **340**, void **3**, active legend-flagged **34**, active linked **241**, active unlinked **99**; 0 active rows sharing a `player_id`; 6 overrides (ids 251-256: 3 `correction`, 3 `lifecycle`, all `admin_user_id` = actor); 10 `data_edits`; 2 decisions (173 old, 47 new). The five outside-the-targets fingerprints were **identical** to the before run (hall_of_fame excl. 10 targets `d2861ba7...`, data_overrides excl. 6 keys `a95eb4bb...`, player_link_resolutions excl. Jr `293995e1...`, data_edits excl. this repair `99ee2481...`, REDACTED (ISSUE-362) for auth_users excl. actor and auth_sessions: each equal to the before run) |
| Importer `--groups hall_of_fame` on the repaired copy | `exit 0`; `hall_of_fame 343 (37 legends, 244 linked)`; `hall_of_fame decisions preserved 2`; a pre-existing warning about two censused players (2173, 6613) without a profile identity |
| After the importer | `hof_rows`, `hof_targets`, overrides, `data_edits` and decisions fingerprints **equal** to before the import, ids 1..343, active 340 / void 3; **only `import_batch_id` changed (21 -> 196)** and `updated_at`. Row 47 stays unlinked; 313 stays void with its legend flag; 48 keeps `is_legend`/1996 |
| Apply after the importer | still `ALREADY APPLIED` (the rows the reload wrote equal the SQL after-state) |
| Rollback (clean second copy): actor, apply, rollback, rollback again, actor rollback, actor rollback again | `ROLLED BACK`, then `ALREADY ROLLED BACK`, then `ACTOR REMOVED`, then `ACTOR ABSENT` |
| Before/after equality across that whole cycle | all five `01-hof-verify.sql` fingerprints **identical** and the full-row snapshot (all 343 rows minus `import_batch_id`/`updated_at`, overrides, audit rows, decisions, status counts) **identical**. The one column that legitimately differs is `updated_at` on the ten rows |
| Production-packet files on the private stand-in named `afldb_prod` | refused without `production_packet_approved`; refused with `=off`; refused on a differently named database; DEV files refuse a database named `afldb_prod`; with approval: actor create, repeat, apply, repeat (no-op), verify (340/3/34/241/99), rollback, actor removal all behaved as above. Production ids are not assumed (the production files use the natural key) |

## 4. Importer versus SQL

Because the SQL after-state was byte-equal to what the corrected CSV loads, the reload was a no-op in content, which is the property the
owner needs: DEV can be brought to the repaired state now (SQL), and the CSV keeps it repaired through every later reload (A, C, E from the
CSV; B from `data_overrides`, replayed by `replay_admin_overrides(hall_of_fame)`, `import_awards.py:2332`).

## 5. Tests

| Run | Result |
|---|---|
| `npx vitest run tests/hall-of-fame-source.test.ts` (Windows) | 1 file, **26 passed**, 0 failed |
| `npx vitest run tests/db-test-rebuild.test.ts -t "ISSUE-404 data-corrections"` (Windows) | **7 passed** (1164 skipped by the filter); with `-t` also matching the ISSUE-237 actor describe: 20 passed |
| `npx tsc --noEmit -p .` (Windows) | exit 0 |
| `tests/integration/awards-reload-links.test.ts` | **not run** (comment-only edit; needs a migrated `*_test` database and workspace build on the host) |

## 6. Negative tests (disposable `afldb_i404_hofrb_rehearsal`; every `STOP` wrote nothing)

| Setup | Result |
|---|---|
| no actor row, then apply | `STOP: 0 auth_users rows match ...; run the actor step first` |
| actor given a password hash | actor script and apply both `STOP` (row not modified) |
| actor enabled; actor role `admin`; a session row; an open invite | each `STOP` at actor creation or apply (invite: `1 open admin invite(s)`) |
| a pre-existing active override on `wikipedia:Graham Farmer|` | apply `STOP: before=9 after=0 other=1` |
| Hudson `playing_career` edited | apply `STOP` (row 87 `other`) |
| only row 47 pre-applied (half-applied) | apply and rollback both `STOP`; nothing written |
| a second player whose name contains "Bunton" | apply `STOP: a second player record matching Bunton exists` |
| rollback of the actor while it is referenced | `STOP: ... still referenced by: data_overrides; data_edits; player_link_resolutions` |
| DEV files on a database named `afldb_prod` / expected_db not allowlisted | `STOP` (before any write) |

## 7. Cleanup state at the time of writing
The private cluster and workspace are removed at the end of the worker's run if nothing is running (the final report states the actual outcome).
