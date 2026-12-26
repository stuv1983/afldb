# AFLDB-ISSUE-433 follow-up L-14: one unknown venue or status holds one fixture (stream 433, c1226)

Owner approval: section 4 of the cycle instruction of 26 December 2026, "I approve implementing a safe migration-free
improvement where the evidence supports it." No migration, grant or stored-row rewrite. Production and shared DEV data were not
touched. Every feed below is a SYNTHETIC edit of the committed 2026 and 2027 season feeds; the provider has never been observed
sending an unknown venue or a postponement.

## Why one record stopped the season

| Cause | Where it was refused | Scope before |
|---|---|---|
| Provider venue id not in `afl-api-identities.json` | contract, `evaluateAflApiFixtureProjection` (`venue_unresolved`) | `stage_refused`, before any database read |
| Unknown or unacknowledged status | contract, `classifyAflApiFixtureStatus` (`status_unsupported`) | `stage_refused`, before any database read |
| Mapped venue with no `venues` row | writer, `planScheduled` (`venue_unresolved` in `SEASON_WIDE`) | season refused inside the transaction, rolled back |

The contract gave the writer only "refused", so the writer could not tell one unknown value from a malformed record.
`--validate-only` also returned 0 and said "verified" for a snapshot that a settle would refuse.

## The rule

A record is **isolated** when its unknown venue id or unknown status is its only fault: provider id, season, round and both sides
were read. The existing hold mechanism then holds that one fixture. Nothing is mapped or guessed.

| Question | Behaviour |
|---|---|
| Stored fixture | Unchanged, every column |
| Not stored | Not created |
| Absence | The record is listed, so its fixture is never "gone", and a reissue at an unknown venue still explains the id it replaced |
| Its round | It keeps its place there. A new game that needs the same place is held too, in any feed order. A stored game keeps its own updates |
| Stored row cancelled or void | It shows no game, so it keeps no other game out |
| Its clubs | Still compared with the stored ones and counted in `mass_club_change`. A reversal cannot be accepted until the value is known |
| Reported | `REVIEW HELD` with id, value as sent and next step; exit 3; `records_rejected` and `fixtureReview.held` in the batch; Admin > Fixtures. A different unknown value on the same game counts as new |
| Recovery | Map the venue, add its row, acknowledge the status, or a later feed with a known value. The same snapshot can be settled again |

## What still refuses the season (exit 1, nothing written)

- Feed: cut off, empty, another season, one id twice, dated in the future, or older than the last one settled.
- Record: any fault other than one unknown value, alone or beside an unknown venue (with an unknown status only its id, season,
  round and clubs are read; any other fault is held with the game). That includes an unmapped club, a missing (not unknown)
  venue, id, status, time zone or start, an unreadable round, a score before the game, and a declared "To Be Confirmed" venue or
  side on a confirmed game.
- `mass_unknown_values`: at least 10 games and more than 25 % of those still to be played. The numbers are those of
  `mass_disappearance`. No flag skips it.
- `club_unresolved`, `mass_disappearance`, `mass_club_change` and the acknowledgement faults, unchanged.

## Public data

The settle writes only `fixtures` and `import_batches`. Row count and content hash of every other public table were equal before
and after mixed runs, in the tests and through the real CLI (82 tables; 17,056 `matches`, 695,499 `player_match_stats`). A
fixture with a result kept both. No public reader shows the hold.

Accepted effect: until it is resolved, a held stored game shows its old details (a postponed game keeps its date) and a game never
stored is missing from the fixture list. Before this change the whole season stayed out of date for the same reason.

## Results

All runs on the DEV host against a disposable PostgreSQL 16 cluster on 127.0.0.1, on copies of a rebuilt tier S database.
Each integration run got a fresh copy.

| Run | Revision | Passed / failed / skipped | Exit |
|---|---|---|---|
| Writer integration file alone | `65fda0e9` | 113 / 1 / 0 | 1 |
| Four fixture integration files (`scripts/integ.sh`) | `7ad3bb88` | 191 / 0 / 0 | 0 |
| The same four files, final | `29e949f1` | 191 / 0 / 0 | 0 |
| DB-free suite | `29e949f1` | 15,195 / 3 / 25 | 1 |
| `tests/db-test-rebuild.test.ts` alone | `29e949f1` | 1,221 / 0 / 1 | 0 |
| DB-free suite, repeated | `29e949f1` | 15,198 / 0 / 25 | 0 |
| `test:preflight`, `typecheck`, `lint:gate` | `29e949f1` | | 0, 0, 0 |

**The failures, reconciled.**
- Writer file at `65fda0e9`: a new test gave two new games the same date and clubs as a stored game, so the existing
  double-listing rule held that one too. The test data was corrected; no assertion changed.
- DB-free suite at `29e949f1`, first run: three `tests/db-test-rebuild.test.ts` cases, a file this change does not touch, hit
  their 30 s limit while the host ran other jobs. Host load is likely, not proven. The file alone and the repeat are in the table.

**Deliberate faults** (`results/faults.txt`): 19 faults were put into the code one at a time. 18 failed a test at once. One did
not: a cancelled stored game that the feed moves to another round. A test was added in `29e949f1`, and it catches that fault.

**Real CLI** (`results/cli-e2e.txt`, at `65fda0e9`; only tests and one doc line wrap changed after it): exit 3 for a mixed
snapshot in `--validate-only`, `--dry-run` and `--apply`; exit 1 for an unmapped club and for 55 unknown venues of 218; exit 0
once the venue is known again and the status is acknowledged. Run scripts are in `scripts/`.

## Limits

- `import_status` has no value for a partial run, and adding one needs a migration. The batch is `completed`, as for held clashes;
  exit 3, `records_rejected` and `fixtureReview.held` are what say that it is incomplete.
- A status that is really a synonym of "played" is held, not treated as a result. Results come from the match settle, which does
  not read this code.
- On a feed that lists fewer than 10 unknown games, all of them can be held, even when that is every game still to be played.
- No scheduled job runs this settle, so a person must notice exit 3 or the admin warning.
- Not run against the live provider or on shared DEV.
