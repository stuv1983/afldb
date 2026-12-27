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
| Keep the reviewed limits | The numbers are unchanged: 10 games and more than 25 % (`mass_unknown_values`), `mass_disappearance`, `mass_club_change`. Games held under the new causes count toward the first. Which faults refuse the season did change, and one refusal is new: see the next section | existing limit tests, not edited; "exit-all-malformed" in the writer suite |
| A malformed game does not corrupt others | It is held: its stored fixture is not touched, it keeps its place in its round, and it is reported on every run | "%s holds that one game and names every fault"; the writer suite |
| ... or block valid updates | The season is refused only when a record does not show **which game it is** | "%s cannot be placed, so it still refuses the season"; "a record that cannot be placed still refuses the season…" |

## The wider reading, confirmed by the owner on 27 December 2026

The third bullet names no faults, so the coordinator asked whether the loader should hold back only the affected game when its venue is
"To Be Confirmed", when its venue, time zone or start time is missing, or when it shows a score before it has been played, while a game that
cannot be identified still stops the season's load and every held game is reported on each run. The owner answered in the session,
27 December 2026 (relayed by the coordinator):

> yes, hold back only the affected game

**What this changes.** The reviewed record of the day before (`../../cycle-20261226/433/README.md`, "What still refuses the season") listed
all four as refusing the whole season: a "To Be Confirmed" venue on a confirmed game; a missing venue; a missing time zone or start; a score before the
game. Each now holds one game. The numbers did not change (10 games and more than 25 %).

**Still refuses the season:** no id or status, another season, an unreadable round, an unmapped club, the same club twice, or an undecided
side on a confirmed game. AFLDB cannot then tell which stored game to protect, or a mapping is missing.

**One limit is new and stricter.** When every game still to be played is malformed, however few, the settle is refused with exit 1
(`mass_unknown_values`). Before, fewer than 10 such games would have ended as settled with exit 3.

**Three more cases, confirmed the same day.** The first question did not name them, so the coordinator listed them and asked again:

1. a time zone or start that is present but unusable: not a real zone, not in the provider's format, or not a real date;
2. the declared "To Be Confirmed" venue id under another name;
3. an unknown venue together with one of the faults above.

The owner answered, 27 December 2026 (relayed by the coordinator):

> yes, hold back only the affected game in those too

Held before, by the reviewed record of 26 December, and described to the owner as unchanged: an unknown venue id, an unknown or unacknowledged status, and an acknowledged status on a game with an undecided side.

**First load of a season.** The window tool `afl-api-fixture-window.ts` stops at any non-zero exit, so there one held game still stops the
whole first load. Only the regular settle keeps the other games moving.

## Still owed in production

Nothing here is deployed to production. A production release must carry PRs #142, #145, #149, #151, #156 and #157, and this cycle's change,
**before the first 2027 fixture settle there**. This decision does not authorise that release.
