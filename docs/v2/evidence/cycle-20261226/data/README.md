# ISSUE-419 and ISSUE-426: isolated validation and first use (cycle 26 Dec 2026, stream data)

**Nothing was written to shared DEV, no real discrepancy was decided and no real birth date was changed.** Every decision below was made by synthetic
administrators on private, disposable databases. Production was not contacted.

- Owner procedures: [`419/FIRST-USE-DEV.md`](419/FIRST-USE-DEV.md), [`426/FIRST-USE-DEV.md`](426/FIRST-USE-DEV.md).
- Restore of `afldb_dev`, the steps not rehearsed on 24 Dec: [`dev-restore/README.md`](dev-restore/README.md).

## 1. Defects found, reproduced on `95ccc05f` and fixed (no migration)

| | An administrator saw | Cause | Fix |
|---|---|---|---|
| 1 | An accepted birth-date discrepancy open again after the next unchanged birth-date run, if the stored date had been corrected in the data editor while the issue was open | The stage compared the date at first detection, not the date the acceptance kept | `enrich_birth_dates_afltables.py`: an acceptance holds for the date it kept |
| 2 | The same, if they accepted while that stage was running | The stage read the resolutions before it locked the open rows | Lock first, then read |
| 3 | An accepted backlog discrepancy open again, if they accepted while a DraftGuru `--link-only` import was running (the kind DEV uses; the full reload was not affected) | The statement took its snapshot before the decision was visible, waited inside its own INSERT, and inserted | `import_draftguru.py` locks the open rows in a statement of its own first. This stream tested the backlog step alone; the review then ran a real `--link-only` import |
| 4 | "The acceptance could not be recorded" although it was stored, when the database connection died while COMMIT was being answered | Every lost connection was reported as a failure | The page now says the outcome is not known and to reload. A TCP reset (`ECONNRESET`) still reads as a failure (follow-up); submitting again is safe |

In 1 to 3 the decision stayed in the ledger; the issue was filed a second time. Before and after: [`results/races.txt`](results/races.txt),
[`results/interrupted.txt`](results/interrupted.txt) (4). Regression tests: `tests/integration/dob-enrichment-issues.test.ts` (1, 2),
`tests/integration/draftguru-import.test.ts` (3), `tests/player-link-mutations.test.ts` (1, 2, 4).

The two legacy birth-date passes have the same form as 1 and 2. They were left alone: they need `players.legacy_player_id`, which a rebuilt database does not carry.

## 2. Owner section 6, item by item

"Executed" = the real page, action, importer or CLI did it on PostgreSQL. "Injected" = the script caused the fault or the change, and the real code then met it.
Page run: a production build on loopback, two super administrators in two browser sessions, real sign-in with TOTP: **43 passed, 0 failed**
([`results/page.txt`](results/page.txt)).

The page run, the killed writers and the rebuild were at `1235b3fe`, before fix 4, so the page transcript shows the old text for a lost connection. Fix 4 was then run through the real function
(`results/interrupted.txt`), not in a browser. The first page run ended 35 passed, 1 failed, aborted: the script looked for the app worker by the wrong process name and never killed it; two more
attempts were stopped by me. The figure above is the first complete run. It and the COMMIT test ran with `fsync` off on the private cluster.

