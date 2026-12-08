<!-- DOC | Deploy plan for ISSUE-388 P1a revision to DEV through the sync-dev gate with three pending checks -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# PLAN: AFLDB-ISSUE-388 P1a DEV deploy ("route (a)") and the three pending P1a checks (9 Dec 2026)

Orchestrator run `issue388-p1a-dev-deploy-20261209`. Owner approval (9 Dec 2026): deploy the reviewed P1a revision to
DEV through the normal `deploy/sync-dev.ps1` gate, then run the three pending P1a checks; no merge, no production. Route
(a): an owner-approved ref-only DEV branch, a verified backup, a rollback artifact, an approval window, assess, execute.
Precedent followed exactly: ISSUE-379 DEV deploy of 6 Dec 2026 (`issues/closed/AFLDB-ISSUE-379.md` 1c).

## 1. Identity (verified read-only 9 Dec 10:07 AEDT)

| Item | Value |
|---|---|
| Pin | `63cfda7666d26cbec8adf1b4a0ab14aa75660747` = `origin/claude/issue-388-p1a` (draft PR #41), local worktree clean |
| DEV host | `streamanator`, `/home/arm/projects/afldb` on `dev-v2-main` (upstream `origin/main`) at `0fed73d17e12…` |
| Serving build | BUILD_ID `7XGnYaTxKFx_34CKcRX_A`, `afldb.service` MainPID 92847 (since 8 Dec 08:54 AEDT), 4 workers `127.0.0.1:3100`, `AFLDB_TRACE_REQUESTS=on`, `AFLDB_ENV=development` |
| Ledger | 119 before and after (no migration file in the diff) |
| Untracked | 11 known operational files (2 `.env.bak-*`, 9 `docs/rebuild-manifests/...settle-*.json`); none collides with a path the pin adds |
| `dev-issue-388-p1a` | does not exist; no `dev/...` namespace collision (`dev` exists, as for `dev-issue-379`) |
| `.next/standalone/.env*` | none at top level (archive members re-checked before the gate) |

## 2. Diff `0fed73d1..63cfda76` (291 files; `0fed73d1` is an ancestor)

- Merge-base of the pin with `origin/main` is `ecebec07` (= `origin/main`). Main-only non-record changes
  `0fed73d1..ecebec07`: `deploy/afldb-settle-check.sh` (new; DEV cron runs its own copy from
  `/home/arm/afldb-ops/afldb-settle-check.sh`, confirmed in `crontab -l`; no unit or timer references the checkout copy),
  `docs/data-dictionary.md`, `tests/afl-api-ingestion-safety.test.ts`. None is runtime-affecting.
- Everything else outside records is ISSUE-388 P1a: `src/` (setting, preview, banner, `SiteFrame`, staff catch-alls,
  tokens), `next.config.ts`, `deploy/release.mjs`, `deploy/sync-dev.ps1`, `docs/deployment.md`, `tools/build/resolve-site-design.ts`,
  `package.json` (only the `build` script gains `tsx tools/build/resolve-site-design.ts &&`), `.gitignore`
  (`/site-design.build.json`), tests, Playwright config, lint baseline.
- `package-lock.json`: unchanged. `src/db/migrations/`: unchanged. `deploy/server-cluster.mjs`: unchanged.
- Verdict: no unrelated runtime change, no migration, no lockfile change: proceed.

## 3. Steps (DEV host only; `ssh -o BatchMode=yes -i ~/.ssh/afldb_dev arm@10.0.40.100`; scripts written locally LF, scp, run by path)

S1. **DEV branch** (live checkout; the only hand change there): `git fetch origin`; require
`origin/claude/issue-388-p1a` = pin; refuse if `refs/heads/dev-issue-388-p1a` exists; `git branch --track
dev-issue-388-p1a origin/claude/issue-388-p1a` (branch at the pin, upstream set; HEAD stays on `dev-v2-main`).

S2. **Workspace** `W=/mnt/ssd/afldb/workspaces/i388-p1a-dev-deploy-<UTC>` (refuse existing; 0700). `W/co` = `git archive
<pin>` from the DEV clone, `node_modules` symlinked to the live checkout's (it carries dev deps incl. `@playwright/test`
1.62.1; Chromium build 1234 in `~/.cache/ms-playwright`), a 0600 read-only copy of the live `.env`. Kit (336
backup scripts copied from the pin's `docs/v2/evidence/issue336-.../scripts/`, the P1a tools, new drivers) in `W/kit`.

S3. **Backup**: `dev-backup-verify.sh dump W/backup-<UTC>` (one read-only `pg_dump` as `afldb_backup`, live counts and
ledger in a READ ONLY transaction, `SHA256SUMS`). New isolated cluster in `W/pg` on a free port (`ss -ltn` checked):
`isolated-pg init`, `start`, `roles`; `dev-backup-verify.sh verify W/backup-<UTC> W/co` → restore exit 0 / 0 stderr,
every count and ledger 119 equal, migrate "nothing to apply", privileges rc 0 → `BACKUP-VERIFIED`; `isolated-pg stop`.

S4. **Rollback artifact** (live checkout, read only): `tar -cf W/dev-app-7XGnYaTxKFx_34CKcRX_A.tar .next/BUILD_ID
.next/standalone`, after confirming no member matches `(^|/)\.env($|[.])` (if any does, exclude it and record);
`SHA256SUMS-app` in `W`; archived BUILD_ID = serving BUILD_ID.

S5. **Writer timers**: the gate's `ConflictTimers` (default `afldb-settle-afl-api`, `afldb-settle-afltables`,
`afldb-email-intake`): only `afldb-settle-afl-api.timer` exists (last start 9 Dec 05:09:51, next 10 Dec 05:12);
`-afltables` and `email-intake` have no unit start. Backup must be read after 05:09:51 (it will be). INFO:
`afldb-settle-afl-api-brownlow.timer` (every 5 min, runs `deploy/afldb-settle-afl-api-brownlow.sh` from the live checkout,
exits within 1 s off-season, unchanged by the diff) is not in the gate's list, as in the 379 and 385 deploys.

