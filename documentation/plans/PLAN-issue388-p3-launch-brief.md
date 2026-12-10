<!-- DOC | Launch brief for the AFLDB-ISSUE-388 phase P3 orchestrator run and its review -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->
# AFLDB-ISSUE-388 P3 launch brief (DRAFT, 11 Dec 2026)

This is the brief the main session gives `afldb-orchestrator` when the owner starts P3. **It is not approved and nothing
here runs before the owner says so.**

## Before launch (main session)

1. P2 has exited: the owner has accepted the P2 contact sheets (`issues/open/AFLDB-ISSUE-388-evidence/p2/EYEBALL-20261211.md`),
   and P2's records PR has merged into `main`.
2. Create a clean worktree from `origin/main` with `npm run worktree:bootstrap -- --issue 388 --branch claude/issue-388-p3`,
   then run `npm run preflight -- --mode implementation --issue 388`.
3. Owner decisions needed at launch:
   - **Command authorisation** (CLAUDE.md section 9) for this run: workstation build, test and Git commands; DEV-host loopback
     builds in disposable workspaces; read-only `afldb_dev` queries; tagged test search rows.
   - **Temporary admin for E8 (S4b):** admin 21 is deactivated by the owner after P2. Choose whether to reactivate it for
     P3's 5.4/5.5 run or to skip E8 at the loopback stage.
   - **Push, PR, merge and the DEV window** at the end, or a stop before them.

## Brief for the orchestrator (to paste)

- Plan: `documentation/plans/PLAN-issue388-p3-execution.md` (DRAFT). **First act: the launch review by `afldb-reviewer`**,
  and no P3 change before it passes. CRIT or HIGH goes to the owner.
- Contract: issue plan `issues/open/AFLDB-ISSUE-388.md` section 4 row P3, sections 3.4-3.10 and 5.1-5.8, and V-3
  (`p1b/EYEBALL-20261210.md`). P2 rulings I-1 to I-16 and P2 plan section 12 apply.
- Lessons from P2 to apply from the start:
  - Selectors need a descendant space after the wrapper (P2-F5).
  - Scroll regions need `position: relative` (P2-F6).
  - Dismiss the `/search` suggestions in journeys (P2-F7).
  - Measure placeholder fit (P2-F8).
  - Table notes go in a `figcaption` outside the scroll region (P2-F10).
  - Size FR desktop tables to fit at 1440 (P2-F11).
  - Capture with the consent banner declined (P2 EYEBALL).
  - Run the kit fixes (`run.sh` shred, fresh-workspace check).
  - Copy before you sort; the designs keep Classic's row order (P2PR-02).
  - Glyph captions say `n/r`, never a dash (P2PR-01).
- Standing rules:
  - DEV host: `ssh -o BatchMode=yes -i ~/.ssh/afldb_dev arm@10.0.40.100`, Node from nvm v22.23.2.
  - Never `lxc` or `wsl`.
  - Never touch ports 3100 and 8090 or the live checkout outside a gated deploy.
  - Never print or inline a secret, DSN or token.
  - Never create an admin account, never script under the owner's account, never deactivate an admin by SQL.
  - Production is out of scope.
  - Hand off near the context ceiling at a safe checkpoint, with a resume point in issue plan 7h.
- Returns: `.phaneslight/returns/issue388-p3-<date>/`, one file per return, verbatim, before the next dispatch.
