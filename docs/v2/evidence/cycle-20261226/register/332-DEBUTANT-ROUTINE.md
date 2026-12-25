# ISSUE-332: the 2027 debutant routine (C6, gate G1) cannot be completed as written

26 Dec 2026, stream register. Found by reading the code, then reproduced on a private PostgreSQL 16 copy. Production was not
contacted and nothing was written to shared DEV.

## What is wrong

The accepted routine (D-316-5, 4 Nov 2026) is: a night with an unregistered debutant is refused whole; the owner creates the
player, links the provider id at `/admin/player-links/afl-api`, and the next 05:00 run settles. The link step has nothing to
work on:

1. The nightly runs `--apply --auto-apply --require-complete-source` (`deploy/afldb-settle-afl-api.sh`). One unresolved player
   rolls back the whole transaction, including the `unresolved_identity` row in `promotion_candidates`
   (`src/lib/acquisition/settle-afl-api.ts`, `RequireCompleteSourceRollback`).
2. The page lists only providers with a pending candidate, and `linkAflApiProvider()` refuses without one: `T5_no_evidence`
   (`src/db/queries/afl-api-player-links.ts`, `src/lib/acquisition/afl-api-adjudication.ts`).
3. So the link is never possible, and every later night refuses as well. The refusal is for the whole season's snapshot, so no
   2027 match settles from the first debutant on.

Other routes checked and ruled out:

- Registering the player before the night does not help. The test registers the player first.
- The bridge loader has no production target, and it needs canonical statistics from the refused match.
- The AFL Tables settle, which could once have supplied the match, is retired and its timer is off (C5 activation record).
- The refusal log gives counts. It does not name the player or the provider id.

**Reach.** The settle, the wrapper, the link query and the bridge loader are byte-identical in `7d92042f` (serving production),
CAND-M `3439bb3f` and `main` `95ccc05f`. Nothing is broken today: the first exposure is the first 2027 night with a player who
has no `afl_api` identity, from Round 1 on 17 Mar 2027.

## Proof

`tests/integration/settle-afl-api.test.ts`, "ISSUE-332 C6/C7". It drives the real settle, page query, link and C7 observer:

| Step | Result |
|---|---|
| Two strict nights, player already registered | Both refused; no candidate, page query `null`, not listed; observer `NO_BATCH` |
| Link submitted anyway | `T5_no_evidence`, no identity row |
| One run without `--require-complete-source` | Match settles, debutant's row held, candidate retained; observer `FAILED_PROCESSING` |
| Link, then the next strict night | Link accepted; night applied, source complete; observer `MEASURED_CRITERIA_MET` |

The case describes today's behaviour; it does not approve it. If option A is chosen, its first two rows must change.
Run results are in [README.md](README.md#tests).

## Owner decision, before 17 Mar 2027

How should a refused night leave enough evidence to link the player?

- **A. Keep the evidence of a refused night (recommended).** After the rollback, a second transaction stores only the
  unresolved players' observations and candidates. The absence HALT already works this way (D-231-3). Whole-night refusal
  (D-316-5) stays. Needs code, tests, review, and a production release before Round 1.
- **B. An attended recovery run.** After a refused night, the operator runs that night's snapshot once without
  `--require-complete-source`, links the player, and lets the next night finish. Works on the release production has now, as the
  test shows. It amends "never start a manual settle", and until the link is made the public match lacks that player's row.
- **C. Drop the flag from the nightly.** The settle already refuses per player without it, so this is a wrapper change, not the
  larger code change D-316-5 assumed. But the CLI then exits 0 on an incomplete source, so an alert must be added first.

If nothing is decided, B is the only way out once it happens, and it would have to be approved under pressure. B can be
approved now as the fallback while A is built.

## Related fix in this branch

The C7 observer listed three counters that only the AFL Tables settle writes (`snapshotRejections`,
`snapshotUnkeyedRejections`, `unresolvedIdentityVenue`). An absent counter reads as 0, so they could never fail. They are
replaced by the two venue counters the AFL API settle does write, and the list is now type-checked against that settle. No
false pass is known: a match with an unmapped venue is not settled, which the observer already reported as incomplete. Its
verdict for that case is now `FAILED_PROCESSING`. The approved C7 criteria are unchanged.
