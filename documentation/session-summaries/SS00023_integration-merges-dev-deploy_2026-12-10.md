<!-- DOC | Step session summary for the 10 Dec integration run: merges of PRs 50-55, ISSUE-393 and 391, DEV deploy of 0878299f (2026-12-10) -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# SS00023 — Integration run: PRs #50–#55 merged, ISSUE-393 and 391 resolved, DEV on `0878299f` (2026-12-10)

Orchestrator run `integration-20261210`, launched by the main session under the owner's 10 Dec completion-run
authority ("merge when green"; DEV deployment and acceptance). Returns: `.phaneslight/returns/integration-20261210/`
(gitignored, in `D:\dev\afldb-issue-388`). Evidence: `docs/v2/evidence/integration-20261210/README.md`.

## What happened

- **Launch plan review** (afldb-reviewer): PASS-WITH-MED, no CRIT/HIGH. Dispositions: F-001 merge:ready from each
  branch's own worktree with `main` merged in first (a `main` worktree `D:\dev\afldb-main` was created); F-002 a
  read-only resolver check against `afldb_dev` before the deploy (candidate `classic/db`, serving resolver refused);
  F-003 parameters re-derived and a new host driver (runtime-path stop removed), `-SiteDesignPlayer` passed; F-004 no
  output redirection, #52 held until DEV acceptance; F-005 ISSUE-393 scoped to the resolver, writer encoding left as
  an owner follow-up; F-006 ISSUE-390 confirmed by the static test on the merged #52 head; F-007/F-008 applied in the
  393 change; F-009 #52's summary renumbered SS00022, this one SS00023, index regenerated with `doc-index`.
- **ISSUE-393** (new, MED): diagnosis confirmed from postgres.js 3.4.9 source; resolver decodes like the app
  (`fromStore` exported). DEV host 114/114, tsc 0. PR #54.
- **ISSUE-391**: owner F-101 = A arrived mid-run; README and trackers record it; branch merged with `main`, re-verified
  (cold traced build rc=0, no Google contact; unit suite failures all environmental or pre-existing). PR #55.
- **Merges**: #50 `1e2b30a2`, #51 `1ce8ceea`, #53 `f5fd13b6`, #54 `136cfae0`, #55 `0878299f`, then (after DEV
  acceptance) #52 `4f77b94d`.
- **DEV deploy** of `0878299f` through the pre-392 gate: assess READY, execute exit 0, site-design gate passed on the
  stored double-encoded design, BUILD_ID `j4b8alNTzPzBIgtNwxeeP`, site-design-check PASS (two players), Playwright
  acceptance PASS (389 overflow 6/6; 391 preloads 200 from `/_next/static/media`, no Google host).
- **Records**: 389, 391, 393 resolved; 390 confirmed resolved (merged); 384 and 392 open.

## Findings carried

- **MED (pre-existing, not fixed, out of scope):** `tests/workflow-preflight.test.ts:958-961` asserts the lint
  baseline holds at most 338 errors in 43 files; `tools/dev/lint-baseline.json` grew to 343/48 in `ee16c658`
  (ISSUE-388 P1a), so this unit test fails on `main` (reproduced on `136cfae0`). Owner decides: raise the ceiling in
  the test or record it as an issue.
- **Follow-up (owner):** admin writers still double-encode `site_settings` values (ISSUE-393 entry).

## Deviations

- None from the brief. The DEV workspace `W` (verified backup, rollback tar) is kept for the owner, as on 10 Dec.
