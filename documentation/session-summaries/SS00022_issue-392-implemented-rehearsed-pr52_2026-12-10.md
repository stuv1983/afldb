<!-- DOC | Step session summary for ISSUE-392 implementation, DEV-host rehearsal R0 to R4, PR 52 and ISSUE-390 resolution (2026-12-10) -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# SS00022 — ISSUE-392 implemented, DEV-host rehearsal R0–R4 PASS, PR #52; ISSUE-390 resolved (2026-12-10)

Orchestrator run `i392-impl-20261210`. Owner (10 Dec): "Amend the runbook to rev 7 ... Proceed directly to
implementation, using the existing orchestrator launch review." Runbook `issues/open/AFLDB-ISSUE-392.md` rev 7.2.
Returns folder `.phaneslight/returns/i392-impl-20261210/` (01 launch review, 02 closure: CLEAN, one LOW).
Branch `claude/issue-392-dev-release-route` (worktree `D:\dev\afldb-i379`, from `main` `804da834`); PR #52
(https://github.com/stuv1983/afldb/pull/52), mergeable, NOT merged.

## What happened

- Launch review of rev 7 (afldb-reviewer, Fable 5.2 throughout): PASS-WITH-MED, 0 CRIT/HIGH; K-01, K-02 (MED)
  and the LOW/INFO wording applied as rev 7.1 (`8db24500`).
- Implementation `e6071fe1` (ISSUE-392) and `e0a56d47` (ISSUE-390, separate commit). `deploy/release.mjs` unchanged.
- Verification fixes: `11e564f8` (a readiness test leaked `command()`/`systemctl()` mocks into the harness shell, so
  every later e2e case failed setup in the full run; symlinked-TMPDIR case leaked a design server), `2dcb828f`
  (F-001, below). Records and evidence `9cdf5de4`.
- Tests: workstation static test PASS (payload max 22720, headroom 1280; ISSUE-390 behavioural case 127, pre-fix 1);
  DEV host `tests/sync-dev-remote.test.sh` 148/0 at `2dcb828f`; `tests/deploy-release.test.ts` 80/80.
- Rehearsal (runbook §7.2) at `e0a56d47`: R0 PASS, R1 52 PASS, R2 0 PASS (first attempt), R3a 53 PASS, R3b 55 PASS
  (documented fallback: `DATABASE_URL` cannot read the ledger), R4 PASS; live DEV unchanged throughout. R3b rerun at
  `2dcb828f` PASS with the F-001 step printed. Evidence `issues/open/AFLDB-ISSUE-392-evidence/rehearsal-route-20261210/`.
- `npm run merge:ready -- --issue 392`: BLOCKED only on environment items (untracked `.codex/`, not ours; no worktree on
  `refs/heads/main`); lint ratchet PASS, migration parity PASS, base relationship PASS.

## Findings carried

| ID | Grade | Where | State |
|---|---|---|---|
| F-001 | MED | `deploy/sync-dev-release.sh` `afldb_rr_print_55` | Fixed `2dcb828f`, runbook rev 7.2; e2e asserts |
| H-1 | LOW | `tests/sync-dev-remote.test.sh` `test_diagnostics_are_bounded` | Fixed `11e564f8` (pre-existing leak) |

## Deviations

- R3b ended 55 (the runbook's G-06 fallback), not 54: no non-owner role reads the ledger on DEV.
- The R3b-only rerun's script exited 1 because its `pgrep` matched the orchestrator's own monitoring command; all
  steps PASS and no rehearsal process remained (checked separately).

## Remaining (owner)

Merge PR #52; then runbook §6 L0–L3 in one sitting (L2 owner `sudo`), L4 records and closure. Until L1, deploy DEV
with the pre-392 script. Workspaces kept: `/mnt/ssd/afldb-i392-rehearsal-20261210T052842Z`,
`/mnt/ssd/afldb-i392-rehearsal-20261210T055722Z`, `/mnt/ssd/afldb-claude-i392-iter-20261210T050724Z`,
`/mnt/ssd/afldb-claude-i392-verify-*` (three).