S6. **Pre-gate dry check (read-only, from `W/co`)**: `tsx tools/build/resolve-site-design.ts --check` must print
`{"design":"classic","source":"db"}`; `node deploy/release.mjs site-design-gate --resolved <that> --url
http://127.0.0.1:3100 --env-file .env` must print `classic unchanged` (the pre-388 serving build must read as Classic).
Either failing → record and STOP before the gate (the execute-phase gate would refuse with 48 after the checkout moved).

S7. **Approval window**: start = when S6 passes, end = start + 3 h (ISO `+11:00`).

S8. **Assess** (`deploy/sync-dev.ps1` run from `D:\dev\afldb-issue-388`, Windows PowerShell): `-Phase assess -RemoteRef
dev-issue-388-p1a -ExpectedBranch dev-issue-388-p1a -ExpectedUpstream origin/claude/issue-388-p1a -ExpectedRevision
63cfda76… -ExpectedLedgerBefore 119 -ExpectedLedgerAfter 119 -BackupDir W/backup-<UTC> -ArtifactArchive
W/dev-app-7XGnYaTxKFx_34CKcRX_A.tar -ApprovalWindowStart … -ApprovalWindowEnd … -SiteDesignPlayer david-mcmahon-3538`
(defaults otherwise, as 379: `-RestartMethod auto`, no `-Issue107Gate`, no `-AcceptSiteDesign`, no `-AllowDirtyServer`).
Exit 0 READY only → S9. Any FAIL/PREP: record the exact reason, STOP.

