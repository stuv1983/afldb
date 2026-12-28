# Proposed owner wording: new AFL API players (AFLDB-ISSUE-332)

**Status: PROPOSED, 28 Dec 2026, corrected 29 Dec after review. NOT ACCEPTED.** Nothing here is a decision until the owner says so. Evidence: [README.md](README.md).

## 1. Confirmation rule

> I accept that an administrator may confirm several new AFL API players in one submission, only under rule `afl-api-debutant/1` as written in
> `docs/v2/afl-api-new-player-runbook.md`, and only in this way:
>
> 1. The page offers a player only when every condition of the rule holds. Every other player is handled singly on the player's own page.
> 2. Nothing is ticked in advance, there is no "select all", and nothing is linked without a person's tick.
> 3. I read the evidence beside each player before I tick. A tick is my decision about that one player.
> 4. The rule is checked again for each player at the moment of writing. A changed player is refused.
> 5. A player with an earlier decision, an open contradiction, or a second possible person **whom AFLDB holds under that name** is never offered.
> 6. **The rule can offer the wrong person.** If the right person has no record in AFLDB under that name and a namesake does, the namesake is offered as
>    ready. The page then looks normal: one name, one player or draft selection, and a sentence such as "selected by the club in the 2024 draft".
>    So before I tick, I compare the player with something outside AFLDB, for example the club's announcement of the debut: is this the person drafted
>    in that year, of that age, or a new signing? If I am not sure, I leave the player unticked.
> 7. I check the day's links before the next 05:00 run: I open each player under "Linked, waiting for the next settle" (the list shows ids; the page
>    behind it shows the source's name and the AFLDB player number) and make the comparison of point 6 again. Until that run I can revoke a link; after it I cannot do so on a page.
> 8. If the source later changes a linked player's name, nothing tells me.
> 9. Any change to the conditions gets a new rule version and needs my acceptance again.
>
> The rule does not use birth dates. This replaces ISSUE-235 D9 and D12 for these players only. The whole-night refusal (D-316-5) and the ban on manual settles stay.

How likely is point 6? In 15 seasons 0 of about 1,200 offers were wrong. The honest upper bound is about 0.26% of offers, or about one wrong offer in five seasons.

## 2. Evidence retention

> I accept that a night refused because of unplaced players keeps, for each of those players and each match, the source's own row and one pending candidate
> (and a further version if the source changes that row), and one import batch record for the night. Nothing else is kept: no match, statistic or identity is written, and the night still ends as
> failed.
>
> The kept rows, the decision ledger and the registration records are kept for as long as the database is kept, and in its backups. Nothing deletes them
> automatically, also after the player is linked or a link is revoked. The ledger holds for each link and revoke: the administrator's id, the time, the note, the rule version with its
> reasons, the source evidence and its hash. The rest is public player data.

## 3. Options

| | Steps a season (average of 15) | Consequence |
|---|---|---|
| **A. Accept 1 and 2 (recommended)** | 44 to 48; 38 to 62 in single seasons | As rehearsed |
| B. Accept 2 only | about 183 | Every player is a page of its own. The list must be switched off before a release: this needs a small code change |
| C. Accept neither | about 205 | The first new player stops the nightly run. Each such night needs an attended run, which is not approved either |

## 4. A third decision: a wrong link that a settle has already used

The pages cannot undo it. The attended correction tool can, but only when **both** players have an AFL Tables identity. A player registered from the list has none until that player's AFL
Tables page is attached. No page offers that step for these players today.

| | What it needs | What it gives | Limits |
|---|---|---|---|
| **a. The checks of points 6 and 7 only** | Nothing | Mistakes are caught before the 05:00 run | A mistake found later stays for now |
| **b. As a, and offer the existing "Attach an AFL Tables identity" step for these players (recommended)** | A small change: the existing panel on one more page, and a test (roughly 30 to 60 lines, no migration). **It alters no approved identity rule; O-2 stays** | The unchanged correction tool then works: shown in three simulated cases | Both players need an AFL Tables page. All 92 debutants of 2026 had one within 12 days of the last first match; whether sooner is unknown. **It does not help when the wrong person never played**, the likeliest wrong person in a registration. The correction stays an attended command, and it was refused once Brownlow votes were loaded |
| c. Extend the correction to players without an AFL Tables page | A change to O-2 of ISSUE-238, with a design for rebuild and promotion, tests and review | Covers the person who never played as well | The largest work; reopens an approved rule |

## 5. Cost of waiting

Production has neither part 1 nor part 2 until a release contains them. The first match is on **17 March 2027**. Without a decision and a release before then, the first night with a
new player is refused and stays refused: no new match is settled, and the player cannot be linked from the page. In 15 seasons the first round always had new players.
The third decision can wait longer: it matters only after a mistake that points 6 and 7 did not catch.