| Item | Kind | What happened |
|---|---|---|
| Acceptance and reopening, both kinds | executed | Accepted by A, reopened by B; stored date unchanged; the disputed flag follows the open issue |
| Audit attribution | executed | Ledger, activity log and `data_edits` name the right administrator each time |
| Decision history | executed | Both decisions with their reasons on the page ([screenshot](screenshots/dob-history.png)) |
| Evidence changes | executed | B corrects the stored date in the data editor while A has the page open: A's acceptance is refused; accepted after a reload; the real birth-date run then files nothing |
| Duplicate prevention | executed | One form submitted twice, and a stale second page: one decision. The database refuses a second first decision, a second open row and an edit of a ledger row |
| Concurrent decisions | executed | Two sessions at the same moment, accept/accept and reopen/reopen, both kinds: one recorded, the other told why not. Decision against a running importer: section 1 |
| Incorrect identity | injected | A second profile, no profile, a person linked after the page was loaded: refused, nothing recorded |
| Birth-date conflicts | executed | No acceptance, reopen, import or replay changed a stored date; only the data editor did |
| Interrupted operations | injected | Database session terminated, and the app worker killed (SIGKILL), after the ledger row was inserted: nothing recorded, the retry succeeds. Worker killed after COMMIT: the decision stands and names A; only the activity-log row is missing |
| Interrupted writers | injected | Birth-date stage, DraftGuru importer and the replay tool killed (SIGKILL) in their transaction: database unchanged, a second run completes, a third changes nothing. **9 passed, 0 failed** ([`results/interrupted.txt`](results/interrupted.txt)). Each killed writer leaves one `import_batches` row at `running`; nothing reads it |
| Rebuild and promotion survival | executed; the kill injected | 8 decisions on 7 discrepancies (6 accepted, 1 reopened; one on a corrected date), a second complete rebuild (91 validation checks), the real promotion plan, then the replay tool: 6 applied, the reopened one left open, 0 unresolved. A second replay and a re-import of both sources change nothing; no duplicates. `pg_restore` of the ledger killed: 0 rows stored, the repeat succeeds, a third is refused by the primary key. A wrong `--expect-database` is refused ([`results/rebuild-promotion.txt`](results/rebuild-promotion.txt)). `data_edits` is not carried across, by the existing decision in ISSUE-139 |

**Both owner procedures** were run from their own code blocks, line by line, on a private restore of a fresh DEV dump behind the release DEV serves
([`results/standin.txt`](results/standin.txt)): every PASS line appeared, with 92 filled, 2 filed, one accepted and reopened on the page by a synthetic administrator, the rollback, and six
refusals (second run, second `pre`, used backup directory, no backup, settle running, swap with the site up). Two of the refusals and the health-line check were run again
separately, because the harness had called its own wrapper wrongly; both runs are in the transcript.

## 3. ISSUE-426

DEV was read (read-only, 25 Dec 20:55Z, [`results/dev-readonly.txt`](results/dev-readonly.txt)): **0** `dob_internal_conflict` rows, 0 players with a legacy id. So the
DEV first use is a count that must be zero. The tool refuses DEV unless `I426_DB=afldb_dev` is set; the 24 Dec procedure did not say so.

## 4. Checks

streamanator, Linux, Node 22.23.2, PostgreSQL 16, a complete rebuild at `95ccc05f` as the base (91 validation checks). Final code revision `b843b024`; what follows it is documentation.

| Check | Revision | Passed / failed / skipped | Exit |
|---|---|---|---|
| `dob-enrichment-issues` (integration) | `b843b024` | 38 / 0 / 0 | 0 |
| `draftguru-import` (integration), first run | `1235b3fe` | 36 / 0 / 0, but the file **failed**: its own clean-up hit a statement timeout | 1 |
| `draftguru-import`, run again on its own (beside the run below) | `1235b3fe` | 36 / 0 / 0 | 0 |
| `draftguru-import`, `origin/main` for comparison | `95ccc05f` | 35 / 0 / 0 | 0 |
| Typecheck | `b843b024` | | 0 |
| Lint gate (ratchet; existing debt 338 errors in 43 files, unchanged) | `b843b024` | | 0 |
| Full DB-free suite | `b843b024` | 15,182 / 0 / 23 (19 need a test database; the other 4 need an optional file or tool, not checked one by one), 221 files | 0 |

The timeout is likely, not proven, to be host load (load average 6 to 17 at the time). The Python importer, the only thing that suite covers, is the same at `1235b3fe` and `b843b024`.

Scripts are in [`scripts/`](scripts/); one line of `d-standin.sh` that wrote random passwords is left out and marked.

## 5. Not executed

- Anything on the real `afldb_dev`: the birth-date run, a decision, a restore. The real `sudo`, system units and port 3100 ([list](dev-restore/README.md)).
- The first use itself, by the owner; every production count or export.
- The DraftGuru (backlog) kind on DEV: DEV has no backlog person.
- A power loss or a crash of PostgreSQL itself. Only clients and sessions were killed.
