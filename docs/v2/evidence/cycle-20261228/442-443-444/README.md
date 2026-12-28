# AFLDB-ISSUE-442, 443, 444: one lock order for imports and administrator edits (cycle c1228)

Base `59b22cdb`. Everything ran on an isolated PostgreSQL 16 cluster on the DEV host, on copies of a database rebuilt from the
staged sources. No shared database was written and no real link was decided. No migration.

## 1. The lock order

Written once, above `LINK_IMPORT_LOCK_KEY` in `tools/migration/common.py`. A writer skips the steps it does not need.

1. Advisory locks: `(717275, 6)` awards, honours and special-record imports (new) or `(717275, 5)` DraftGuru; then `(717275, 1)`
   honour teams; then the AFL API identity locks.
2. The `draft_persons` row.
3. The target rows, ascending id. An import locks the whole table, because the override replay rewrites rows outside its scope.
4. The `awards` definition row.
5. The `players` row, and only then the `players` table lock.

No link-bearing table is locked with `LOCK TABLE`: a page locks a row first and writes the table second, which is the ISSUE-444 deadlock.

## 2. Writers checked

| Writer | Before | Now |
|---|---|---|
| `reload_keyed()` with `target_table`: All-Australian, club best and fairest, named medals, Rising Star (both tables), Hall of Fame, honour teams, captaincies, Coleman loader, legacy awards | read decisions, then wrote, no lock; definitions written before winners | key 6 and all rows first; decisions read again after the last write |
| `import_under_22` (its own upsert) | the same, and deleted a decided row whose key left the manifest | same locks and last check; refuses that delete unless `--allow-link-loss` |
| `import-first-kick-goal.ts` | the same | same locks and last check |
| Coleman publication (`coleman-award-winners.ts`) | read overrides and decisions, then wrote | the season's rows first |
| Promoted award files, All-Australian and Rising Star (`datasets.ts`) | never read link decisions: a corrected file replaced the administrator's player, with no race needed | the award's rows first; the decision is kept; another name under a decided key is refused |
| DraftGuru full reload | persons locked; picks locked as written; reload guard ran once, before any lock | persons, then every pick, then the guard again if a stored row it judged has changed |
| DraftGuru `--link-only` | persons, then picks | unchanged |
| Link actions (`player-links.ts`) | person, pick; or the target row | unchanged; they already follow the order |
| Award and honour corrections (`admin-awards.ts`) | row, then `awards` | unchanged |
| `supersedeManualPickBySourceRow` | picks, then person | person, then both picks by id |
| Other draft editor actions | pick, then player | unchanged |
| AFL API confirmation (`afl-api-debutants.ts`) | `players` table, then the player's row | the player's row, then the table |
| Player editor (`data-edits.ts`) | the player's row, then the table | unchanged |
| `rekey_brisbane_bears_bf.py`, `rekey_coleman`, `repair_brisbane_clubs.py --undo` (operator tools) | definitions first; unlocked read; unordered | winners first; locked read; by id |
| AFL Tables and AFL API settles | write none of these tables | unchanged |

## 3. What kind of problem each was

- **442:** application race. Transactions are READ COMMITTED, so a decision committed between the importer's read and its write was overwritten.
  The decision row was kept, so the next import repaired the link, except where the row itself was deleted.
- **443:** application race and transaction visibility, not a slow test or a readiness problem. (a) The guard's check and the reload are
  two transactions: an edit between them was not in the reviewed digest, and was deleted with its pick. (b) The import and the editor
  took pick, person and player locks in different orders.
- **444:** application lock order. The confirmation held `players` (SHARE ROW EXCLUSIVE) and then needed the player's row for the link's foreign key;
  the editor held the row and then needed the table. ISSUE-439's locks are on other tables and play no part. Against an import that
  is writing `players`, the confirmation gives up after its 2 s lock limit and says so, as before.

## 4. What an administrator and an operator see

- A link, correction or draft edit made during an import waits, then is recorded, or is refused because the import left the row
  linked, changed or gone. It is never recorded and then undone.
- A second awards, honours or records import waits for the first and says so.
- An import refuses, writing nothing, when a decided row has left its source, or when a decision was written without the row lock.
- A DraftGuru reload whose reviewed effects changed after the first check fails its batch and names the reason. Review it again.
- An AFL API confirmation that meets an edit of the same player gives up after 2 s and says so. Try it again.
- A promoted award file waits at most 5 s for the award rows, then is refused with nothing written.

## 5. Tests

The importers and page functions are the real ones. An importer is stopped by a trigger or function that asks for an advisory lock the test holds;
"waits" is read from `pg_blocking_pids`. No sleep decides an order.

| Owner's case | Where (`tests/integration/`) |
|---|---|
| Concurrent decision, each family; repeated import; audit row | `import-link-races`: `a link made after the import read the decisions is never undone` (9 families) |
| Stale read | `a decision committed while the import waits for its first row is applied` |
| Final DELETE | `a row the import is about to delete`, `a row the import would delete, decided while it waits`; `22 Under 22: a decided row whose key left the manifest` |
| Relink, unlink, conflicting evidence | the family cases (a source that links the row against another choice); `a promoted award file: keeps the player an administrator chose, and a confirmed-unlinked decision` |
| Interrupted import, rollback | `a killed import writes nothing` |
| Concurrent imports | `a second import waits for the first` |
| Deadlock with a correction | `voiding a winner while its award is reloaded` |
| Coleman publication | `v2-coleman-publication`: `a correction committed while the publication waits` |
| Draft editor, 443 | `draftguru-import`: four cases under `the draft editor (AFLDB-ISSUE-443)`; one holds an edit for more than 6 s, past the 5 s statement limit |
| 444 | `afl-api-debutants`: two cases under `against the player editor on the same player` |

