# AFLDB-ISSUE-439: a DraftGuru import must not undo an administrator's link (cycle c1227)

Base `b5fcd051`. Everything ran on an isolated PostgreSQL 16 cluster on the DEV host, on copies of a database rebuilt
from the staged sources. No shared database was written and no real link was decided. No migration.

## 1. What happened before the change

| Question | Finding |
|---|---|
| Transaction sequence | `import_batches` row `running` (own commit) → one transaction: read decisions, decide in Python, write persons, picks, identities, backlog issues, batch `completed` → commit → `ANALYZE` (since removed, AFLDB-ISSUE-440) |
| Isolation | READ COMMITTED (the psycopg default); each statement sees what was committed before it began |
| Locks | none before the first write; then the rows of each `UPDATE`, in table order |
| Stale read | the decisions were read once. A link committed after that read and before the write was overwritten from the old copy. If the import was already waiting on another person's row, the person kept the link and the pick lost it |
| Administrator's authority | `player_link_resolutions` (append-only) and the tracked ledger. The latest live decision outranks everything the import derives |
| Import's authority | the bridge links a person only where no human decision exists; a bridge that contradicts one refuses the run |
| Recovery | the decision row was kept, so the next import restored the link. Until then the public link and the backlog were wrong |
| Accepted discrepancies | `data_issue_adjudications` is read by the backlog statement itself under row locks (AFLDB-ISSUE-421); not affected |
| Worse case found here | a "confirmed unlinked" decision made in the gap could stand beside an automatic bridge link |

## 2. The change (`tools/rebuild/draftguru/import_draftguru.py`, both write paths)

1. A session advisory lock `(717275, 5)`: one DraftGuru import at a time. A second prints that it is waiting.
2. Every stored DraftGuru person is locked (`ORDER BY id FOR NO KEY UPDATE`) **before** the decisions are read. The administrator
   actions lock the person first too, so each decision is either committed and read, or waits for the import to end.
3. The last step reads the decisions again and refuses the run, writing nothing, if they are not the ones applied. This
   covers a writer that skips the lock, and a reviewed reload that deletes the pick a decision was made on.

The order is person, pick, issue, in the import, the link actions and the discrepancy page, so those actions do not deadlock with the import. The draft
editor is not covered (section 7).

## 3. Tests

The race tests run the real importer and the page's real functions. The importer is stopped at a named step by an advisory lock the
test holds; "waits" is read from `pg_blocking_pids`. No sleeps decide an outcome.

| Owner's case | Where |
|---|---|
| Before the import | `preserves an admin link across a source reload` |
| During | `keeps a link made after the import has read the decisions` (`--link-only`, full reload); `keeps a link committed while the import waits for another person` |
| After | `resolves the backlog issue when an administrator links the person`; the waiting link in every race test lands after the import |
| Concurrent imports | `runs two imports one after the other` |
| Repeated imports, idempotency | the two `keeps a link made after` cases import again and compare; `is idempotent over identical inputs` |
| Conflicting links | `refuses, and does not transfer, a player an administrator gave to another person`; `never leaves a confirmed-unlinked decision beside an automatic link` |
| Changed source evidence | `keeps an administrator acceptance through an unchanged re-import and reopens on changed games`; `refuses a reviewed reload that deletes the pick a decision was made on` |
| Interrupted, rollback | `a killed import and a dry run write nothing and let the waiting link through`; `rolls back partial source mutations` |
| Audit history | every race test compares the decision rows |
| Rebuild and promotion | section 5 |

The table names the test for each case. Results:

