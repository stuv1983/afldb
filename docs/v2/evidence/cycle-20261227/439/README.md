# AFLDB-ISSUE-439: a DraftGuru import must not undo an administrator's link (cycle c1227)

Base `b5fcd051`. Everything ran on an isolated PostgreSQL 16 cluster on the DEV host, on copies of a database rebuilt
from the staged sources. No shared database was written and no real link was decided. No migration.

## 1. What happened before the change

| Question | Finding |
|---|---|
| Transaction sequence | `import_batches` row `running` (own commit) → one transaction: read decisions, decide in Python, write persons, picks, identities, backlog issues, batch `completed` → commit → `ANALYZE` |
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

The order is person, pick, issue, in the import, the link actions and the discrepancy page, so they do not deadlock.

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

The table names the test for each case. Results (code revision `2138d0da`; later commits change documents only):

| Run | Result | File |
|---|---|---|
| Race tests, importer and page code of `b5fcd051` | **red**: 6 failed, 2 passed, exit 1. Two more were run again with the link asserted first: 2 failed, the link is gone | `red.txt` |
| Race tests, new importer, revision `4f681001` | 7 passed, 1 failed, exit 1. The failure was the wait message, held in Python's output buffer; the clean-up also hit a statement timeout. Both corrected in `af5fd6af` | `race-first-green.txt` |
| Whole `draftguru-import` file, `2138d0da` | **not finished at hand-back** (23:30Z): 30 of 44 passed, 0 failed, among them the first race test | `full-file.txt` |
| Two Python contracts, `2138d0da` | passed; each of the 6 calls of the fix removed in turn makes one fail | `mutations.txt` |
| DB-free suite, `2138d0da` | 15,243 passed, **3 failed**, 25 skipped, exit 1. All three are 30 s timeouts in `db-test-rebuild`. Disk load is the likely cause, not proven: the rerun was not run | `unit.txt` |
| Typecheck, lint gate, `2138d0da` | exit 0, exit 0 | `unit.txt` |

Not finished or not run at hand-back: the corrected "two imports" race test on the new code, `dob-enrichment-issues`,
`player-link-concurrency`, `draft-linkage`, `release-gates`, `admin-draft`. The cluster ran the last runs with `fsync`,
`synchronous_commit` and `full_page_writes` off (disposable data; nothing here measures durability).

## 4. How long an administrator can wait

**Not measured on the new code.** From the person lock to the commit, an administrator's decision on any DraftGuru person waits,
so the wait is at most the length of the import's transaction.

Only a decision on a DraftGuru person waits. The site's reads do not. The full reload already updated every person row
before this change, so administrators already waited there; the wait now starts slightly earlier.

## 5. Rebuild and promotion

- **Rebuild:** a rebuild writes an empty database that no administrator uses. A full rebuild with the new importer passed its 91 final checks, and
  `draft_persons` and `draft_picks` are identical to a rebuild with the old one (`results/rebuild.txt`).
- **Promotion:** the change adds no table, column or grant. Decisions are carried as `docs/production-promotion.md` §7.4c-d says:
  reinstated for production, historical-only on DEV. The promotion itself was not rehearsed again here.

## 6. The same pattern elsewhere (not changed here)

| Writer | State |
|---|---|
| `tools/migration/common.py` `reload_keyed()` with `target_table`: award winners, award nominations, hall of fame, honour team members, captaincies | **Reproduced** for `award_winners` (`results/sibling.txt`): the link is undone, the decision row is kept, the next reload restores it |
| `tools/records/import-first-kick-goal.ts` | by reading only: reads rows and decisions without a lock, then writes |

## 7. Limits

- An administrator's **data edit** committed between the reload guard and the person lock is not seen by the guard. The override
  replay still restores it (by reading only).
- A killed client leaves its `import_batches` row at `running`, as before.
