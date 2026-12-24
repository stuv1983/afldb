<!-- DOC: ISSUE-404/406 S8 record: the one DEV release-route deploy, the ISSUE-404 data packets applied to afldb_dev, and every check after them -->
<!-- DOC: Written by the successor orchestrator, 21 Dec 2026 (AEDT; times below are UTC on 20 Dec). Raw outputs in results/, the host kit in kit/. No credentials. -->

# ISSUE-404/406 S8: DEV deploy and data application (20 Dec 2026 UTC = 21 Dec AEDT)

Authority: [`../OWNER-BRIEF.md`](../OWNER-BRIEF.md) (normal DEV deployment and the controlled DEV data corrections of its section 5) and the
main-session rulings recorded in the plan (`documentation/plans/PLAN-issue404-406-20261220.md` section 4). Production was not accessed.
Order followed: fresh restore-verified backup, then ONE release-route deploy of the merged main, then packets 00, 01, 02, then re-read,
fingerprints, ISR refresh, checks, and the Classic `/coaches` recapture.

Host workspace (disposable, removed at S9): `/mnt/ssd/afldb-i404-dev-20261220T2009Z` (clone of `3d3b89fb`, `npm ci` rc 0, Playwright 1.62.1,
Chromium 151.0.7922.34). Driver: [`kit/i404-dev.sh`](kit/i404-dev.sh) (phases named below). Raw outputs: [`results/`](results/).

## 1. Before the deploy (20:09-20:11 UTC)

| Check | Result |
|---|---|
| Writer timers | `afldb-settle-afl-api` next Tue 22 Dec 05:06 AEDT; the Brownlow poll (flag-gated, not a writer) every 5 min; others inactive. No writer due in the window. |
| Serving | checkout `dev-v2-main` `9393220a`; current `9393220a2dcb-zOcOl6HUXK-JwUDVaeBuv`; previous `c0696402165f-6JMvTHwB5DFXw-6e6Zp4c`; health ok; 4 workers on `zOcOl6HUXK-JwUDVaeBuv` |
| Backup | `afldb_dev-20261220T201043Z.dump` (sha256 `0e0e773f8940952722f04e0b458adf0f2758ea28ca7d20791bc1f176c78c72f4`), ledger 119; restored into an isolated cluster: `pg_restore` exit 0, every table count equal, ledger equal, 0 pending migrations, privileges rc 0, **BACKUP-VERIFIED**; copied with SHA-256 equality (11 files) to `/home/arm/backups/afldb-i404-dev-20261220T2009Z` (kept) ([`results/backup-verify.txt`](results/backup-verify.txt)) |
| Admin 21 | disabled since 2026-12-19T01:22:02Z, role super_admin, 0 active sessions; `auth_users` 5 ([`results/admin21-census-201125.json`](results/admin21-census-201125.json)) |
| Stored design | `site.frontend_design` = `classic` (updated 2026-12-14T10:58:44Z) |
| Telemetry | `nl_search_log` 2294, `app_health_events` 73 |
| Fingerprints | [`results/fp-pre-deploy.txt`](results/fp-pre-deploy.txt) (10 tables, count + md5) |
| Facts | [`results/facts-pre-deploy.txt`](results/facts-pre-deploy.txt): Hall of Fame 343 active / 0 void / 34 Legends / 245 linked; Adamson, Carr, Fraser 0 match rows; four source spellings |

Deployed code is safe with unrepaired data (checked before the deploy): `data/awards/hall-of-fame.csv` is not read at run time; the coach
list renders "not recorded" for any coach without a match row; no deploy step runs an awards or coach importer.

## 2. The deploy (`deploy/sync-dev.ps1`, release route)

- Assess (20:11:54Z): exit 0, gate READY, every check PASS ([`sync-dev-assess-console.txt`](sync-dev-assess-console.txt); host record
  `/mnt/ssd/afldb/records/deploy-preflight/20261220T201154Z-streamanator-9393220a2dcb-assess-3991425.txt`).
