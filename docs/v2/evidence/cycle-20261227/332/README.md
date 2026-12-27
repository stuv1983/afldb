# AFLDB-ISSUE-332: new AFL API players, measured, built and rehearsed (27 Dec 2026)

No migration. No production contact. DEV was read only (one `pg_dump` with authentication, beta, admin and search tables
left out). Every write went to private copies on an isolated PostgreSQL 16 cluster. That cluster ran with `fsync`,
`synchronous_commit` and `full_page_writes` off, so nothing here measures speed or crash durability.

## Why there were about 400 corrections a round

`measure-proposals.mts` ran a review-first settle (`--apply` alone) of the real snapshot
`afl-api-2026-2026-11-06-181302` (218 matches, 10,028 player rows) on a copy of DEV that already holds all of it.

| | Proposals | Only `career_game_no` | Real source differences |
|---|---|---|---|
| Before (`b5fcd051`) | 10,028 | 9,964 | 64 |
| After | 64 | 0 | 64 |

The AFL API never supplies a career game number. The settle proposed clearing it on every settled player row: 46 a match,
414 for a nine-match round. The proposal no longer names the field. The 64 are statistics where the two sources disagree.
The scheduled run never raised these; the attended review-first run did.

## What the unresolved players of 2026 were

`rehearse-rounds.mts` replays the season on a copy where 2026 has not happened. 669 AFL API players appear in 2026.

| Kind | Count | Notes |
|---|---|---|
| Already linked | 555 | Nothing to do: approved identities are reused every night |
| New players | 92 | First match in 2026; unregistered for the replay |
| Registered, not linked | 22 | Played before 2025 but not in 2025; their link was hidden for the replay |
| Repeated decisions | 0 | No provider came back after it was linked (116 ledger rows: 114 links, plus one wrong link and its revoke) |
| Formatting differences | none seen among the 73 confirmed | Case, accents, hyphens and apostrophes are normalised. A shortened given name goes to review |

DEV keeps the provider identities of the 22, so in 2027 the unresolved players should be mainly new ones (likely, not
proven). A provider identity is stable, so a decision is needed once per player.

## What changed

1. A night with an unresolved player is still refused whole, with exit 1. A second transaction then keeps those players' own
   rows. Contract: `docs/deployment.md`.
