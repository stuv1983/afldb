# Workspace stream, cycle c24b (24 December 2026)

Owner sections 2.2 to 2.5 and 13. Workstation only. Nothing was changed in `D:\dev\afldb` or in a protected worktree. File names,
contents and hashes of private material stay in the private records named below; this file holds counts and classes.

## 1. Bootstrap (2.5)

`npm run worktree:bootstrap` now creates `afldb-worktrees\<cycle>\<workstream>`, runs from a linked coordinator, and has `--link-deps` and
`--remove`. The older sibling path still works. Rules: [WORKTREES.md](../../../../development/WORKTREES.md).

| Requirement | Behaviour |
|---|---|
| Primary repository and common Git directory | From `--git-common-dir`, cross-checked with the first `git worktree list` entry; Git variables exported by a hook are ignored |
| Unrelated locations | Two path shapes only, real cycle dates, no link in the parent path |
| Existing directories | Any existing target is refused, including an empty directory and a dangling link |
| Branch | Exactly as given; refused if it exists locally, on `origin`, or in another letter case |
| Dependencies | `main`'s lockfile compared with the installed tree; a mismatch is refused before anything is created |
| Partial failure | Undoes only this run's steps, without force, and reports anything it could not undo |
| Removal | Refused for uncommitted, untracked, ignored or hidden (`skip-worktree`, `assume-unchanged`) content, an unfinished Git operation, or, on Windows, a directory in use |

Two old causes of failure were found: the sibling-only path rule, and a check that the common Git directory was the checkout's
own. The second blocked every run from `D:\dev\afldb-main`, whatever the path.

**Real run**, from `D:\dev\afldb-main` at `5ef8bff7`: linking to `D:\dev\afldb` was refused (exit 1, `@axe-core/playwright` missing);
creation of `20261224b\bootstrap-proof` with the cycle's `_deps` succeeded (exit 0); a repeat was refused (exit 1); `--remove` succeeded
(exit 0). Worktree count 15 before and after, branch gone, and both dependency trees kept the same entry counts (24,712 and 24,758).

**After review round 1** (1 MED, 6 LOW, all fixed): a worktree in use was half-removed and its dependency link re-created; the tool now
tests for that first and never links again in an unregistered directory. The other fixes are the hidden edits and unfinished operations above, a
missing native package for this platform, validation of sibling names, and `preflight -- --mode merge`, which now accepts `main` in a
linked checkout. The create and remove run was repeated with a second disposable worktree (exit 0).

**Not covered:** a killed process undoes nothing.

## 2. Documentation review (PR #136)

Corrected in `WORKTREES.md` and in the [cleanup record](../../workspace-cleanup-20261224/README.md): the shared `node_modules` claim, "if the
lockfiles match", the junction claim, and the reasons for keeping two worktrees. `WORKFLOW.md` now shows the cycle layout.

Proposed only: `CLAUDE.md` (lifecycle block) and `.claude/workflows/issue-lifecycle.yaml` still show the sibling form, which works. The YAML
note "verify package-lock.json is identical first" has the same weakness as the old WORKTREES text. `AGENTS.md` does not mention the command.

## 3. Primary repository (2.3)

Branch `claude/issue-339-deploy-preflight` (`549c5892`), 407 entries, nothing staged, no stash.

| Class | Files |
|---|---|
| Identical to `main` | 307 |
| Earlier version in `main`'s history | 40 |
| Identical to a version in the parked season-rounds branch | 7 |
| Different application or test files: early drafts of the parked branch | 3 |
| Different records (ledger, index, changelog, a packet, a closure run): superseded status wording | 5 |
| Local draft-export working files, only here | 37 |
| Session summary of 2 December, only here | 1 |
| Protected `.codex/` | 6 |
| Deleted runbook, also absent from `main` | 1 |

So 38 files have no counterpart anywhere else. Unique wording in the drafts and records is listed in the private record. The branch's two
commits that are not patch-equivalent to `main` touch only paths that `main` has.

**Recovery proof.** A clone of the retained bundle, plus the retained patch and archive, gave 5,421 of 5,421 non-`.codex` files: 5,363 byte-equal
and 58 equal except for line endings. The Git status of the clone equals the live one (401 entries without `.codex/`).

**Transition.** Rehearsed forward and back in that clone, with synthetic `.codex/` files; not performed. A plain `git switch main` refuses because
of untracked files, and loses nothing. The plan commits the tree to a local recovery branch first. `.codex/` is untracked, not ignored
and not in `main`, so the switch left it alone. One hazard: Git silently overwrites ignored files that `main` tracks. There are 67; all equal
`main`'s versions now. The plan recomputes that list with a check script just before the switch.

**Obstacles:**

1. The coordinator holds `main` and is in use by this cycle.
2. Editor and agent sessions: a Claude session folder for `D:\dev\afldb` was touched today at 17:27, and VS Code and Codex are running. Their
   working directories could not be listed, so the owner must confirm them idle.
3. Four worktrees link to `D:\dev\afldb\node_modules`, which needs `npm ci` for `main`. That replaces the directory under them.