| Run | Result | File |
|---|---|---|
| Race tests, importer and page code of `b5fcd051` | **red**: 6 failed, 2 passed, exit 1. Two more were run again with the link asserted first: 2 failed, the link is gone | `red.txt` |
| Race tests, new importer, revision `4f681001` | 7 passed, 1 failed, exit 1. The failure was the wait message, held in Python's output buffer; the clean-up also hit a statement timeout. Both corrected in `af5fd6af` | `race-first-green.txt` |
| Whole `draftguru-import` file, `2138d0da` | 44 passed, exit **1**: the clean-up hook of the older ISSUE-348 block met the statement timeout (each deleted `import_batches` row scans `player_match_stats`). Hook corrected in `0b46a299` | `full-file.txt` |
| The same file, `0b46a299` | 44 passed, 0 failed, 0 skipped, exit 0 | `full-file.txt` |
| `dob-enrichment-issues`, `player-link-concurrency`, `draft-linkage`, `2138d0da` | 57 passed, exit 0 | `full-file.txt` |
| `release-gates`, `admin-draft`, `2138d0da` | 144 passed, exit 0 | `full-file.txt` |
| Two Python contracts, `2138d0da` | passed; each of the 6 calls of the fix removed in turn makes one fail | `mutations.txt` |
| DB-free suite, `2138d0da` | 15,243 passed, **3 failed**, 25 skipped, exit 1. All three are 30 s timeouts in `db-test-rebuild`. That file alone at `0b46a299`, unchanged: 1,221 passed, 1 skipped, exit 0. Load on the host is the likely cause, not proven | `unit.txt`, `full-file.txt` |
| Typecheck, lint gate, `2138d0da` | exit 0, exit 0 | `unit.txt` |

The branch was then merged with `origin/main` `64011110`, which removes every `ANALYZE` from the importers (AFLDB-ISSUE-440). Both
contracts and the whole file were run again on the merged tree; those counts are in the pull request, not here.

The cluster ran the last runs with `fsync`,
`synchronous_commit` and `full_page_writes` off (disposable data; nothing here measures durability).

## 4. How long an administrator can wait

Measured once, new importer at `0b46a299`, default durability settings, on a host whose disk was busy with other jobs.
A second session asked for the page's row lock on one DraftGuru person as soon as the import held it.

| Import | Whole run | Person lock held | The administrator waited |
|---|---|---|---|
| `--link-only` | 0.39 s | 0.34 s | 0.33 s |
| full reload | 38.87 s | 18.32 s | 18.31 s |

This is the longest wait: a click later in the import waits less. The old importer was not timed. The full reload
wrote every person row before this change too, so an administrator could already wait there (by reading only).
The session was a plain connection, not the page's own function. The link, confirm-unlinked, create-and-link and suggestion actions open a connection without a
time limit: they wait for the import and are then recorded or refused. The independent review measured this with the real `resolveLink`: two links
still waited after 8 s; after the import one was recorded and the other refused. Only accepting or reopening a discrepancy gives up, after a 5 s
lock timeout, and records nothing (by reading).

## 5. Rebuild and promotion

- **Rebuild:** a rebuild writes an empty database that no administrator uses. A full rebuild with the new importer passed its 91 final checks, and
  `draft_persons` and `draft_picks` are identical to a rebuild with the old one (`results/rebuild.txt`).
- **Promotion:** the change adds no table, column or grant. Decisions are carried as `docs/production-promotion.md` §7.4c-d says:
  reinstated for production, historical-only on DEV. The promotion itself was not rehearsed again here.

## 6. The same pattern elsewhere (not changed here)

| Writer | State |
|---|---|
| `tools/migration/common.py` `reload_keyed()` with `target_table`: award winners, award nominations, hall of fame, honour team members, captaincies | **Reproduced** for `award_winners` (`results/sibling.txt`): the link is undone, the decision row is kept, the next reload restores it. By reading (review): if the row's key has left the source, the reload deletes the row, skips the link-loss refusal, and the next reload does **not** restore the link |
| `tools/records/import-first-kick-goal.ts` | by reading only: reads rows and decisions without a lock, then writes |

## 7. Limits

- An administrator's **data edit** committed between the reload guard and the person lock is not seen by the guard. If the
  pick survives, the override replay restores the edit. If the reviewed reload deletes that same pick, the edit is lost from the pick and was not in the
  reviewed digest. Older than this change; by reading only.
- **Draft editor:** `admin-draft.ts` locks a pick first and in some paths then a player, while the import can hold a player key lock and wait for the pick.
  The two can deadlock, as before this change; PostgreSQL aborts one side, which rolls back. By reading only.
- A killed client leaves its `import_batches` row at `running`, as before.
