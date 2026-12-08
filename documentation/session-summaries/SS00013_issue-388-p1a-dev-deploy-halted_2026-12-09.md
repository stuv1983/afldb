<!-- DOC | Step session summary for the ISSUE-388 P1a DEV deploy run, halted after checkout -->
<!-- DOC-SCOPE: PhanesLight working memory; AFLDB issues.md / IssuesIndex.md remain authoritative -->

# SS00013 — AFLDB-ISSUE-388 P1a DEV deploy: halted once, resumed, P1a complete (2026-12-09)

Orchestrator run `issue388-p1a-dev-deploy-20261209` (T2, deploy). Returns: `.phaneslight/returns/issue388-p1a-dev-deploy-20261209/`
(01 reviewer plan review, 02 closure). Model substitutions: none. Plan `documentation/plans/PLAN-issue388-p1a-dev-deploy.md`.

## Done (verify on disk / on the DEV host)
- Plan review PASS-WITH-MED (no CRIT/HIGH); F-001 (rollback must use the pre-388 `sync-dev.ps1` and handle
  `site-design.build.json`) and F-002 (5.5 evidence env) folded in; LOWs dispositioned in plan 6a.
- Diff `0fed73d1..63cfda76`: no migration, no lockfile, no unrelated runtime change.
- DEV branch `dev-issue-388-p1a` (at the pin, upstream `origin/claude/issue-388-p1a`). Workspace
  `/mnt/ssd/afldb/workspaces/i388-p1a-dev-deploy-20261208T231634Z`: backup BACKUP-VERIFIED (cluster 55901 stopped), artifact
  `dev-app-7XGnYaTxKFx_34CKcRX_A.tar` `e9bc3a5b…`. Read-only pre-check: design gate `classic unchanged`.
- Gate assess READY (record `…-assess-1945309.txt`). Execute: gate READY, `git switch`, then died (workstation
  PowerShell 5.1 `*>` redirection + `$ErrorActionPreference='Stop'` turned Git's stderr line into a terminating error at
  `deploy/sync-dev.ps1:557`; SSH closing as a result is inferred, closure F-001). No install/migrate/build/restart. DEV serves the old build, healthy.
- Records: p1a `ADDENDUM-20261209-dev-deploy.md`, plan section 4 row, `issues.md` entry and Open Issues row, `IssuesIndex.md`.

## Resumed (owner: "Resume the deploy without output redirection")
- Pre-state confirmed; assess READY (`…-assess-1960026.txt`); execute exit 0 from the PowerShell tool with no redirection
  (`…-execute-1963395.txt`): BUILD_ID `LPCOx097BYPjR0eN-kt7c`, respawn 92847 → 1976309, in-script site-design-check PASS.
- Checks: separate `site-design-check` (alan-ruthven-174) PASS on 4 workers; 5.5 on the DEV cluster via localhost: preview
  8/8 and sign-out 1/1, Secure `__prerender_bypass` stored, 0 aborted; ordinary sessions Classic, normalised HTML equal to
  the P1a candidate; stored design absent before/after; captures 44/48 computed-style equal (4 = R5 home 390 height).
- Temp admin id 21: reset, 3 localhost sign-ins, revoked, 16 sessions / 0 active, secrets deleted. `nl_search_log` 0 rows.
- **P1a COMPLETE.** Records: addendum (with hashes), plan section 4 row, `issues.md`, `IssuesIndex.md`, CHANGELOG heading.

## Deferred / open
- MED F-DEV-1 (`deploy/sync-dev.ps1:156,557`): PowerShell-level output capture can kill an execute mid-way; pre-existing on
  `main`; owner decides whether to track it. Deferred: out of this task's scope (no code change was authorised).
- Resumption point: none for P1a. Next: owner review, separate merge approval for PR #41, then P1b.
