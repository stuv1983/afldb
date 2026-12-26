# ISSUE-433: owner decision, 27 December 2026 (Melbourne)

From section 16 of the owner's instruction for cycle c1227, verbatim:

> I approve the following operational behaviour:
>
> ISSUE-433:
>
> - Hold only the affected fixture when its venue is explicitly To Be Confirmed.
> - Retain the current reviewed safety limits.
> - Do not allow one malformed fixture to silently corrupt other fixtures or block unrelated valid updates unnecessarily.
>
> Record these decisions separately with the current date.
> Verify the implementation and regression coverage match them.
> Keep the outstanding production deployment obligations visible.

## Did the code do this?

**No, at `b5fcd051`.** A confirmed game whose venue was "To Be Confirmed" refused the whole season
(`placeholder_in_confirmed_fixture`). So did one record with no venue, time zone or start, or with a score before the game. Both are
changed on this branch.

| Decision | Now | Test (`tests/v2-fixture-contract.test.ts` unless named) |
|---|---|---|
| Hold only the game with a venue "To Be Confirmed" | A confirmed game with that venue is held as `venue_to_be_confirmed`; the rest of the season settles; no venue is guessed. An unconfirmed game with that venue is stored without a venue, as before | "holds a confirmed game whose venue the provider still calls…"; `tests/integration/v2-fixture-writer.test.ts`, the cases for "a confirmed game whose venue is…" |
| Keep the reviewed limits | Unchanged: 10 games and more than 25 % (`mass_unknown_values`), `mass_disappearance`, `mass_club_change`. The games held under the new causes count toward the first | existing limit tests, not edited |
| A malformed game does not corrupt others | It is held: its stored fixture is not touched, it keeps its place in its round, and it is reported on every run | "%s holds that one game and names every fault"; the writer suite |
| ... or block valid updates | The season is refused only when a record does not show **which game it is** | "%s cannot be placed, so it still refuses the season"; "a record that cannot be placed still refuses the season…" |

## One interpretation to confirm

The third bullet names no faults. This is how "unnecessarily" was read:

- **Held alone** (`record_malformed`): the id, season, round and both clubs are readable, and the fault is in the venue, the time zone or the start,
  or is a score before the game.
- **Still refuses the season:** no id or status, another season, an unreadable round, an unmapped club, the same club twice, or an undecided
  side on a confirmed game. AFLDB cannot then tell which stored game to protect, or a mapping is missing.

The narrower reading is to hold only the "To Be Confirmed" venue. It would leave one missing start blocking every other update.

## Still owed in production

Nothing here is deployed to production. A production release must carry PRs #156 and #157 and this cycle's change **before the first 2027
fixture settle there**. This decision does not authorise that release.
