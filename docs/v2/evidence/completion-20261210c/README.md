# Completion run c, 10 Dec 2026 (evening): 392 cut-over, 387 close-out, 388 decisions, cleanup, production preparation

Owner instruction (10 Dec 2026), approved items: ISSUE-392 L2 commands then L3/L4; ISSUE-387 19:17 AEDT check and closure;
ISSUE-388 6a-1..6a-6; the `D:\dev\afldb-i379` staged changes; removal of the latest run's two disposable DEV workspaces; D-R1b
planning; the G0b and endpoint requirements; O-1..O-13 grouped into sittings. Production untouched; nothing pushed without the
PR below.

| Item | Result | Record |
|---|---|---|
| ISSUE-392 | **RESOLVED.** L2 (owner `sudo` + arm checks) PASS; L3 first release-route deploy of `4bd63b47` exit 0 (`4bd63b473852-urK2fBnLyCKIe_b1PS5qs`, STATUS PASS, SITE DESIGN CHECK PASS); runbook and evidence moved to `issues/closed/` | `issues/closed/AFLDB-ISSUE-392-evidence/cutover-20261210/README.md` |
| ISSUE-387 | **RESOLVED.** Installer exit 0, `8e3afb35…` installed, deliberate test exit 1, owner receipt, 19:17 AEDT run `rc=0` with no catch-up finding; rig removed | `docs/v2/evidence/completion-20261210c/i387-close.md` |
| ISSUE-388 | 6a answered and executed; admin 21 deactivated by the owner on DEV (08:28:58Z, census confirmed); the owner accepted the 6a-4 review as is; P1b exited | plan section 6a outcome; `issues/open/AFLDB-ISSUE-388-evidence/p1b/EYEBALL-20261210.md` |
| `D:\dev\afldb-i379` | 93 staged changes = the exact reversal of `7c0a2400` ("Merge branch 'main' into claude/issue-392-dev-release-route"): index and working tree were byte-identical to its first parent `016e334e`, an ancestor of `origin/main`. No unique work. Patch kept at `D:\tmp\i379-staged-20261210\staged-reversal.patch` (sha256 `cbd983fc…6376b`, 1,163,502 bytes, with `status-before.txt` and `head.txt`); tracked files restored to `HEAD`, then the worktree detached at `main` `4bd63b47`; untracked `.codex/agents/*.toml` kept | this file |
| DEV workspaces | Removed (owner-approved): `/mnt/ssd/afldb-claude-lint-20261210T072609Z` (1.2G) and `/mnt/ssd/afldb-claude-mready-20261210T074132Z` (2.1G, git bundles of merged history and two checkouts). The lint run's small results kept first in `removed-workspaces/lint-20261210T072609Z/` (REVISION `05171c16`, typecheck log, ESLint summary, npm-ci log). Everything else in run b's §3 list kept (the 392 rehearsal/verify workspaces and the 07:00Z backup workspace are now removable on the owner's word, since 392 is resolved) | this file |
| Production preparation | D-R1b recorded (CAND6 planning); D-R2 form; G0b statement refreshed; O-1..O-13 in one desk reply and four sittings | `OWNER-DECISIONS.md` |

Code change: `tests/deploy-release.test.ts` "AFLDB-ISSUE-388 P1b-F6" (commit `de27494c`), 3/3 PASS on the workstation
(`npx vitest run tests/deploy-release.test.ts -t "P1b-F6"`; the Linux e2e part of the file is unchanged and was not re-run).
