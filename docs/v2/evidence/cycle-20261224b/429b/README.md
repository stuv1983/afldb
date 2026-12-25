# AFLDB-ISSUE-429 follow-up: review findings L-1 to L-5 and M-1, and the owner's data-integrity rule

Round 1 reviewed `91b14160`: MERGE, 4 LOW. Round 2 reviewed `dc3db0dd`: MERGE, 1 MED, 1 LOW. These changes are on
`claude/c24b-429b`, from `origin/main` `8724467f`.

| Finding | Change |
|---|---|
| L-1: a postponed game could be reported as superseded | it keeps "Postponed"; administrators see a warning |
| L-2: tests missed foreign ids read as provider ids | integration test: a provider fixture whose same-round result is owned by another source must read "Played" |
| L-3: the overdue warning named no fixture | the message now names every fixture it is about |
| L-4: the two-day rule was not in the ledger text | added to the ledger and changelog proposal |
| M-1: with out-of-date stored dates, an unplayed game could still be superseded | the fixture page no longer calls any fixture superseded; see "The rule" |
| L-5: a reissued game is listed twice | disclosed under "What the public sees" |

## The rule

Owner, 24 December 2026: a genuine unplayed fixture must not be hidden, cancelled, superseded or tied to a completed match
because of stale scheduling information. Where identity is uncertain, keep the fixture and flag it.

Stored rounds and dates can be out of date, and one feed can be incomplete, so no combination of stored rows proves that a
fixture was replaced. The earlier rule (another id's own fixture held on the same date) still allowed a wrong answer when one
of two meetings had been updated and the other had not. So:

- a fixture is linked to a result by provider match id; or, when the result has no id, by season, round and clubs;
- without an id, a result on another date is not linked to a provider fixture, or to any fixture whose clubs hold another one
  still to play. Reversed home and away is not linked in that second case either;
- a result in the fixture's round that carries another id, belongs to another fixture, or is claimed by two fixtures is not
  linked. The fixture used to read "Result recorded" and left the upcoming list. It now keeps its own status;
- anything that looks like a replacement or a moved game is an administrator warning, never a state. The played state
  `unresolved` and the reasons `superseded_identity` and `result_in_other_round` are gone. The season list marks these rows
  "Unplayed — check".

"No linked result" now means one thing: the stored date is more than two days past and nothing is linked.

## Generated seasons

`tests/public-fixtures.test.ts` generates 300 seasons for each of the owner's eight scenarios: swapped dates, repeated
meetings, stale provider data, changed provider ids, cross-round rescheduling, postponed fixtures, conflicting candidates,
and delayed results with incomplete updates. For every game that is still to be played it checks that the fixture is unplayed,
keeps its status, stays on the season page and in the club panel until its stored date passes, links to no match, and is
flagged whenever a result of the same clubs shares its round or date. Undoing any of three rules above makes it fail.

## What this cannot do

> **Superseded in part.** `../../cycle-20261226/429/README.md` replaces the first and last limits below (26 December 2026).

- **A result with no provider id, on the fixture's own round and own date, is linked.** If two meetings swapped both round and
  date and AFLDB has only the old fixture rows, nothing stored tells the two games apart. The generated tests exclude this case.
- A provider id is trusted. If the provider gave one game's id to another game, the link would be wrong.
- A fixture with an out-of-date past date leaves the club's upcoming panel the day after that date, as before, and reads "No
  linked result" from the third day. It stays on the season page.
- The cost: a played game whose result has no provider id, and whose stored date is wrong, stays unlinked and flagged. An
  administrator's own fixture for a game recorded under an id keeps its status in the same way. On DEV no fixture has a result
  for its round and clubs yet (read-only query, 24 December 2026), so no link shown today changes.

**Tested pairs.** Real home-and-away pairs with the same home side twice, read from the isolated rebuilt database: Greater
Western Sydney v Hawthorn and Richmond v Sydney (2023), Richmond v St Kilda (2024), Hawthorn v Western Bulldogs (2026). Each
meeting is postponed in turn, with and without provider ids on the results.

## What the public sees

A postponed fixture has no date, so AFLDB can never prove it was replaced. If the provider postpones a game and reissues it
under a new id on a new date:

- the club's upcoming panel lists the game twice: the new entry as "Scheduled" and the old one as "Postponed";
- the old entry keeps reading "Postponed", in that panel too, after the game has been played and until the season year ends;
- administrators see an "uncertain" warning, but only reviewed SQL clears the row.
