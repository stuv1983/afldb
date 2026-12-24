# AFLDB-ISSUE-429: fixtures bind to results by provider match id (stream 429, c24b)

Owner decision, 24 December 2026: option 1, "authoritative provider match ID binding". No migration, no new grant, no
stored row rewritten. Production was not contacted.

## Findings

| Question | Answer | Evidence |
|---|---|---|
| Which source decides `matches.round_code` for 2027? | The AFL API settle. AFL Tables is retired after 2026. | `data/reference/afltables-network.json` (D-316-1); match and fixture both use `translateAflRound` with `afl_api_2027` |
| Does a played match store a provider id? | Yes when the AFL API settle created it: `matches.source_id` = `afl_api`, `source_record_id` = `CD_M...`, the id its fixture holds. No when AFL Tables or an administrator owns the match. | `canonical-apply.ts` `provenance()`, migration 064; census below |
| Which DEV matches hold one? | None of 17,056: all are AFL Tables rows, 2026 included. | `scripts/identity-census-ro.cjs`, read only |
| The two 2025 games | Match 16644 (Brisbane Lions v Geelong, 2025-03-29) and 16829 (Gold Coast v Essendon, 2025-08-27) are `round_code` 1, with no provider id. The provider lists them in rounds 3 and 24, AFLDB codes 4 and 25. | same census |
| Which role reads the ids? | `afldb_app`, which already has SELECT on `matches`, `sources` and `fixtures`. | same census |

Match identity fields never change after insertion (ISSUE-244 F010), so a result can keep an older round than its fixture.

## The rule (`src/lib/fixtures/played.ts`)

1. **Provider match id.** One result with the fixture's id, between the same clubs, is the game, whatever round, date, venue
   or home/away designation either row holds.
2. **Fallback:** exact season, `round_code` and club pair, only when no result carries the fixture's id. It is refused when
   an id contradicts it or another fixture claims the result.
3. **Otherwise nothing is linked.** Club names and dates never bind anything.

> **Superseded in part.** `../429b/README.md` replaces the states below: conflicting, claimed and possibly replaced fixtures are now
> `unplayed` with an admin warning and keep their public status; the `unresolved` played state no longer exists.

| Reason | State | Admin diagnostic |
|---|---|---|
| Two results carry the id; id is between other clubs; round candidate has another id; result is another fixture's by id; two fixtures claim one result | `ambiguous` | `fixture_identity_conflict` (invalid) |
| Several results for the round and pair | `ambiguous` | `ambiguous_played_resolution` (unchanged) |
| The pair has a result on this fixture's own date in another round (superseded when that result has another id) | `unresolved` | `fixture_identity_unresolved` (warning), with both ids |
| Overdue or postponed, and the pair has another meeting that might be this game | `unplayed` | `fixture_identity_uncertain` (warning) |
| More than two whole days past its date, no result | `unplayed` | `overdue_without_result` (warning) |

## What the public sees

- `ambiguous` keeps its existing public state. `unresolved` and overdue fixtures read **"No linked result"**. They are not
  upcoming, so the club panel drops them; the season page keeps the row and links the season's results when there is
  evidence of one. Postponed and rescheduled tags are not shown on them.
- Provider ids, reasons and diagnostics never reach a public page or its RSC payload.

**Re-identified fixtures.** The old row is not bound, hidden or deleted. It is reported as superseded only when the clubs' game
on its own date is recorded under another id. Otherwise it could be an ordinary second meeting with the same home side (2023
two pairs, 2024 one, 2026 one), so administrators see "uncertain" and the public status does not change: a postponed game
stays "Postponed" (review finding L-1, see `../429b/README.md`). The settle prints `POSSIBLY RE-IDENTIFIED` when the feed holds the same home and away clubs under
another id.

## Limits

- A result with no provider id in a different round stays unlinked. That is the state of the two 2025 games.
- If a season were rebuilt or converted to AFL Tables ownership, its ids would be lost and only the fallback would apply.
- A provider-owned row still cannot be voided in the app (`provider_owned`, D-229-6).

## Consumers

| Consumer | Result |
|---|---|
| Season fixtures page, club filter, club panel (all four designs) | one shared model, changed as above |
| Admin fixtures list, detail and edit lock | same rule; a bound row locks, an unresolved one does not |
| "Played matches without a fixture" | a match bound by id counts as having one |
| Settle writer | report only; its writes are unchanged |
| ISR | `/api/internal/revalidate-season` covers the season's fixture page and club pages, but the AFL API settles do not call it (D-232-3): a new result reaches the season page within 1 hour and the club panel within 24 hours |
| Sitemap, NL search, Grid Solver, ladders, Brownlow | do not read `fixtures` |

## Validation

Code revision `aafbbe1ad4bc425d15eee4be02ef18bb2c49de99`; later commits change only this directory. Host streamanator, Node
22.23.2, isolated PostgreSQL 16 on 127.0.0.1:55920.

| Check | Result |
|---|---|
| Fixture integration (`scripts/integ.sh`: public-fixtures 12, admin-fixtures 49, settle-afl-api-fixtures 16, v2-fixture-writer 34) | 111 passed, 0 failed, 0 skipped; rc 0 |
| Full DB-free suite (`scripts/unit.sh`) | 14,981 passed, 0 failed, 24 skipped; rc 0 |
| `test:preflight`, `typecheck`, `lint:gate` | rc 0 each; lint 338 errors against the 338 ratchet baseline |
| Negative control: identity evidence disabled | 10 of the 198 tests in the two unit suites fail |
| Statistics hashes before and after 222 fixtures were loaded (`results/derived-*.json`) | equal for every table checked; only the `fixtures` count differs |

**Required cases** (`tests/public-fixtures.test.ts`, describe "AFLDB-ISSUE-429"): Opening Round, ordinary, finals,
postponement, reschedule, repeated meetings, changed venue, reversed home and away, missing ids, conflicting ids; also competing
fixtures, re-identification and overdue. The real readers are covered in the integration suites above.

**Query cost** (`results/explain.txt`, 218 fixtures and 218 results, as `afldb_app`): one extra query per page, 0.41 ms
(10 buffers, index scan by season), plus about 3.6 ms of matching in memory. The new read makes no per-row lookup. The
existing round-and-pair lookup still runs once per fixture and is unchanged (7.2 ms for the whole read).

**Production builds** (`scripts/app.sh`; disposable database only). Classic, Footy Record, Stats Desk and Club Archive were each
built and pass all 28 checks at 1280 and 390 px (`results/app-classic.txt`, `results/app-alternatives.txt`). The 2025 rows are the two real games plus one synthetic
superseded row. "Unlinked" is AFLDB's data today; "linked" gives the two results the id an AFL API settle would store.

| Check | Unlinked | Linked |
|---|---|---|
| Rows reading "No linked result" | 3 | 1 (the superseded row) |
| Result links | none | matches 16644 and 16829, under rounds 4 and 25 |
| Club page lists an unlinked fixture as upcoming | no | no |
| Provider id or operator text in HTML or RSC | none | none |
| 2026: 218 fixtures link 218 different results | yes | yes |

Admin pages were captured with synthetic 2027 rows and a synthetic staff session, both in the disposable database only.
