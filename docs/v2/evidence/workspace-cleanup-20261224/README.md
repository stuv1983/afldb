# Local workspace consolidation, 24 December 2026

Owner instruction of 24 December 2026 (Phase 0). Workstation only: no host, database, deployment or remote branch was
changed. `main` was fast-forwarded from `811e668b` to `6bfd455b` (379 commits). Convention for the future:
[WORKTREES.md](../../../development/WORKTREES.md).

## Result

| | Before | After |
|---|---|---|
| Registered worktrees | 35 | 7 |
| Local branches | 48 | 26 |
| Free space on D: | 67,133,396 KiB | 81,685,324 KiB (+13.9 GiB, measured around the removals) |

No forced worktree removal and no forced branch deletion was used. There was no stale registration to prune. Free space on
C: did not change materially. The bundles and archives had already used about 3 GiB of D: before the first figure.

## Retained worktrees

| Worktree | Reason |
|---|---|
| `D:\dev\afldb` | Primary repository; local changes need an owner decision |
| `D:\dev\afldb-main` | Coordinator |
| `D:\dev\afldb-issue-388` | Protected untracked `.codex/` files |
| `D:\dev\afldb-i379` | Protected untracked `.codex/` files |
| `D:\dev\afldb-rem-20261114` | Protected untracked `.codex/` files, and uncommitted review records |
| `D:\dev\afldb-issue-350` | Original recovery logs; retention is an open owner decision |
| `.local-release/.../execution-P` in the primary repository | ISSUE-316 release artefact, registered through the `afldbV2` path |

## Removed worktrees (28)

- **HEAD in `main` (21):** backlog-20261122, c1222-devdeploy, catchup-20261111, close-20261121, closeout-20261127,
  completion-20261210b, followup-20261121, i336-packet-r2, issue-385, issue-391, pass-20261205, records-20261210,
  records-387-392, release-20261124, review-20261114, succ-d4-20261201, succ-dated-20261202, independent-69538980,
  r11-local, r11-r8p, and the temporary independent remediation review. In the last one, earlier temp cleanup had deleted
  10,436 tracked files; they were restored from HEAD so that the normal removal could run.
- **Not in `main`, bundled first (7):**

| Worktree | Branch tip | Compared with `main` |
|---|---|---|
| backlog-20261121 | `007f2498` | Patch-equivalent (1 of 1) |
| fix-app-20261123 | `a9690919` | Patch-equivalent (7 of 7) |
| i346 | `0c47ca04` | Patch-equivalent (3 of 3) |
| rem2-evidence | `ff2c8181` | 6 of 7 equivalent; `6d41d2d3` is unique (work in progress, manifest verifier) |
| enh-20261116 | `2d83738d` | 11 unique commits: the parked season-rounds and player-history enhancement |
| c24-425 | `f8290d19` | 10 unique commits: provisional migration 121 |
| c24-426 | `f90f591c` | 6 unique commits: provisional migration 122 |

All seven branches still exist locally.

## Preservation

Private, on the workstation, under `D:\afldb-retained\workspace-cleanup-20261224\`:

- **Bundles (9):** the seven branches above, `claude/c24-426` (`bf3d09ef`) and `claude/issue-339-deploy-preflight`
  (`549c5892`). Each was cloned into a disposable repository: tip, tree and commit count equal, connectivity check clean,
  SHA-256 recorded.
- **Archives:** untracked and ignored material of each removed worktree, except reproducible output, checked file by file
  after extraction. Tracked edits (three worktrees) are saved as patches. A pattern scan for keys, DSNs and tokens found one
  hit, a placeholder session secret in a disposable review script.
- **Restore lists:** 22 deleted merged branches with their SHAs, and the full inventory.

**B21 (ISSUE-351):** the bundle-and-verify half is done for `claude/c24-425` and `claude/c24-426-schema`, and also for
`claude/c24-426`. All three are still on `origin`. Deleting them there has not been done.

## Primary repository (unchanged)

On `claude/issue-339-deploy-preflight`: 35 tracked changes and 372 untracked files, nothing staged. Compared with every
blob in `main`'s history:

| Class | Files |
|---|---|
| Identical to `main` now | 307 |
| Equal to an earlier version in `main` | 40 |
| Different from `main` | 12 |
| Path not in `main` | 47 (6 `.codex/`, 37 local draft-export working files, 4 others) |
| Deleted locally and also absent from `main` | 1 |

It was left there after the ISSUE-339 work of 7-8 November, whose records were later published from other worktrees. The
different application files are an early copy, from 16 November, of the parked enhancement branch. The recovery record holds
the branch bundle, the full patch, the untracked files without `.codex/` (hashes only) and an inventory of ignored files.
`.local-release/` holds about 7.0 GiB and `.next/` about 1.9 GiB there.

## Dependencies

Eight junctions were found: seven `node_modules` links, all to the primary repository, and `afldbV2`. Three belonged to
removed worktrees and were detached first. The shared target holds 22,490 files before and after, and `vitest` resolves from
every retained worktree that links to it.

## Corrections, 24 December 2026 (cycle c24b review)

The figures above were re-checked and hold, except for these points. Detail:
[cycle-20261224b/workspace](../cycle-20261224b/workspace/README.md).

- **Shared dependencies.** The primary repository's `node_modules` did not match `main`'s lockfile: `@axe-core/playwright` was
  missing. The file count and the `vitest` check could not show that.
- **Retained worktrees.** `.codex/` is not the only reason to keep `afldb-issue-388` and `afldb-i379`. Both also hold ignored evidence
  that is neither in `main` nor in the archive of this cleanup. It was archived separately in that cycle.
- **Junctions.** With Git 2.56 for Windows, neither `git worktree remove` nor `git clean -xdf` deleted through a junction in a test.
  `worktree remove` left the directory behind instead. Detaching first remains correct.
- **B21.** The three remote branches were deleted later the same day, after a new check.
