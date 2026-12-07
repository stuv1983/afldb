# ISSUE-383 and ISSUE-384: production data steps after the successor release (PREPARED 8 Dec 2026; NOT RUN)

Each step is a production data write and runs only under its own owner approval, after the successor release (the one
that applies migration 119; see ISSUE-351) is promoted. Nothing here was run on production. The commands are the ones
rehearsed on the 7 Dec 22:00 production dump (closeout record §3, `release-rehearsal/`); the expected outputs below are
that rehearsal's, so any difference is a stop.

## 0. Preconditions (read-only; at the sitting)

- The release is promoted and the ledger reads 119 (`schema_migrations`); the serving build contains `d1731dd6` (ISSUE-383
  manifests `bf-brisbane-bears` 1987–1996 and `bf-brisbane` 1997–2025; ISSUE-384 importer and display).
- **Code to run:** the released commit's tools, as for the 7 Dec S4 sitting: `git archive <released commit> tools data src
  package.json package-lock.json tsconfig.json` (the importer also loads `tools/current-season/` and `src/lib/`) into a new 0700
  ops directory, the production venv (S4: Python 3.12.3, psycopg 3.3.4) for the Python tools, and the release's
  `node_modules` for the `npm run` step. Check the archive before connecting: `rekey_brisbane_bears_bf.py` and
  `import-first-kick-goal.ts` hash-equal the released commit.
- **ISSUE-384 extract (gitignored):** `data/records/first-kick-goal.csv` must be present in that directory with CRLF-normalised
  sha256 `8f234f3b76ce78c18e6d0bc7f30ef8f64ec125b4b646f4cd15577a32f0e5a036` (334 rows), per
  `data/records/first-kick-goal.source.json`. The workstation copy `D:\dev\afldb\data\records\first-kick-goal.csv` matches
  (checked 8 Dec: `sed 's/\r$//' … | sha256sum`). The importer refuses a wrong extract.
- **Roles (DSNs read on the host from `.env` into the child environment only, never printed):**
  `rekey_brisbane_bears_bf.py` needs `AFLDB_OWNER_DATABASE_URL` (the owner role: `afldb_import` has no UPDATE on
  `data_overrides.entity_key`, migration 078); `import_awards.py` and the first-kick-goal importer need
  `AFLDB_IMPORT_DATABASE_URL` (`afldb_import`). **Not yet verified:** that production's `.env` holds an owner DSN under a
  name the sitting can pass as `AFLDB_OWNER_DATABASE_URL`. Check the variable's presence (not its value) before the
  window; if absent, the owner supplies it at the sitting.
- **Backup:** a fresh production backup taken in the window and verified off-host before the first write (as S4 on 7 Dec).

## 1. ISSUE-383: re-key step, before any club_bf reload

```
python tools/migration/rekey_brisbane_bears_bf.py check  --expect-database afldb_prod   # state pending, 11 rows, no problems
python tools/migration/rekey_brisbane_bears_bf.py apply  --expect-database afldb_prod --dry-run   # writes nothing
python tools/migration/rekey_brisbane_bears_bf.py apply  --expect-database afldb_prod   # COMMITTED 11 rows, 0 overrides
python tools/migration/rekey_brisbane_bears_bf.py verify --expect-database afldb_prod   # exit 0 (done)
python tools/migration/rekey_brisbane_bears_bf.py apply  --expect-database afldb_prod   # "state is done; nothing written"
```

Expected write set (rehearsal §3.2): award 5 `bf-brisbane` `first_season` 1987 → 1997; award `bf-brisbane-bears`
"Brisbane Bears Club Champion" 1987–1996, club 2, added; `award_winners` 1645–1655 `award_id` → the new award and
`source_record_id` `bf-brisbane:<season>:<n>` → `bf-brisbane-bears:<season>:<n>`, ids unchanged; one `import_batches` row.
Stop on: any state other than `pending` at `check`, any problem line, rc 2 (refused; nothing written).

## 2. ISSUE-383: club_bf reload

```
python tools/migration/import_awards.py --groups club_bf --dry-run   # 752 source rows, 46 seasons, 20 awards
python tools/migration/import_awards.py --groups club_bf             # rc 0; 752 rows, 744 linked, 20 awards
python tools/migration/rekey_brisbane_bears_bf.py verify --expect-database afldb_prod   # still exit 0
```

Expected write set beyond the reload's stamps: **`award_winners` 1648 (David Bain) `unmatched` → `resolved`, player 3468;
1649 (Martin Leslie) → `resolved`, player 9175** (identities from ISSUE-381's `20f9137c`; the players DEV's decisions chose
on 7 Dec). Nothing else. A second reload, if run, changes only `import_batches`.

## 3. ISSUE-384: first-kick-goal reload

```
npm run records:first-kick-goal -- --provenance data/records/first-kick-goal.source.json           # dry run, nothing written
npm run records:first-kick-goal -- --apply --provenance data/records/first-kick-goal.source.json   # 334 updated, 0 inserted, 0 deleted
```

The pinned-source lines must read `extract … sha256 8f234f3b76ce… OK, 334 rows` and `manifest … sha256 72e348a24b53… OK,
334 active ids`; the run prints "18 match(es) resolved one round later than the source's label". Expected write: **one row,
`player_achievements` 320 (fkg-320, Isaac Kako, 2025) `match_id` 16829 → 16626**. `data_issues` (41 rows) is re-recorded on
every run with a fresh `detected_at`; that is not a write of the fix. Stop if the dry run reports any other row moving.

## 4. Checks

- Pages (beta-authenticated, fresh connections): `/seasons/1990` shows David Bain and Martin Leslie under "Brisbane Bears
  Club Champion", linked; `/seasons/1997` shows the Lions under "Merrett-Murray Medal"; `/records/first-kick-goal?decade=2020`
  shows the 2025 Isaac Kako row on match 16626 and the "(AFLDB Round n)" asides. Production ISR is per worker
  (`revalidate` 3600 s on `/seasons/[year]`, 86400 s on `/records/first-kick-goal`): a page rendered between the release
  restart and these writes can stay old on a worker until its window ends. An old page inside the window is not a failure;
  re-check after it.
- Grid Solver: `best_and_fairest_multi_club` now counts the Bears and the Lions awards separately (owner-accepted Voss
  change, ISSUE-383 entry); the clue answer list is the check.

## 5. Rollback

- 383 step: `rekey_brisbane_bears_bf.py rollback --expect-database afldb_prod --dry-run`, then without `--dry-run`
  (rehearsed: COMMITTED 11 rows, 0 overrides; a second rollback writes nothing). It pairs with rolling the code back to the
  pre-383 manifests. The two links of step 2 come from the reload, not the step: only a pre-383 code plus club_bf reload
  reverts them.
- 384: one transaction as `afldb_import`:
  `UPDATE player_achievements SET match_id = 16829 WHERE id = 320 AND match_id = 16626;` must report `UPDATE 1`, otherwise
  `ROLLBACK`. (Rehearsed with `release-rehearsal/scripts/rb384.py`, which refuses any non-`_test` database.)
