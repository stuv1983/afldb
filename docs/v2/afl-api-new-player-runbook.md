# New AFL API players: what to do after a refused night

Applies from the first release that contains this file (AFLDB-ISSUE-332). Older releases keep nothing after a refused
night, and nothing here works on them.

## What happens

The 05:00 AFL API run refuses the **whole night** when it meets a player it cannot place. No match, statistic or match
observation is stored. It then stores, separately, only the unplaced players' own rows, so that you can link them. The
unit still fails (exit 1), and the log lists each player.

## What you do

1. Sign in with a role that can use Player links and open `/admin/player-links/afl-api`.
2. **Ready to confirm.** Read the evidence beside each player, tick the ones you agree with, write one note (at least
   20 characters) and confirm. "Linked to" uses a player already in AFLDB. "Registered from" creates the player from
   that club's draft selection first; add the birth date later in the Data Editor.
3. **Needs individual review.** Each row says why. If the player is not in AFLDB, add them in the Data Editor. They may
   then appear under Ready to confirm; if not, open the player's row and link them there.
4. Do nothing else. The next scheduled run settles the night. Never start a manual settle.

If the page is empty after a failed night, the cause was not a new player, or the log says
`REFUSED-NIGHT EVIDENCE NOT KEPT`. Read the log.

## If you made a mistake

Open the player's row and choose **Revoke this link**. This works only until a settle has used the link, so in practice
until the next 05:00 run. After that the page refuses. Check the links you made on the same day.

After a settle has used the link the pages cannot undo it today. There is one attended tool, the identity correction
(AFLDB-ISSUE-238). It needs an AFL Tables identity on **both** players and was refused once the season's Brownlow votes
were loaded. A player "Registered from" a draft selection or added in the Data Editor has none until that player's AFL
Tables page is attached, and no page offers that step for a player registered from the list. A person who has never
played has no AFL Tables page, so a wrong link to such a person has no way back yet. Do not repair the rows by hand; keep
the note, the provider id and the match, and report it.

A player registered by mistake is not removed by a revoke. The draft selection stays linked to that player, which is
normally right: the player is the drafted person, who has not played yet.

## When a player is offered for confirmation with others

Rule `afl-api-debutant/1`, in `src/lib/acquisition/afl-api-debutant-rule.ts`. Nothing is ever linked without your tick.
"Available" below means a player with no AFL API link who last played within three seasons, or has not played yet.

**Linked to** needs all of these:

- the provider was never decided before, has no open contradiction, and shows one name and one club;
- exactly one player in AFLDB, of any era, has that name;
- that player has a stable identity, no AFL API link, and a career that can include this season;
- something besides the name ties them to the club: this season's club list, a match for the club this season or last,
  or the club's own draft selection within four years. Nothing ties them to another club this season;
- no other available player has a very similar name;
- no other drafted person has the name: every draft record with it already belongs to that player;
- no other unplaced player has the name, or any other name that player is known by.

The rule only knows people AFLDB holds under the player's name. If the right person has no record under it, a namesake
can be offered as ready, and the page looks normal. Before you tick, compare the player with something outside AFLDB, for
example the club's announcement of the debut: is this the person drafted in that year, of that age, or a new signing?

The rule does not use birth dates. It is checked again for each player at the moment of writing. If anything changed, that
player is refused with a message and the others are unaffected.

**Registered from** needs the same first and last conditions, and:

- nobody in AFLDB, of any era, has the name;
- no available player has a very similar name, or the same given name or the same surname at that club;
- no player still active with a very similar name is linked to another AFL API id;
- exactly one drafted person has the name, nobody has decided about them, and their latest selection was by that club
  within four years.
