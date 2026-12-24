# Local worktree convention

Owner instruction, 24 December 2026. It applies to development on the owner's workstation.

## Layout

| Location | Role |
|---|---|
| `D:\dev\afldb` | Primary repository: it owns `.git`. Not a working checkout for now. |
| `D:\dev\afldb-main` | Coordinator, on `main`, always clean. No feature work happens here. |
| `D:\dev\afldb-worktrees\<cycle>\<workstream>` | Temporary worktrees, one per independent workstream. `<cycle>` is `YYYYMMDD`, with a letter for a later cycle on the same day (`20261224b`). |
| `D:\dev\afldb-worktrees\<cycle>\_deps` | Optional dependency install shared by that cycle's worktrees. |
| `D:\afldb-retained\<topic>-<YYYYMMDD>` | Private bundles and archives. Never committed. |

Do not create new `afldb-*` directories directly under `D:\dev`. `D:\dev\afldbV2` is a junction to the primary
repository: never clean through it.

## Start

Run from the coordinator:

```text
cd D:\dev\afldb-main
git fetch origin
git merge --ff-only origin/main
npm run worktree:bootstrap -- --cycle <cycle> --workstream <name> --branch claude/<cycle>-<name> --link-deps D:\dev\afldb-worktrees\<cycle>\_deps
```

The command runs from whichever checkout is on `main`. It finds the primary repository through the common Git directory and
builds the path beside it. It requires clean `main` equal to the fetched `origin/main`, and it refuses:

- any path other than `afldb-worktrees\<cycle>\<workstream>` or a sibling of the primary repository;
- an existing target, even an empty directory or a dangling link, and a cycle directory that is itself a link;
- a branch that exists locally, on `origin`, or with only different letter case.

The branch name is used exactly as given. If a step fails, the command undoes only what it created, without force, and
says whether the recovery was complete. If the process is killed, nothing is undone: check `git worktree list` and
`git branch -vv`, and use `--remove` below. `--issue NNN` without `--workstream` still creates the older sibling
`afldb-issue-NNN`; do not use it for new work on this workstation. `npm run worktree:bootstrap -- --help` lists every option.

### Dependencies

`--link-deps DIR` links `node_modules` to `DIR\node_modules` only if that install matches `main`'s `package-lock.json`. It
compares the lockfile with `node_modules\.package-lock.json`, which records what npm really installed, and requires this
platform's native packages. Comparing two
`package-lock.json` files does not prove what is installed.

On 24 December 2026 `D:\dev\afldb\node_modules` did **not** match `main`: `@axe-core/playwright` was missing. The links in
`afldb-main`, `afldb-i379`, `afldb-issue-388` and `afldb-issue-350` point there. Do not run `npm ci` in the primary repository to
fix it while they do.

To make an install for a cycle, copy `package.json` and `package-lock.json` from `main` into `<cycle>\_deps` and run `npm ci`
there. Never run npm in a worktree whose `node_modules` is a link: it would change the shared install.

## Finish

Remove a worktree when its branch is merged, or when its unfinished branch is safe without a checkout.

1. **Check the commits.** `git merge-base --is-ancestor <head> origin/main`. If it is not an ancestor, compare patches with
   `git cherry -v origin/main <branch>`, then bundle the branch and restore the bundle into a disposable repository.
2. **Check the files.** `git status --porcelain --ignored`. Ignored files matter: `git worktree remove` deletes them
   without a warning. Archive unique logs, screenshots and returns, and verify the archive by extracting it. Never archive
   `.env` files or credentials.
3. **Stop on protected content:** untracked `.codex/` files, ISSUE-331 material, recovery evidence.
4. **Remove:** from the coordinator, `npm run worktree:bootstrap -- --remove <path>`. It refuses while any uncommitted,
   untracked or ignored file remains, including edits hidden by `skip-worktree` or `assume-unchanged`. It also refuses during an
   unfinished rebase, merge or similar, and, on Windows, while a process has the directory open (close terminals and editors
   first). Otherwise it detaches the `node_modules` link, removes the worktree without force, deletes the branch only when
   `origin/main` contains it, and removes the cycle directory when it is empty. A refusal is a finding to investigate, not a
   reason for `--force` or `-D`.
   On Windows the in-use check renames the worktree for an instant. If the process is killed at that moment, or the rename back
   fails, the directory is left as `<worktree>.in-use-check-<pid>`. Rename it back to `<worktree>` by hand first; then nothing is lost, and
   `--remove` can run again. Until then Git sees the worktree as missing: do not run `git worktree prune`, which would drop its
   registration.
5. Remove `<cycle>\_deps` last, when no link points to it. Run `git worktree prune --dry-run -v` before any prune.

By hand, detach the link first, with `cmd /c rmdir <worktree>\node_modules`. With the link in place, Git 2.56 for Windows
unregistered a test worktree and exited 0, but left the directory and the link behind. It did not delete the link's target.
Do not rely on that for other Git versions or tools.

`git branch -d` compares with the branch's upstream when it has one. A pushed but unmerged branch is therefore deleted
without a refusal, so do step 1 first.
