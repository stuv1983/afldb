# AFLDB-ISSUE-332: the list-confirmation rule, checked against 15 seasons (28 Dec 2026)

**The rule and the evidence retention are PROPOSALS. The owner has NOT accepted either.** Proposed wording: [PROPOSED-RULE.md](PROPOSED-RULE.md).
No application code changed. No production contact. DEV was read only. The writes went to private copies on an isolated PostgreSQL 16
cluster with `fsync`, `synchronous_commit` and `full_page_writes` off. No real player was adjudicated.

## Findings

1. **231 and 79 are right, as counts of page submissions.** A second script, written separately, gives the same 114 players, 73 from the list, 41
   singly, 231 and 79. The figures do not count reading: 114 people still need a decision either way.
2. **0 wrong offers in 15 seasons**, also when the right person was removed from AFLDB first. The true rate is below about 0.26% of offers (95%): up to
   about one wrong offer in five seasons. The rule can still offer the wrong person; see "What the rule cannot see".
3. **A wrong link that a settle has used cannot be undone from the pages today.** The runbook named the attended identity correction as the way
   back. That tool refuses a player who has only AFLDB's own identity (O-2 of AFLDB-ISSUE-238), which is every player registered from the list. It
   works once that player's AFL Tables page is attached, but no page offers that step for these players. The runbook now says so.
4. **Nothing notices when the source changes a player's name after the link.** Later nights use the provider id alone.
5. **"Linked to" will hardly ever be used.** In the normal cases it qualified 0 times in 15 seasons: the players it fits are already linked.

## How 231 and 79 are made up (2026)

| | Refused nights | Links | Registrations | List submissions | Total |
|---|---|---|---|---|---|
| Before: attended run, then one page per player | 25 | 114 | 92 | - | **231** |
| Evidence kept, no list | - | 114 | 92 | - | **206** |
| Evidence kept and the list | - | 41 | 19 | 19 | **79** |

So the two owner decisions are separate: keeping the evidence saves 25 steps and removes the attended run; the list saves 127.
"Before" is computed, never performed. Adding birth dates, and linking the draft record of a player registered singly, are counted in neither.

## The rule against every debut since 2012

[replay-seasons.mts](replay-seasons.mts) runs the application's own `classifyDebutants()` for each round of 2012 to 2026, with only what was known
that night. Full output: [replay-seasons.txt](replay-seasons.txt). The right answer is the drafted person whose DraftGuru page carries the player's AFL Tables
address, so it does not rest on names.

| Who already has an AFL API id | Decisions | Offered in the list | Wrong offers | Steps a season: before / one at a time / list |
|---|---|---|---|---|
| Players of the previous season | 1,683 | 1,183 | **0** | 224 / 202 / 65 |
| Players of the previous two seasons (nearest to 2027) | 1,405 | 1,202 | **0** | 205 / 183 / 44 |
| Every registered player | 1,344 | 1,210 | **0** | 201 / 179 / 39 |
| Nobody (stress test) | 9,976 | 8,743 | **0** | not a real case |
| As the second row, all drafted people registered in advance | 1,405 | 1,239 | **0** | 205 / 183 / 40 |

- **False offers.** 0 of 1,183 in the first row, so below about 0.26% (95%). The stress test gives "Linked to" its first real decisions:
  7,691 offers, 0 wrong.
- **The right person missing from AFLDB.** Each decision was repeated with the right player and draft record removed. No other person was offered (0 of 1,683,
  and 0 of 9,976 in the stress test).
- **Held back although the right person was there.** 142 of 1,344 debutants (10.6%) in the second row: 44 because a linked player has a near name, 40 because the draft
  record has another form of the given name, 37 because a registered player has the name, 21 for other reasons. This costs steps, not correctness.
  With the source's own names for 1,215 of the debutants the independent review measured 12.8%, 0 wrong of 1,172 offers, and 48 steps a season (38 to 62) instead of 44.
- **Same name.** 40 debutants share a name with an earlier player. None was offered. Returning players after a missed season always go to review.
- **Names used.** The AFL API's own names for the 782 players in the 2025 and 2026 snapshots (606 of the 1,183 offers); the AFLDB name for the rest.

## The whole workflow on a second season

The 27 December rehearsal was repeated on the real 2025 snapshot ([make-season-replay.cjs](make-season-replay.cjs), [output](rehearsal-2025.txt)): the real settle, page query,
confirmation and link code, one night per round, with everything from 2025 on removed first.

- 24 rounds had an unresolved player: 113 players, 84 from the list in 23 submissions, 29 singly. **68 steps against a computed 237. 0 wrong links among the 84**, judged by the drafted
  person DEV has for that player. The 29 single links were made from the known answers and prove nothing about identity.
- An interrupted run (simulated) and a repeated night changed nothing. Afterwards: 212 matches, 0 leftover proposals, an empty page.
- The four 2025 finals were left out: this reader cannot build them (known, AFLDB-ISSUE-413).

## Provider ids

[identity-by-statistics.mts](identity-by-statistics.mts) identifies every player of a snapshot from match statistics alone.

| Season | Players | Identified | DEV holds the same | DEV holds another | DEV holds none |
|---|---|---|---|---|---|
| 2025 | 668 | 668 | 609 | **0** | 59 |
| 2026 | 669 | 669 | 669 | **0** | 0 |

No id was reused between the two seasons, and no player had two. No published name changed in the match statistics (782 players). This is two seasons, not proof for later ones.

