# Migrations above 120: the conflict of numbers and a proposed order (2 January 2027)

**Proposal. Nothing is renumbered, merged or applied.** `main` and DEV end at 120. CAND-M `3439bb3f` ends at 119.

## Four branches, two numbers

| Issue | File today | What it does | Where | Approval |
|---|---|---|---|---|
| 425 | `121_narrow_app_read_curator_decisions.sql` | takes the public role's read access to two tables away | local | waits for OD-12 |
| 426 | `122_data_issue_adjudications_internal_dob.sql` | one more kind of birth date decision | local | not adopted; the owner prefers to retire it |
| 432 | `121_fixture_decisions.sql` | new table: withdrawn and replaced fixtures | local | migration approved on 25 December 2026 |
| 452 | `121_auth_actors.sql` | permanent actor numbers; every author key points at them | draft pull request, by the exception below | publication only |

Three of them claim 121. The release check of ISSUE-351 refuses two names for one number, and the migration runner does too. So only one file numbered 121 may stand on `origin`: that is now 452's.

## What depends on what (tried, not only read)

The four files were applied after 120 in four orders, each on an empty scratch database of a private PostgreSQL 16. All four orders apply without an error. Then an account that had recorded a fixture decision was deleted:

| Order | Result |
|---|---|
| 452, 432 **as written**, 425, 426 | **refused:** the new table points at `auth_users`, so an account with a fixture decision can never be deleted |
| 452, 432 **with its author key on `auth_actors`**, 425, 426 | deleted, the decision keeps its author |
| 432 as written, 452, 425, 426 | deleted: 452 finds every key by itself |
| 425, 426, 452, 432 with the changed key | deleted |

- **452 and 432 are the only pair that depends on each other.** Whichever comes second has to respect the first: 432 after 452 needs one word changed (`REFERENCES auth_actors(id)`); 452 after 432 needs nothing.
- 425 and 426 depend on neither. 425 has an order of its own against the application: the pages that no longer need the role are on `main` already.
- The same holds for every later migration: a new column that names an administrator must point at `auth_actors`.
- Not tried: the grants file of each branch together, real data, and the time the locks take on production.

## Proposed order

| Number | Issue | Why |
|---|---|---|
| **121** | 452 | already published under this number; the others need no rebase of their keys if they come later |
| **122** | 432 | approved; needs the one-word change and the code changes listed in its entry |
| **123** | 425 | independent; its date (17 March 2027 at the latest, if OD-12 is accepted that way) decides the release, not the number |
| **124**, or none | 426 | only if it is adopted at all |

If 425 must ship before 452 is approved, it takes the next free number at that time. A number is fixed at the merge, never before. Whoever renumbers changes three places: the file name, `tools/v2/gap029-ops/profile.production.env` and `tests/gap029-ops.test.ts`.

## Three qualifications from the independent review (2 January 2027)

The [review](REVIEW-PART6.md) agrees with the order as the default.

1. **425 does not wait for 452 or 432.** If either threatens 17 March 2027, 425 takes the next number at once.
2. **432 after 452 needs one rehearsal of both together**, not only the changed word. Still owed: the grants; deleting an account after it recorded a fixture decision; who the decision names afterwards; the removal of sessions; the fixture pages and queries; the duration and the locks of the migration on representative data. The four orders tried above do not cover these.
3. **452 is made safe before the freeze.** First prove that the local branch and the bundle can be restored. Then the owner authorises the deletion of the remote branch, explicitly. Then the release check runs again. Nobody relies on GitHub keeping the draft pull request, and the check is not weakened.

For 426 the review prefers retirement, unless evidence from production asks for it.

## The exception for ISSUE-452 (owner, 2 January 2027)

The rule of ISSUE-351 reads: no migration numbered 121 or above on any `origin` branch until row N closes. The owner made one exception: the branch of ISSUE-452, with `121_auth_actors.sql`, may be pushed and opened as a **draft** pull request, for publication and review only. It allows no merge, no application to DEV or production and no change of the candidate. For every other branch the rule stands.

**What the exception costs the release.** The release check (`r1-ready.sh`, input 8, in the scripts under review on draft PR #203) lists the branches of `origin` and **stops** at any migration above 120. So while the branch stands there, row 0 and the check at the freeze answer STOP. That is intended and harmless now: no sitting is planned and no freeze has begun.
**Before the freeze** the branch `claude/issue-452-account-deletion` must be deleted from `origin` (a local branch and a bundle stay; GitHub keeps the pull request readable and it can be reopened), then `git fetch --prune`, then the check must pass. The check itself is not changed.
