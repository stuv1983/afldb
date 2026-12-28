# Proposed owner wording: linking new AFL API players

**Status: PROPOSED, 29 Dec 2026. NOT ACCEPTED.** Nothing here is a decision until the owner says so. Issue AFLDB-ISSUE-332; evidence in [README.md](README.md).

**The problem.** The AFL API identifies each player by its own id. The nightly run (05:00) loads a match's statistics only when every id in it is linked to a player in AFLDB. One
unlinked new player stops the whole night. "Linking" is an administrator's decision that this id is this person.

## 1. The list of ready players

> I accept that an administrator may link several new players in one submission from the list on the admin page, in this way:
>
> 1. **The page offers a player only when all of this is true.** The AFL API shows one name and one club. The id has no earlier decision and no open report that its details conflict.
>    AFLDB holds exactly one person with that name, not linked to another id, and no unlinked player with a very similar name who has played in the last three seasons, has never played, or whose last season is unknown; for a drafted person, no such linked player either.
>    "Very similar" means the same surname and the same first letter of the first name. And that person is tied to this club:
>    - a player already in AFLDB, who last played this season or last or has never played, is not at another club this season, and has one permanent reference in AFLDB (exactly one AFL Tables page address; or, without any, the one id AFLDB gave a player an administrator added; a player with two addresses is held back): on the club's list this season, played for it this season or last, or drafted by it within four years, that being the latest time the player was drafted; or
>    - a drafted person not yet in AFLDB as a player: drafted by this club within four years, that being the latest time the person was drafted. Confirming also adds the player to AFLDB.
>
>    No other player waiting on the page has the name, or any other name AFLDB holds for that person. For a drafted person not yet a player: no unlinked player tied to the club (same three-season limit) has the same first name or the same surname, and nobody has decided
>    about that draft record.
> 2. Every other player is held back and decided singly on the player's own page.
> 3. Nothing is ticked in advance and there is no "select all". A tick is my decision about that one player, after reading the evidence beside the name.
> 4. The conditions are checked again when the link is written. If anything changed, that player is refused.
> 5. **The list can offer the wrong person**, if the right person is not in AFLDB under that name and someone else is. The page then looks normal. So before I tick, I compare the player
>    with something outside AFLDB, such as the club's announcement of the debut: is this the person drafted in that year, of that age, or a new signing? If unsure, I leave the player unticked.
> 6. I check the day's links again before the next 05:00 run. The page lists them by id only, so I open each one. Until that run I can take a link back; afterwards I cannot do so on a page.
> 7. If the AFL API later changes a linked player's name, nothing tells me. Birth dates are not used.
> 8. Any change to the conditions in point 1 (rule version `afl-api-debutant/1`) needs my acceptance again.
>
> This replaces, for the players on this list only, the earlier decision that every id is decided alone and without a suggestion. A night with an unlinked player is still refused as a whole.

**Offered (invented):** Sam Example plays a first match for Carlton. AFLDB has no player of that name and one drafted Sam Example, chosen by Carlton last year. **Held back (invented):** Tom Sample
debuts for Carlton. The only Tom Sample in AFLDB last played in 1998, perhaps the father. **Offered wrongly (invented):** Carlton signs a new Sam Example who was never drafted, while the drafted one
has not played. The page offers the drafted one.

**How likely is a wrong offer?** None in about 1,200 offers over 15 replayed seasons. That proves only a rate below about 0.26%, or up to about one wrong offer in five seasons.

## 2. What a refused night keeps

> I accept that a refused night keeps, for each unlinked player and match, the AFL API's own row (and a new version if the AFL API changes it) and one entry waiting for a decision, plus one record of
> the run. No match, statistic or link is written. These rows, and the record of each link or withdrawal (who, when, note, reasons, evidence), stay as long as the database and its backups; nothing deletes them automatically.

Without this the page has nothing to show, and the player cannot be linked there.

## 3. Options for 1 and 2

"Steps" are page submissions in a season, on average.

| | Steps | Consequence |
|---|---|---|
| **A. Accept both (recommended)** | 44 to 48 (single seasons 38 to 62) | As rehearsed |
| B. Accept part 2 only | about 183 | Every player is decided alone. The list must first be switched off, a small code change |
| C. Accept neither | about 205 | The first new player stops the nightly run. Each such night needs an attended run, which is not approved either |

## 4. A separate decision: a wrong link found after the 05:00 run

By then the statistics are on the wrong player. An attended command can move them, but only if **both** players have their page on the AFL Tables website recorded in AFLDB ("attached"). A player added from
the list has none, and no admin page offers to attach one for them today.

| | Needs | Gives | Limits |
|---|---|---|---|
| a. Only the checks in points 5 and 6 | Nothing | Mistakes are caught before 05:00 | A later find stays wrong for now |
| **b. Also offer the existing "attach" step for these players (recommended)** | A small change: an existing panel on one more page, and a test (estimate 30 to 60 lines). No approved rule about identities changes | The existing command then works; shown in three simulated cases | See below |
| c. Let the command work without an AFL Tables page | Changing an approved safety rule of that command; design, tests and review | Also covers a person who never played | The largest work |

Limits of b:
- **It does not help when the wrongly chosen person never played**, the likeliest case: that person has no AFL Tables page.
- **How soon after a debut a page exists is unknown.** All 92 debutants of 2026 that were checked had one on 3 September, but half had debuted 132 days or more before that and only one within the 12 days before.
- **An attached page cannot be taken off again on a page.** If the wrong one is attached, that player cannot be given the right one, and the page's true owner cannot be given it either. Later AFL Tables
  imports would put the true owner's statistics on the wrong player. Repair would be separate attended work, for which nothing is prepared. So the address must be checked by opening the page first.
- The command was refused in the test once the season's Brownlow votes were loaded.

## 5. Cost of waiting

The live site has neither part 1 nor part 2 until a release contains them. The first match is on **17 March 2027**, and every first round of the 15 seasons had new players. Without a decision and a release by
then, the first night with a new player is refused and stays refused. Decision 4 can wait longer.
