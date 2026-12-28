# AFLDB-ISSUE-332: the list-confirmation rule, checked against 15 seasons (28 Dec 2026)

**The rule and the evidence retention are PROPOSALS. The owner has NOT accepted either.** Proposed wording: [PROPOSED-RULE.md](PROPOSED-RULE.md).
No application code changed. No production contact. DEV was read only. The writes went to private copies on an isolated PostgreSQL 16
cluster with `fsync`, `synchronous_commit` and `full_page_writes` off. No real player was adjudicated.

## Findings

1. **231 and 79 are right, as counts of page submissions.** A second script, written separately, gives the same 114 players, 73 from the list, 41
   singly, 231 and 79. The figures do not count reading: 114 people still need a decision either way.
2. **0 wrong offers in 15 seasons.** The rule never offered a wrong person, also when the right one was removed from AFLDB first.
3. **A wrong link to a registered player cannot be undone once a settle has used it.** The runbook named the attended identity
   correction as the way back. It refuses every player registered from the list or in the Data Editor (rule O-2 of AFLDB-ISSUE-238).
   In practice the undo ends at the next 05:00 run. The runbook now says so. No tool was changed: O-2 was an owner decision.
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

- **False offers.** 0 of 1,183 in the first row; the true rate is then below about 0.3% (95%). The stress test gives "Linked to" its first real decisions:
  7,691 offers, 0 wrong.
- **The right person missing from AFLDB.** Each decision was repeated with the right player and draft record removed. No other person was offered (0 of 1,683,
  and 0 of 9,976 in the stress test).
- **Held back although the right person was there.** 142 of 1,344 debutants (10.6%) in the second row: 44 because a linked player has a near name, 40 because the draft
  record has another form of the given name, 37 because a registered player has the name, 21 for other reasons. This costs steps, not correctness.
- **Same name.** 40 debutants share a name with an earlier player. None was offered. Returning players after a missed season always go to review.
- **Names used.** The AFL API's own names for the 782 players in the 2025 and 2026 snapshots (606 of the 1,183 offers); the AFLDB name for the rest.

## The whole workflow on a second season

The 27 December rehearsal was repeated on the real 2025 snapshot ([make-season-replay.cjs](make-season-replay.cjs), [output](rehearsal-2025.txt)): the real settle, page query,
confirmation and link code, one night per round, with everything from 2025 on removed first.

- 24 rounds had an unresolved player: 113 players, 84 from the list in 23 submissions, 29 singly. **68 steps against a computed 237. 0 wrong links.** All 84 are the drafted
  person DEV has for that player.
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
| Audit | One append-only ledger row per link and per revoke (who, when, note, rule version, reasons, evidence hash); one resolution row per registration; a player linked is never linked silently |
| Retention | Nothing in the application deletes the kept rows. They are the unplaced players' own source rows, one pending candidate each, and one batch row |
| Source changes before confirming | The row is refused by its fingerprint, the others go through (integration tests) |
| Source changes after confirming | A changed statistic is settled as usual. A changed name or a reused id is **not noticed**; see proposal 3 |
| Birth dates | Not used, and cannot be: the AFL API publishes none and a draft record has only an age |
| Undo before a settle | Works: tested in both rehearsals |
| Undo after a settle | See below |

[undo-after-settle.mts](undo-after-settle.mts), on the settled 2025 copy, wrong links simulated:

| Wrong player / right player | Page's revoke | Attended correction |
|---|---|---|
| Registered in AFLDB / from AFL Tables | refused | **refused (O-2)** |
| From AFL Tables / registered in AFLDB | refused | **refused (O-2)** |
| Both from AFL Tables, season running (no Brownlow votes) | refused | **works**: planned, applied, the row moved to the right player |
| Both from AFL Tables, Brownlow votes loaded | refused | refused (BG2, SV-2a) |

## Tests

Focused files only, because no application code changed; the full DB-free suite, the integration suites and the browser run were not repeated. Six files on Linux, Node 22.23.2, revision `983fefd2`: 737 passed, 0 failed, 1 skipped, exit 0. The 2025 rehearsal and the last undo run ended with exit 0; earlier attempts stopped on faults in these scripts, which were fixed.

## Safe reductions, proposed and not built

1. **Load the 59 missing ids** of 2025 players before Round 1, by statistics, with the existing bridge loader. No rule changes. A two-season map
   left about 4 returning players a season to link singly, a one-season map 23. DEV only is known; what production holds was not looked at.
2. **Show a hint** in a review row whose draft record has another form of the given name: "the club drafted one open player with this surname". In the first three rows there was one such
   person for 38 of 42 debutants, right every time. In the stress test 2 hints for returning players were wrong, so it must stay a hint: no tick box and no preselection.
3. **Warn when a linked provider's surname changes.** A warning only; the night still settles.
4. **Extend the correction tool to registered players** (needs a new decision on O-2).

Not recommended: registering every drafted player in advance. It saves about 4 steps a season and publishes many people who never play.

## Limits

- The season replay rebuilds the facts from today's DEV data. A draft record corrected since then is seen in its corrected form.
- Nobody has used the page for a real round. No AFLW player was tested.
- The snapshots of 2012 to 2024 do not exist here, so ids and published names of players who left before 2025 are not tested.
