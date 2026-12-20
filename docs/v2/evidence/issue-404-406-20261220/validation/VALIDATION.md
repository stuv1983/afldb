# ISSUE-404 / ISSUE-406 S6 consolidated validation (W-VAL), 21 Dec 2026

(Archived 21 Dec 2026: the PNG images and `.tgz` raw results of this run are not in the repository; they are in `D:\afldb-retained\issue404-406-20261221\ui-evidence-part1-20261221.tgz`, listed with per-file SHA-256 in `ui-evidence-part1-files.sha256`, see `../README.md` section 5. The extracted text and JSON stay here.)

Candidate: origin branch `claude/issue-404-406` at `fbddd075` (base `e042beca`), cloned fresh on the DEV host (`git rev-parse HEAD` = `fbddd07561a4158efa83ea60b70a9612a2735ab7`, `npm ci`, Node 22.23.2).
Everything ran in one workspace, `/mnt/ssd/afldb-i404-val-20261220T1855/`, **removed at the end** (nothing of mine left running; ports 3890-3899 and 55441 verified closed).

**What was and was not touched.** `afldb_dev`: ONE read-only `pg_dump -Fc` as `afldb_backup` with `default_transaction_read_only=on` (39,232,385 bytes, sha256 prefix `c88db4ac376268fe`), restored into a private PostgreSQL 16.16 cluster (own data dir, 127.0.0.1:55441, scram password in a 0600 file, roles recreated). **No write to `afldb_dev`, no production access, no commit/push/deploy.** The builds and loopback servers read only the private cluster (the disposable `.env` names it; no DEV credentials were put in any build). Telemetry rows written by `/search?q=` loads went into the disposable database only.

Raw evidence: `results/` (this folder), scripts: `tools/`, a few PNGs: `png/`.

## Totals

| Item | Result |
|---|---|
| 1 Combined rehearsal (00 then 01 then 02, repeats, importers, reverse rollback) | **PASS**. No guard tripped on the other packet's writes. Counts as expected (below). |
| 2 `npm run typecheck` | **PASS**, exit 0 |
| 2 `npm run lint:gate` | **PASS** (ratchet): 338 errors in 43 files = baseline 338 in 43 (identical to `s5a-lint-gate-cand.txt`) |
| 2 Unit vitest (all of `tests/`, excluding `tests/integration/**`) | 220 files, 14,464 tests: **82 failed**, 14,341 passed, 41 skipped; **all 82 in 8 files, environmental**; re-run of those 8 with the repo venv python: 389 tests, **3 failed** (all `draftguru-acquisition`, missing gitignored frozen sample), **identical on base `e042beca`**. New failures from the candidate: **0** |
| 2 Integration, repaired disposable `_test` DB | see per-suite table; **no failure attributable to candidate code**; 1 test fails only because the DB holds the repaired state (F-V5) |
| 3 Production builds, 4 designs at `fbddd075` | **4/4 built, rc 0** |
| 3 `release.mjs site-design-check --expect <design> --workers 4` | **PASS x4** (classic, footy-record, stats-desk, club-archive) |
| 3 Readiness / release-gate safeguards | `SITE_DESIGN_READINESS` block identical to base; no `frontend_design`/readiness/`site-design-check` line in the code, test or tooling diff; `deploy/`, `release.mjs`, `tools/build/`, `next.config.ts` unchanged vs `e042beca` (empty `git diff`) |
| 4 Render check of corrected data (Classic) | **36/36 PASS**; the same 36 checks also PASS on Footy Record, Stats Desk and Club Archive |
| 5 Engines covered | Chromium 151.0.7922.34 and Firefox 153.0 ran; **WebKit 26.5 downloaded but cannot launch** (missing system libraries, no root); prefers-reduced-motion emulated in Chromium |
| 6 Clean-up | all processes stopped by PID, cluster stopped and removed, workspace removed |

## 1. Combined rehearsal

