# History remediation: decision packet (D-362-4)

**Recommendation: (a), no rewrite and no GitHub Support request now.** The digests cannot be reversed into credentials, a rewrite would
invalidate CAND-M and most pinned evidence, and copies would remain. Moving the admin login to an unpublished address
([ADMIN-VERIFICATION.md](ADMIN-VERIFICATION.md)) removes most of the remaining value to an attacker at almost no cost.

Nothing was rewritten or force-pushed, and nobody was contacted.

## What history still holds

- Digests of authentication tables, some taken from production. They include random salts, so no password can be derived.
- Personal addresses in file content, and one as author and committer of most commits.
- Two commits from August 2026 with default-pattern passwords in connection strings (ADMIN-VERIFICATION section 1).

## Costs, counted at `5ef8bff7` (2,781 commits on `main`)

| Rewrite scope | From commit | Commits that change | CAND-M `3439bb3f` changes |
|---|---|---:|---|
| Production-derived digests, except the 25 Oct logs | `1fe8bf33` (2 Nov) | 1,495 | yes |
| All production-derived digests | `def67651` (25 Oct) | 1,623 | yes |
| Digests and personal addresses in files | `e3944db2` (22 Aug) | 2,570 | yes |
| Author and committer address | `e31dc07b` (the first commit) | 2,781 (2,642 carry it) | yes |

These count descendants on `main` of the first affected commit.

| Also affected | Count |
|---|---:|
| Distinct full commit ids of `main` quoted in tracked files | 587 |
| of those, changed by the smallest scope | 402 |
| Pull request heads that keep the old commits | 136 |
| Branches / tags on GitHub to replace | 21 / 6 |
| Local worktrees to recreate | 15 |

The 587 counts whole 40-character ids that are commits on `main`; counting commits outside `main` that this clone also holds gives 685. The
earlier inventory said 652 at `4930000b`.

## Effect on CAND-M

Every scope gives CAND-M a new commit id and, where file content changes, a new tree and tarball. Its review, validation, tarball hashes
and the ISSUE-350/351 runbooks pin the current ones, so all would have to be redone before a production release. **A rewrite, if ever
chosen, belongs after that release, not before it.**

## Options

| Option | Removes | Leaves | Consequence |
|---|---|---|---|
| **(a) Nothing now** (recommended) | nothing | everything above | No cost. The addresses and digests stay public |
| (b) GitHub Support request for the two deleted commits only (`c50bf3f7`, `28aa190e`; not on `main`) | those two commits from GitHub's caches, if Support agrees | the same kinds of digest in `main`'s history | Small effort, small gain. Useful mainly as part of (c) or (d) |
| (c) Rewrite file content, force-push, then a Support purge | digests and addresses in files, on GitHub | author metadata; clones, forks, archives | 1,495 to 2,570 new commit ids; CAND-M and its evidence redone |
| (d) (c) plus an author and committer rewrite | the above and the address in commit metadata | clones, forks, archives | Every commit id changes |

A rewrite without a purge achieves little: pull request refs and cached views still serve the old commits. A purge without a rewrite cannot
remove what `main` still reaches.

## What no option can remove

- Clones, forks, mirrors and archives made while the repository was public. How many exist is unknown.
- Release checkouts and build workspaces on the DEV and production hosts, and backups of them, until deleted there.
- Knowledge already taken. An exposed address stays exposed.

## Prerequisites, if (c) or (d) is ever chosen

1. The owner's written approval of the scope, the force-push and the Support contact, each by name.
2. The pending production release finished, or its candidate withdrawn.
3. A verified offline mirror of the current repository, kept private.
4. All work merged or parked; every worktree and clone listed, to be recreated and not merged back.
5. A trial on a scratch mirror that proves no value remains, with the replacement list kept off the repository.
6. A plan to re-pin quoted commit ids, or one old-to-new map committed beside them.

## What would change the recommendation

A usable credential found in history, evidence that a published value is being used in an attack, or a legal request to remove personal data.

Decision for the owner: (a), (b), (c) or (d).
