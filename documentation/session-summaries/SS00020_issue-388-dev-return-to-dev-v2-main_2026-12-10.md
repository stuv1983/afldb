<!-- DOC | Step session summary for ISSUE-388 DEV return to dev-v2-main at f9fe2837 through the gate (2026-12-10) -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# SS00020 — ISSUE-388: DEV back on `dev-v2-main` at `f9fe2837` through the gate (2026-12-10)

Orchestrator run `issue388-dev-return-main-20261210`. Owner: "Move DEV back to dev-v2-main through the gate" (DEV only).
Plan `documentation/plans/PLAN-issue388-dev-return-main-20261210.md`. Record
`issues/open/AFLDB-ISSUE-388-evidence/p1b/ADDENDUM-20261210-dev-return-main.md`. Returns folder
`.phaneslight/returns/issue388-dev-return-main-20261210/` (01 launch plan review).

## What happened

- Worktree `D:\dev\afldb-issue-388` switched to the new local branch `claude/issue-388-records-20261210` (`--no-track`,
  from `origin/main` `f9fe2837`); `sync-dev.ps1` ran from it.
- Launch plan review (afldb-reviewer): PASS-WITH-MED. F-001 (MED, the driver's 8x header loop aborted under
  `pipefail` when a request failed) fixed before any DEV change; F-003 and F-006 applied; the rest dispositioned in the
  plan, section 7. MED handled here; nothing escalated.
- DEV: fetch, workspace, verified backup (isolated cluster stopped), rollback archive of `zwje8pHoft6oiSNPo04k6`
  checked (842,311,680 bytes, sha256 `06c3f991…78cc`), timers clear, window 11:07-14:07 AEDT, assess READY, execute
  exit 0. DEV serves `f9fe2837` on `dev-v2-main`, BUILD_ID `pyExLe7aJwhDWwXhTn2e4`, MainPID 3588288 → 3712524, ledger
  119 → 119, Classic.
- C1-C3 PASS: 8x build header on workers 1-4, health ok, static chunk 200, porcelain 11, separate `site-design-check`
  (alan-ruthven-174) PASS, only `afldb` listening.

## Findings carried

| ID | Grade | Where | State |
|---|---|---|---|
| F-001 | MED | `p1b/tools/dev-return-host.sh` 8x loop (same pattern in `dev-deploy-host.sh:154`) | Fixed in the new driver; the P1b driver is historical and was not changed |

## Deviations

- None from the reviewed plan. F-002 did not materialise (`origin/claude/issue-388-p1b` still exists on GitHub).

## Open / next

Owner: ISSUE-391 (Classic's three font calls), P1b-F6 production follow-up, cleanup of `dev-issue-388-p1b`, the two
ISSUE-388 DEV workspaces, merged P1b branches and temporary admin id 21. Records commit local only, not pushed.