- Execute (20:12:54Z to 20:23Z): **exit 0**. Migrations 119 to 119. `RELEASE READY` 13,055 files, manifest `41e412aa0783…`.
  **DEPLOYED `3d3b89fbe0e7-Q8qYIkKA_0Wq6fSlsaJt6` (BUILD_ID `Q8qYIkKA_0Wq6fSlsaJt6`), revision `3d3b89fbe0e76187e4f11e1792a8700e7d078ceb`;
  rollback (previous) `9393220a2dcb-zOcOl6HUXK-JwUDVaeBuv`.** Restart through the unit's Restart= policy (InvocationID `af11e19e…` to
  `af3b69e0…`); health ready after 2 s; in-script `SITE DESIGN CHECK PASS classic` (4 workers, 7 paths); "site design unchanged: classic";
  `-AcceptSiteDesign` not passed ([`sync-dev-execute-console.txt`](sync-dev-execute-console.txt); host record
  `/mnt/ssd/afldb/records/deploy-preflight/20261220T201254Z-streamanator-9393220a2dcb-execute-3995626.txt`).
- The release tool printed its standing warning "needrestart hold missing for afldb and postgresql" (pre-existing host state, not changed).
- After (20:23:56Z, phase `state`): checkout `dev-v2-main` `3d3b89fb`; MainPID 4010875; health ok; 12 fresh requests, 3 per worker, every
  one `x-afldb-build: Q8qYIkKA_0Wq6fSlsaJt6`. Fingerprints unchanged since before the deploy (`fp-pre-apply` = `fp-pre-deploy`).
- Extra site-design check on a cold player (`lachlan-keeffe-8368`, absent from the prerender manifest and the ISR store): PASS classic,
  7 paths, workers 1-4 ([`results/site-design-check-classic-lachlan-keeffe-8368.txt`](results/site-design-check-classic-lachlan-keeffe-8368.txt)).
- Readiness: `SITE_DESIGN_READINESS` all true in `src/lib/site-design-names.ts` at the deployed revision and in 2 compiled server files of the
  release; no compiled `false` for Footy Record, Stats Desk or Club Archive. Stored design still `classic`, `updatedAt` unchanged.

## 3. Data application on `afldb_dev` (20:24 UTC), as `afldb_owner`, each packet one transaction with its guards

Packets were run from the merged clone (`docs/v2/evidence/issue-404-406-20261220/data-repair/` at `3d3b89fb`) with `-v expected_db=afldb_dev`
and `ON_ERROR_STOP` (phase `sql`; sha256 of each file in its output). Read-only verifies before: [`results/sql-verify-hof-pre.txt`](results/sql-verify-hof-pre.txt),
[`results/sql-verify-coach-pre.txt`](results/sql-verify-coach-pre.txt).

| Packet | sha256 (first 12) | Result (NOTICE) |
|---|---|---|
| `00-actor-apply.sql` | `95f21a242386` | `ACTOR CREATED: auth_users.id 40 (system-data-corrections@afldb.com), role super_admin, disabled, no password, no TOTP; 1 write` |
| `01-hof-apply.sql` | `c9d5208a7bc2` | all 10 rows `before`; `APPLIED: 10 hall_of_fame rows updated (row count unchanged at 343), 6 overrides, 10 audit rows, 1 link decision, actor auth_users.id 40` |
| `02-coach-apply.sql` | `0c83b45ea7fc` | `D APPLIED: 11 match_coaches + 11 data_overrides + 11 data_edits rows (actor auth_users.id 40, coach 315, club 16)`; `G APPLIED: 4 coaches + 4 players display_name updates, 8 data_overrides + 8 data_edits rows`; `COACH REPAIR VERIFIED IN TRANSACTION: match_coaches 32034 -> 32045, data_overrides 128 -> 147, data_edits 18 -> 37; every untouched row ... is byte-identical` |

**Actor role.** `auth_users.id 40` carries role `super_admin` because the established implementation requires it: the correction
capabilities `data.coaches.edit`, `data.playerLinks` and `data.dataEditor` are SUPER_ADMIN_ONLY (`src/lib/auth/capabilities.ts:71-96`), and
the attribution columns (`data_overrides.admin_user_id`, `data_edits.admin_user_id`, `player_link_resolutions.admin_user_id`) name the account
that holds the capability. The account cannot sign in: `disabled_at` set at creation, no password hash, no TOTP, 0 sessions (re-read below).
Accepted by the main session as "required by the established implementation" (S0-01 Option 1).

**Rows written (ids from phase `ids`, [`results/ids.txt`](results/ids.txt)).**

