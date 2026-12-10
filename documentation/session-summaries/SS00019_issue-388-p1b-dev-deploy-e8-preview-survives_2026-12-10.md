<!-- DOC | Step session summary for ISSUE-388 P1b DEV deploy through the gate, E6 PASS and E8 preview surviving the in-place redeploy (2026-12-10) -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# SS00019 — ISSUE-388 P1b: DEV deploy of PR #45 through the gate; E6 PASS; E8 preview survives (2026-12-10)

Orchestrator run `issue388-p1b-dev-deploy-20261209`, resumed 10 Dec 2026 after the owner chose option 1 on launch
review F-001. Contract: `documentation/plans/PLAN-issue388-p1b-dev-deploy.md` (section 7b overrides 3-5 and 8).
Record: `issues/open/AFLDB-ISSUE-388-evidence/p1b/ADDENDUM-20261210-dev-deploy.md`. Returns folder:
`.phaneslight/returns/issue388-p1b-dev-deploy-20261209/` (01 launch review, 02 amendment review).

## What happened

- Amendment review (afldb-reviewer): PASS-WITH-MED. A-001..A-011 applied before any DEV change (workspace guard
  date, observation-only E8 replay, `keys` and `archive-check` phases, `failstate` static/archive lines, production
  citation corrected, plan section 8, R-388-18 row); A-012 clauses added to issue plan 3.5. MED handled here; none
  escalated.
- S1-S10 on DEV: branch, workspace, verified backup, rollback archive (checked against the live `33b05485` build
  before the build), assess READY, execute exit 0. DEV serves `82572c61`, BUILD_ID `zwje8pHoft6oiSNPo04k6`,
  MainPID 3436253 → 3588288, ledger 119 → 119, Classic.
- C1-C4 PASS; E6 PASS (8/8, sign-out 1/1); stored design unchanged.
- E8 (observation): preview key hash `f056146e57c4` before and after; the old-build jar kept Draft Mode on the new
  build (banner `active`, Stats Desk, uncached, workers 1-4). New finding P1b-F6 (MED, open follow-up).
- C5: id 21 sessions revoked (73, 0 active), audit rows kept, 0 search-log rows, secrets shredded, no stray listeners.

## Findings carried

| ID | Grade | Where | State |
|---|---|---|---|
| P1b-F6 | MED | issue plan 3.5; `next/dist/build/preview-key-utils.js:50-88` | Open follow-up: production key reuse not decided (`deploy/release.mjs:1432-1437, 1485-1525`) |
| E8-INFO | INFO | `p1b/results/dev-e8-replay.json` | Draft responses carry `x-nextjs-cache: HIT` with `private, no-store`; no work |

## Deviations

- None from the amended plan. The P1b driver's `pw` phase set no capture routes; C4 passed the plan's routes as
  `AFLDB_E2E_CAPTURE_ROUTES` from two route files written into `W/kit` (Classic: `/`, `/about`, `/admin/login`,
  `/beta`; preview: `/`, `/about`).
- Model ladder: no substitution.

## Resumption point

Nothing outstanding in this run. Owner: review and merge of PR #45, ISSUE-391 for Classic's three calls, the P1b-F6
production follow-up, the owner eyeball, deletion of `W` (2.2 GB) on the host.
