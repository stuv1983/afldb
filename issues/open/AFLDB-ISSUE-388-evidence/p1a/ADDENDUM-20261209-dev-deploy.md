# AFLDB-ISSUE-388 P1a addendum: DEV deploy through `sync-dev.ps1` ("route (a)"), 9 December 2026

Outside the frozen P1a `SHA256SUMS`, which is unchanged. Owner approval (9 Dec 2026): deploy the reviewed P1a revision to
DEV through the normal gate, then run the three pending P1a checks. Plan:
`documentation/plans/PLAN-issue388-p1a-dev-deploy.md` (plan review PASS-WITH-MED, no CRIT/HIGH; dispositions there, 6a).

**Outcome: DEPLOYED and every P1a DEV criterion PASS.**
- **First attempt (10:18 AEDT), halted:** the execute stopped after `git switch` and before `npm ci`. This was a workstation
  transport fault, not a gate refusal (section "Gate runs" below). The stop rule was followed and the owner decided.
- **Resumed (owner, 9 Dec, verbatim: "Resume the deploy without output redirection"):** assess READY, then execute exit 0
  at 10:32 AEDT, BUILD_ID **`LPCOx097BYPjR0eN-kt7c`** on workers 1-4. The three checks, the capture set and the
  temporary-admin cycle are in "Resumed deploy and P1a DEV checks" at the end.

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

## Between the attempts

The halt left the live checkout on `dev-issue-388-p1a` at the pin, with the old build serving and the database unchanged.
Per the stop rule nothing was re-run or rolled back until the owner decided. The two options put to the owner were:
(1) resume, re-running the identical execute without PowerShell redirection; (2) roll back with the pre-388
`deploy/sync-dev.ps1` from the main worktree (plan F-001). The owner chose (1).

## Resumed deploy and P1a DEV checks (owner: "Resume the deploy without output redirection", 9 Dec 2026)

**Pre-state (10:25 AEDT, read only):** checkout `dev-issue-388-p1a` at `63cfda76`, 0 tracked changes, the same 11 operational
files. BUILD_ID `7XGnYaTxKFx_34CKcRX_A` on workers 1-4, MainPID 92847, health ok. Backup `SHA256SUMS` re-verified. Writer
timers: `afldb-settle-afl-api` last start 05:09:51 (before the backup read), next 10 Dec 05:12; no other due. Window open
until 13:15.

**Gate:** both runs used the PowerShell tool with plain console output, with no `*>`, `2>&1`, `Tee-Object` or `Out-File`.
The execute ran as a background task.

| Phase | Exit | Record (`/mnt/ssd/afldb/records/deploy-preflight/`) |
|---|---|---|
| assess | 0, READY, every check PASS ("checkout change outside src/db/migrations -- 0 file(s)": the checkout was already at the pin) | `20261208T232550Z-streamanator-63cfda7666d2-assess-1960026.txt` sha256 `e4224d1b92390c84be620ec3e519dbbd6526657c8b4af5aee8be310d47350a6d` |
| execute | **0** (`RESULT exit=0 utc=2026-12-08T23:32:33Z head=63cfda76…`) | `20261208T232609Z-streamanator-63cfda7666d2-execute-1963395.txt` sha256 `1a12cb25293fae33f2934fd54416b7f2fbb294b70e1f95240791c6745ca73ecd`; workstation output `results/dev-execute-workstation.log` |

The execute ran these steps in order:
1. Gate READY. Branch already at the pin (no switch). Checkout revalidation PASS.
2. `npm ci`.
3. `db:migrate --target dev`: "Nothing to apply", post-migration parity 119/119.
4. **Site design gate:** "site design unchanged: DEV serves classic; the build bakes classic (db)".
5. Pinned build (`AFLDB_SITE_DESIGN=classic`), **BUILD_ID `LPCOx097BYPjR0eN-kt7c`**. The build record
   `site-design.build.json` = `{"design":"classic","source":"env","readAt":"2026-12-08T23:28:05.723Z"}`.
6. Pre-restart revalidation PASS. `sudo -n` unavailable, so the restart went through `Restart=always`: MainPID **92847 →
   1976309** (10:32:27 AEDT).
