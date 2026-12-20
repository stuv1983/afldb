# S1 DEV baseline (read-only), ISSUE-404/406 run

Taken by W-ENV on 2026-12-20 16:45-16:46Z (host `streamanator`, workspace `/mnt/ssd/afldb-i404-env-20261220T1650`). Read-only throughout: no DEV write, no deploy, no backup created, no admin change. Raw outputs are in the sibling `s1-*.txt` files.

## Verdict: MATCHES the expected baseline on every item; no divergence that matters

| Item | Expected | Observed | Verdict | Raw |
|---|---|---|---|---|
| Served release (`current`) | `9393220a2dcb-zOcOl6HUXK-JwUDVaeBuv` | `releases/9393220a2dcb-zOcOl6HUXK-JwUDVaeBuv` | match | s1-state.txt |
| BUILD_ID (standalone) | `zOcOl6HUXK-JwUDVaeBuv` | `zOcOl6HUXK-JwUDVaeBuv`; release.json `buildId` equal | match | s1-state.txt |
| `previous` pointer | `c0696402165f-6JMvTHwB5DFXw-6e6Zp4c` | `releases/c0696402165f-6JMvTHwB5DFXw-6e6Zp4c`, BUILD_ID `6JMvTHwB5DFXw-6e6Zp4c` | match | s1-state.txt |
| Revision of the release | 9393220a | release.json `revision` `9393220a2dcbd49a2f1b696b9ae232066a032a16`; live checkout `dev-v2-main` HEAD identical; `afldbEnv` development; `migrationHead` `119_draftguru_gate_app_read.sql`; `siteDesign` classic (source env) | match | s1-state.txt |
| Release list | current and previous retained | 13 release directories (including current and previous); `events.log` last ops: build-pass, promote (`siteDesign` classic to classic, unchanged), status-pass, all 2026-12-19 | match | s1-state.txt |
| Service and health | active, health ok | `afldb` active/running (MainPID 1998942, started 2026-12-20 01:40:34 AEDT); `/api/health` `{"status":"ok","database":"ok","latencyMs":15}` | match | s1-state.txt |
| Four workers on one build | workers 1-4, one BUILD_ID | 12 health probes: workers 1,2,3,4 (3 each), every one `x-afldb-build: zOcOl6HUXK-JwUDVaeBuv` | match | s1-state.txt |
| Classic on all four workers | `site-design-check --expect classic` PASS | `deploy/release.mjs site-design-check`, 4 workers, 7 paths: all PASS, design=classic, workers 1,2,3,4 on every path (404 probe included); final line `SITE DESIGN CHECK PASS classic`, rc 0 | match | s1-sdcheck.txt |
| Stored `site.frontend_design` | classic (double-encoded; decoded by `fromStore`, ISSUE-393) | row stored, `rawType` string, decodes to `"classic"`, `updatedAt` 2026-12-14T10:58:44Z (unchanged since P5) | match | s1-settings.txt |
| Readiness in code | footy-record, stats-desk, club-archive READY | `src/lib/site-design-names.ts` (worktree, and `git show 9393220a:` of the live checkout): classic, footy-record, stats-desk, club-archive all `true` | match | s1-ready.txt |
| Readiness as reported by DEV | all four true | Serving release's built server chunks carry the all-true object (`app/admin/settings/page.js`, `chunks/3143.js`); zero server files carry a false design entry | match | s1-ready.txt |
| Admin 21 | disabled, 0 active sessions | `disabled: true` (`disabledAt` 2026-12-19T01:22:02Z), role super_admin, 108 sessions total, 0 not revoked, 0 active, `auth_users` 5 rows; census verdict `after-deactivation` pass | match (identical to `shared-fixes-20261219/results/s1-admin21-before.json`) | s1-admin21.txt |
| Search-log / telemetry | `s1-telemetry-before.json` of the previous run | `nl_search_log` 2,294, `app_health_events` 73, `max(id)` 8,115, identical to the previous run's baseline (no growth since) | match | s1-telemetry.txt |

## Backups under `/home/arm/backups` (nothing created)

| Directory | Contents | Dump size | Dated | Restore-verification record |
|---|---|---|---|---|
| `afldb-shared-fixes-dev-20261219T1428Z` (newest) | `afldb_dev-20261219T143020Z.dump` | 39,232,307 B (38 MB dir) | dump 2026-12-19T14:30:20Z (dir mtime 2026-12-20 01:31 AEDT) | YES: `VERIFIED.txt` `BACKUP-VERIFIED 2026-12-19T14:31:21Z`: isolated PG 16 restore, `pg_restore` exit 0, 19/19 counts equal, ledger 119, migrate 0 pending, privileges rc 0; taken before the 9393220a deploy, rolls back to c0696402. `sha256sum -c SHA256SUMS`: dump, dump.json, live-counts.json all OK today. |
| `afldb-i388-p6-dev-20261219T090224Z` | dump 39,232,307 B | | 2026-12-19 | VERIFIED.txt present |
| `afldb-i388-p6-dev-20261218T201327Z` | dump 39,231,637 B | | 2026-12-19 | VERIFIED.txt present |
| `afldb/` (722 MB) | 15 older dumps (25-34 MB), 20 Aug - 26 Sep 2026, plus 3 `afl-api-dev-regeneration-*.json` | | to 2026-10-01 | none |
| `i388-p6-b2b5-removal-20261219.log` | log | 1 KB | 2026-12-19 | n/a |

`/mnt/ssd` has 456 GB free (49% used). The orchestrator creates the S8 backup; none was made here.

## Observations (none is a divergence)

- `/`, `/seasons/1964` and `/clubs/fitzroy` reported `cache=STALE` on this run (the earlier shared-fixes run saw `HIT`): ordinary ISR staleness after the idle day; the design and the build id were correct on all four workers. `/about`, `/privacy`, the player page and the 404 were `HIT`.
- The live checkout has the same untracked files as before (`.afldb-release-route`, two `.env.bak-*`, two 2026-09-15 settle manifests); nothing tracked is modified. Not touched.
- `origin/main` is `e042beca`, one merge ahead of the deployed `9393220a` (PR #82, per the run notes; content not examined here); the deployed revision is the one named in the brief.
- Times above are UTC from the DEV host clock (`date -u`).
