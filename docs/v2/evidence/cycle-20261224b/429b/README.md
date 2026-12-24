# AFLDB-ISSUE-429 follow-up: review findings L-1 to L-5 and M-1

Round 1 reviewed `91b14160`: MERGE, 4 LOW. Round 2 reviewed `dc3db0dd`: MERGE, 1 MED, 1 LOW. These changes are on
`claude/c24b-429b`, from `origin/main` `8724467f`.

| Finding | Change |
|---|---|
| L-1: a postponed game could be reported as superseded | `superseded_identity` and `result_in_other_round` now need a result between the two clubs on the fixture's own date. Any other sign (another meeting in another round, or a rescheduled fixture with the same home side) is `uncertain_other_meeting`: an admin warning only. The state stays `unplayed` and the public status stays "Postponed" |
| L-2: tests missed foreign ids read as provider ids | integration test: a provider fixture whose same-round result is owned by another source must read "Played" |
| L-3: the overdue warning named no fixture | the message now names every fixture it is about |
| L-4: the two-day rule was not in the ledger text | added to the ledger and changelog proposal |
| M-1: with out-of-date stored dates, an unplayed game could still be superseded | see "What counts as proof" |
| L-5: a reissued game is listed twice | disclosed under "What the public sees" |

## What counts as proof

A same-day result under another id is proof only when that id's own fixture is also held, scheduled, with the same home side
and on that same date, and it is the only result between the clubs that day. If the other fixture holds a different date, has
no date, is missing, cancelled or void, was itself re-identified, or has the other home side, the answer is "uncertain". A
result with no id counts only when no other fixture accounts for it. Each shape has a test, including the reviewer's swapped
dates.

**What this cannot exclude.** If the provider's feed left out a real game, or listed it in progress, while its other meeting was
being dated on the same day, the stored rows look like a replacement. The effect is an admin warning and "No linked result".
Voiding (ISSUE-431) needs separate evidence from the settle for that reason.

**Tested pairs.** Real home-and-away pairs with the same home side twice, read from the isolated rebuilt database: Greater
Western Sydney v Hawthorn and Richmond v Sydney (2023), Richmond v St Kilda (2024), Hawthorn v Western Bulldogs (2026). Each
meeting is postponed in turn, with and without provider ids on the results.

## What the public sees

A postponed fixture has no date, so AFLDB can never prove it was replaced. If the provider postpones a game and reissues it
under a new id on a new date:

- the club's upcoming panel lists the game twice: the new entry as "Scheduled" and the old one as "Postponed";
- the old entry keeps reading "Postponed", in that panel too, after the game has been played and until the season year ends;
- administrators see an "uncertain" warning, but only reviewed SQL clears the row.