S9. **Execute**: the identical command without `-Phase assess`. Exit 0 required (fast-forward, `npm ci`, migrate nothing
to apply, parity 119/119, design gate `classic unchanged`, pinned build `{"design":"classic","source":"env"}`, build,
respawn, health, in-script `site-design-check` PASS on 4 workers, preserved state PASS). Any non-zero exit after the
checkout moved, or health/site-design-check failing: STOP, bounded diagnostics, no rollback without the owner.
Documented rollback (amended by F-001, section 6a: run from the pre-388 main worktree, and `site-design.build.json` must be
removed by an owner-approved hand step): `sync-dev.ps1 -RemoteRef dev-v2-main -ExpectedBranch dev-v2-main -ExpectedUpstream origin/main
-ExpectedRevision 0fed73d17e1283675751c162d1f31ee872113543 -ExpectedLedgerBefore 119 -ExpectedLedgerAfter 119` with a fresh
verified backup, an artifact of the then-serving build and a new window (assess first); `dev-v2-main` stays at `0fed73d1`
(no fetch-induced fast-forward: the gate pins the revision). The archived `7XGnYaTx…` tar is the recovery copy.

## 4. The three P1a checks (live DEV cluster, on the host, `127.0.0.1:3100` / `localhost:3100` only)

C-a. **Real gate result**: assess and execute record paths, exit codes, new BUILD_ID, respawn PIDs, health, the in-script
`site-design-check` lines (`SITE DESIGN CHECK PASS classic`).