| Table | ids | What |
|---|---|---|
| `auth_users` | 40 | the actor |
| `hall_of_fame` | 42, 47, 48, 64, 87, 263, 287, 313, 317, 327 | A: 47 unlinked; B: 42/48/64 Legend 1996/1996/2020, 313/317/327 void; C: 263, 287 separators (287 career); E: 87 Hudson + 1977 |
| `data_overrides` | 251-253 (`hall_of_fame` correction), 254-256 (lifecycle), 257-267 (`match_coaches` assignment), 268-271 (`coaches` identity), 272-275 (`players` name) | 25 rows |
| `data_edits` | 11-17 (`hall_of_fame_corrected`), 18-20 (`hall_of_fame_voided`), 21-31 (`matches` coach_assignment), 32-35 (`coaches` identity), 36-39 (`players` name) | 29 rows |
| `player_link_resolutions` | 54 | `hall_of_fame` 47, `confirmed_unlinked` |
| `match_coaches` | 11 new rows | coach 315, club 16, matches 3815, 3818, 3828, 3830, 3840, 3843, 3851, 3854, 3862, 3870, 3876 |
| `coaches` / `players` | 270, 350, 363, 368 / 10597, 10180, 7673, 4738 | `display_name` apostrophes |

**Independent re-read after apply** (separate session, phase `facts`, [`results/facts-post-apply.txt`](results/facts-post-apply.txt)):
Hall of Fame 343 total, 340 active, 3 void, 34 active Legends, 241 linked, 99 unlinked; rows 42/48/64 Legend 1996/1996/2020 and linked
(5335 resolved, 5744 unique, 7600 resolved); 47 unmatched with no player; 313/317/327 void; 87 `1967-1974, 1977, 1963-1966, 1975-1976,
1978-1979, 1981`; 263 `East Brunswick Scorpions (VWFL) | St Albans Spurs (VWFL)`; 287 `Adelaide (AFLW) | Port Adelaide (AFLW)`,
`2017-2022 (S6), 2022 (S7)-2023`. Coaches: Adamson 315 11 games 1940-1940; Len Thomas 236 unchanged (25, 1939-1940); Carr 243 and Fraser 293
0 match rows (not written). Coaches 270/350/363/368 `Peter O'Donohue`, `Paddy O'Brien`, `John O'Neill`, `Gary O'Donnell`; players 4738,
7673, 10180, 10597 the same names with their slugs unchanged (`gary-odonnell`, `john-oneill`, `paddy-obrien`, `peter-odonohue`). Coaches
without a match row 3 to 2. Actor 40: super_admin, disabled, no password, no TOTP, 0 sessions.

**Unrelated rows.** The packet verifies' "outside the targets" fingerprints are equal before and after: `hall_of_fame` excluding the 10
targets (333 rows, `d2861ba7…`), `player_link_resolutions` excluding hof 47 (53, `293995e1…`), `auth_users` excluding the actor (5,
`REDACTED (ISSUE-362)`), `match_coaches` excluding the targets (32034, `cf3758cf…`), `coaches` excluding the targets (382, `03c799d4…`), `players`
excluding the targets (13361, `ac423d5d…`) ([`results/sql-verify-hof-post.txt`](results/sql-verify-hof-post.txt),
[`results/sql-verify-coach-post.txt`](results/sql-verify-coach-post.txt)). `auth_sessions` (150) and `admin_invites` (2) table fingerprints
are unchanged ([`results/fp-post-apply.txt`](results/fp-post-apply.txt)).

**Repeat (idempotence).** 00 `ACTOR VERIFIED, UNCHANGED ... 0 writes`; 01 all 10 rows `after`, `ALREADY APPLIED ... nothing written`;
02 `ALREADY APPLIED, 0 writes` (D1-D11, G1-G4 all `after`). Table fingerprints after the repeat are identical to those after the apply
(`fp-post-repeat` = `fp-post-apply`).

No STOP occurred; nothing was forced. No Carr or Fraser coaching data was written.

## 4. ISR refresh