7. Health ready after 2 s.
8. **In-script `site-design-check`** with `--player david-mcmahon-3538`, 4 workers: 7/7 paths PASS, design classic, HIT
   on workers 1-4, final line `SITE DESIGN CHECK PASS classic`.
9. Preserved state PASS: local `main` `242fa276`, stashes, untracked 11 and `.env` digest unchanged.

| P1a DEV criterion | Result | Evidence |
|---|---|---|
| (a) A real `sync-dev.ps1` gate run | **PASS**: assess READY, execute exit 0, BUILD_ID `LPCOx097BYPjR0eN-kt7c`, respawn 92847 → 1976309, health ok, in-script check PASS | records above |
| (b) `site-design-check --expect classic` on the 4 DEV workers, run separately | **PASS** from the live checkout, `--url http://127.0.0.1:3100 --player alan-ruthven-174 --workers 4 --expect-build LPCOx097BYPjR0eN-kt7c --env-file .env`. All 7 paths PASS (`/`, `/seasons/1964`, `/clubs/fitzroy`, `/about`, `/privacy`, `/players/alan-ruthven-174`, the 404), design classic, HIT on workers 1-4. Last line `SITE DESIGN CHECK PASS classic` | `results/dev-site-design-check.txt` |
| (c) 5.5 against the DEV cluster through localhost | **PASS**, see the detail below | `results/dev-preview-evidence.json`, `results/dev-preview-signout-evidence.json`, `results/dev-pw.log` |
| Stored design before and after | **PASS**: the `site.frontend_design` row was absent before (23:32:49Z) and after (Classic by default); identical. No spec submits the save form | `results/dev-design-{before,after}.json` |
| Ordinary session is Classic | **PASS**, see the detail below | `results/dev-html.json` |

Detail for (c):
- **Environment:** host `streamanator`, `AFLDB_E2E_BASE_URL=http://localhost:3100`, BUILD_ID `LPCOx097BYPjR0eN-kt7c`,
  Chromium 151.0.7922.34 (`@playwright/test` 1.62.1), `AFLDB_ENV=development`.
- **Network guard:** black-hole proxy plus a route guard. 0 aborted requests in every run.
- **Preview suite:** 8/8, i.e. setup plus 7 tests:
  - **Entry:** a full load to `/`; banner `active`/`classic`; the preview document is `private, no-cache, no-store,
    max-age=0, must-revalidate`.
  - **Cookies:** `__prerender_bypass` **stored** HttpOnly, **Secure**, SameSite=None, session. `afldb_design_preview`
    stored HttpOnly, SameSite=Lax, not Secure, 2 h.
  - **Staff screens:** `/admin` and `/admin/settings` show the banner and carry no design.
  - **Exit:** a full load, no banner, both cookies gone.
  - **Claim expiry:** a valid forged claim shows `active`; an expired one shows `ended`.
  - **Soft navigation after Exit:** to `/about`, no witness.
  - **Cross-origin replay:** from `http://evil.example.invalid` it was refused (500, no cookie); the localhost control
    succeeded.
  - **Catch-alls:** `/admin/x.txt`, `/admin/a/b/c` and `/beta/a/b` are 404 inside the Classic frame.
- **Sign-out while previewing:** 1/1. A full load to `/admin/login`, both cookies cleared, no witness.

Detail for the ordinary-session check:
- `/` and `/about` were fetched with a minted beta claim only; `/beta` and `/admin/login` with no claim.
- All four were 200, `x-afldb-build` `LPCOx097BYPjR0eN-kt7c`, with the Classic markers present, no `data-site-design` and no
  `data-preview-banner`.
- After the frozen normaliser, all four were **byte-equal to the P1a candidate's `normSha256`**: home `394a5684…`, about
  `99810566…`, beta `a861d39c…`, admin-login `7954b695…`.
- The banner-on capture pass is the only place the banner appears for a signed-in previewing admin.

**Captures** (visual evidence declared in plan section 5; the capture spec also covers 834x1112 and dark; images under the
gitignored `reports/ui-evidence/2026-12-09-issue388-p1a-dev/`, hashes below):
- **Computed style vs the P1a candidate:** 44 of 48 capture keys equal. The 4 that differ are `home` at 390, light and dark,
  plain and banner, and only in `html`/`body` height (2888.61 → 2905.11 px; banner 2946.77 → 2963.27 and 2930.27 →
  2979.77). That is rule R5: the vault's random draw, declared at P1.0.
