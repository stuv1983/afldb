# Local worktree convention

Owner instruction, 24 December 2026. It applies to development on the owner's workstation.

## Layout

| Location | Role |
|---|---|
| `D:\dev\afldb` | Primary repository: it owns `.git` and the shared `node_modules`. Not a working checkout for now. |
| `D:\dev\afldb-main` | Coordinator, on `main`, always clean. No feature work happens here. |
| `D:\dev\afldb-worktrees\<YYYYMMDD>\<workstream>` | Temporary worktrees, one per independent workstream. |
| `D:\afldb-retained\<topic>-<YYYYMMDD>` | Private bundles and archives. Never committed. |

Do not create new `afldb-*` directories directly under `D:\dev`. `D:\dev\afldbV2` is a junction to the primary
repository: never clean through it.

## Start

```text
git -C D:/dev/afldb-main fetch origin
git -C D:/dev/afldb-main merge --ff-only origin/main
git -C D:/dev/afldb-main worktree add -b <branch> D:/dev/afldb-worktrees/<date>/<workstream> origin/main
```

`npm run worktree:bootstrap` cannot create this layout yet: it refuses a target that is not a sibling of the main
checkout. Use the commands above, or bootstrap a sibling and remove it promptly.

If the lockfiles match, link dependencies instead of installing them:
`cmd /c mklink /J <worktree>\node_modules D:\dev\afldb\node_modules`. Keep a manifest of what each cycle creates.

## Finish

Remove a worktree when its branch is merged, or when its unfinished branch is safe without a checkout.

1. **Check the commits.** `git merge-base --is-ancestor <head> origin/main`. If it is not an ancestor, compare patches with
   `git cherry -v origin/main <branch>`, then bundle the branch and restore the bundle into a disposable repository.
2. **Check the files.** `git status --porcelain -uall --ignored`. Ignored files matter: `git worktree remove` deletes them
   without a warning. Archive unique logs, screenshots and returns, and verify the archive by extracting it. Never archive
   `.env` files or credentials.
3. **Stop on protected content:** untracked `.codex/` files, ISSUE-331 material, recovery evidence.
4. **Detach junctions first**, with `cmd /c rmdir <worktree>\node_modules`. Git on Windows walks through a junction, so
   removing the worktree first could empty the shared target. Check the target afterwards.
5. **Remove without force:** `git worktree remove <path>`, then `git branch -d <branch>` from the coordinator. A refusal is
   a finding to investigate, not a reason for `--force` or `-D`.
6. Run `git worktree prune --dry-run -v` before any prune, and remove the dated directory when it is empty.

`git branch -d` compares with the branch's upstream when it has one. A pushed but unmerged branch is therefore deleted
without a refusal, so do step 1 first.