Method (AFLDB-ISSUE-134/376, the established route): the loopback fan-out `POST /api/internal/revalidate-season` through the library
`revalidateSeason` (`src/lib/acquisition/season-revalidation.ts`), driven by [`kit/reval.mts`](kit/reval.mts) with the live `.env`
(secret never printed): season 1940 plus the player pages `/players/paddy-obrien-10180`, `/players/peter-odonohue-10597`,
`/players/john-oneill-7673`, `/players/gary-odonnell-4738`, `/players/graham-farmer-5335`, `/players/haydn-bunton-5744`, then a second call
for `/players/john-kennedy-7600` (the route takes at most 6 player paths). Both: `REVALIDATED ... workers reached 4,1,3,2 of 4`
([`results/reval.txt`](results/reval.txt); the first attempt failed to compile as CommonJS and wrote nothing, then the helper was run as ESM).
`/hall-of-fame` and `/coaches/[slug]` are dynamic and need no refresh. `/coaches` (ISR, `revalidate = 3600`) cannot be named by that route
(canonical `/players/` paths only) and the admin revalidate routes need a super-admin session (admin 21 stays disabled), so it was refreshed
by its own time window: built at 20:21:21Z, requested on every worker after 21:21:21Z until every worker served the corrected page.

Cross-worker content check ([`kit/isrcheck.cjs`](kit/isrcheck.cjs), checks [`kit/isr-checks.json`](kit/isr-checks.json); fresh TCP connection
per request so requests rotate over the 4 workers; 12 requests per path):

| Round | Time (UTC) | Result |
|---|---|---|
| r1 | 20:26 | ALLGOOD 12/12 on workers 1-4: the 7 player pages (apostrophe names; Farmer, Bunton Sr, Kennedy Sr "Legend (year)"), `/hall-of-fame`, `/coaches/jim-adamson-315`. `/coaches` 0/12 (still the build-time page, cache HIT) as expected ([`results/isr-r1.txt`](results/isr-r1.txt)) |
| trigger | 21:22:04 | 8 requests to `/coaches`, every worker answered `STALE` (background regeneration started on each) ([`results/isr-coaches-a.txt`](results/isr-coaches-a.txt)) |
| r2 | 21:22:30 | **ALLGOOD on every path**, `/coaches` 12/12 on workers 1-4, cache HIT ("2 more are listed with no match recorded") ([`results/isr-r2.txt`](results/isr-r2.txt)) |

## 5. Checks after the data (OB section 8)

All on DEV over loopback (`127.0.0.1:3100`, beta claim cookie signed as the release smoke does, consent declined), Chromium 151.

