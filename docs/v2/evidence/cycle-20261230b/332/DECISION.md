# ISSUE-332: linking new AFL API players in 2027, the decision (30 December 2026)

**PENDING. No approval is recorded.** Rule and full wording: [PROPOSED-RULE.md](../../cycle-20261228/332/PROPOSED-RULE.md). Evidence: [README](../../cycle-20261228/332/README.md). No new assessment was made; the retained output was read and added up again.

## The figures

| Figure | Confirmed | Read it as |
|---|---|---|
| 1,344 debutants | yes | everybody who played a first match in 2012 to 2026 |
| 15 seasons | yes | each round decided with only what was known that night |
| 0 incorrect offers | yes: 0 of 1,210 offers; 134 were held back (1,210 + 134 = 1,344) | below about 0.25 % (95 %), so up to about one wrong offer in five seasons. **Not "never"** |
| 231 manual steps reduced to 79 | yes | **the season 2026 only**, on the copy of the rehearsal: 73 from the list, 41 singly. It counts page submissions, not reading |
| for 2027 | – | **about 44 to 48 steps**, seasons between 38 and 62: more returning players are linked already |

## In plain words

| Question | Answer |
|---|---|
| Who is proposed automatically? | A new player whose name is in AFLDB exactly once, who is tied to that club (on its list, played there this season or last, or drafted by it within four years), and with nobody of a very similar name around. About nine in ten debutants |
| Who needs work by hand? | Everybody else: two people of that name, a near name, another form of the given name, a return after years, no draft record. About 8 to 19 people a season on the replay, about 40 if fewer players are linked beforehand |
| Is anything applied by itself? | **No.** Nothing is ticked in advance and there is no "select all". Each tick is your decision about one person. The conditions are checked again when it is written |
| What about conflicts? | A name held by two people, an id that already has a decision, or details that contradict each other are never offered. They go to the single page |
| Can it still offer the wrong person? | Yes, if the right person is not in AFLDB under that name and a namesake of that club is. The page looks normal then. So compare with something outside AFLDB, such as the club's announcement, before you tick |
| How is a wrong link corrected? | **Before the next 05:00 run:** take it back on a page. **After it:** an attended command moves the statistics, if both players have their AFL Tables page attached. Since 29 December you can attach that page in the player editor (ISSUE-447). If the wrongly chosen person never played, no such page exists and it is manual work |
| Do approved links survive a rebuild? | Yes. Each link is a row of its own in an append-only record and is replayed when the database is rebuilt; the rebuild refuses to finish if one is missing |
| What is kept? | Who, when, note, rule version, reasons and a fingerprint of the evidence for each link and each withdrawal. For a night that was refused: the source's own rows and the open entries. Nothing deletes them by itself |
| Work in 2027 | About 44 to 48 page submissions over the season, most in the first rounds; each with a look outside AFLDB; and a check of the day's links before 05:00 |

## With ISSUE-447

447 is the way back after the 05:00 run. Its page step is done and on DEV. What stays open there: the attended correction has never been done on a real case, and a person who never played has no way back but manual work. **447 does not block this decision.** It is the reason for the same-day check.

## Recommendation: accept both parts (option A)

Without part 2 the first new player of 2027 stops the nightly import, and the page has nothing to show. Without part 1 every player is decided alone, about 183 steps instead of 44 to 48. Neither approves anything by itself. **By when:** both must be on production before 17 March 2027, so decide by the end of January.

**Approval statement** (nothing counts until you send it):

> "ISSUE-332, option A, for the 2027 season: I accept sections 1 and 2 of `docs/v2/evidence/cycle-20261228/332/PROPOSED-RULE.md` as they stand at revision [REV]. I know that the list can offer the wrong person and that a link used by the 05:00 run can no longer be taken back on a page. Every tick is my own decision about one player, after comparing with a source outside AFLDB; I leave doubts unticked and check the day's links before the next run. A refused night keeps its evidence as described and applies no result. A change of the conditions needs my acceptance again. This approves no automatic linking, no change of the correction rules and no production release."
