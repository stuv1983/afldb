<!-- DOC | Plan to move DEV back to dev-v2-main at f9fe2837 through the sync-dev gate -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# PLAN: AFLDB-ISSUE-388, move DEV back to `dev-v2-main` at `f9fe2837` through the gate (10 Dec 2026)

Orchestrator run `issue388-dev-return-main-20261210`. Owner instruction (10 Dec 2026, verbatim): "Move DEV back to
dev-v2-main through the gate". DEV only. Precedents followed, not re-derived: the 9 Dec return to `dev-v2-main` at
`33b05485` (`issues.md`, ISSUE-388 ledger, "DEV back on `dev-v2-main`") and the 10 Dec P1b deploy
(`documentation/plans/PLAN-issue388-p1b-dev-deploy.md` incl. 7a/7b, addendum
`issues/open/AFLDB-ISSUE-388-evidence/p1b/ADDENDUM-20261210-dev-deploy.md`).

## 1. Identity (read only, 2026-12-10T00:02Z)

| Item | Value |
|---|---|
| Pin | `origin/main` = `f9fe28374208924283008b5eed6315b16af9cb55` (merge of PR #45; parents `f76904ad` + `b148005f`; tree `8bef8828` = `b148005f`'s tree) |
| Diff `82572c61..f9fe2837` | records only: `issues.md`, `IssuesIndex.md`, `issues/open/AFLDB-ISSUE-388*`, `documentation/`; **no** `src/`, `deploy/`, `tools/`, migration, `package.json`, lock, `next.config.ts` or `.gitignore` change (workstation `git diff --name-only`). `33b05485..f9fe2837` has no `deploy/`, migration, package or `.gitignore` change either, so `sync-dev.ps1` / `sync-dev-remote.sh` are the versions DEV ran on 9 and 10 Dec |
| DEV live checkout | `/home/arm/projects/afldb` on `dev-issue-388-p1b` (upstream `origin/claude/issue-388-p1b`) at `82572c61`; `dev-v2-main` (upstream `origin/main`) at `33b05485`, an ancestor of the pin (fast-forward); DEV's `origin/main` ref still `f76904ad` (not fetched since 10 Dec S1) |
| Serving build | BUILD_ID `zwje8pHoft6oiSNPo04k6` (top = standalone), `site-design.build.json` classic/env; `afldb` active, MainPID 3588288 since 10 Dec 09:24:06 AEDT; `/api/health` ok |
| Ledger | 119; expected 119 after (no migration in the diff) |
| Porcelain | 11 (the known `.env.bak-*` and `settle-*.json` files) |
| Timers | `afldb-settle-afl-api` last 10 Dec 05:04 AEDT, next 11 Dec 05:11 AEDT; brownlow 5-minute poll (INFO, F-004 of P1a); no afldb-* service active |
| Disk | `/mnt/ssd` 424 GB free |
| Old workspace | `/mnt/ssd/afldb/workspaces/i388-p1b-dev-deploy-20261209T221654Z` (2.2 GB) untouched; its backup is older than the gate's 12 h limit, so a fresh one is taken |

## 2. Steps (DEV host via `ssh -o BatchMode=yes -i ~/.ssh/afldb_dev arm@10.0.40.100`; driver
`issues/open/AFLDB-ISSUE-388-evidence/p1b/tools/dev-return-host.sh`, LF, `scp`'d into `W/kit`, one phase per call)

R0. Workstation: worktree `D:\dev\afldb-issue-388` switched to the NEW local branch `claude/issue-388-records-20261210`
(`--no-track`) at `f9fe2837`, so `deploy/sync-dev.ps1` run from it is main's. Done before this plan was written.

R1. **Workspace** `W=/mnt/ssd/afldb/workspaces/i388-dev-return-main-<UTC>` (new, 0700; refuse existing) with `W/kit`
holding the driver.

R2. **Fetch** (`fetch` phase): `git fetch origin` in the live checkout (no prune; working tree, HEAD and local branches
unchanged); refuse unless `origin/main` = pin; print ancestry; **STOP** unless the count of runtime paths changed
`82572c61..pin` on DEV is 0 and the pin is a fast-forward of `dev-v2-main` (review F-006).

R3. **Workspace checkout** (`ws`): `W/co` = `git archive` of the pin, `node_modules` symlinked to the live one, the
ISSUE-336 backup kit copied into `W/kit`. No `.env` copy (nothing in this run needs one; the dump reads the live `.env`).

R4. **Verified backup**: `dump` (one read-only `pg_dump` as `afldb_backup`, live counts and ledger in a READ ONLY
transaction, `SHA256SUMS`); `pg-up <port>` on a free loopback port in `W/pg` (`ss` checked), `verify <port>` (restore exit
0 / 0 stderr lines, counts and ledger 119 equal, migrate nothing to apply, privileges rc 0 → BACKUP-VERIFIED), `pg-down
<port>` (0 listeners). A failure between `pg-up` and `pg-down` runs `pg-down` first, then STOP.

R5. **Rollback archive** (`artifact`, live checkout read only): refuse unless the serving build is
`zwje8pHoft6oiSNPo04k6` and no `.env`-like member exists; `tar -cf W/dev-app-zwje8pHoft6oiSNPo04k6.tar .next/BUILD_ID
.next/standalone`; `SHA256SUMS-app`. Then **`archive-check`** (the brief's pre-execute check): tar exists, `sha256sum -c`
OK, archived top and standalone BUILD_ID = both live files = `zwje8pHoft6oiSNPo04k6`, live checkout `dev-issue-388-p1b` at
`82572c61`. Record path, size, sha256. Any mismatch → STOP before the gate.

R6. **Writer timers** (`timers`, read only): no `afldb-*` service active; afl-api, afltables and email-intake last starts
precede the backup read; brownlow poll INFO.

R7. **Approval window**: start = now after R6 (a few minutes in the past), end = start + 3 h, `+11:00`.

R8. **Assess** from `D:\dev\afldb-issue-388`, PowerShell tool, **plain console output: no `*>`, `2>&1`, `Tee-Object`,
`Out-File`, `Start-Transcript`** (ISSUE-390):
`.\deploy\sync-dev.ps1 -Phase assess -RemoteRef dev-v2-main -ExpectedBranch dev-v2-main -ExpectedUpstream origin/main
-ExpectedRevision f9fe28374208924283008b5eed6315b16af9cb55 -ExpectedLedgerBefore 119 -ExpectedLedgerAfter 119
-BackupDir <W>/backup-<UTC> -ArtifactArchive <W>/dev-app-zwje8pHoft6oiSNPo04k6.tar -ApprovalWindowStart <…>
-ApprovalWindowEnd <…> -SiteDesignPlayer david-mcmahon-3538`; defaults otherwise (`-RestartMethod auto`, prune on
execute); never `-AcceptSiteDesign` / `-AllowDirtyServer`. Exit 0 READY only → R9; anything else: record, STOP.

R9. **Execute**: the identical command without `-Phase assess` (background PowerShell task, plain output). Expected:
`git fetch --prune`, switch to `dev-v2-main`, fast-forward `33b05485` → pin, `npm ci` (same lock), migrate nothing to
apply, parity 119/119, design gate `classic unchanged`, pinned Classic build, new BUILD_ID, respawn (new MainPID),
health, in-script `site-design-check` PASS on 4 workers, preserved state PASS.
- Build failure (incl. ISSUE-391): **no retry, no restore.** `failstate` read only (service active/MainPID, health, 8x
  build header, one `/_next/static` status, whether `.next/standalone/.next/BUILD_ID` exists, rollback tar path, size,
  sha256), STOP and report; the owner decides the restore.
- Exit 51 or the service unhealthy → STOP at once.
- Exit 43 → rerun unchanged once, only if `timers` shows no active `afldb-*` unit.
- Any other non-zero → STOP, bounded diagnostics (`failstate`), no rollback.

## 3. Checks after a successful execute (on the host, `127.0.0.1:3100` only)

C1. `state`: branch `dev-v2-main` at the pin, upstream `origin/main`; BUILD_ID top = standalone = the new one; `afldb`
active with a new MainPID; `/api/health` ok; 8 requests: `x-afldb-build` all the new BUILD_ID (workers 1-4); one
`/_next/static` chunk 200; porcelain 11; `dev-issue-388-p1b` still present.
C2. `sdcheck alan-ruthven-174 <new>` (a second player, as on 9 Dec; review F-003): `release.mjs site-design-check --expect classic --workers 4 --expect-build <new>`
→ last line `SITE DESIGN CHECK PASS classic`.
C3. `listeners`: no scratch cluster or other process of this run left; only `afldb.service`.
No browser, no admin sign-in (admin 21 untouched), no preview, no design save, no request to `:8090` or the public site
(the gate's own acceptance GET of `http://10.0.40.100:8090/beta` excepted).

## 4. Records (worktree, one local commit on `claude/issue-388-records-20261210`, not pushed)

`issues.md` ISSUE-388 ledger bullet and Open Issues row; `IssuesIndex.md`; addendum
`issues/open/AFLDB-ISSUE-388-evidence/p1b/ADDENDUM-20261210-dev-return-main.md` and its driver, hashes appended to
`p1b/SHA256SUMS`; this plan; session summary SS00020; generated `documentation/**/_index.md` updates. Trailer
`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## 5. Notes for review

- N-1 (INFO): the execute's default `git fetch --prune` drops DEV's remote-tracking ref `origin/claude/issue-388-p1b` if
  GitHub deleted that branch after the merge; the local DEV branch `dev-issue-388-p1b` stays (upstream then "gone").
  This is the gate's default, as on 9 Dec; it deletes no branch. `-NoPrune` is not used (brief: defaults otherwise).
- N-2 (INFO): the ISSUE-391 build exposure is the same as on 10 Dec (Classic's three `next/font/google` calls); the live
  webpack cache is warm from the `82572c61` build.
- N-3: Next reuses `previewModeId` from `.next/cache/.previewinfo` (P1b-F6); no preview session is open (all id-21
  sessions revoked 10 Dec), `.previewinfo` is not touched.

## 6. Never

Push, PR, merge, production, rollback/restore, deleting any branch or anything on the host (this run's own scratch
secrets excepted; none are created), sudo, `wsl`, touching `.next/cache/.previewinfo`, design save, `release.mjs
build|promote`, requests to `:8090` or the public site.

## 7. Launch plan review (afldb-reviewer, 10 Dec 2026): PASS-WITH-MED

Return: `.phaneslight/returns/issue388-dev-return-main-20261210/01-reviewer-plan-review.md`. The gate handles the
switch and fast-forward (`deploy/sync-dev-remote.sh:833-872`, `:92-128`). Dispositions, applied before R1:

| ID | Grade | Disposition |
|---|---|---|
| F-001 | MED | Applied: the 8x header loop body ends in `|| true`, so `state`/`failstate` survive refused requests under `pipefail`; the reviewer's acceptance one-liner printed `REACHED` |
| F-002 | LOW | Default prune kept (brief: defaults otherwise; 9 Dec did the same); whether `origin/claude/issue-388-p1b` was pruned is recorded after C1. No branch is deleted |
| F-003 | LOW | C2 uses `alan-ruthven-174`; the stored-row read is covered by the gate's design comparison and not repeated |
| F-004 | LOW | The 10 Dec brief authorises ONE local commit on `claude/issue-388-records-20261210` |
| F-005 | INFO | A 43 rerun skips `archive-check` (the checkout has moved); exit 45 falls under "other non-zero → STOP" and is reported as a new build on disk, not restarted |
| F-006 | INFO | Applied: R2 refuses a non-zero runtime-path count or a non-fast-forward |
| F-007 | INFO | Noted; all fail closed |
