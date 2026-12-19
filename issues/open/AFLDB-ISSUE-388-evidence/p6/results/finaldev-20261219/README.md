<!-- DOC: ISSUE-388 P6 final DEV deploy of c0696402 (readiness flags, RA-01, F-002), 19 Dec 2026: steps, checks and results -->
<!-- UPDATED: 2026-12-19 -->
# ISSUE-388 P6 final DEV deploy, 19 December 2026 (09:00-09:24Z)

Authority: owner, 19 Dec 2026, section 8 (`../../OWNER-DECISIONS-20261219-COMPLETION.md`). Main session (completion run, orchestrator 11).
Production not accessed. Admin 21 not enabled, no credential reset, no sign-in, the stored design selection unchanged, no
`-AcceptSiteDesign`.

## What was deployed

PR #78 (head `6a0b4fde`, 9 commits on `cfd27c9b`; files checked before the merge: 9 code and test files plus records) merged with one
head-guarded API call (method `merge`): `origin/main` = **`c0696402165fd257306ed8647bed646891fc4f5e`** (tree equal to `6a0b4fde`).
DEV: `deploy/sync-dev.ps1 -Phase assess` (READY), then **one** `-Phase execute`, pinned to `c0696402`, `-ExpectedLedgerBefore 119
-ExpectedLedgerAfter 119`, backup below, `-SiteDesignPlayer ced-hay-2550`, window 09:02:31Z-11:03:31Z. Exit 0.

| Item | Value |
|---|---|
| Release | **`c0696402165f-6JMvTHwB5DFXw-6e6Zp4c`** (BUILD_ID `6JMvTHwB5DFXw-6e6Zp4c`, 13,053 files), `release.mjs` VERIFY PASS, STATUS PASS |
| Previous (rollback) | `8cac2953a4a6-lGt3nUklaZtsbW2xsln5s` (verified release) |
| Site design baked | classic (the gate: "site design unchanged: DEV serves classic; the build bakes classic") |
| Restart | unit respawn (MainPID 305032 to 1442780), health ready after 3 s |
| Migrations | 119 to 119, nothing applied, parity PASS |
| Gate records | `20261219T090337Z-...-assess-1423830.txt`, `20261219T090427Z-...-execute-1427903.txt` |

## Backup (B0)

Taken 09:02:24Z, restore-checked into isolated PostgreSQL 16 on 55492: `pg_restore` exit 0, 19 of 19 counts equal, ledger 119, migrate
0 pending, privileges rc 0, `BACKUP-VERIFIED` (`backup-verify.txt`). Copied with SHA-256 check to `/home/arm/backups/afldb-i388-p6-dev-20261219T090224Z`
(13 files, `VERIFIED.txt`, `SHA256SUMS-COPY`): the newest verified DEV recovery backup; rolls back to `8cac2953`.

## Checks after the deploy (`host-phases.txt`)

| Check | Result |
|---|---|
| Serving release | `current` = the new release; live checkout and `release.json` name `c0696402`; four workers answer BUILD_ID `6JMvTHwB5DFXw-6e6Zp4c`; health ok |
| Classic on all four workers (LA5) | `site-design-check --expect classic` PASS twice: in `sync-dev` (cold `ced-hay-2550`) and from the host kit (cold `bill-strickland-1659`): 7 paths, `cache=HIT`, workers 1-4 |
| Anonymous body | 186 routes, 0 failing, no `data-ds-page` and no design class anywhere; every answer from BUILD_ID `6JMvTHwB5DFXw-6e6Zp4c` |
| SEO | 206 comparisons, 0 different |
| Stored selection (read-only) | `site.frontend_design` = `"classic"`, `updated_at` 2026-12-14T10:58:44Z (unchanged) |
| Readiness flags | The deployed server bundle holds `{classic:!0,"footy-record":!0,"stats-desk":!0,"club-archive":!0}` (2 occurrences); the live checkout's `src/lib/site-design-names.ts` has all four `true`. **Not seen in `/admin/settings`**: that needs a sign-in, and admin 21 stays disabled (owner); anonymous `/admin/settings` answers 307 to `/admin/login` |
| Release gates | unchanged (code diff: none under `deploy/`; LA3 tests in `../final-validation-summary-20261219.md` G) |
| Admin 21 | `disabled: true` (since 2026-12-19T01:22:02Z), 0 active sessions, before and after |
| Run tag | NOT ACCEPTED on all four workers (no NL instance on the cluster) |
| Telemetry | tagged 0, `nl_search_log` 2,294, `app_health_events` 73 before and after; every cluster pass delta 0 |
| Leftovers | no Chromium/Playwright process |

**Corrections disclosed.** (1) The first pre-deploy attempt refused at `ws` (the phase log was written in the workspace root, which the
freshness check forbids); its unverified dump was removed with the workspace and the run repeated in a fresh workspace. (2) The first
post-deploy `body` and `seo` passes answered from the pre-deploy fetch cache (same pass id), so they did not test the new release; the cache
was moved aside (`fetch-cache-pre`) and both re-run (`post2-body`, `post2-seo`: 0 cached answers). Only the re-runs count. (3) `pg-up`
refuses a checkout holding `.env`: the copy was shredded before the backup check and copied again after.
