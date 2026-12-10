<!-- DOC | Deploy plan for ISSUE-388 P1b revision to DEV through the sync-dev gate with E6 and E8 -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# PLAN: AFLDB-ISSUE-388 P1b DEV deploy ("route (a)") and the two pending P1b checks E6, E8 (9 Dec 2026)

Orchestrator run `issue388-p1b-dev-deploy-20261209`. Owner instruction (9 Dec 2026, verbatim): "Deploy PR #45 to DEV
through the gate". No merge, no production, no push. Route (a), exactly as the P1a precedent
(`issues/open/AFLDB-ISSUE-388-evidence/p1a/ADDENDUM-20261209-dev-deploy.md`, plan
`documentation/plans/PLAN-issue388-p1a-dev-deploy.md` and its 6a dispositions): an owner-approved ref-only DEV branch, a
verified backup, a rollback artifact, an approval window, assess, execute; then the P1b checks still pending on the DEV
cluster: E6 (5.5 with Stats Desk) and E8 (redeploy observation, R-388-18 / R2-388-10).

## 1. Identity (read only, 9 Dec 2026 09:18Z)

| Item | Value |
|---|---|
| Pin | `82572c61e73ea6bf871d8d872967dcefcb5d0017` = `origin/claude/issue-388-p1b` (PR #45, open, ready for review; workstation `git fetch` 9 Dec); worktree `D:\dev\afldb-issue-388` clean on that branch at the pin |
| `origin/main` | `f76904ad` (merge-base of the pin) |
| DEV host | `streamanator`, `/home/arm/projects/afldb` on `dev-v2-main` (upstream `origin/main`) at `33b05485` |
| Serving build | BUILD_ID `UvYubSGaeyAmWIKwJlR0I` (`.next/BUILD_ID` = `.next/standalone/.next/BUILD_ID`), `site-design.build.json` `{"design":"classic","source":"env"}`; `afldb.service` active, MainPID 2019159 since 9 Dec 11:00:52 AEDT; `/api/health` ok |
| Ledger | 119 before and after (no migration file in the diff) |
| Untracked | the same 11 known operational files as P1a (2 `.env.bak-*`, 9 `docs/rebuild-manifests/...settle-*.json`) |
| `dev-issue-388-p1b` | does not exist (refs: `dev`, `dev-v2-main`); `origin/claude/issue-388-p1b` not yet fetched on DEV |
| Build cache | live `.next/cache` 1.1 GB, `webpack/{server,client,edge-server}-production` written by the `33b05485` build (9 Dec 10:28-10:59 AEDT) |
| Disk | `/mnt/ssd` 426 GB free |

## 2. Diff `33b05485..82572c61` (342 files; `33b05485` is an ancestor)

- `33b05485..f76904ad` (main, PRs #43/#44): records only.
- Non-records: `src/` (three design shells, primitives, `SiteFrame`, `layout.tsx`, `SiteDesignSettings.tsx`, fonts module
  and 28 self-hosted font files with licences, design CSS, `site-nav-model.ts`, `site-design-coverage.ts`),
  `src/db/queries/clubs.ts` (`getClubIdentityMap`, read-only, cached) and `src/db/queries/site-settings.ts`
  (`getGridAudienceForNav`, read-only), `.gitattributes` (`-text` for the font files and six evidence logs), tests and
  specs. All ISSUE-388 P1b.
- **No file under `src/db/migrations/`, no `package.json`, no `package-lock.json`, nothing under `deploy/`** (so
  `sync-dev.ps1`, `sync-dev-remote.sh`, `release.mjs`, `server-cluster.mjs` are the P1a-reviewed versions already on DEV).
- Records: `issues*`, `IssuesIndex.md`, `CHANGELOG.md`, `issues/open/AFLDB-ISSUE-388*`, `documentation/`.
- Verdict: no unrelated runtime change, no migration, no dependency change: **proceed**. `npm ci` reinstalls the same lock.

## 3. What a build failure leaves behind (ISSUE-391), established from code

- The gate builds in the live checkout: `deploy/sync-dev.ps1:415` `AFLDB_SITE_DESIGN=classic npm run build` under
  `set -Eeuo pipefail` with an ERR trap (`:289-290`): a failing build ends the remote script with npm's status (1, not a
  gate code; the workstation prints "look above for the '[deploy] FAILED' line", `:573`). Nothing after the build runs:
  no restart, no site-design-check.
- `npm run build` = `tsx tools/build/resolve-site-design.ts && next build --webpack && node tools/build/prepare-standalone.mjs`
  (`package.json:8`). The resolver writes `site-design.build.json` first.
- `next build` **empties `.next` before compiling**: `node_modules/next/dist/build/index.js:623-625`
  (`config.cleanDistDir`, default `true`, `next/dist/server/config-shared.js:98`; `next.config.ts` does not override it)
  deletes every top-level entry except `cache|dev|lock|trace`, i.e. `.next/BUILD_ID` and the whole `.next/standalone`.
  The ISSUE-391 failure (`next/dist/compiled/@next/font/dist/google/loader.js:122`) happens later, during compilation.
- **So an ISSUE-391 failure leaves:** checkout at the pin on `dev-issue-388-p1b`, new `node_modules` (same lock),
  `site-design.build.json` written, **no `.next/standalone` and no `.next/BUILD_ID`**, the database unchanged (no
  migration). `afldb.service` keeps running (no restart) with workers that loaded `.next/standalone/server.js` before
  the deletion: `/api/health` and the in-memory `x-afldb-build` may still read ok/`UvYubSGa…`, but static assets
  (`/_next/static`, copied into the standalone tree by `prepare-standalone.mjs`), not-yet-loaded route chunks and the
  ISR files are gone, and a re-forked worker cannot start (`deploy/server-cluster.mjs:226` imports
  `../.next/standalone/server.js`). **DEV is degraded, not healthy, until restored.**
- **An identical re-run cannot pass the gate then:** `deploy/sync-dev-remote.sh:778-780` reads the live
  `.next/standalone/.next/BUILD_ID`; missing → "archived build … is not the serving build <none>" → FAIL → exit 40,
  nothing changed.
- Likelihood: the three Classic `next/font/google` calls are unchanged by P1b (the design fonts are `next/font/local`)
  and the live webpack production cache is warm from the `33b05485` build; the P1b warm rebuilds made 0 non-loopback
  requests (`p1b/README.md`, fonts table). A cache miss would put the build back on Google.
- **Decision rule (stricter than the brief, because of the above):** on a build failure, capture state read only
  (`afldb` MainPID/active, `/api/health`, `x-afldb-build` over 8 requests, `ls .next`, presence of
  `.next/standalone/.next/BUILD_ID`, `git status --porcelain | wc -l`, the record's last 40 lines). The single identical
  re-run the brief allows is attempted **only if** the log shows the ISSUE-391 signature, nothing else failed, the
  service is active with the same MainPID, **and `.next/standalone/.next/BUILD_ID` still reads `UvYubSGaeyAmWIKwJlR0I`**
  (not expected, see above). Otherwise STOP and report at once with the options:
  (A) restore the artifact in the live checkout (`tar -xf <W>/dev-app-UvYubSGaeyAmWIKwJlR0I.tar` from
  `/home/arm/projects/afldb`; restores `.next/BUILD_ID` and `.next/standalone`; the running workers find their files
  again, no restart), then the identical execute (assess first) — the gate passes again;
  (B) (A), then move DEV back to `dev-v2-main` `33b05485` through the gate with `-ExpectedRevision
  33b05485dd5b42bc8753e10efbd2d270142fd0c3 -ExpectedLedgerBefore 119 -ExpectedLedgerAfter 119` (a fresh verified backup,
  an artifact of the then-serving build, a new window, assess first). P1a's F-001 hand step is not needed: `33b05485`
  already ignores `site-design.build.json`, and `deploy/` is identical at both revisions.
  Neither is executed without the owner.

## 4. Steps (DEV host only; `ssh -o BatchMode=yes -i ~/.ssh/afldb_dev arm@10.0.40.100`; driver
`p1b/tools/dev-deploy-host.sh`, written locally LF, `scp`'d into the workspace kit, one phase per invocation)

S1. **DEV branch** (the only hand change in the live checkout): refuse unless HEAD is `dev-v2-main` and
`refs/heads/dev-issue-388-p1b` is absent; `git fetch origin`; require `origin/claude/issue-388-p1b` = pin; `git branch
--track dev-issue-388-p1b origin/claude/issue-388-p1b`. HEAD stays `dev-v2-main`. Origin off the pin → STOP.

S2. **Workspace** `W=/mnt/ssd/afldb/workspaces/i388-p1b-dev-deploy-<UTC>` (refuse existing; 0700). `W/co` = `git archive
<pin>` from the DEV clone; `node_modules` symlinked to the live checkout's (dev deps incl. `@playwright/test` 1.62.1;
Chromium in `~/.cache/ms-playwright`). Kit in `W/kit`: the 336 backup scripts from the pin's
`docs/v2/evidence/issue336-.../scripts/`, the frozen normaliser, `admin-sessions.cjs`, `compare-styles.cjs`, the new
drivers. **`co/.env` is installed only after the backup verify** (P1a harness fault: `isolated-pg run` refuses a
checkout holding `.env`), as a 0600 copy of the live `.env`.

S3. **Backup:** `dev-backup-verify.sh dump W/backup-<UTC>` (one read-only `pg_dump` as `afldb_backup`, live counts and
ledger in a READ ONLY transaction, `SHA256SUMS`). New isolated cluster in `W/pg` on a free loopback port (`ss -ltn`
checked): `isolated-pg init/start/roles`; `verify` into `afldb_v2_devbk<stamp>_test` → restore exit 0 / 0 stderr, counts
and ledger 119 equal, migrate nothing to apply, privileges rc 0 → **BACKUP-VERIFIED**; `isolated-pg stop`, 0 listeners.
Then S2's `.env` copy.

S4. **Rollback artifact** (live checkout, read only): refuse if any `.next/standalone` member matches
`(^|/)\.env($|[.])`; `tar -cf W/dev-app-UvYubSGaeyAmWIKwJlR0I.tar .next/BUILD_ID .next/standalone`; `SHA256SUMS-app` (bare
basename); archived BUILD_ID = serving.

S5. **Writer timers** (read only): the gate's `afldb-settle-afl-api`, `-afltables`, `afldb-email-intake` last starts
must precede the backup read; the 5-minute `afldb-settle-afl-api-brownlow` is INFO (P1a F-004: exit 43 → rerun
unchanged; 45, 49 or 51 → STOP).

S6. **Pre-gate dry check** (read only, from `W/co`): `tsx tools/build/resolve-site-design.ts --check` →
`{"design":"classic","source":"db"}`; with `AFLDB_SITE_DESIGN=classic` → `{"design":"classic","source":"env"}`;
`release.mjs site-design-gate --resolved <first> --url http://127.0.0.1:3100 --env-file .env` → `classic unchanged`.
Stored settings read (app role, READ ONLY transaction asserting `afldb_dev`): `site.frontend_design` absent or `classic`;
`site.frontend_theme` / `site.frontend_layout` recorded as found (expected `modern` / `sidebar`, saved by admin id 4 at
04:59Z; a Classic sub-setting, not changed). Any failure → STOP before the gate.

S7. **Temporary admin id 21, and the E8 jar on the CURRENT build** (before the window opens; see 5, E8): census;
assert the account id is 21; reset password and TOTP with `tools/admin/create-admin.ts` (the tool's reset, which revokes
live sessions), output straight to 0600 files in `W/secret`, nothing printed; then `dev-e8.cjs mint`.

S8. **Approval window**: start = when S6 and S7 are done (a few minutes in the past), end = start + 3 h (`+11:00`).

S9. **Assess** (`deploy/sync-dev.ps1` from `D:\dev\afldb-issue-388`, **PowerShell tool, plain console output: no `*>`,
`2>&1`, `Tee-Object`, `Out-File`, `Start-Transcript`** (ISSUE-390)): `-Phase assess -RemoteRef dev-issue-388-p1b
-ExpectedBranch dev-issue-388-p1b -ExpectedUpstream origin/claude/issue-388-p1b -ExpectedRevision
82572c61e73ea6bf871d8d872967dcefcb5d0017 -ExpectedLedgerBefore 119 -ExpectedLedgerAfter 119 -BackupDir W/backup-<UTC>
-ArtifactArchive W/dev-app-UvYubSGaeyAmWIKwJlR0I.tar -ApprovalWindowStart … -ApprovalWindowEnd … -SiteDesignPlayer
david-mcmahon-3538`; defaults otherwise (`-RestartMethod auto`), no `-AcceptSiteDesign`, no `-AllowDirtyServer`. Exit 0
READY only → S10; anything else: record the exact reason, STOP.

S10. **Execute**: the identical command without `-Phase assess`, as a background PowerShell task (plain output). Exit 0
required: switch to `dev-issue-388-p1b`, fast-forward to the pin, `npm ci`, migrate nothing to apply, parity 119/119,
design gate `classic unchanged`, pinned build `{"design":"classic","source":"env"}`, build, respawn (new MainPID),
health, in-script `site-design-check` PASS on 4 workers, preserved state PASS. Build failure → section 3. Exit 51, or the
service unhealthy → STOP at once. Exit 43 → rerun unchanged once. Any other non-zero → STOP, bounded diagnostics, no
rollback without the owner.

## 5. Checks after a successful deploy (live DEV cluster, on the host, `127.0.0.1:3100` / `localhost:3100` only)

C1. **Gate result**: record paths, exit codes, new BUILD_ID, MainPID change, health, in-script check lines.

C2. **Separate `site-design-check`** from the live checkout: `node deploy/release.mjs site-design-check --url
http://127.0.0.1:3100 --expect classic --season 1964 --club fitzroy --player alan-ruthven-174 --workers 4 --expect-build
<new BUILD_ID> --env-file .env` → last line `SITE DESIGN CHECK PASS classic`.

C3. **Ordinary session** (`dev-html.cjs`, from `W/co`): `/` and `/about` with a minted beta claim only, `/beta` and
`/admin/login` with no claim, consent declined: 200, `x-afldb-build` = new BUILD_ID, Classic markers, no
`data-site-design`, no `data-preview-banner`. The frozen-normaliser hash is compared with the P1b candidate's
(`p1b/results/fonts-be3591b2/e1/html-compare.json` `cand.normSha256`) as INFO only (data and theme may have moved).

**E8 (R-388-18 / R2-388-10), DEV.** `dev-e8.cjs`, Chromium with the black-hole proxy and a route guard (abort and count
any non-loopback request).
- `mint` (S7, old build `UvYubSGa…`, which already has P1a preview and offers Start for every design): sign in through
  `http://localhost:3100/admin/login`; `/admin/settings`; click `[data-preview-start="stats-desk"]`; wait for the URL `/`
  or for the `__prerender_bypass` cookie (P1a's start navigates from an effect, which P1b-F2 showed may not run for a
  non-Classic design: then a full load of `/` follows); on `/` require the banner `active`, `data-site-design="stats-desk"`,
  `x-afldb-build` `UvYubSGa…`, `private … no-store`. Save the WHOLE jar (values) 0600 in `W/secret/e8-jar.json`; record
  names and attributes only. A jar without the Secure `__prerender_bypass` → the mint is not meaningful: record, and fall
  back to the closest faithful observation (a Classic preview jar on the old build, same replay) as a declared deviation.
- `replay` (right after C1, before any other sign-in): send every cookie of the jar explicitly (P1b-T1) as one `Cookie`
  header to `http://localhost:3100/` on the new build (no redirects followed). Expected: 200, no `data-preview-banner`,
  no `data-site-design` (the live Classic site), `x-afldb-build` = new BUILD_ID, `x-nextjs-cache` present, public cache
  control. The jar's admin session stays valid (it is revoked at the end), so this isolates Draft Mode: the old build's
  bypass id is not the new build's.

**E6 (5.5 with Stats Desk), DEV.** From `W/co` with `AFLDB_E2E_BASE_URL=http://localhost:3100`, `AFLDB_E2E_LOOPBACK_ONLY=1`,
`AFLDB_E2E_PREVIEW_DESIGN=stats-desk`, `AFLDB_E2E_EVIDENCE_DIR=W/out/pw-suite`, `AFLDB_E2E_BUILD_ID` = new BUILD_ID,
`AFLDB_E2E_AFLDB_ENV` from `.env`, `AFLDB_E2E_RUN_TAG=afldb-issue388-p1b-dev`; secrets from 0600 files into the
environment only.
- Stored design read before (S6) and after: identical, row presence included (P1a F-005).
- `--project=site-design-preview` (setup + 7 tests = 8). Acceptance: 8 passed; `preview-evidence.json` `buildId` = new
  BUILD_ID, design `stats-desk`, `__prerender_bypass` stored `secure: true`, `afldb_design_preview` stored; guard 0 aborted.
- `--project=setup` then `--project=site-design-signout --no-deps`: 1 passed, 0 aborted.
- No spec submits the save form.

C4. **Captures** (visual evidence, section 6): `--project=capture-1440 --project=capture-834 --project=capture-390`
classic mode with `AFLDB_E2E_CAPTURE_BANNER=1`, routes `/`, `/about` (beta), `/admin/login`, `/beta` (anon); then preview
mode `AFLDB_E2E_CAPTURE_DESIGNS=stats-desk --grep "routes, stored"`, routes `/` and `/about` only. No `/search?q=` route
in any run (DEV does not honour run tags). Computed styles compared by `compare-styles.cjs` with the P1b candidate's
Classic captures of the fonts run (same Classic theme `modern`, layout `sidebar`).

C5. **End**: revoke ALL id-21 sessions with `admin-sessions.cjs --revoke`, census 0 active; shred `W/secret` (address
kept 0600 in `W/out`); `nl_search_log` rows tagged `afldb-issue388-p1b-dev` and all rows since the window start (read
only, owner role); listeners and processes: none of this run's left (no Playwright/Chromium/isolated cluster).

## 6. Visual evidence declaration (before apply)

Viewports 1440x900, 834x1112, 390x844; light declared, dark taken by the spec. Classic ordinary session: `/`, `/about`,
`/admin/login`, `/beta`, plus the Classic banner pass. Stats Desk preview: `/`, `/about`. Reference: the P1b candidate
(`be3591b2`, fonts run) Classic captures for Classic; the boards and the fonts-run Stats Desk preview captures for Stats
Desk. Images to `reports/ui-evidence/2026-12-09-issue388-p1b-dev/` (gitignored), hashes in the addendum. Expected
Classic differences only: `home` 390 height (R5 random draw), and `/admin` data (the banner pass lands there).

## 7. Records

Addendum `issues/open/AFLDB-ISSUE-388-evidence/p1b/ADDENDUM-20261209-dev-deploy.md`, `p1b/results/dev-*` (no secrets,
no staff HTML), hashes appended to `p1b/SHA256SUMS`; README E6/E8/E9 rows; execution plan E6/E8/E9 rows; issue plan rev
14 row and P1b row (COMPLETE only if every criterion passes, owner eyeball PENDING, **not exited**); `issues.md` ledger
bullet and Open Issues row; `IssuesIndex.md` (LF); session summary. One local commit on `claude/issue-388-p1b` with the
trailer; **not pushed** (a push would move the PR head off the deployed pin).

## 7a. Launch plan review (afldb-reviewer, 9 Dec 2026): BLOCKED by HIGH F-001; run STOPPED before S1

Return: `.phaneslight/returns/issue388-p1b-dev-deploy-20261209/01-reviewer-plan-review.md`. Nothing was executed on DEV
except read-only identity checks; no branch, workspace, backup, admin reset or gate run.

| ID | Grade | Disposition |
|---|---|---|
| F-001 | HIGH | **Confirmed, goes to the owner.** Next 16.3.1 reuses `previewModeId` from `<distDir>/cache/.previewinfo` until its `expireAt` (`node_modules/next/dist/build/preview-key-utils.js:50-88`, called at `next/dist/build/index.js:736-740`; `cache/` survives the clean at `:623-625`). DEV, read only: `.previewinfo` expireAt 2026-12-20T05:54:51Z; its id hash prefix `f056146e57c4` equals the serving manifest's. An in-place P1b build before 20 Dec keeps the same id, so the E8 jar would keep Draft Mode on after the redeploy: the plan's E8 expectation and the issue plan's 3.5 / R-388-18 / R2-388-10 premise ("after a new build no banner shows") do not hold for in-place builds. Owner options: (1) amend E8 to the reviewer's conditional observation (id hash prefixes before/after; same id → record a new P1b finding against 3.5), deploy and run E6 as planned; (2) deploy and run E6, defer E8; (3) hold the deploy until the premise is re-decided. |
| F-002 | MED | Accepted: on any STOP after S7, run `revoke`, census, `shred`, `listeners` before reporting; on a STOP between `pg-up` and `pg-down`, `pg-down` first. |
| F-003 | MED | Accepted: preview start/end and `admin.logout` audit rows are declared as part of the temporary admin's sign-in cycle (P1a precedent) and counted in C5; listed for the owner's confirmation with F-001. |
| F-004 | LOW | Accepted: §8's deletion ban excepts this run's own `W/secret` and the saved browser state; "no check request left loopback; the gate's own acceptance GET of `http://10.0.40.100:8090/beta` excepted". |
| F-005 | LOW | Accepted: before option A record whether `.next/standalone` exists; after A accept only on 8x `x-afldb-build`, `/` 200 and one `/_next/static` asset 200; a re-run after A needs a fresh backup check and window; exit 45 = new build on disk, recovery needs an artifact of it (owner); option B's rebuild carries the same ISSUE-391 exposure. |
| F-006 | LOW | Accepted: re-run after 43 only when `timers` shows no active `afldb-*` unit; an `npm ci` failure is reported as urgent (identical re-run is gate-valid, BUILD_ID intact). |
| F-007 | LOW | Accepted: C4's preview run sets `AFLDB_E2E_CAPTURE_MODE=preview` with `AFLDB_E2E_CAPTURE_DESIGNS=stats-desk --grep "routes, stored"`. |
| F-008 | LOW | Accepted: the local commit is authorised by the owner's 9 Dec brief ("Commit locally on `claude/issue-388-p1b`"). |
| F-009, F-010 | INFO | Noted; C5 keeps the all-rows `nl_search_log` count, any untagged row is reported. |

## 7b. Owner decisions (10 Dec 2026): option 1; these OVERRIDE sections 3 to 5 and 8 where they differ

Owner instruction (10 Dec 2026, summarised): proceed with option 1 for PR #45 on DEV; make E8 an observation in issue
plan 3.5; resume through the existing review and deployment gates; DEV only.

1. **F-001 → option 1.** Issue plan 3.5 amended (plan rev 14: "A new build" is now an observation, and production key
   reuse is an open follow-up). E8 is **not** a pass/fail criterion and **not** a STOP condition. C5 always runs.
2. **Preview key hashes (never print, log or record the raw key; record only sha256 prefixes, 12 hex characters).**
   - *Before* (after S4, before S10): the sha256 prefix of `preview.previewModeId` in the archived
     `.next/standalone/.next/prerender-manifest.json`, and the same for the live manifest; the sha256 prefix of the id in
     `.next/cache/.previewinfo`, plus its `expireAt`.
   - *After* (after C1): the same three for the new build.
   - Never touch `.previewinfo`.
3. **E8 replay is an observation.** Record the status code, banner state (`data-preview-banner` value or absent),
   `data-site-design`, `x-afldb-build`, `Cache-Control`, `x-nextjs-cache`, and the mint and replay times compared with the
   2 h claim expiry. If the jar's existing, unexpired preview session survives the redeploy (banner present, Draft Mode
   on), say so. If survival cannot be verified within the approved sign-in scope, record that only the hashes were
   verified. **Same hash before and after** → record a new P1b finding against issue plan 3.5 (in-place rebuilds reuse
   the previewModeId, so an existing preview survives the redeploy) and leave production key reuse as an open
   follow-up (`release.mjs build` builds from a fresh `git archive` workspace, `deploy/release.mjs:1432-1437,
   1485-1525`; not verified on the host). Do not decide that follow-up. The mint never stops the run: an unusable jar
   (no Secure `__prerender_bypass`) means E8 records the hashes only; section 5's mint fallback is withdrawn (A-009).
