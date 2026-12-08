# AFLDB-ISSUE-388 P1a addendum: DEV deploy through `sync-dev.ps1` ("route (a)"), 9 December 2026 — HALTED

Outside the frozen P1a `SHA256SUMS`, which is unchanged. Owner approval (9 Dec 2026): deploy the reviewed P1a revision to
DEV through the normal gate, then run the three pending P1a checks. Plan:
`documentation/plans/PLAN-issue388-p1a-dev-deploy.md` (plan review PASS-WITH-MED, no CRIT/HIGH; dispositions there, 6a).

**Outcome: the execute phase stopped after `git switch` and before `npm ci`, by a workstation transport fault, not a gate
refusal. DEV still serves the old build (`7XGnYaTxKFx_34CKcRX_A`, healthy); the live checkout is on `dev-issue-388-p1a` at
the pin. Per the stop rule, nothing was re-run or rolled back. None of the three P1a checks ran. P1a is not complete.**

## Identity and diff (9 Dec 10:07 AEDT, read only)

- Pin `63cfda7666d26cbec8adf1b4a0ab14aa75660747` = `origin/claude/issue-388-p1a` (draft PR #41); worktree clean.
- DEV before: `streamanator`, `/home/arm/projects/afldb` on `dev-v2-main` (upstream `origin/main`) at `0fed73d1`, BUILD_ID
  `7XGnYaTxKFx_34CKcRX_A`, MainPID 92847, ledger 119, 11 known operational untracked files.
- `git diff 0fed73d1 63cfda76`: 291 files; `0fed73d1` is an ancestor; no file under `src/db/migrations/`, no
  `package-lock.json`, no `deploy/server-cluster.mjs`. Non-388, non-record changes (main PRs #30-#40):
  `deploy/afldb-settle-check.sh` (new; DEV cron runs `/home/arm/afldb-ops/afldb-settle-check.sh`, no unit references the
  checkout copy), `docs/data-dictionary.md`, `tests/afl-api-ingestion-safety.test.ts`: none runtime-affecting.
  `package.json` changes only the `build` script. Verdict: proceed. The gate's assess agreed (291 files outside
  migrations; migration set equal to `origin/main`).

## Preparation

| Item | Result |
|---|---|
| DEV branch | `dev-issue-388-p1a` created ref-only after `git fetch origin` (`origin/claude/issue-388-p1a` moved `3ea49ae5..63cfda76`): at `63cfda76`, upstream `origin/claude/issue-388-p1a`; HEAD stayed `dev-v2-main` |
| Workspace | `/mnt/ssd/afldb/workspaces/i388-p1a-dev-deploy-20261208T231634Z` (2.2 GB): `co` = `git archive` of the pin (tar sha256 `a313ef9d…fdb0a3`), `node_modules` → live checkout's (`@playwright/test` 1.62.1), 0600 read-only `.env` copy; kit hashes listed by the driver (normaliser `b5924743…a66a` = the frozen one) |
| Backup | `backup-20261208T231659Z`: read-only `pg_dump` of `afldb_dev` as `afldb_backup` (exit 0, 12 s), `afldb_dev-20261208T231659Z.dump` sha256 `790d2681fac567b668e46495ea95e00e371986303f4df8f2376067e89cda3d92`; live counts read 2026-12-09 10:17:11 AEDT (`live-counts.json` `67652d35…`), ledger 119 `119_draftguru_gate_app_read.sql`; `SHA256SUMS` sha256 `5a12fabc…0ae0be` |
| Backup verify | NEW isolated cluster `W/pg` on 127.0.0.1:55901 (init, start, roles), database `afldb_v2_devbk20261208231659_test`: `pg_restore exit=0 … stderrLines=0`, 18/18 table counts and the ledger equal, migrate "Nothing to apply" (119/119), privileges rc 0, **BACKUP-VERIFIED**. Cluster stopped (0 listeners). Harness fault first: `isolated-pg run` refuses a checkout holding `.env` ("tools would read DSNs from it"); the empty database was dropped with the tool's own `drop-db`, `co/.env` set aside for the verify and restored (0600) |
| Rollback artifact | `dev-app-7XGnYaTxKFx_34CKcRX_A.tar` sha256 `e9bc3a5b243327ef094ff9eeb3eb36c3621f9aefa205f7242f8c7775fd12f972` (`SHA256SUMS-app`), 18,081 entries, 832,645,120 bytes, 0 `.env` members, archived BUILD_ID = serving |
| Writer timers (23:16:59Z) | `afldb-settle-afl-api` last 9 Dec 05:09:51, next 10 Dec 05:12:48; `-afltables`, `email-intake`: no start; `afldb-settle-afl-api-brownlow` (5-min poll, not in the gate's list) INFO |
| Pre-gate dry check (read only, from `co`) | resolver `--check` `{"design":"classic","source":"db"}`; pinned `AFLDB_SITE_DESIGN=classic` `--check` `{"design":"classic","source":"env"}`; `site-design-gate` vs `127.0.0.1:3100`: `classic unchanged` ("DEV serves classic; the build bakes classic (db)") |
| Stored design (read only, 23:19:50Z) | `site.frontend_design` row absent (classic by default; F-005) |
| Approval window | 2026-12-09T10:15:00+11:00 to 2026-12-09T13:15:00+11:00 |

## Gate runs

Arguments (from `D:\dev\afldb-issue-388`): `-RemoteRef dev-issue-388-p1a -ExpectedBranch dev-issue-388-p1a -ExpectedUpstream
origin/claude/issue-388-p1a -ExpectedRevision 63cfda7666d26cbec8adf1b4a0ab14aa75660747 -ExpectedLedgerBefore 119
-ExpectedLedgerAfter 119 -BackupDir <W>/backup-20261208T231659Z -ArtifactArchive <W>/dev-app-7XGnYaTxKFx_34CKcRX_A.tar
-ApprovalWindowStart 2026-12-09T10:15:00+11:00 -ApprovalWindowEnd 2026-12-09T13:15:00+11:00 -SiteDesignPlayer
david-mcmahon-3538` (defaults otherwise; no `-AcceptSiteDesign`, no `-AllowDirtyServer`).

| Phase | Result | Record (`/mnt/ssd/afldb/records/deploy-preflight/`) |
|---|---|---|
| assess | exit 0, **READY**, every check PASS (tree allowlist 11/11, branch and upstream, 0 behind, migrations 119 = `origin/main`, config, disk 77 GiB, memory, runtime, timers, window, acceptance 200, database identity, ledger 119→119, backup, artifact) | `20261208T231821Z-streamanator-0fed73d17e12-assess-1945309.txt` sha256 `8f5edc03…bb29a` |
| execute | gate READY again (`RESULT exit=0 utc=2026-12-08T23:18:50Z`), then `git switch` to `dev-issue-388-p1a` (reflog 10:18:49 AEDT); **the run ended there**: no `npm ci`, migrate, build or restart | `20261208T231841Z-streamanator-0fed73d17e12-execute-1948729.txt` sha256 `de57e64f…2f429` (29 lines, the gate section) |

**Cause (workstation side):** the run was invoked from Windows PowerShell 5.1 with all streams redirected (`*>` to a log
file). `deploy/sync-dev.ps1:156` sets `$ErrorActionPreference = 'Stop'`; with PowerShell redirecting it, the first stderr
line of `ssh` (Git's `Switched to branch 'dev-issue-388-p1a'`) became a terminating `NativeCommandError` at
`deploy/sync-dev.ps1:557`. PowerShell wrote that error to the session's error output, not to the `*>` log (which simply ends
at `[deploy] >>> switch to the target branch if needed`). It read, verbatim: `ssh : Switched to branch 'dev-issue-388-p1a'` /
`At D:\dev\afldb-issue-388\deploy\sync-dev.ps1:557 char:3` / `+ ssh $SshTarget $transportCommand` / `CategoryInfo :
NotSpecified: (Switched to branch 'dev-issue-388-p1a':String) [], RemoteException` / `FullyQualifiedErrorId :
NativeCommandError`, and the run exited 1. The script stopped there. **Inferred from that error, the log ending and the host
state:** the SSH session closed and the remote script died after the switch. The first run without redirection confirms
or refutes this. The assess run printed nothing on stderr, so it was unaffected. **Finding F-DEV-1 (MED, tooling, pre-existing on `main`):** any
operator who captures `sync-dev.ps1` output with PowerShell redirection can kill an execute run mid-way. Not fixed (out of
scope); the owner decides whether to track it.

**State after the halt (23:19Z, bounded diagnostics, read only):** live checkout `dev-issue-388-p1a` at `63cfda76`,
porcelain 11 lines (the same operational files), no `site-design.build.json`; `node_modules` untouched (8 Dec 09:19,
`.package-lock.json` 8 Dec 08:52; the lockfile is unchanged by the diff); `.next/standalone` and BUILD_ID
`7XGnYaTxKFx_34CKcRX_A` untouched (8 Dec 08:54); `afldb.service` active, MainPID 92847 unchanged, `/api/health`
`{"status":"ok","database":"ok"}`; no deploy process left. The database is unchanged (no migration ran).

## Not run (stop rule: "execute fails after the checkout moved: STOP, report, no rollback without the owner")

The three pending P1a checks (real gate result, `site-design-check --expect classic` on 4 DEV workers, 5.5 on the DEV
cluster through localhost), the capture set, the temporary admin reset (id 21 untouched; no sign-in; no session issued),
and the search-log count (the only pages this run fetched were `/api/health`, the precheck's `/` and the gate's own
requests; none renders `/search`). P1a stays PENDING on these.

## Owner options

1. **Resume (recommended):** approve re-running the identical execute command, assess first, invoked WITHOUT PowerShell
   redirection (plain console output, or `powershell.exe -File` with the redirection done by the outer shell). The current
   state satisfies the gate: target branch at the pin (fast-forward check passes), serving BUILD_ID = the artifact,
   backup read 23:17:11Z (valid 12 h), window open until 13:15 AEDT (a later run needs a new window).
2. **Roll back:** with the pre-388 `deploy/sync-dev.ps1` from the main worktree (`ecebec07`): `-RemoteRef dev-v2-main
   -ExpectedBranch dev-v2-main -ExpectedUpstream origin/main -ExpectedRevision 0fed73d17e1283675751c162d1f31ee872113543
   -ExpectedLedgerBefore 119 -ExpectedLedgerAfter 119`, a fresh verified backup, an artifact of the serving build, a new
   window, assess first. No `site-design.build.json` exists yet, so plan F-001(b) does not apply in the current state.

## Kept

Workspace above (backup, artifact, kit, `co`), the DEV branch `dev-issue-388-p1a`, the isolated cluster's data dir (stopped),
the temporary admin id 21. Nothing deleted. Tools: `tools/dev-deploy-host.sh`, `tools/dev-html.cjs`, `tools/dev-db-read.cjs`
(the last two not yet run except the `design` read).