| Check | Result |
|---|---|
| Deployed revision / BUILD_ID | `3d3b89fbe0e76187e4f11e1792a8700e7d078ceb` / `Q8qYIkKA_0Wq6fSlsaJt6`; `current` = `3d3b89fbe0e7-Q8qYIkKA_0Wq6fSlsaJt6`, `previous` = `9393220a2dcb-zOcOl6HUXK-JwUDVaeBuv` (rollback) |
| Health, workers | 21:23Z: health ok; 4 workers, all `Q8qYIkKA_0Wq6fSlsaJt6`; MainPID 4010875 since 20:22:10Z; only listener `127.0.0.1:3100` (node); 0 Playwright/Chromium processes left |
| Design | Classic on all 4 workers (in-script check, 7 paths, and the cold-player check); stored `site.frontend_design` `classic`, `updatedAt` 2026-12-14T10:58:44Z (unchanged); readiness all true (FR/SD/CA READY) |
| Admin 21 | disabled (2026-12-19T01:22:02Z), 0 active sessions, 108 sessions all revoked, before and after ([`results/admin21-census-212322.json`](results/admin21-census-212322.json)); `auth_users` 5 to 6 (only the actor added) |
| Telemetry | `nl_search_log` 2294 to 2294, `app_health_events` 73 to 73 (no `/search` page was loaded; apostrophe search was checked through `/api/search/autocomplete`, which writes no telemetry) |
| Render checks ([`kit/dev-render.cjs`](kit/dev-render.cjs)) | **40 pass, 0 fail** after the `/coaches` window ([`results/render-final.txt`](results/render-final.txt)); before it, 39/1 with the single expected stale `/coaches` Adamson row ([`results/render-pre-coaches-window.txt`](results/render-pre-coaches-window.txt)) |
| Hall of Fame | Bunton Jr row present and NOT linked to `/players/haydn-bunton*`; Farmer, Bunton Sr, Kennedy Sr once each in Legends (1996, 1996, 2020) and once in All inductees (1996); Hudson `1967-1974, 1977, 1963-1966, ...`; Lee and Phillips separators, S6/S7 kept; summary "340 inductees, of whom 34 are Legends"; void rows not listed |
| Coaches | Adamson 315 `1940` / `11`; Carr and Fraser `—` / "not recorded"; sentence "384 people have coached a VFL/AFL match. 2 more are listed with no match recorded."; `/coaches/jim-adamson-315` 11 games, 1940 |
| Apostrophes | coach pages `/coaches/paddy-o-brien-350`, `peter-o-donohue-270`, `gary-o-donnell-368`, `john-o-neill-363` 200 with the apostrophe h1 and player links; player pages `/players/paddy-obrien-10180`, `peter-odonohue-10597`, `gary-odonnell-4738`, `john-oneill-7673` 200 with the apostrophe h1 and coach links |
| Old coach slugs | `/coaches/paddy-obrien-350`, `john-oneil-363`, `gary-odonnell-368`, `peter-odonohue-270` each 308 to the new slug |
| Search with/without apostrophe | autocomplete `o'brien` and `obrien` both include Paddy O'Brien; `gary o'donnell`/`gary odonnell`, `peter o'donohue`/`peter odonohue`, `john o'neill`/`john oneill` each return the player first |
| ISSUE-406 keyboard (Classic) | [`kit/dev-probe.cjs`](kit/dev-probe.cjs) mode `tab`, 30 Tab steps forward and 30 reverse: 14 routes (home, players, player, clubs, club, season, match, draft, records, Hall of Fame, Grid Solver, AFLW, not-found, coaches) at 390 and 1440 light, 1,591 steps; 8 routes at 390 dark, 466 steps: **0 wholly covered, 0 partly covered, 0 under fixed chrome**, 0 errors ([`results/probe-tab-light.json`](results/probe-tab-light.json), [`results/probe-tab-dark390.json`](results/probe-tab-dark390.json)). Pinned columns at 390 (mode `pinned`: `/players` 1 region, the club page 3 regions; the season page offered no pinned region): 90 steps, 0 covered ([`results/probe-pinned.json`](results/probe-pinned.json)) |
| Fingerprints | final = after repeat (no change after the checks) ([`results/fp-final.txt`](results/fp-final.txt)) |

**Classic `/coaches` recapture (closes S6-01).** [`kit/coaches-shot.cjs`](kit/coaches-shot.cjs), 21:23Z, served from the refreshed page
(cache HIT): 1440 light, 390 light, 390 dark; each a top and a Carr-row image. Facts per capture in
[`results/coaches-shots/after-deploy-classic-facts.json`](results/coaches-shots/after-deploy-classic-facts.json): Adamson `1940` / `11`,
Carr and Fraser `—` / `not recorded`, the "2 more" sentence, at every viewport. Inspected by the orchestrator: at 1440 the Games column reads
"not recorded" for Carr and Fraser in the table's monospace cell style; at 390 the Games column sits in the table's horizontal scroll region
(pre-existing table-wrap behaviour, the same for every row; "Expand table" shows it in full), with "not reco…" at the scroll edge. Images
are in the external archive (`ui-evidence-part2-20261221.tgz`, `coaches-shots/after-deploy-classic-*.png`), not in Git.
**VISUAL: VERIFIED (captured, Classic only)**; the other designs are not live on DEV and were captured on loopback builds at S5/S6.

## 6. Not done or not verified

- Production: nothing run (packets tracked by ISSUE-408).
- No rollback was exercised on `afldb_dev` (rollbacks were rehearsed on private copies, VALIDATION sections 1 and 6).
- Keyboard checks on DEV were Chromium only and Classic only (the live design); Firefox and WebKit are not installed on the DEV host for the
  service user and were not installed for this check. `/search?q=` result pages were not loaded (telemetry).
- Carr and Fraser still show "not recorded" on DEV (ISSUE-409); production shows 23 and 16.
- Cleanup: the host workspace `/mnt/ssd/afldb-i404-dev-20261220T2009Z` (clone, kit, outputs, the isolated restore cluster, stopped) was
  removed after 21:23Z, once a check showed that no process had its working directory inside it; the backup copy
  `/home/arm/backups/afldb-i404-dev-20261220T2009Z` is kept (rollback point for the data).