Database `afldb_i404_val_rehearsal` (matches the packets' `^afldb_i404_[a-z0-9_]+_rehearsal$` allowlist) in the private cluster, packets run as `afldb_owner` with `-v expected_db=<db>`; the actor email is the default `system-data-corrections@afldb.com` (no `-v actor_email`). Packets are the committed files in `../data-repair/` at `fbddd075`.

Pre-state (from the dump): hall_of_fame 343 (all active, 34 legends, 245 linked / 98 unlinked), match_coaches 32,034, coaches 386, players 13,365, data_overrides 122, data_edits 8, player_link_resolutions 53, auth_users 5, no `system-data-corrections@` row; Adamson 0 games, Len Thomas 25 games (7 North Melbourne 1940), coaches without a match row 3 (Carr, Fraser, Adamson); the four names at source spelling.

| Step | Result (files in `results/rehearsal-main/`) |
|---|---|
| `00-actor-apply.sql` | `ACTOR CREATED: auth_users.id 40 ... super_admin, disabled, no password, no TOTP; 1 write` |
| `npm run db:issue404:ensure-corrections-actor -- --target afldb_i404_val_rehearsal` (owner DSN via `AFLDB_OWNER_DATABASE_URL`) | `action: verified, unchanged`, `writes: 0`, `transaction: COMMITTED (no writes)`, `PASS`: same row, nothing changed (`actor-tool.txt`) |
| `00-actor-apply.sql` again | `ACTOR VERIFIED, UNCHANGED ... 0 writes` |
| `01-hof-apply.sql` | all 10 rows `before`; `APPLIED: 10 hall_of_fame rows updated (row count unchanged at 343), 6 overrides, 10 audit rows, 1 link decision, actor auth_users.id 40` |
| `02-coach-apply.sql` (after 01) | `D APPLIED: 11 match_coaches + 11 overrides + 11 audit`; `G APPLIED: 4 coaches + 4 players ..., 8 overrides + 8 audit`; `match_coaches 32034 -> 32045, data_overrides 128 -> 147, data_edits 18 -> 37` (the 128/18 are 122/8 plus the HoF packet's 6/10, so the coach guards accepted the HoF writes) |
| `01-hof-verify.sql`, `02-coach-verify.sql` | rc 0. Outside-target fingerprints identical before and after (diff of the two outputs shows only the expected rows) |
| all three applies again | `ACTOR VERIFIED, UNCHANGED 0 writes`; `ALREADY APPLIED ... nothing written`; `ALREADY APPLIED, 0 writes`; full fingerprint set identical before/after the repeats (`fp-applied` = `fp-reapplied`) |
| Importers on a **copy** made from the repaired DB (`afldb_i404_valimp_rehearsal`) | `import_awards.py --groups hall_of_fame`: exit 0, 343 rows (37 legends, 244 linked), decisions preserved 2. `import_match_coaches.py --label coaches-20260905 --fitzroy-label full-history-20260902`: exit 0, 32,034 baseline assignments, stale removed 0. Afterwards active 340 / void 3 / legends 34, Adamson 11, four names corrected, actor present; **every table equals the repaired state in the normalised fingerprint (minus `import_batch_id`, `updated_at`); only the raw `hall_of_fame`, `coaches`, `match_coaches` md5 move (importer batch ids)**. Applies after the importer: `ALREADY APPLIED` both. |
| Rollback in reverse on the main DB: `02`, `01`, `00` | `D/G ROLLED BACK`, `COACH ROLLBACK VERIFIED`; `ROLLED BACK: 10 rows restored, 6 overrides, 10 audit rows, 1 link decision removed`; `ACTOR REMOVED` |
| Equality with the pre-state | all 14 table fingerprints equal the pre-state md5 (raw and normalised) **except the raw `hall_of_fame` md5**, which differs only in `updated_at` on the ten rows (the rollback script states this; `hall_of_fame_norm` is equal). The importer copy, rolled back the same way, equals the pre-state in every normalised fingerprint. A second full cycle (apply, rollback, repeat rollback before removing the actor, actor rollback, repeat) ended the same way (`fp-c2-post.txt`). Table: |

| Table | rows | pre md5 | after apply | after rollback |
|---|---|---|---|---|
| hall_of_fame (norm) | 343 | `ebb0a0f9..` | `85000d20..` | `ebb0a0f9..` |
| coaches (norm) | 386 | `cded626d..` | `99549c7e..` | `cded626d..` |
| match_coaches | 32034 / 32045 | `5c98925f..` | `a49815c7..` | `5c98925f..` |
| players | 13365 | `4d72b5d0..` | `558dc539..` | `4d72b5d0..` |
| data_overrides | 122 / 147 | `35cf50c0..` | `e7d72b66..` | `35cf50c0..` |
| data_edits | 8 / 37 | `75b1e3f0..` | `2b54a55a..` | `75b1e3f0..` |
| player_link_resolutions | 53 / 54 | `d6a98fab..` | `1a00c39d..` | `d6a98fab..` |
| auth_users | 5 / 6 | `6850f049..` | `8dd0b5b6..` | `6850f049..` |
| auth_sessions, admin_invites | 150, 2 | `99e1f6c8..`, `c3d6e0ae..` | unchanged | unchanged |

Exact figures after apply (`facts-applied.txt`): hall_of_fame total 343, **active 340, void 3**, active legend-flagged **34**, active linked 241, unlinked 99; Adamson **11** (1940-1940), Len Thomas **25** games (**7** North Melbourne 1940), `match_coaches` **+11** (32,034 to 32,045), coaches without a match row **2** (Carr 243, Fraser 293, untouched); names `Peter O'Donohue`, `Paddy O'Brien`, `John O'Neill`, `Gary O'Donnell` on **both** the coach rows (270, 350, 363, 368) and the linked players (10597, 10180, 7673, 4738); rows 42/48/64 legend with 1996/1996/2020, 47 unlinked (player_id NULL), 313/317/327 void. **Actor id assigned: 40** in the main cycle (41 and 42 in the later cycles; ids are sequence values and will differ on DEV).

Guards: no guard tripped on the other packet's writes in the prescribed order (00, 01, 02; rollback 02, 01, 00). One order trap, not a defect: a **repeated** `01`/`02` rollback after `00-actor-rollback` has removed the actor `STOP`s (`0 auth_users rows match ...; run the actor step first`, nothing written) instead of reporting "already rolled back"; repeating the rollbacks **before** removing the actor gives `NOTHING TO ROLL BACK` / `ALREADY ROLLED BACK` (second cycle, `c2-*` files).

## 2. Linux validation at `fbddd075`

* `npm run typecheck`: rc 0 (`results/gates/typecheck.txt`).
* `npm run lint:gate`: PASSED, 338 errors in 43 files against a baseline of 338 in 43 (`results/gates/lint-gate.txt`).
* Unit vitest (`vitest run --exclude 'tests/integration/**'`, no `.env`, no DB variables; 652 s): 8 failed files / 82 failed tests, all in `after-siren-normalisation` (30), `brownlow-season-artefact` (15), `coach-reconciliation` (suite error), `draftguru-acquisition` (2), `father-son-reconciliation` (11), `height-reconciliation` (10), `reference-data` (2), `sibling-reconciliation` (12). Causes: the host's `python3` has no `psycopg` (`python exited 1 ... from common import`), plus one gitignored frozen sample missing. With `AFLDB_PYTHON=/home/arm/projects/afldb/.venv/bin/python` the same 8 files give 384 passed / 3 failed / 2 skipped, the 3 being `draftguru-acquisition` ("Required frozen sample is missing: data/sources/draftguru/person-html-20260826/sample.json", absent from the live checkout too). The **same 3 fail on base `e042beca`** (`results/unit-env-recheck/`). The candidate's own unit suites (`coaches`, `coach-slug`, `hall-of-fame-source`, `db-test-rebuild`, `site-design`, `site-design-parity`) are all in the passing set.
* Integration, DB `afldb_i404_val_test` = the repaired state copied from the rehearsal DB (owner, `afldb_import` and `afldb_auth` DSNs via `AFLDB_TEST_*`; `AFLDB_PYTHON` = repo venv). Comparison runs: base code on a fresh unrepaired restore (`afldb_i404_valbase_test`) and candidate code on a fresh unrepaired restore (`afldb_i404_valcand0_test`).

| Suite (`tests/integration/`) | candidate on repaired DB | base on unrepaired | candidate on unrepaired |
|---|---|---|---|
| player-family-and-coaching | 35 passed | not run | not run |
| nl-answers-cross-domain | 22 passed | not run | not run |
| nl-answers-coaching | 23 passed | not run | not run |
| club-coach-records | 9 passed | not run | not run |
| coach-head-to-head | 15 passed | not run | not run |
| coach-comparison-route | 32 passed | not run | not run |
| player-matching | 27 passed | not run | not run |
| grid-solver | 227 passed, 1 failed | 227 / 1 failed (same test) | not run |
| admin-awards | 41 passed, **2 failed** | 42 passed, 1 failed | 42 passed, 1 failed |
| awards-reload-links | 75 passed, 22 failed, 12 skipped | 22 failed (same 22 test names) | 22 failed (same 22 names) |

  * `grid-solver`: `Isolated integration target refused: database_name, port, runner` (the test requires the V2 isolated cluster), same on base.
  * `awards-reload-links`: 22 failures, identical names on base and candidate, on repaired and unrepaired data (Coleman, all-australian, club B&F, named-medals expectations such as a 2026 season; and the two Hall of Fame tests). The two Hall of Fame tests are off by one in the same direction on both sides (base: 245 linked found, 244 expected; candidate: 244 found, 243 expected), so the candidate preserves the pre-existing offset exactly; the one DEV bootstrap id that does not resolve on the census was already noted by W-HOF. This suite therefore cannot independently prove the reload on DEV-derived data; the importer survival proof is in section 1.
  * `admin-awards`: the base failure is the `LinkDecisionLoss` for hall_of_fame id 173 (the owner-approved DEV decision on Wilfred Smallhorn), same on the candidate. The extra candidate failure on the repaired DB is **`Stage 4 - the public read model changes nothing at all while nothing is voided (gate 6)`: expected 343 rows, got 340**: the repaired DB has 3 void Hall of Fame rows. It passes on the same code with unrepaired data, so it is a data-state assumption of the test, not a code regression (F-V5).

## 3. Production-mode builds and design safeguards

`AFLDB_SITE_DESIGN=<design> npm run build` (AFLDB_BUILD_WORKERS=4, no `ALLOW_UNREADY`: all four designs are ready), one at a time in `build/`, `.next/standalone` copied to `out/<design>`; the build used the disposable `.env`. `site-design.build.json`: `{"design":"<design>","source":"env"}` for each.

| Design | rc | BUILD_ID | `site-design-check --expect <d> --workers 4 --expect-build <id>` |
|---|---|---|---|
| classic | 0 | `9841r5cqte4l8TLMcoQOD` | PASS (7 paths; every path on workers 1-4) |
| footy-record | 0 | `TBbf8wBXjkuxJBvvvWpLt` | PASS |
| stats-desk | 0 | `enPRA_thtoVUp4MSSi38X` | PASS |
| club-archive | 0 | `ocvRctBD-yRapund1cmR0` | PASS |

The check ran against a four-worker `deploy/server-cluster.mjs` (`AFLDB_TRACE_REQUESTS=on`) per design, from a release-shaped directory (`deploy/` plus `.next/standalone`), on loopback only. Each build log has 2 warning lines (the Classic log's are the pre-existing `middleware` deprecation notice and "Compiled with warnings"; the other three logs were counted, not read line by line). Server chunks of every build carry the all-true readiness object (2 files each, none with a false entry). `git diff e042beca fbddd075` is empty for `src/lib/site-design-names.ts` (the `SITE_DESIGN_READINESS` block is byte-identical), `deploy/`, `tools/build/` and `next.config.ts`; a search of the `src`, `tools`, `deploy`, `tests`, `packages`, `package.json` diff for `frontend_design`, `SITE_DESIGN_READINESS` and `site-design-check` finds 0 lines. The stored setting was never written (the disposable DB copy holds DEV's Classic value, and nothing wrote it).

Refusal path observed (accidental negative control): when I started the Stats Desk check while the previous Footy Record workers were still shutting down, the check **FAILED** correctly (`worker 4: carries data-site-design="footy-record", expected stats-desk` and a build-id mismatch) and passed on the clean re-run.

## 4. Render check of the corrected data

Candidate Classic loopback build on the repaired disposable DB (`results/render/classic.json`; `val-render.cjs`, Chromium 151):

* `/hall-of-fame`: 340 inductees, 34 Legends; the Bunton Jr row has no link (`hrefs: []`, none to `/players/haydn-bunton*`); `Graham 'Polly' Farmer`, `Haydn Bunton Sr`, `John Kennedy Sr` appear **once** in the Legends table (1996, 1996, 2020) and once in All inductees (inducted 1996, flagged Legend); the three void duplicates are not listed; Hudson career `1967-1974, 1977, 1963-1966, ...`; Lee `East Brunswick Scorpions (VWFL) | St Albans Spurs (VWFL)`; Phillips `Adelaide (AFLW) | Port Adelaide (AFLW)`, `2017-2022 (S6), 2022 (S7)-2023` (S6/S7 kept).
* `/coaches`: Adamson 11 games; Josh Carr and Josh Fraser games cell prints the words **`not recorded`** (Classic; seasons cell `—`); sentence `384 people have coached a VFL/AFL match. 2 more are listed with no match recorded.`
* `/coaches/jim-adamson-315`: 200, 11 games, 1940.
* The four apostrophe coach pages (`paddy-o-brien-350`, `peter-o-donohue-270`, `gary-o-donnell-368`, `john-o-neill-363`) and their linked player pages (`paddy-obrien-10180`, `peter-odonohue-10597`, `gary-odonnell-4738`, `john-oneill-7673`): all 200, heading with the apostrophe on both sides, each linking to the other.
* Old coach slugs (`paddy-obrien-350`, `john-oneil-363`, `gary-odonnell-368`, `peter-odonohue-270`): **308** to the corrected slug.
* `/search?q=o'brien` and `?q=obrien`: both list Paddy O'Brien (`/players/paddy-obrien-10180`); `/api/search/autocomplete` returns a result set containing Paddy O'Brien for both (Tim OBrien ranks first there).
* Footy Record, Stats Desk and Club Archive: the same 36 checks pass (cells read `n/r` plus hidden text `not recorded`, headings are upper-cased by CSS and compared case-insensitively). Screenshots: `png/classic-hof.png`, `png/classic-coaches.png`.

## 5. ISSUE-406 gap closure

Probe: the W-A11Y `a11y-probe.cjs` mode `tab` (30 Tab steps per direction; counts steps where the focused control is wholly or partly under another element), extended only with `--reduced 1` (Playwright `reducedMotion: 'reduce'`), two extra routes and a relaxed network-idle wait (`val-probe.cjs`; the `/search?q=` page never goes network-idle in Chromium, F-V3). Playwright 1.62.1. Candidate and, for comparison, a base build (`e042beca`, Classic).

**Engines that ran:** Chromium 151.0.7922.34 (shared cache), Firefox 153.0 (installed into the workspace only, `npx playwright install firefox webkit` with `PLAYWRIGHT_BROWSERS_PATH`, no sudo). **WebKit 26.5 downloaded but `browserType.launch` fails**: the host lacks `libgtk-4`, `libgraphene`, `libevent-2.1`, `libopus`, GStreamer 1.0 libs, `libflite*`, `libwebpdemux/mux`, `libavif`, `libharfbuzz-icu`, `libmanette`, `libenchant-2`, `libhyphen`, `libsecret`, `libx264` and needs root (`install-deps`) which is not available. WebKit is **not covered**; neither is Safari, touch hardware or AT.

Representative subset, Classic, light, `/`, `/players`, a player profile, `/hall-of-fame`, `/search?q=Marcus Bontempelli`, forward and reverse (chrome-obscured = focus under the sticky header or fixed tab bar; any-covered adds anything else):

| Engine | Build | w390 chrome-obscured fwd / rev | w1440 chrome-obscured fwd / rev |
|---|---|---|---|
| Chromium | base | 9 / 14 | 0 / 12 |
| Chromium | candidate | **0 / 0** | **0 / 0** |
| Chromium, `prefers-reduced-motion: reduce` | candidate | **0 / 0** | **0 / 0** |
| Firefox | base | 9 / 12 | 0 / 12 |
| Firefox | candidate | 3 / 1 | **0 / 0** |

Wider Firefox sweep, Classic, 17 routes, widths 360 and 390, 30 steps per direction (2,040 steps per build): wholly covered steps **base 59 (360) and 56 (390), candidate 0 and 1**; partly covered base 39 / 40, candidate 23 / 23. The single remaining wholly covered step is `/players` at 390, forward, link "David Mundy" under the fixed tab bar. Mechanism (`val-ffdiag.cjs`): computed `scroll-padding-bottom` is the intended `53px` in Firefox, but when the control is already inside the raw viewport Firefox does not scroll the page at all (`scrollY` stays 0), so the tab bar covers it; Chromium scrolls. A CSS-only fix cannot cover that case; see F-V2.

`/search?q=` in Chromium, 390 and 1440, light, all four designs (`results/keyboard/search-<design>-chromium.json`): **0 chrome-obscured steps in every design and width**; 1 to 6 steps per direction where a focused result link sits **under the search suggestions listbox** (see F-V1). The same measurement in Firefox on Classic gives 4 and 2 wholly covered steps by the same listbox. Photographed: `png/search-covered-classic-1440.png`.

## Findings

| Id | Grade | Summary |
|---|---|---|
| F-V1 | MED | `/search?q=` (all four designs, Chromium and Firefox, also on the base build, so **not caused by this candidate**): the header search box's autocomplete listbox (`role=listbox`, `aria-expanded`) stays open when keyboard focus moves on, and the focused result links ("Search AFLW only", "Players", the first result) are rendered **underneath** it (WCAG 2.2 focus-not-obscured class, the ISSUE-406 problem class with a different cause). Classic 1440: 3 forward and 3 reverse steps; 390: 4 and 4. `png/search-covered-classic-1440.png`. Needs its own issue or an ISSUE-406 extension; not fixable by the root scroll-padding. |
| F-V2 | LOW | ISSUE-406 fix in Firefox 153: effective but not complete. Base 56 to 59 wholly covered steps per 1,020 become 0 (360) and 1 (390); the residual is an element already inside the raw viewport, which Firefox does not scroll for (engine behaviour, CSS cannot help). Chromium: 0. WebKit unverified. |
| F-V3 | LOW | Chromium only (base too): on `/search?q=<name>` the prefetch of the "Search AFLW only" link (`GET /search?q=...&scope=aflw&_rsc=...`, 200 `text/x-component`) never completes (still open after 40 s), so the page never reaches network-idle and a Playwright `networkidle` navigation times out (120 s). Firefox completes it. Each such load also writes search telemetry. Not touched by this candidate. |
| F-V4 | INFO | WebKit could not be launched on the DEV host (list above); engine coverage is Chromium and Firefox. |
| F-V5 | INFO | `tests/integration/admin-awards.test.ts` "Stage 4 ... while nothing is voided (gate 6)" expects 343 Hall of Fame rows and fails (340) on any test database that carries the repaired DEV state (3 void rows). Passes on unrepaired data. If a DEV-derived `_test` database is ever refreshed after the repair is applied, this test will fail for that reason; a clean `afldb_test` is unaffected. |
| F-V6 | INFO | `awards-reload-links` (22 failures) and `grid-solver` (1 failure) are identical on base and candidate; `awards-reload-links` therefore gives no independent evidence about the HoF reload on DEV-derived data. |
| F-V7 | INFO | Repeating a `01`/`02` rollback after `00-actor-rollback` `STOP`s with "run the actor step first" (0 writes). Operator note only: repeat each rollback before removing the actor. |
| F-V8 | INFO | Unit suite environment: the host `python3` lacks `psycopg` (79 failures cleared with `AFLDB_PYTHON`), and `data/sources/draftguru/person-html-20260826/sample.json` is absent (3 failures, also on base). |

## Deviations and limits

* The builds ran in a second clone of the same commit (`build/`, node_modules copied) while the unit suite ran in `repo/`, and without the shared heavy lock (nothing else of ours was running on the host).
* The first-cycle `fp-applied.txt` was overwritten by the third cycle's apply (same label); the first-cycle post-rollback state is `fp-post.txt`, the second cycle `fp-c2-*`.
* Integration databases were disposable restores/clones; the 22 `awards-reload-links` failures prevent calling that suite a pass.
* Not run: the full integration suite, the NL corpus, browsers other than Chromium and Firefox, any production access, any DEV write.
* Clean-up: stopped by PID the five loopback servers and the private cluster; removed the workspace, three Playwright cache symlinks (shared cache left intact), `/tmp/i404val-*` scripts and the build lock. No Read-hook stray files (`TARGET`, `t.kind`, `void`, `$null`) found in the worktree.

## 6. S7 re-rehearsal of packet 02 with the S6-02 actor role guard (successor orchestrator, 21 Dec 2026)

Why: the `a.role <> 'super_admin'` guard line in the four `02-coach-*.sql` files (`7c7382f5`) postdates section 1. Clone of
`b3093663` on the DEV host, private PostgreSQL 16 cluster in the disposable workspace `/mnt/ssd/afldb-i404-rr-20261221`
(127.0.0.1:55443, scram password in a 0600 file), ONE read-only `pg_dump -Fc` of `afldb_dev` as `afldb_backup`
(`default_transaction_read_only=on`), restored with 0 errors. **No write to `afldb_dev`; no production access.** Script:
`tools/s9-rerehearse-02.sh`; outputs: `results/rerehearsal-02-20261221/` (42 files, no credentials).

| Check | Result |
|---|---|
| Restored pre-state | hall_of_fame 343, match_coaches 32,034, auth_users 5, data_overrides 122, data_edits 8 (equal to section 1) |
| 00 actor, 01 HoF | `ACTOR CREATED` (id 40 in the copy), HoF `APPLIED: 10 ... 6 overrides, 10 audit rows, 1 link decision` |
| Negative role guard, apply, role `admin` | `STOP: auth_users 40 is not the exact attribution-only actor ...; nothing written`, fingerprints identical |
| Negative role guard, apply, role `contributor` | same STOP, every non-actor fingerprint identical |
| Negative role guard, rollback, role `admin` (after a correct apply) | same STOP, fingerprints identical |
| 02 apply | `D APPLIED: 11` + `G APPLIED: 4`; `COACH REPAIR VERIFIED IN TRANSACTION: match_coaches 32034 -> 32045, data_overrides 128 -> 147, data_edits 18 -> 37` |
| 02 repeat | `ALREADY APPLIED, 0 writes`; fingerprints identical |
| 02 rollback, then repeat | `D/G ROLLED BACK`, fingerprints **equal to the pre-02 state**; repeat `NOTHING TO ROLL BACK`, still equal |
| 02 re-apply after rollback | APPLIED again (same counts); differs from the first apply only in `data_overrides`/`data_edits` (new serial ids and timestamps) |
| Full reverse cycle (02, 01, 00 rollback) | every fingerprint equal to the restored copy except `hall_of_fame` (the documented `updated_at` difference) |
| Production files on a stand-in named `afldb_prod` (copy of DEV in the private cluster, **not production**) | `00-actor-PROD` CREATED, `01-hof-PROD` APPLIED, `02-coach-PROD` with role `admin` STOP (non-actor fingerprints identical), apply, repeat identical, rollback equal to the pre-02 state, rollback repeat `NOTHING TO ROLL BACK` |
| Clean-up | cluster stopped, port 55443 free, workspace and the host-side script/tarball removed |