There is no "unlink" action to race: a link is only ever added to an unresolved row, and the resolutions table is append-only.
The two lock-order cases of 443 were first seen as real `deadlock detected` errors in the editor (`results/red-443-444.txt`).

Results (passed / failed / skipped, inner exit). Each integration file ran on its own copy of the rebuilt base.

| Run | Revision | Result |
|---|---|---|
| `import-link-races`, old importers and pages | `59b22cdb` + new tests | **red**: 0 / 25 / 0, exit 1; the three "waits for its first row" cases in their final form 0 / 3 / 23, exit 1 (`red-442.txt`) |
| Draft editor cases, old code | `59b22cdb` + new tests | **red**: 3 failed (one lost edit, two lock cycles); the waiting-edit case passes on both (`red-443-444.txt`) |
| 444 cases and the Coleman case, old code | `59b22cdb` + new tests | **red**: 2 failed and 1 failed (`red-443-444.txt`) |
| `import-link-races` | `2dcfa533` | 26 / 0 / 0, exit 0 |
| `import-link-races` | `a6dc4674` | 26 / 0 / 0, exit 0 |
| `release-gates` | `a6dc4674` | 88 / 0 / 0, exit 0 |
| `draftguru-import`, whole file | `a6dc4674` | 48 / 0 / 0, exit 0 |
| `afl-api-debutants`, `first-kick-goal-reload-links`, `admin-draft`, `player-link-concurrency` | `63fff0be` | 11, 23, 56, 8 passed, 0 failed, exit 0 |
| `awards-reload-links` | `2dcfa533` | 110 / 0 / 0, exit 0 |
| `admin-awards`, `admin-special-records`, `v2-curated-awards`, `special-records-replay-parity` | `63fff0be` | 44, 43, 17, 19 passed, 0 failed, exit 0 |
| `data-editor` | `63fff0be` | 64 / 0 / 1, exit 0 |
| `v2-coleman-publication`, migrated empty database | `a6dc4674` | 29 / 0 / 0, exit 0 |
| Two Python contracts; typecheck; lint gate | `a6dc4674` | exit 0 each (the lint gate is a ratchet: existing debt remains) |
| DB-free suite | `a6dc4674` | 15481 / 8 / 37, exit 1; see below |

`2dcfa533` and `63fff0be` differ only in `draftguru-import.test.ts`; `63fff0be` and `a6dc4674` only in the repeated guard of the
DraftGuru importer, its contract, its README and one `import-link-races` case. The commits after `a6dc4674`
hold this record and one test-count floor. The settle suites were not run: this change touches no settle code.

**The 8 failures of the DB-free run** all say that a git-ignored source snapshot was missing from the test checkout (4 in
`draftguru-acquisition`, 4 in `fitzroy-core-import`). With the snapshots staged, those two files were run again on the same revision: 286 / 0 / 1, exit 0. (An
earlier try had one of the snapshots only in part and failed one test.)
The same run also loads the 105 integration files, which refuse to start without a database; that is their design, and they are not
counted as run.

`results/red-443-444.txt` also holds a first run in which three draft editor cases failed for a reason of the test, not of the product: the
unfixed importer had spoiled the state the next case starts from. They were run again on separate copies.

## 6. Waiting and import time

`scripts/measure.py`, one probe per table, two runs each, default durability settings, on a host busy with other jobs. The longest single wait for
the page's row lock on the row with the highest id:

| Import | Old: whole run | New: whole run | Old: longest wait | New: longest wait |
|---|---|---|---|---|
| all eight awards and honours groups | 65.0, 65.3 s | 65.5, 65.6 s | 0.4 s (captaincies) | 1.0 s (captaincies), 0.8 s (award winners) |
| first-kick goals | 1.5 s | 1.5 s | 0.02 s | 0.22 s |
| DraftGuru full reload | 38.4, 38.3 s | 39.1, 38.7 s | 18.3 s person, 5.9 s pick | 18.8 s person, 18.8 s pick |

A first version ran the whole reload guard twice and held the locks for 33 s (`measure-first.txt`); the guard now runs again only when a row it
judged has changed. The old and new importers leave the same rows: digests of the ten tables are equal in every run.

## 7. Rebuild and promotion

A rebuild and a promotion candidate run the same loaders and `replay_admin_overrides` on a database nobody else uses, so the locks are free
there. The equal digests above and the existing reload, replay and override suites (section 5) are the evidence. A full rebuild with the new
importers was not run.

## 8. Deadlock risk that remains

- **AFL Tables and AFL API settles** write none of these tables. They meet an import only through foreign keys (KEY SHARE on players, clubs, matches),
  which does not conflict with the imports' reads or writes here. A match rekey locks its match FOR UPDATE and could wait for a first-kick-goal
  import that has just linked that match; no cycle was found by reading.
- **Two imports** in this family cannot run together. The DraftGuru importer shares no target table with them.
- A future writer that locks a player first and then a pick or award row, or uses `LOCK TABLE` on a link-bearing table, would bring the
  deadlock back. The order is in `common.py` for that reason; nothing enforces it.
- All of this assumes READ COMMITTED, which every caller uses today.
- A decision by a writer that takes no row lock, committed between the last check and the commit, is not seen. No such writer exists in the application.