4. **Rollback archive check before the build.** Before S10, verify that `W/dev-app-UvYubSGaeyAmWIKwJlR0I.tar` exists,
   that `SHA256SUMS-app` verifies, that the BUILD_ID it contains equals the live `.next/BUILD_ID` and
   `.next/standalone/.next/BUILD_ID` (`UvYubSGaeyAmWIKwJlR0I`), and that the live checkout is `dev-v2-main` at `33b05485`.
   Record its path, size and sha256. Any mismatch → STOP before S10.
5. **Build failure: no retry.** This replaces section 3's single re-run rule. Do not run another build and do not
   restore. Capture state read only: `afldb` active and MainPID, `/api/health`, `x-afldb-build` over 8 requests, one
   `/_next/static` asset status, `ls .next`, whether `.next/standalone/.next/BUILD_ID` exists, and the rollback archive's
   path, size and sha256 (from item 4). Run the F-002 cleanup (revoke, census, shred, listeners), then STOP and report
   worker health, static asset availability and the archive details. The owner makes the restore decision.
6. **F-003 approved.** Temporary admin 21's E6 sign-in counts the same way as the P1a sign-ins. Its preview start,
   preview end and `admin.logout` audit rows are expected: end preview, sign out, and **preserve** those rows (count
   them in C5; delete nothing). Expected (A-010): `admin.login` and `settings.design_preview_started` from the E8 mint
   and from E6; `settings.design_preview_ended` and `admin.logout` from E6 only; the mint session ends by the C5 revoke.
