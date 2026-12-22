<!-- DOC: Record of the 22 Dec 2026 DEV deploy attempt of origin/main 3439bb3f: STOPPED at the before-checks, no deployment run -->
<!-- DOC: Written by the orchestrator, 22 Dec 2026 (times UTC unless marked AEDT). Raw outputs in results/ and logs/, the host kit in kit/. No credentials. -->

# Cycle 22 Dec 2026: DEV deploy of `3439bb3f` (STOPPED before deploying)

**Verdict: STOPPED, NOT DEPLOYED.** Before-check 6 failed: the stored `site.frontend_design` on `afldb_dev` is **`footy-record`**, not
`classic`. DEV still serves release `3d3b89fbe0e7-Q8qYIkKA_0Wq6fSlsaJt6` (Classic) unchanged. `deploy/sync-dev.ps1` was not run, in either
phase. Production was not contacted.

Candidate: origin/main `3439bb3f3c5ebb369deb05b47315a0f8be7c8310` (merge of PR #94, tree `f270a540`): ISSUE-410, ISSUE-351, test/tooling.
Recipe followed: [`../issue-404-406-20261220/dev-deploy/DEV-APPLY.md`](../issue-404-406-20261220/dev-deploy/DEV-APPLY.md) and its kit, adapted
here as [`kit/c1222-dev.sh`](kit/c1222-dev.sh) (data phases dropped; `ledger`, `readiness`, `admins`, `prerendered` and `career` added) and
[`kit/career.cjs`](kit/career.cjs) (the ISSUE-410 check, prepared but only its read-only database half was run).

## 1. Why the run stopped

`site.frontend_design` was changed on DEV after the 21 Dec deploy. Read-only provenance
([`results/provenance-site-settings.txt`](results/provenance-site-settings.txt)):

| When (AEDT) | Event (actor `auth_users.id 4`, an active super_admin) |
|---|---|
| 21 Dec 10:46:30 | `admin.login` (session 157, expired 22:46 the same day) |
| 21 Dec 10:46:55 | `settings.design_selected` classic to `stats-desk` (`liveBuilt: classic`) |
| 21 Dec 10:48:21 | `settings.design_selected` stats-desk to `footy-record` (`liveBuilt: classic`) |
| 21 Dec 10:48:26 | `settings.saved` (15 more settings rows written by id 4 in one save; earlier values not compared; `grid_solver.audience` now `public`) |

The DEV deploy gate resolves the design a build bakes from the stored selection (`tools/build/resolve-site-design.ts`, source `db`; the
21 Dec execute console line 137: "the build bakes classic (db)"), and DEV's `.env` has no `AFLDB_SITE_DESIGN` pin. So a normal deploy now
resolves **footy-record** while DEV serves **classic**:

- without `-AcceptSiteDesign` the execute run would stop at exit 48 **after** it had already fast-forwarded the DEV checkout to `3439bb3f`
  and run `npm ci` and the (no-op) migration step, leaving the checkout ahead of the serving release;
- with `-AcceptSiteDesign footy-record` it would make Footy Record the LIVE design on DEV, which this task forbids.

Changing the stored selection back is also forbidden to this run. The `assess` phase was not run either: it does not evaluate the site
design (that gate runs only inside `execute`), so it would have reported READY for a deploy that cannot proceed as briefed.

**Owner decision needed (one of):** (A) re-select Classic in `/admin/settings` (stored value `classic`), then re-run this deploy with a fresh
backup; or (B) explicitly authorise Footy Record LIVE on DEV, then run with `-AcceptSiteDesign footy-record` and Footy Record after-checks.

## 2. Before-checks (22 Dec 05:27-05:31Z)

| # | Check | Result |
|---|---|---|
| 1 | Target | `streamanator`, unit `/etc/systemd/system/afldb.service` active (MainPID 4010875 since 21 Dec 07:22:10 AEDT), database `afldb_dev` (asserted by every read) **PASS** |
| 2 | Candidate | workspace clone at `3439bb3f3c5ebb369deb05b47315a0f8be7c8310`, contained in `origin/main`; `npm ci` rc 0 **PASS** |
| 3 | Ledger | `afldb_meta.schema_migrations` 119 rows, last `119_draftguru_gate_app_read.sql`; tree at `3439bb3f` 119 files, same last; nothing pending **PASS** |
| 4 | Backup | `afldb_dev-20261222T052907Z.dump` sha256 `3560fc44e0611f68694e1794950b7958b5ee50d80db67ed2bf3a2821e7f250ca`, ledger 119; restored into an isolated cluster (port 55479): `pg_restore exit=0 stderrLines=0`, all 18 table counts and the ledger equal, 0 pending, privileges rc 0, **BACKUP-VERIFIED**; copied with SHA-256 equality (11 files) to `/home/arm/backups/afldb-c1222-devdeploy-20261222T0527Z` (kept, 38 MB). Rollback target recorded: serving `3d3b89fbe0e7-Q8qYIkKA_0Wq6fSlsaJt6` **PASS** |
| 5 | Tooling | service runs `/home/arm/.nvm/versions/node/v22.23.2/bin/node deploy/server-cluster.mjs`, v22.23.2 **PASS** (release.mjs ledger status not reached: it runs inside the deploy) |
| 6a | Serving | checkout `dev-v2-main` `3d3b89fb`; `current` `3d3b89fbe0e7-Q8qYIkKA_0Wq6fSlsaJt6`, `previous` `9393220a2dcb-zOcOl6HUXK-JwUDVaeBuv`; health ok; 16 requests, 4 per worker, all `Q8qYIkKA_0Wq6fSlsaJt6` **PASS** |
| 6b | Timers | `afldb-settle-afl-api` last 22 Dec 05:06:30 AEDT, next 23 Dec 05:07:40 AEDT; Brownlow poll every 5 min (flag-gated, not a writer); others inactive **PASS** |
| 6c | Design | serving Classic on workers 1-4, 7 paths (`release.mjs site-design-check`, cold player `fred-bamford-4519`); readiness all true at the live checkout; release.json `siteDesign` classic (env). **Stored `site.frontend_design` = `footy-record` (updated 2026-12-20T23:48:21Z by id 4) FAIL** |
| 6d | Admins | id 21 super_admin **disabled** (2026-12-19T01:22:02Z), 0 active sessions, 108 sessions all revoked; `auth_users` 6; active: 4, 10, 13 (super_admin), 19 (admin); disabled: 21, 40; 0 active sessions on any account **PASS** |
| 6e | Telemetry | `nl_search_log` 2295 (2294 on 21 Dec; the extra row predates this run), `app_health_events` 73, tagged rows 0 **PASS** |
| 6f | Fingerprints | [`results/fp-pre.txt`](results/fp-pre.txt): 19 tables count + md5 (players, career stats, seasons, list members, clubs, matches, coaches, match_coaches, Hall of Fame, overrides, edits, link resolutions, auth users/sessions, invites, site_settings, ledger, AFLW players/careers) + 3 counts **RECORDED** |

## 3. After the stop (05:31Z): nothing changed

Same serving release, BUILD_ID, MainPID, 4 workers, health, ledger 119, admin census, stored design (still `footy-record`, same `updatedAt`),
telemetry (2295 / 73) and timers; `fp-post-stop.txt` is byte-identical to `fp-pre.txt`
([`logs/07-after-stop-checks.log`](logs/07-after-stop-checks.log)). Only listener `127.0.0.1:3100` (node); 0 browser processes.

## 4. ISSUE-410 expectations on `afldb_dev` (read-only, for the retry)

R = max(`matches.season`) = **2026**, `seasons.status` 2026 = `complete`, so the open season O = **2027**. `season_list_members`: 4 rows, all
2027, all Adelaide. Expected per slug ([`results/career-facts-pre.json`](results/career-facts-pre.json); every slug exists on DEV):

| Slug | Games | Expected years | Expected status |
|---|---|---|---|
| jordan-dawson-7826, rory-laird-11386, izak-rankine-6113, jake-soligo-6693 | 178, 289, 127, 107 | 2017–2026, 2013–2026, 2020–2026, 2022–2026 | Listed with Adelaide for 2027 |
| scott-pendlebury-11724, steele-sidebottom-11982, patrick-dangerfield-10244, jack-darling-6219 | 442, 375, 379, 342 | 2006–2026, 2009–2026, 2008–2026, 2011–2026 | 2027 status not recorded |
| corey-wagner-3064, lincoln-mccarthy-8817, flynn-perez-4284 | 73, 159, 31 | 2016–2026, 2012–2026, 2020–2026 | 2027 status not recorded |
| jagga-smith-13290, michael-sellwood-13354 | 25, 24 | 2026 | 2027 status not recorded |
| travis-boak-12808, todd-goldstein-12457 | 387, 345 | 2007–2025, 2008–2025 | none |
| kevin-bartlett-8193 | 403 | 1965–1983 | none |
| fred-rodriguez-13364, riley-onley-13365 | 0 | — | none; notice "No senior VFL/AFL match is recorded for this player." |

Observed rendering was **not** checked: the new code was never deployed. The AFLW and R-005 checks were not run.

## 5. Files

| Path | What |
|---|---|
| `kit/` | host driver, career check, the reused census/settings/telemetry readers, the provenance query |
| `results/` | raw outputs pulled from the host workspace before it was removed (no `.env`, no dump) |
| `logs/` | console of each host phase in order (01-08) |
| `SHA256SUMS` | every file above |

Resources: host workspace `/mnt/ssd/afldb-c1222-devdeploy-20261222T0527Z` (clone, isolated cluster, stopped) **removed** after a check that
no process had its working directory inside it and no `postmaster.pid` remained; port 55479 free. **Kept:** the verified backup
`/home/arm/backups/afldb-c1222-devdeploy-20261222T0527Z` (state of `afldb_dev` at 05:29Z, unchanged since; at the retry, take a fresh one if
the stored design changes or 12 h pass, as the gate requires).
