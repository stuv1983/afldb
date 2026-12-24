# AFLDB-ISSUE-429 follow-up: review findings L-1 to L-4

Review of `91b14160`: MERGE, 4 LOW. These changes are on `claude/c24b-429b`, from `origin/main` `8724467f`.

| Finding | Change |
|---|---|
| L-1: a postponed game could be reported as superseded | `superseded_identity` and `result_in_other_round` now need a result between the two clubs on the fixture's own date. Any other sign (another meeting in another round, or a rescheduled fixture with the same home side) is `uncertain_other_meeting`: an admin warning only. The state stays `unplayed` and the public status stays "Postponed" |
| L-2: tests missed foreign ids read as provider ids | integration test: a provider fixture whose same-round result is owned by another source must read "Played" |
| L-3: the overdue warning named no fixture | the message now names every fixture it is about |
| L-4: the two-day rule was not in the ledger text | added to the ledger and changelog proposal |

**Tested pairs.** Real home-and-away pairs with the same home side twice, read from the isolated rebuilt database: Greater
Western Sydney v Hawthorn and Richmond v Sydney (2023), Richmond v St Kilda (2024), Hawthorn v Western Bulldogs (2026). Each
meeting is postponed in turn, with and without provider ids on the results.

**Consequence.** A postponed fixture has no date, so AFLDB can never prove it was replaced. A game the provider postpones and
then reissues under a new id on a new date is "uncertain" from now on, and stays "Postponed" on public pages.
