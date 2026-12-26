# ISSUE-362: can a personal address still be published by accident? (27 Dec 2026, c1227)

**Answer: not on the ordinary paths once the hooks are installed and the GitHub setting is on; two deliberate or unprotected paths remain.**
Until 27 Dec the check ran only in `preflight` and `merge:ready`, on the current branch, after the commit existed.

## Attempts (synthetic identities, real git, `tests/workflow-preflight.test.ts`)

| Attempt | Before | Now, hooks installed |
|---|---|---|
| `git commit`, `--author`, `GIT_AUTHOR_*` / `GIT_COMMITTER_*`, `-c user.email` | pre-commit refuses | same |
| `git merge` | not checked | pre-merge-commit refuses, before the commit exists |
| `--no-verify`, cherry-pick, rebase, amend (all keep an old author) | gate only, current branch only | pre-push refuses |
| Another branch in the same push; a push by address instead of remote name | not checked | pre-push refuses |
| `Co-Authored-By:` / `Signed-off-by:` | `evidence:check` only | identity check refuses too |
| Annotated tag (tagger), and a tag embedded in a merge commit | not checked | pre-push refuses; the embedded one also in the gate |
| A local `git replace` hiding the real commit | gate refuses | same |
| Hooks not installed, or a branch older than the hooks | silent | `preflight` WARNs; an old branch still runs none |
| New clone on a machine whose machine-wide address is personal | gate only | gate only, until the owner sets the machine-wide address |
| `git push --no-verify` | not checked | **not checked** |
| Merge or edit on github.com | not checked | **outside this repository**: only the account setting; check afterwards with `--range` |

All 162 merges that github.com made on `main` have a no-reply author.

**Correction** to `cycle-20261226/362/REMAINING-EXPOSURE.md`: GitHub's "Block command line pushes that expose my email" is documented to look only at the
author of the **last** commit of a push. It does not replace the pre-push hook.

The hooks are **not installed** in the owner's clone: that changes its shared configuration (owner: `npm run hooks:install`).

## Branches with a refused identity

18 local branches and 3 on origin (`claude/on-414`, `fwab/next-16`, `sonnet/issue-224-s9-unblock`: already public, nothing to repair). Do not push or build on the local
ones. For the five with work that may be reused there is a **local** replacement: same trees, messages, dates and shape, only the address differs
([remake-branch.mjs](remake-branch.mjs), [proof](remade-output.txt)). The originals did not move. Nothing was pushed.

| Original | Replacement | May it be pushed? |
|---|---|---|
| `claude/on-414` | `claude/c1227-remade-on-414` | Yes, after review; 4 of 5 commits are already on `main` |
| `claude/c24-426` | `claude/c1227-remade-c24-426` | **Not as it is:** the code is on `main`; its last commit is evidence that `evidence:check` refuses (1 finding) |
| `claude/enh-season-rounds-player-h2h-20261116` | `claude/c1227-remade-enh-season-rounds-player-h2h` | **Not as it is:** 18 findings in two evidence logs |
| `claude/c24-425` | `claude/c1227-remade-c24-425-local-only` | **Never in this cycle:** holds a migration 121 |
| `claude/c24-426-schema` | `claude/c1227-remade-c24-426-schema-local-only` | **Never in this cycle:** holds a migration 122; also 1 finding |

The other 13 local branches need none: their commits are on `main`, superseded, or belong to closed issues. `claude/c24b-431` and `claude/c24b-432-schema` were not touched.