## The questions of the owner's section 13

| Question | Answer |
|---|---|
| Repeated evidence | The same night again refreshes the kept rows and creates none (both rehearsals). A provider with any earlier decision is never offered in the list again |
| Audit | One append-only ledger row per link and per revoke (who, when, note, rule version, reasons, evidence hash); one resolution row per registration; activity events |
| Retention | Nothing in the application deletes the kept rows. Per unplaced player and match: the source's own row and one pending candidate; a further version if the source changes the row. Per refused night: one batch row |
| Source changes before confirming | The row is refused by its fingerprint, the others go through (integration tests) |
| Source changes after confirming | A changed statistic is settled as usual. A changed name or a reused id is **not noticed**; see proposal 3 |
| Birth dates | Not used. The match feed read at night has none. The AFL API's separate player-details feed has them; see proposal 5 |
| Undo before a settle | Works: tested in both rehearsals. The first use is the next 05:00 run |
| Undo after a settle | See below |

[undo-after-settle.mts](undo-after-settle.mts), on the settled 2025 copy, wrong links simulated. The rows with an attached page are the independent review's run.

| Wrong player / right player | Page's revoke | Attended correction |
|---|---|---|
| Registered in AFLDB / from AFL Tables | refused | refused (O-2); **works after the page is attached** |
| From AFL Tables / registered in AFLDB | refused | refused (O-2); **works after the page is attached** |
| Both registered in AFLDB | not tried by me | refused (O-2); **works after both pages are attached** |
| Both from AFL Tables, season running (no Brownlow votes) | refused | **works**: planned, applied, the row moved to the right player |
| Both from AFL Tables, Brownlow votes loaded | refused | refused (BG2, SV-2a) |

In my last run the second row reused a provider corrected just before it; the first run and the review show O-2 for that case on its own.

Limits of attaching. Both players need an AFL Tables page, so a wrongly chosen person who has **never played** cannot be handled, and that is the likeliest wrong person when a player
is registered from the list. An attached page cannot be detached on a page. If the wrong one is attached, the action refuses a second page for that player and refuses
that page for its true owner, and later AFL Tables imports resolve to the wrong player. How soon after a debut a page exists is **unknown**: all 92 debutants of 2026 that were checked had one in the
first retained snapshot that lists 2026 (3 September), but the review found a median of 132 days since the debut, and only 1 within the 12 days before.

## What the rule cannot see

The rule compares a new player with the people AFLDB holds **under that name**. If the right person has no record under it and someone else does, that other person can be offered as
ready. The review built these cases and the rule offered the wrong person in each:

1. The club drafted someone of that name within four years who never played; the new player has no draft record.
2. A player of that name was at the club last season and has no AFL API link; the new player has no draft record.
3. A linked player comes back with a new id and a new surname, and the club has an unplayed drafted person of that name.

In 15 seasons no debutant shared a name with an open drafted person of the same club. So "0 wrong" shows that this is rare, not that the rule catches it. The page shows nothing unusual in these cases.

## Safe reductions, proposed and not built

1. **Load the 59 missing ids** of 2025 players before Round 1, by statistics, with the existing bridge loader. No rule changes. A two-season map
   left about 4 returning players a season to link singly, a one-season map 23. DEV only is known; what production holds was not looked at.
2. **Show a hint** in a review row whose draft record has another form of the given name: "the club drafted one open player with this surname". In the first three rows there was one such
   person for 38 of 42 debutants, right every time. In the stress test 2 hints for returning players were wrong, so it must stay a hint: no tick box and no preselection.
3. **Warn when a linked provider's surname changes.** A warning only; the night still settles.
4. **Offer the existing "Attach an AFL Tables identity" step** for players registered from the list. Small: show the existing panel on the provider's page when the linked player has only
   AFLDB's own identity, plus a test; roughly 30 to 60 lines, no migration. It uses the existing audited action and its Super Admin right, and alters **no** approved
   identity rule (O-2 stays). Not built: the owner chooses.
5. **Use the player-details feed as a further check**, never as a reason to link. For the 749 debutants since 2012 whose id DEV holds, the retained roster has a birth date for every one. It equals AFLDB's for 645
   of 657 (AFLDB has none for the other 92). Compared with the draft record, the age at the draft was within one year for 746 of 747. So "age differs by more than a year" or "birth date differs"
   would send a namesake of another age to review and wrongly hold about one player in 750 on the age test, but 12 of 657 on an exact birth date. Draft year and pick are weaker: equal for 490 of 564. Cost: a second provider
   request (one per club and season) outside the nightly timer, a place to keep it, a new rule version, tests, and the owner's approval of the feed, whose promotion policy is "not yet declared". Not known: whether a new
   player is in the feed with a birth date before the first match, because the retained roster was taken in September 2026.
6. **Show names in "Linked, waiting for the next settle".** The list shows provider ids only, and the page behind it the source's name and an AFLDB player number, so today each must be opened, and the player looked up, to check the day's links.

Not recommended: registering every drafted player in advance. It saves about 4 steps a season and publishes many people who never play.

## Limits

- The season replay rebuilds the facts from today's DEV data. A draft record corrected since then is seen in its corrected form.
- Nobody has used the page for a real round. No AFLW player was tested.
- Match snapshots of 2012 to 2024 do not exist here, so id reuse was tested for 2025 and 2026 only. This replay used AFLDB's names for players who left before 2025;
  the review repeated it with the source's names from the retained rosters (2012 to 2026).