`afldbV2` is a junction to the primary, and `execution-P` (`def67651`, clean, in `main`) is registered through it. A switch affects neither.
Removing `afldbV2` would break that registration.

## 4. Protected copies (2.4)

`afldb-rem-20261114`: 34 untracked or ignored files, the two edited ledger files and their patch were copied to
`D:\afldb-retained\rem-20261114-review-records-20261224b\`. All 39 manifest entries verify, and the patch reproduces both edits. The
secret scan found one hit, the public no-reply trailer address. The worktree status is unchanged.

| Worktree (HEAD in `main`) | Kept by, besides 5 `.codex/` files | Recommendation |
|---|---|---|
| `afldb-issue-388` | 71 ignored ISSUE-388 evidence files not in `main`, 476 agent returns, and an open terminal | Evidence and returns now archived; kept for `.codex/` and the open terminal |
| `afldb-i379` | 111 browser artefacts, including the restore lists of branches deleted on 7-8 December, 8 ISSUE-392 logs, 7 returns | Now archived; kept solely for `.codex/` |
| `afldb-rem-20261114` | Nothing after this archive | Now kept solely for `.codex/` |

The evidence of the first two (576 and 126 files) was copied to `D:\afldb-retained\protected-worktrees-evidence-20261224b\`, without `.codex/`,
dependencies and build output. The secret scan found nothing, all 704 manifest entries verify, and both worktree statuses are unchanged.

Removing any of the three needs an owner decision on its `.codex/` files.

## 5. Local branches (2.2)

25 branches existed before this cycle, besides `main`. The coordinator deleted the first two below after this review; 23 remain. Nine branches were in no bundle and not in `main`; they are now in
`D:\afldb-retained\primary-consolidation-20261224b\unbundled-local-branches.bundle`, restored and compared (9 of 9).

| Branch | State against `main` | Recommendation |
|---|---|---|
| `claude/release-17822b29-prep-20261123` | Merged (`90528ed1`) | Deleted with a plain `git branch -d`, after an ancestry check |
| `claude/successor-packet-d4-20261201` | Merged (`585a606d`) | Deleted the same way |
| `claude/successor-packet-dated-20261202` | Merged; still on `origin`; named by ISSUE-351 records | Keep until ISSUE-351 closes |
| `claude/issue-350-early-opening` | Merged; on `origin` | Keep: ISSUE-350 recovery |
| `claude/issue-350-opening`, `claude/issue-388-p6`, `claude/remediation-20261114` | Merged; checked out | Keep with their worktrees |
| `claude/backlog-20261121`, `claude/issue-346-gated-migrate`, `claude/review-fixes-app-20261123` | Patch-equivalent, bundled | Keep: `-d` refuses |
| `claude/records-catchup-20261111`, `claude/records-decisions-20261111` | Patch-equivalent, now bundled | Keep: `-d` refuses |
| `claude/rem2-evidence-20261114` | 1 unique commit, bundled | Keep |
| `claude/enh-season-rounds-player-h2h-20261116` | 11 unique commits, bundled | Keep: parked enhancement |
| `claude/c24-425`, `claude/c24-426`, `claude/c24-426-schema` | 10, 1 and 6 unique commits, bundled | Keep: provisional migrations |
| `claude/issue-339-deploy-preflight` | 2 commits not patch-equivalent, bundled | Keep: the primary checkout is on it |
| `claude/issue-336-draft-categories` | Contained in the branch above | Keep: `-d` refuses |
| `claude/on-414` | 1 unique commit; on `origin` | Keep: open Node requalification proposal |
| `i316/*` (5) | 2 unique commits each: simulated rollovers, never applied | Keep; J2 is cited by an ISSUE-316 decision record |

## 6. Validation

Final code revision `d83b9e5f`; the later commit changes only documentation.

| Run | Host | Result | Exit |
|---|---|---|---|
| `tests/workflow-preflight.test.ts` | Windows, Node 26.13.1 | 184 passed, 0 failed, 3 skipped | 0 |
| `tests/workflow-preflight.test.ts` | streamanator, Node 22.23.2 | 186 passed, 0 failed, 1 skipped | 0 |
| `npm run test:unit` | streamanator, Node 22.23.2 | 15,005 passed, **1 failed**, 24 skipped | 1 |
| `tests/db-test-rebuild.test.ts` alone, after that failure | streamanator, Node 22.23.2 | 1,221 passed, 0 failed, 1 skipped | 0 |
| `test:preflight`, `typecheck`, `lint:gate` | streamanator, Node 22.23.2 | clean | 0 each |

The one failure was a 30 s timeout in a test that reads every file under `data/`, while other heavy jobs ran on the host. It passed alone in
7.4 s. This branch does not touch that test or those files, and the same suite had 0 failures at the previous revision `ed9165f8`
(14,993 passed, 23 skipped, exit 0).

The 24 skips: 22 are in `docs/testing.md` section 9; one is the `fitzroy-acquisition` ladder witness, which was not staged; one is the new
Windows-only test of a worktree in use, now also listed there.