2. `/admin/player-links/afl-api` groups the players by a strict rule, with evidence, and a person can confirm several at
   once. Rule and steps: [runbook](../../../afl-api-new-player-runbook.md). This replaces ISSUE-235 D9/D12 ("no bulk, no
   name-based suggestion") for players who meet the rule, and only for them.
3. The C7 observer reports such a night as `FAILED_PROCESSING`, naming the batch and count, not `NO_BATCH`.

Unchanged: D-316-5 (whole-night refusal, no manual settle), the link and revoke checks T2 to T21, their locks and audit.

## Rehearsal: one season, round by round

Full output: [rehearsal-2026.txt](rehearsal-2026.txt).

- 30 rounds: 25 had an unresolved player. 26 nights were refused: those 25 and one deliberate repeat (56 settle runs in all).
- 114 players: 73 confirmed from the list in 19 submissions, 41 handled singly.
- **Manual steps: 79, against a computed 231** (3.2 against 9.2 per affected round). The rule before review gave 78.
- Afterwards: 218 matches and 10,028 player rows, the same as DEV; 0 leftover proposals; an empty page.
- **0 wrong links.** All 73 players registered from the list are the drafted person DEV had for that AFL API player before it was
  hidden. This does not rest on names. The 41 single links were made from the known answers, so they prove nothing about people.

How steps are counted. After: one per list submission, one per single link, one per single registration. Before: one attended
run per refused round, one registration per new player, one link page per player. "Before" is computed, not performed, and
the attended run was never approved. Reading the evidence and ticking a row are not counted.

**No real-data evidence for "Linked to".** Nobody qualified for it in this replay, because no new player was registered in
advance. That path is covered by the integration tests and the browser run.

The replay used the real source data for all rounds of 2026. Other seasons were not replayed.

## Special cases

| Case | Where | Result |
|---|---|---|
| Several new players in one match and one round | rehearsal; integration | confirmed together |
| Two registered players with one name | integration, unit | individual review, both shown |
| A changed surname | integration, unit | individual review, former name shown |
| The same night twice | rehearsal; integration | 1 row refreshed, 0 created, state unchanged |
| A run killed mid-transaction (SIGKILL, simulated) | rehearsal | state unchanged; the next night was refused and settled as usual |
| A wrong link, then undone | rehearsal; integration | revoked before use, then linked correctly |
| Evidence cannot be stored (simulated) | integration | refusal and exit unchanged; failure reported; nothing half-written |
| Registered, then the link fails (simulated) | integration | the player is offered as a plain link; no duplicate |
| Changed evidence, changed target or forged row | integration | that row refused, others applied |

## Changes after independent review (`b19629ac`)

- The rule is checked again inside each row's own transaction, with the `players` table held against other writers. A changed
  row is refused; the others stand. If another job is changing players, the row is refused after 2 seconds.
- To review instead of ready: two providers reaching one person by different names; an unlinked drafted person of the same name;
  the same surname at the club; a near name linked to another AFL API id; a player whose last season is unknown.
- The page says that a registered player is public at once and is not removed by revoking the link.

## Browser run (revision `dafa8740`, before the review changes; the added sentence is not in the pictures)

Page state: the replay stopped after the refused night of round 1 (14 ready, 6 for review). Output:
[browser-run.txt](browser-run.txt). Pictures: [desktop](page-1440.png), [mobile](page-390.png),
[dark](page-dark-1440.png), [after confirming two](after-confirm-1440.png).

- Four builds, one per site design. Admin pages always use the Classic frame (`SiteFrame`), so the page is identical in all four.
- Light, 1440 and 390 pixels: 0 WCAG A/AA violations at rest in all four. No sideways scrolling.
- **Dark: axe failed, 1 violation (the note field) in all four.** The copy of DEV uses the `data-dense` theme, which keeps
  fields white in dark mode. That is AFLDB-ISSUE-441; not fixed here, and not re-scanned with its fix.
- Light, pointer over a row: link contrast 4.36:1 (needs 4.5:1). `data-dense` sets no `--bg-hover`, so the default
  shows through. It affects every table with links under that theme; not fixed here.
- Flow: nothing ticked on arrival; the button stays off until a player is ticked and a note is written; one link and one
  registration confirmed together; a signed-out request gets 307 to the sign-in page.

## Tests

| What | Revision | Result |
|---|---|---|
| DB-free suite, Linux | `dafa8740` | 15,280 passed, 0 failed, 26 skipped, exit 0; typecheck exit 0; lint gate passed |
| Whole AFL API settle suite (OD-5) | settle code as in `27d7a36e` | 80 passed, 0 failed, 0 skipped, exit 0 |
| List confirmation, integration | `b19629ac` with corrected fixtures | 9 passed, 0 failed, exit 0 (twice) |
| Link concurrency, integration | `b19629ac` | 8 passed, 0 failed, exit 0 |
| Eight affected unit files | `b19629ac` | 651 passed, 0 failed, exit 0; typecheck exit 0; lint gate passed |
| Guards added or named by the review, removed one at a time | `b19629ac` | 14 of 14 caught |
| Other affected integration files | `56d4bc31` | 131 passed, 0 failed, 17 skipped (the lifecycle suite needs its own environment) |
| Guards removed one at a time, my first list | | rule 20 of 20 caught; server 7 of 7 caught (one only after a test was added). The review found four more that were not |

The first Linux run of the DB-free suite had 26 failures: 20 from source snapshots not staged, 6 from this change (five
contract tests that pinned the old page or a single settle transaction, and stale line numbers in the stage map).
The first run of the list suite on `b19629ac` had 5 failures: the fixture players shared one surname at one club, which the new rule
refuses. The fixtures now differ. The full suites were not repeated after the review changes.

## Limits

- After a settle has used a link, the page cannot undo it. The attended correction (ISSUE-238) is the only route.
- A player registered from a draft selection has no birth date until someone adds it.
- Between a row's check and its commit no player can be added or changed. A new alias, draft record or contradiction committed
  in that instant is not seen.
- The rule does not use birth dates. A wrong or missing date never blocks a ready row.