- **Images:** 30 of 48 PNGs are byte-equal to the candidate. Every `/about`, `/beta` and plain `/admin/login` image is
  equal, including `/about` with the banner on at 1440, 834 and 390.
- **The 18 that differ:** every `home` image (the R5 random draw; the normalised HTML is equal) and the 6 banner-pass
  `/admin/login` images. In the banner pass a signed-in admin is redirected to the `/admin` dashboard, whose own data has
  moved since 8 Dec, as already recorded for `/admin` in P1a.
- **Console:** the only errors are the CSP-blocked `/beta` gate prefetches towards `AFLDB_BASE_URL`, blocked by the browser
  before any request, as in P1.0 and P1a. Idle timeouts 0, aborted 0.
- **Looked at:** `home__1440x900__light.png` (Classic home, nothing broken) and `about__390x844__light__banner.png` (preview
  banner above the Classic header). The fixed tab bar overlaying a full-page 390 capture is a capture artefact, identical
  in the candidate.

**Temporary DEV admin (id 21):**
- **Census before:** 13 sessions, 0 active.
- **Reset:** password and TOTP reset with `tools/admin/create-admin.ts` (the tool's reset, `ready lines: 1`). Secrets were
  kept only in 0600 files and never printed.
- **Sign-ins:** 3, all through `http://localhost:3100`: the preview setup, the capture setup and the sign-out setup. One was
  ended by the sign-out test.
- **End:** all of its sessions revoked with `admin-sessions.cjs --revoke`: 2 revoked, then **16 sessions, 0 active,
  0 not revoked**. The secret directory was deleted; the address is kept 0600 in the workspace `out/`.
- **Kept:** the account and every audit row (`admin.login` 16, `admin.logout` 3, `settings.design_preview_started` 21,
  `settings.design_preview_ended` 6). `results/dev-admin-census-before.json`, `results/dev-admin-sessions-revoke.json`.

**`nl_search_log`:** 0 rows tagged `afldb-issue388-p1a-dev` and 0 rows of any kind since 23:32:56Z (read only). DEV does not
accept run tags, and no route used renders `/search?q=`. Nothing was deleted. `results/dev-search-count.json`.

**Requests:** no check request left loopback. The gate itself makes one workstation GET of `http://10.0.40.100:8090/beta`
per phase.

**P1a verdict: COMPLETE.**
- The loopback criteria passed on 8 Dec: route table, Classic DOM, tests, 5.4, and 5.5 on a loopback build.
- The DEV criteria pass here: a real gate run, `site-design-check` on 4 DEV workers, and 5.5 on the DEV cluster.
- R4-388-07: DEV has no HTTPS origin (plain HTTP on `:8090`; the PR #41 fix makes preview refuse there). The owner's 9 Dec
  brief states "I confirm localhost is the accepted browser test environment for this phase".
- ISSUE-388 stays open for P1b onward.

**After:**
- DEV `dev-issue-388-p1a` at `63cfda76` (upstream `origin/claude/issue-388-p1a`), BUILD_ID `LPCOx097BYPjR0eN-kt7c`, MainPID
  1976309, active, Classic.
- The only listeners are the services that were already there: `afldb.service` on `:3100`, nothing on 55901, no
  Playwright or Chromium process left.

**Rollback route (not used):** application-only (no migration ran).
- Run the pre-388 `deploy/sync-dev.ps1` from the main worktree `D:\dev\afldb-i379` (`ecebec07`) with `-RemoteRef dev-v2-main
  -ExpectedBranch dev-v2-main -ExpectedUpstream origin/main -ExpectedRevision 0fed73d17e1283675751c162d1f31ee872113543
  -ExpectedLedgerBefore 119 -ExpectedLedgerAfter 119`.
- It needs a fresh verified backup, an artifact of `LPCOx097BYPjR0eN-kt7c` and a new window, assess first.
- Before that assess, the owner must approve removing `/home/arm/projects/afldb/site-design.build.json`; otherwise the run
  ends with exit 46 and later `dev-v2-main` gates with exit 40 (plan F-001).
- `dev-app-7XGnYaTxKFx_34CKcRX_A.tar` is the recovery copy of the replaced bundle.

## Kept

- The workspace `/mnt/ssd/afldb/workspaces/i388-p1a-dev-deploy-20261208T231634Z`: backup, artifact, kit, `co`, `out` with
  the HTML and Playwright evidence, and the stopped cluster's data dir.
- The DEV branch `dev-issue-388-p1a` (DEV is checked out on it).
- The temporary admin id 21.
- Nothing deleted.

## Hashes (paths relative to the repository root; images and raw capture JSON are gitignored)

```text
0fbec795838492a7ee6571ce82d44a796f20324bf3b9e2358414c70894283904  issues/open/AFLDB-ISSUE-388-evidence/p1a/results/dev-admin-census-before.json
2dbfe411e7fdefeb06fdcd0b52fcfb9baf952c666e9b924cece8149bd9bbb3ec  issues/open/AFLDB-ISSUE-388-evidence/p1a/results/dev-admin-sessions-revoke.json
7c626ed034b46d3e11e089fa5a22591a4b9d96f0f8256ff347dd3377e18c8e3b  issues/open/AFLDB-ISSUE-388-evidence/p1a/results/dev-design-after.json
6bfa304a3e5250a9186d8f767b08c4feacc0fd8b5fa97b358bf22d356d6b0780  issues/open/AFLDB-ISSUE-388-evidence/p1a/results/dev-design-before.json
5c0be5ea8ae4f8a7f722b23f403bf1ce3a128a38266f646480030c53b12a6539  issues/open/AFLDB-ISSUE-388-evidence/p1a/results/dev-execute-workstation.log
5b995e42299ffe6a2d759a3bac057e4579701525e1d677a1b680bffe13a40fe9  issues/open/AFLDB-ISSUE-388-evidence/p1a/results/dev-html.json
6b25ad05e2df7f5d04f671e7c7081058b65bccce970bb3f3f92b99b1eee11251  issues/open/AFLDB-ISSUE-388-evidence/p1a/results/dev-preview-evidence.json
dd826339420bc95892a3becd0adc34f4c4a2870e80ed5916fcdc73ab912a89b3  issues/open/AFLDB-ISSUE-388-evidence/p1a/results/dev-preview-signout-evidence.json
46580af90ab56a184f99f3d983d813d0dc6c7df2473a856516e0f7ae6c5a09cb  issues/open/AFLDB-ISSUE-388-evidence/p1a/results/dev-pw.log
2d928a3c5bcbe9f40e2e3de984e7ad4ade93d17bf6a9339aa5cfdbc363f8c517  issues/open/AFLDB-ISSUE-388-evidence/p1a/results/dev-search-count.json
9c09247082278938c137968a82ace2b20ee32bd2a81af632f064630ca822cdae  issues/open/AFLDB-ISSUE-388-evidence/p1a/results/dev-site-design-check.txt
753ed29217f8e05a57e4631280609917e9f900ef5a81c0a10da99d48f48f435f  issues/open/AFLDB-ISSUE-388-evidence/p1a/tools/dev-db-read.cjs
306b351a5c052347e3c205f76710bd4f9d51fbce608b95d44afaa97854aee424  issues/open/AFLDB-ISSUE-388-evidence/p1a/tools/dev-deploy-host.sh
378a0696fd74c507680164761f47df08d1ac20bd0c5fa8b2af2352bb9ff80b71  issues/open/AFLDB-ISSUE-388-evidence/p1a/tools/dev-html.cjs
d53a0e9343c048cdfadc3070b3039c3897d45e0dcf861f9f4ec6c38e1ecd80a3  reports/ui-evidence/2026-12-09-issue388-p1a-dev/capture-meta.1440.json
7886deaf53b30d74dd63ee7f0dbe3fbd1befed01e9b467f6b71e989fd06b024b  reports/ui-evidence/2026-12-09-issue388-p1a-dev/capture-meta.390.json
9d3e92508c66af43d0b86a1935472867f6a6fa9afddce79bf3c71818148b53f6  reports/ui-evidence/2026-12-09-issue388-p1a-dev/capture-meta.834.json
2b5f398de0c863fe7d880d9c56b7852fffc9eee15d4cd1d7c69ba5dbce20d99d  reports/ui-evidence/2026-12-09-issue388-p1a-dev/computed-style-banner.1440.json
4a761f2b9070d3c166e86fda2451f531543e4ce073cf8305012748d6ad0a3297  reports/ui-evidence/2026-12-09-issue388-p1a-dev/computed-style-banner.390.json
06bc07d938f432f68462be551e69a7f4e61b93b92f9ec63c5e603604f61625df  reports/ui-evidence/2026-12-09-issue388-p1a-dev/computed-style-banner.834.json
d728a70e5e95ab55bb7986197a66d2631eedbec32082a27b14e69644cf850d02  reports/ui-evidence/2026-12-09-issue388-p1a-dev/computed-style.1440.json
67fb1d15e67323a07c4d1ff80765f003b6f70fce683dfdc8d3a65f4aaefb763d  reports/ui-evidence/2026-12-09-issue388-p1a-dev/computed-style.390.json
f29901f71c87b4e111fadf6d70494db295835479cb4d9ba08fedbf115eb785b1  reports/ui-evidence/2026-12-09-issue388-p1a-dev/computed-style.834.json
6b25ad05e2df7f5d04f671e7c7081058b65bccce970bb3f3f92b99b1eee11251  reports/ui-evidence/2026-12-09-issue388-p1a-dev/preview-evidence.json
dd826339420bc95892a3becd0adc34f4c4a2870e80ed5916fcdc73ab912a89b3  reports/ui-evidence/2026-12-09-issue388-p1a-dev/preview-signout-evidence.json
bd35f348d1650364eb6a1f123c55521e39ca708f93883ed2860b2891d0b1544b  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/about__1440x900__dark.png
fa8aea503bafdc4ab0bc6c3f69bf6827250245d9a38e1675a87cc74843c65421  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/about__1440x900__dark__banner.png
844503711d016d93b2bd0167004990d65f8baf98eec73f392739bb2acd134aed  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/about__1440x900__light.png
d79cf95bde97c9868fa940488b34922150e39c7a74b6ce51d1417594395027cf  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/about__1440x900__light__banner.png
259c0493e3c567e0ee30ae2d50bd743ba95e9ff78c8cbdb0f2f80055a6930169  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/about__390x844__dark.png
a9bbd0b41b4e45f94ab0bebbaf0b867b4ee47d832ec371557f74515dbff88f7b  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/about__390x844__dark__banner.png
ada6ce35fca23574f3a8f9ac338db38dbb7cb57434fa7708142045bf7c9922d9  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/about__390x844__light.png
b30f8890c092f1ef9d4b43c36e3ae52a2a4bd85def75697f76b200734a9379ef  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/about__390x844__light__banner.png
780b270c5d0ffa480da77dcdbfd468fa633044ab0604e2725eea590b9ea75237  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/about__834x1112__dark.png
d1a047c27ff6c4122295c134344ea9e00a09aa5358079b3d7e08c029400d540d  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/about__834x1112__dark__banner.png
9af89e4acf8813ebd6a4c92166bb717d2aff008bf459baa6f43e7471bb3b50d0  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/about__834x1112__light.png
bd0dff1da7af33eb02a651c104c6e49d5c54a4790919b129326d18cfdbdbe0a7  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/about__834x1112__light__banner.png
7d197008181f33f6f4747db93120a8ca3f2cb372d855224b7c6bd775c351b1a6  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/admin-login__1440x900__dark.png
fe387ac6de82ddc8d03cd525ecc894e932315af22b3b222252206899fd4320e8  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/admin-login__1440x900__dark__banner.png
79d56bbcd97be883723cf6cda798aade243591a1a7837d3b932e41ef7abda17b  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/admin-login__1440x900__light.png
13fb77b2dddc6511ec4c6913691870ea836d1a68eb8c706c99f880ebc5101f0f  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/admin-login__1440x900__light__banner.png
170f293a486faa75fdbce62d58f9602a215e775c23b850fea3bd9f4b6e2c3f3e  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/admin-login__390x844__dark.png
596d7d5ff4f20eac101f043350ccd3e5c3964378b8af7e606c0cdb0493404d1f  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/admin-login__390x844__dark__banner.png
65117e00f6e7bcf2cfcf9948166aad0763c1392c568bde89d1aaff61fd84f65a  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/admin-login__390x844__light.png
270ec42cedfcc7b28c66aefe111f33b18445b0b9b8b7fb9125ccd7abeaa55c64  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/admin-login__390x844__light__banner.png
f05f9a122f76f16733846a21c3e0565e6b6eb6d45e6b946115722f514ba42a9e  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/admin-login__834x1112__dark.png
46ea78564735759c1cfcbf09d7e388daa0f0355f3115fd153aea2d629eec6bac  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/admin-login__834x1112__dark__banner.png
aa615505a6fb50638e8581a8c39004004572727e5a783fff32ee6be2072e3f40  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/admin-login__834x1112__light.png
717e8f2e963c9ffb6328102ab324250f3c30fbd78d9c02c5c54c7bc7992514a0  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/admin-login__834x1112__light__banner.png
01dbd7542c342982c57af86ac7aecf5ac05f25da9418889698ebb663a8b01f51  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/beta__1440x900__dark.png
4045bc2672bd5a7b160f465860d7c3b3bf91f6a0b1e4cb902c703b2bf522e416  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/beta__1440x900__dark__banner.png
ed54e03adb890f432de8e7f1bd11aa0b47278aadd2e015cdd2a1509167365ffc  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/beta__1440x900__light.png
bd5a81c1a6bb22170d484bcbe2441a162c3aada44e67f6e02d59203fc9004f04  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/beta__1440x900__light__banner.png
3b51d20cbe44ebd2236052711ac0ee6f77b1f25de0d1a8e1af690591cd42cfe5  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/beta__390x844__dark.png
9117d60763d17b8f1c8d179cf875361bf5cb55743cb85f99b0be13fe38c951e8  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/beta__390x844__dark__banner.png
99a8efd676d7efab49d4999f7e6ae545d4d98c2efea2324f03a2a26027399507  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/beta__390x844__light.png
f06f3c5459a849f698a86885c0302b72c0dcf6a46d78aae6d900b6acc0002101  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/beta__390x844__light__banner.png
b0245b0a251fa71746450871d595efa25e43adc031434d7abce7828ca20e2d6c  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/beta__834x1112__dark.png
c2d8dc621c77ee3e247421b56dabe87f812890d135b88c1cc0370aa678d837f4  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/beta__834x1112__dark__banner.png
a8b0887e1ca5e657464692537ea80325052d8cde76b2027c7cdd530c48dc5a69  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/beta__834x1112__light.png
75b667b0a2b775406ab3bb1471da911266ed9fd2774500c34dd7868b31dedb6e  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/beta__834x1112__light__banner.png
1b881bc81a34a65acee0fe018e4f2c5a5d6f91a5b4261bf391ffa49af3d2a602  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/home__1440x900__dark.png
4b9818df7d031423cc7fb5a2d037183fda2a74f6afc521aba0dbde4ed8486f38  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/home__1440x900__dark__banner.png
f21b9a13b6fbda3410f534470110704e9c1621a7741007ed8607b84fd1ce9fcf  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/home__1440x900__light.png
0eeb26f10dd157d739e708ffb314084317a3a6b276cb82f8df743f69bfe6fc7e  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/home__1440x900__light__banner.png
03f61654b65494e6fa60729337f05b6fb9300b0779ef9edb6a1fc5bb3bed6775  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/home__390x844__dark.png
dffb995a9a5b2770e7ea12538714f64850bee9132c5cf0c01b7a7f484f6e8263  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/home__390x844__dark__banner.png
fe28f781a47808fd1318e1bd4323ecd1aba0c27dc145505920d041820d90ece9  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/home__390x844__light.png
50645206513f531164417ce64a17bb0c581c1a588d29b5bda8af6f05ba1df2dd  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/home__390x844__light__banner.png
0bf7fe6a29f9f69634ff220ab682da94cf925211a0afd670ddcc14feaf535d44  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/home__834x1112__dark.png
cfcc4fd881bd0de5ebc7c343e6b834d210895f7607bfb2346bab549bc1a1fa93  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/home__834x1112__dark__banner.png
a15469c1001963b1c1905241cf685b18d71a0c3fe5f74faac03a6aac928cb90e  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/home__834x1112__light.png
8fd784847012e7231ee022fb1e336e04fa21ef702474419977aa3a007823217f  reports/ui-evidence/2026-12-09-issue388-p1a-dev/images/home__834x1112__light__banner.png
```