7. **Still required (E6):** staff-only access, uncached preview responses (`private`, `no-store`), accurate banner
   state.
8. **Report:** deployed revision, BUILD_ID, health checks (C1, C2, C3), the E6 result, and the E8 observation including
   the before/after hash prefixes.
9. **Amendment review (afldb-reviewer, 10 Dec 2026): PASS-WITH-MED**, return
   `.phaneslight/returns/issue388-p1b-dev-deploy-20261209/02-reviewer-amendment-review.md`. A-001 to A-011 applied
   before S1: workspace guard accepts any December 2026 stamp; `dev-e8.cjs` replay classifies (`survived` / `inert` /
   `mixed` / `hashes-only`, exit 0; exit 3 only for non-200 or a build mismatch, never a STOP), records the banner
   value and the jar's bypass id hash prefix; mint exits 0 and reports `jar usable/unusable`; new read-only driver
   phases `keys` (hash prefixes, `expireAt`) and `archive-check` (item 4); `failstate` adds one `/_next/static`
   status and the archive details; production cite corrected (A-005); R-388-18 row marked superseded (A-008);
   section 8 amended (A-006). A-012 clauses added to 3.5.

## 8. Stop conditions

Origin off the pin; diff with a migration, dependency or unrelated runtime change; S6 fails, or S7's census/reset
fails (an E8 mint or replay never stops the run); the rollback archive check fails (7b item 4); assess not READY;
execute non-zero (7b item 5 / S10 rules; a build failure is never retried); exit 51 or an unhealthy service
(immediately); a check other than E8 fails; the Secure draft cookie not stored in E6; stored design not absent/classic,
or different after; any request leaving loopback (the gate's own acceptance GET of `http://10.0.40.100:8090/beta`
excepted). On any STOP after S7: `revoke`, census, `shred`, `listeners` before reporting; on a STOP between `pg-up` and
`pg-down`, `pg-down` first (F-002). Never: `-AllowDirtyServer`, `-AcceptSiteDesign`, a rollback or restore without the
owner, production, push, merge, `release.mjs build|promote`, a design save, deletion of anything on the host except
this run's own `W/secret` and saved browser state (F-004), touching `.next/cache/.previewinfo`, deleting audit rows,
sudo, `wsl`, requests to `:8090` or the public site.
