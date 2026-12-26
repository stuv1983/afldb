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
3. So the scheduled command alone never makes the link possible, and every later night refuses as well. The nightly holds the
   whole season's concluded matches, so from the first debutant on it settles no new match and no correction. Two limits:
   - matches settled on earlier nights stay as they are;
   - a match without a debutant still settles in an attended run whose snapshot leaves the debutant's match out
     (`acquire-afl-api.ts --match`, which is a provider request outside the timer).

Other routes checked and ruled out:

- Registering the player before the night does not help. The test registers the player first.
- The bridge loader has no production target, and it needs canonical statistics from the refused match.
- The AFL Tables settle, which could once have supplied the match, is retired and its timer is off (C5 activation record).
- The refusal log gives counts. It does not name the player or the provider id. The snapshot kept on the host does, so an operator can
  look the player up, but the link still needs a candidate.

**Reach.** The settle, the wrapper, the link query and the bridge loader are byte-identical in `7d92042f` (serving production),
CAND-M `3439bb3f` and `main` `95ccc05f`. Nothing is broken today: the first exposure is the first 2027 night with a player who
has no `afl_api` identity, from Round 1 on 17 Mar 2027.

## Proof

`tests/integration/settle-afl-api.test.ts`, the cases named "ISSUE-332". The first drives the real settle, page query, link and
C7 observer, once for each of the two attended runs:

| Step | Review-first: `--apply` alone | Partial: `--apply --auto-apply` |
|---|---|---|
| Two strict nights, player already registered | Both refused; no candidate, not listed; observer `NO_BATCH` | Same |
| Link submitted anyway | `T5_no_evidence`, no identity row | Same |
| The attended run, without `--require-complete-source` | 0 canonical rows, no match; identity candidate kept; observer `FAILED_PROCESSING` | Match settles without the debutant's row; candidate kept; observer `FAILED_PROCESSING` |
| Link, then the next strict night | Link accepted; night applied, debutant's row present; observer `MEASURED_CRITERIA_MET` | Same |
| Left behind, besides the identity candidate, which stays pending | 2 pending `new` proposals (`matches`, `match_period_scores`) | No proposals |

The second case shows the two limits above: with a clean match and a debutant's match together the strict run is refused; the
clean match alone settles; together again the run is refused and the clean match is still there. Each refusal counts one unresolved
player and no unresolved match, and once the debutant is linked the same snapshot settles whole. The case also shows B1's main
cost: a settled match with no changed figures and 2 player rows gets 2 pending `corrected` proposals, still 2 after a repeat.

The cases describe today's behaviour; they do not approve it. If option A is chosen, the first two rows must change.
Run results are in [README.md](README.md#tests).

## Owner decision, before 17 Mar 2027

How should a refused night leave enough evidence to link the player?

- **B1. An attended review-first run (recommended for the first rounds).** After a refused night, the operator runs the settle once on that
  night's snapshot, which is already on the host, with `--apply` only. It publishes nothing. The debutant then appears on the
  adjudication page, the owner links the player, and the next 05:00 run settles. Works on the release production has now; no
  provider request; one run covers every debutant in the snapshot.
  - It amends the rule "never start a manual settle", so it needs the owner's approval.
  - **It leaves many pending proposals.** For each unsettled match, 2 `new` ones. For every player row of every match already
    settled, one `corrected` one, even when nothing changed: this mode proposes the career game number, which the source never
    supplies, as empty (`settle-afl-api.ts`, `settlePlayerUnit`). That is about 46 per settled match and roughly 400 per full
    round already settled (an estimate from 23 players a side, not measured on a real round), so thousands by mid-season. A repeat
    run refreshes them and does not multiply them. Nothing in the application closes them, and every later successful
    nightly prints a line for each in its log. They change no public data and did not stop the next night or the observer.
  - A snapshot limited to the debutant's match (`acquire-afl-api.ts --match`) avoids the `corrected` proposals, but it is a
    provider request outside the timer and needs its own approval.
  - It must be repeated after every refused night with a new debutant.
  - The exact production command has not been written or rehearsed; that is needed before 17 Mar 2027.
- **B2. An attended partial run** (`--apply --auto-apply`). Same steps, but the match is public without the
  debutant's figures until the link is settled. It leaves no `new` or `corrected` proposals, so it is the cleaner choice for the
  database and the worse one for readers of the site.
- **A. Keep the evidence of a refused night automatically.** After the rollback, a second transaction stores only the unresolved
  players' observations and candidates, as the absence HALT already does (D-231-3). Whole-night refusal (D-316-5) stays, and no
  attended run is needed. Needs code, tests, review and a production release. It also changes the documented contract that a
  refused night retains nothing and leaves no `import_batches` row (`docs/deployment.md`, the settle's own message and
  the observer's `NO_BATCH`), so the design must say what is kept and how the observer reads it.
- **C. Drop the flag from the nightly.** A wrapper change, not the larger code change D-316-5 assumed. But the flag also stops the
  night for unresolved matches and for matches that fail to build; without it those pass too, and the CLI exits 0. An alert
  must be added first.

**Recommendation: still B1, for rounds 1 and 2, with A decided at the round-two review that D-316-5 already sets.** B1 publishes
nothing wrong or incomplete, works on the current release, and leaves least behind when it is most likely to be needed: after
the first night of round 1 no match is settled yet, and by the end of round 2 the leftovers are in the hundreds. It is not a good
routine for a whole season, because the leftovers grow with every settled round. So if debutants are still refusing nights
after round 2, build A rather than carry on with B1. A does not settle anything sooner (the link is still a person's act
and the match still waits for the next 05:00 run); its gain is no attended run and no leftover proposals. (The first version of
this page recommended A outright; it had missed B1.)

With A, B1 or B2, a refused night in the first round's week still ends with the unit failed, so C7 criterion 1 (every night
of that week succeeds) is not met as written.

If nothing is decided, B1 is still the way out, but it would have to be approved under pressure.

## Related fix in this branch

The C7 observer listed five counters that only the AFL Tables settle increments, so they always read as zero and could never
fail: `snapshotRejections`, `snapshotUnkeyedRejections` and `unresolvedIdentityVenue` (absent from this settle's record), and
`unresolvedIdentityClub` and `sourceDisagreement` (recorded, always 0). They are removed, and the two venue counters the AFL API settle
does increment are added. A unit test now checks that the settle increments every counter on the list; the type check alone
only proves that the name exists.

Removing them loses no check. An unmapped club refuses the match and counts as `unresolvedIdentityMatch`. A score disagreement can
arise only on a match another source owns; that is not counted as an `afl_api` match, so the count falls short and the
verdict is `INCOMPLETE_ACQUISITION`. No false pass is known. An unmapped venue now gives `FAILED_PROCESSING` instead of
`INCOMPLETE_ACQUISITION`. The approved C7 criteria are unchanged; they name none of the removed counters.
