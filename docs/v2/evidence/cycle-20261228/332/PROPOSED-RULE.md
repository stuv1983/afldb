# Proposed owner wording: new AFL API players (AFLDB-ISSUE-332)

**Status: PROPOSED, 28 Dec 2026. NOT ACCEPTED.** Nothing here is a decision until the owner says so. Evidence: [README.md](README.md).

## 1. Confirmation rule

> I accept that an administrator may confirm several new AFL API players in one submission, only under rule `afl-api-debutant/1` as written in
> `docs/v2/afl-api-new-player-runbook.md`, and only in this way:
>
> 1. The page offers a player only when every condition of the rule holds. Every other player is handled singly on the player's own page.
> 2. Nothing is ticked in advance, there is no "select all", and nothing is linked without a person's tick.
> 3. I read the evidence beside each player before I tick. A tick is my decision about that one player.
> 4. The rule is checked again for each player at the moment of writing. A changed player is refused.
> 5. A player with an earlier decision, a second possible person or an open contradiction is never offered.
> 6. I check the day's links before the next 05:00 run, because a link to a player registered in AFLDB cannot be undone after it.
> 7. Any change to the conditions gets a new rule version and needs my acceptance again.
>
> The rule does not use birth dates. This replaces ISSUE-235 D9 and D12 for these players only. The whole-night refusal (D-316-5) and the ban on manual settles stay.

## 2. Evidence retention

> I accept that a night refused because of unplaced players keeps, for each of those players, the source's own row, one pending candidate, and
> one import batch record, and nothing else. No match, statistic or identity is written, and the night still ends as failed.
>
> The kept rows, the decision ledger and the registration records are kept for as long as the database is kept, and in its backups. Nothing deletes them
> automatically, also after the player is linked or a link is revoked. They hold public player data and the administrator's id and note.

## 3. Options

| | Steps a season (average of 15) | Consequence |
|---|---|---|
| **A. Accept 1 and 2 (recommended)** | about 44 | As rehearsed |
| B. Accept 2 only | about 183 | Safe, but every player is a page of its own. The list must be switched off before a release: this needs a small code change |
| C. Accept neither | about 205 | The first new player stops the nightly run. Each such night needs an attended run, which is not approved either |

A separate question: **what about a wrong link that a settle has already used?**

| | Consequence |
|---|---|
| **a. Accept the limit for the first rounds, with point 6 above (recommended)** | No work. A mistake found later stays until (b) exists |
| b. Commission the correction for registered players first | Changes O-2 of ISSUE-238; needs a design for rebuild and promotion, tests and review |

## 4. Cost of waiting

Production has neither part until a release contains them. The first match is on **17 March 2027**. Without a decision and a release before then, the first night with a
new player is refused and stays refused: no new match is settled, and the player cannot be linked from the page. In 15 seasons the first round always had new players.