C-b. From the live checkout: `node deploy/release.mjs site-design-check --url http://127.0.0.1:3100 --expect classic
--season 1964 --club fitzroy --player alan-ruthven-174 --workers 4 --expect-build <new BUILD_ID> --env-file .env` (read
only) → last line `SITE DESIGN CHECK PASS classic`. (A second cold player, so the gate's player is not the only one proved.)

C-c. **5.5 on the DEV cluster** (from `W/co`, `AFLDB_E2E_BASE_URL=http://localhost:3100`, `AFLDB_E2E_LOOPBACK_ONLY=1`
black-hole proxy plus each spec's route guard, `AFLDB_E2E_RUN_TAG=afldb-issue388-p1a-dev`, beta epoch from `.env` else 1,
secrets from 0600 files into the environment only):
- Temp admin id 21: census; reset password and TOTP with `tools/admin/create-admin.ts` (the tool's reset, which revokes
  live sessions) after asserting the id is 21; secrets 0600 in `W/secret`.
- `site.frontend_design` read (read-only, app role) before: must be `classic`.
- `--project=site-design-preview` (setup + 8 preview tests: start/full load/banner/`private, no-store`/both cookies
  stored with attributes; staff screens; Exit full load and both cookies gone; claim expiry; soft navigation after Exit;
  cross-origin replay refused; staff catch-alls 404). A missing stored Secure `__prerender_bypass` → STOP.
- Captures: `--project=capture-1440 --project=capture-390`, `AFLDB_E2E_CAPTURE_BANNER=1`, routes `/` (public, beta
  cookie), `/about` (public), `/admin/login` (anon), `/beta` (anon). Light is the declared set; the spec also takes dark.
- `--project=setup` then `--project=site-design-signout --no-deps` (sign-out while previewing).
- Ordinary session: a read-only fetch script (`W/kit/dev-html.cjs`) requests `/`, `/about` with only a minted beta cookie
  and `/beta`, `/admin/login` with no cookie: Classic markers present, no `data-site-design`, no `data-preview-banner`;
  normalised (frozen P1.0 normaliser, build id substituted) and compared with the P1a candidate's `normSha256` in
  `p1a/results/html-compare.json`. Computed styles compared with the P1a candidate captures
  (`reports/ui-evidence/2026-12-08-issue388-p1a/cand/computed-style.{1440,390}.json`) by `compare-styles.cjs`.
- `site.frontend_design` read after: must be `classic`. The specs never submit the save form.
- Then: revoke ALL id-21 sessions with `admin-sessions.cjs --revoke`, census shows 0 active; delete `W/secret`
  (address kept 0600). Count `nl_search_log` rows tagged `afldb-issue388-p1a-dev` and all rows created in the run
  window (read only; DEV's `.env` has no `AFLDB_NL_RUN_TAG=accept`, so tags are not honoured; no route used renders
  `/search?q=`). Nothing deleted.
- Stop the isolated cluster and any server/poller started; 0 listeners left on the ports used.

## 5. Visual evidence declaration (before apply)

Viewports 1440x900 and 390x844, light, ordinary session: `/`, `/about`, `/admin/login`, `/beta`; plus `/about` with the
preview banner on. Reference: the P1a candidate captures (`reports/ui-evidence/2026-12-08-issue388-p1a/cand/`). Images to
`reports/ui-evidence/2026-12-09-issue388-p1a-dev/` (gitignored), hashes in the addendum. Same design (Classic), no
expected difference other than the 390 home-page height rule R5.

## 6. Records

Addendum `issues/open/AFLDB-ISSUE-388-evidence/p1a/ADDENDUM-20261209-dev-deploy.md` (+ `results/dev-*.json|txt`, hashes;
no secrets, no staff HTML); plan section 4 P1a row (COMPLETE only if every criterion passes); `issues.md` ISSUE-388
entry and Open Issues row; `IssuesIndex.md` (LF); session summary SS00013. Local commit on `claude/issue-388-p1a`, not
pushed. ISSUE-388 open; ISSUE-389 untouched. R4-388-07 (no HTTPS on DEV) is recorded as the owner's 9 Dec confirmation
that localhost is the accepted browser environment for this phase.

## 6a. Plan review (afldb-reviewer, 9 Dec 2026): PASS-WITH-MED, no CRIT/HIGH; dispositions

Return: `.phaneslight/returns/issue388-p1a-dev-deploy-20261209/01-reviewer-plan-review.md`.

| ID | Grade | Disposition |
|---|---|---|
| F-001 | MED | Accepted. **Rollback route amended:** run the rollback from a pre-388 `deploy/sync-dev.ps1` (the main worktree `D:\dev\afldb-i379` at `ecebec07`), not from the 388 worktree (its gate calls `tools/build/resolve-site-design.ts`, absent at `0fed73d1`: exit 48 after the checkout moved back). After the switch back, `site-design.build.json` (ignored only from the pin on) is a 12th untracked file: exit 46 at the end, then 40 on later `dev-v2-main` gates. Before that rollback's assess, the owner approves removing `/home/arm/projects/afldb/site-design.build.json` as a hand step (or accepts exit 46 for exactly that path and removes it afterwards). Not executed in this run. |
| F-002 | MED | Accepted. The driver (`p1a/tools/dev-deploy-host.sh` phase `pw`) sets `AFLDB_E2E_EVIDENCE_DIR=W/out/pw`, `AFLDB_E2E_BUILD_ID` (live BUILD_ID) and `AFLDB_E2E_AFLDB_ENV` (from `.env`). Acceptance: `preview-evidence.json` exists, `buildId` = the deployed BUILD_ID, both cookies recorded (`__prerender_bypass` `secure: true`), `guard.abortedRequests` 0. |
| F-003 | LOW | Accepted: S6 also runs `AFLDB_SITE_DESIGN=classic tsx tools/build/resolve-site-design.ts --check` → `{"design":"classic","source":"env"}`. |
| F-004 | LOW | Accepted: the 5-minute brownlow unit can trip exits 43/45. On 43: rerun unchanged. On 45, 49 or 51: STOP and report (the on-disk build is already new; a rerun needs an artifact of it). |
| F-005 | LOW | Accepted: the stored-design read passes on "row absent or value `classic`"; before and after must be identical, row presence included. |
| F-006 | LOW | Accepted: preview project = setup + 7 tests; `capture-834` added to the capture run (5.3 lists it). |
| F-007 | LOW | Already so: `SHA256SUMS-app` lists the bare basename. The window starts a few minutes in the past. |
| F-008 | INFO | Wording: "no check request left loopback" (the gate's own workstation GET of `http://10.0.40.100:8090/beta` is part of the gate). The id-21 password/TOTP reset is covered by the owner's 9 Dec brief. |

## 7. Stop conditions

Diff shows a migration, lockfile or unrelated runtime change; S6 fails; assess not READY; execute non-zero; a check
fails; the Secure draft cookie is not stored; the stored design is not `classic` before or after; any request leaves
loopback. Each: record the exact reason and stop. No `-AllowDirtyServer`, no `-AcceptSiteDesign`, no rollback without the
owner, no production, no push, no deletion of workspaces, branches or the temporary admin.
