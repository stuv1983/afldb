# ISSUE-388 P6: final builds and live-path validation at head `ac35f473` (19 Dec 2026)

Brief 155 (afldb-worker, owner: main session, completion run, orchestrator 11). Authority: `OWNER-DECISIONS-20261219-COMPLETION.md` sections 5-7.
Loopback builds on the DEV host only; production, the DEV service, admin 21, sessions and `site.frontend_design` untouched; no database write.
Workstation worktree: read-only `git rev-parse / log / diff / bundle create` only.

## Head, bundle, builds

| Item | Value |
|---|---|
| Head | `ac35f4735939f5d7c1a002b06c11a63adfc98551` (`claude/issue-388-p6`; verified by `git rev-parse` before the bundle and again before the run). Commits on top of `cfd27c9b`: `5bf1a252` records, `82694f32` RA-02 tests, `8a13132d` RA-01, `759caedd` F-002, `a59ef172` SD, `51af8ced` FR, `2fc16876` CA readiness, `ac35f473` F-002 review follow-ups (pointer window, tall panels, engine fallback) + comment + refusal text + tests |
| Bundle | `cfd27c9b..claude/issue-388-p6`, kit `/mnt/ssd/afldb-i388-p6-kit/p6-final-ac35f473.bundle`, sha256 `865962d081c34e704709d37824543a9be8751334a85a952445c1a646dce0323c` (equal on workstation and host) |
| Superseded | A first set was started for `2fc16876` (bundle `p6-final-2fc16876.bundle`, sha256 `55d4c6c21d5ff1e466bbc78f0882cc8155d0badb1aa3bd96420c34dcb3108bec`). Only `cand-20261219T0442Z` (BUILD_ID `GFUEnhCFbmA3fQsQaX_lv`) was built; on the main session's HOLD the driver was stopped before fr/ca/sd, the build finished, its `.env` copy was shredded and the workspace removed. No check was run on it. |
| Stamp | `20261219T0451Z` (UTC), one build at a time, `AFLDB_BUILD_WORKERS=4`, Node v22.23.2 |

| Label | Workspace | BUILD_ID | `site-design.build.json` | Route-table lines | Size |
|---|---|---|---|---|---|
| cand | `/mnt/ssd/afldb-i388-p6-cand-20261219T0451Z` | `-lQm5WGwt2ScYeaEU9RQZ` | classic, source `db` | 171 | 3.7G |
| fr | `.../afldb-i388-p6-fr-20261219T0451Z` | `EsgLzAnLYSLbL9aU2dc7x` | footy-record, source `env` | 171 | 5.6G |
| ca | `.../afldb-i388-p6-ca-20261219T0451Z` | `OOl0wBruvrmB5gekMKeg8` | club-archive, source `env` | 171 | 5.8G |
| sd | `.../afldb-i388-p6-sd-20261219T0451Z` | `uYXvnCJeRhNLxY6mUk3vx` | stats-desk, source `env` | 171 | 5.4G |

All four resolve as expected (design builds `env`, not `env-unready`). The cand build ran the R4-388-01 order (typecheck rc 0; a direct `next build` refused, rc 1; `npm run build` rc 0).
All four builds are kept (the next worker measures them). The comparison base is the C1 Classic candidate `/mnt/ssd/afldb-i388-p6-cand-20261218T0829Z` (`a557e41b`, BUILD_ID `lqbRshtO-SeVkL99UBhY6`), reached through the new link `/mnt/ssd/afldb-i388-p6-base-c1final`.

## Verdicts

| Check | Verdict |
|---|---|
| A route tables | PASS |
| B site-design-check x4 | PASS |
| C anonymous preview isolation | PASS (one framework header noted) |
| D body / seo / unmatched | PASS for all 168 non-404-shell instances per design; 18 route-level 404 instances differ in the accepted class (9 already accepted + 9 newly covered): INFO |
| E Classic comparison | PASS: differences are exactly the attributed set below |
| F Stats Desk CSS identity | PASS |
| G focused gate tests | PASS (613 passed; sync-dev-remote 42/0) |
| H full unit comparison | PASS: identical failing sets (91 tests, 100 suites, none database-free defects) |

## A. Route tables (E7 item 1 / LA2) - `final-route-tables.txt`

| Expected | Observed | Result |
|---|---|---|
| final cand = C1 Classic `a557e41b` | `IDENTICAL`, 171 lines each | PASS |
| fr, ca, sd = final cand | `IDENTICAL` each, 171 lines | PASS |

## B. `site-design-check` (RA-04, LA2) - `final-site-design-check-{cand,fr,ca,sd}.txt`

Four-worker server alone per build (`serve-four`, `AFLDB_TRACE_REQUESTS=on`), `release.mjs site-design-check --expect <design> --workers 4 --expect-build <BUILD_ID> --season 1964 --club fitzroy --player <slug>`.
Fresh on-demand slugs (chosen read-only from the 15 Dec DEV candidate list rank 3004-3008, 84-85 games, below the prebuilt threshold 223; each confirmed absent from that workspace's `prerender-manifest.json`):

| Build | Slug | Result (7 paths: `/`, `/seasons/1964`, `/clubs/fitzroy`, `/about`, `/privacy`, the player, the unmatched URL) |
|---|---|---|
| classic (cand) | `tom-grimshaw-12548` | PASS, `cache=HIT workers=1,2,3,4` on every path (404 path 4 requests) |
| footy-record | `tom-williams-12691` | PASS, same |
| club-archive | `graham-moss-5358` | PASS, same |
| stats-desk | `denis-marshall-3647` | PASS, same |

## C. Anonymous preview isolation - `final-isolation-{cand,fr,ca,sd,a557e41b}.txt|json`

Four-worker server per build, GET only (no server action). 5 paths (`/`, `/seasons/1964`, `/clubs/fitzroy`, `/brownlow/2003`, `/matches/16726`) x 7 cookie variants (none; `afldb_design_preview=` footy-record, stats-desk, club-archive; forged `__prerender_bypass`; forged `__prerender_bypass` + `__next_preview_data`; preview + bypass), 8 requests each, no session.

| Expected | Observed (all four builds and `a557e41b`) | Result |
|---|---|---|
| Build's own design, no `data-preview-banner`; `data-ds-page` only on designs | 35 of 35 variant series per build: no banner, `data-site-design` as built (none on Classic) | PASS |
| Identical to the cookieless answer | one body sha256 per path across all 7 variants (35/35); same status and `cache-control` | PASS |
| Cacheable as the anonymous answer | `x-nextjs-cache: HIT` on 8 of 8 in every series; `s-maxage=3600` / `86400` as cookieless; workers 1,2,3,4 all served | PASS |
| Header that matters | A forged `__prerender_bypass` makes Next answer `Set-Cookie` expiring `__prerender_bypass` and `__next_preview_data` (15 of 35 series per build). It is the framework's clearing of an unverifiable bypass cookie, on a cacheable HIT with the same body; the `a557e41b` Classic candidate does the same (pre-existing). A forged `afldb_design_preview` sets no cookie. | INFO |

The first isolation run (`final-isolation-run1-*`) failed on two defects of my own tool (it expected a `data-site-design` attribute on Classic, which Classic does not render, and treated the framework's clearing `Set-Cookie` as a failure); the tool was corrected, not the pass criteria weakened (`final-tools/final-isolation.cjs`), and re-run on all four plus `a557e41b`.

## D. E7 items 2-5 - `final-body-witness-*`, `final-seo-compare-*`, `final-pw-*`

Group `all-nolog` (186 route instances: no `/search?q=` load). Single-process servers cand 3891, base 3892 and one design at a time (3893-3895).

| Check | Expected | Observed | Result |
|---|---|---|---|
| `data-ds-page` per design | on every instance of each design build, absent on Classic | fr, ca, sd: 168 of 186 pass; Classic cand: absent on all 186 | PASS |
| Route-level 404 shells | (accepted P5 class) design frame absent, as Classic | the same 18 instances fail the "frame present" assertion in each design: the 9 accepted (`match-*-404` x5, `qm-*-404` x3, `venue-unknown-404`) plus 9 not previously asserted because the earlier group `p5all` did not hold them (`aflw-club/season/match/player-404`, `award-unknown`, `award-season-unknown-1900`, `brownlow-1942-no-medal`, `honour-team-unknown`, `record-unknown`); every one answers 404, `noindex`, no design frame, same as the accepted nine | INFO |
| title, canonical, robots, h1, ordered JSON-LD | equal to Classic | 188 of 206 comparisons per design EQUAL; the 18 DIFFERENT are the same 18 instances (robots `noindex` vs `noindex, nofollow` on the 404 shell, `h1x0`); Classic cand vs base: 206/206 EQUAL on status, Location and every SEO field | PASS / INFO |
| Unmatched URL, no hydration error | design not-found, no hydration error | plain Playwright (chromium), loopback, `/afldb-design-check-404`, 1440 and 390: fr, ca, sd each `status 404`, design frame present (`ds-root 1`), 0 hydration errors, 0 page errors (the only console line is the document's own 404 resource message); cand and base the same with `ds-root 0` | PASS |
| Logging counts | 0 | every tool reports logging loads 0 (css-bytes, html-compare, body, seo) | PASS |

## E. Classic comparison (final cand vs `a557e41b` cand) - `final-html-compare.*`, `final-css-*`, `final-chunk*`, `final-keyonly*`, `final-attrib*`, `final-pw-{cand,base}`

| Part | Expected | Observed | Result |
|---|---|---|---|
| Normalised HTML, `all-nolog` | all equal | 205/206 EQUAL, stylesheet links 5/5 or 0/0 on all, status equal on all, `chunkCount` equal on all. 42 instances are marked `layout:false` only because the root layout chunk differs (below). The 206th, `coach-josh-carr-zero-games`, differed once (script elements 9 vs 13: the title streams before inline scripts); three reruns of that instance: EQUAL (13/13), EQUAL (9/9), DIFFERENT (9/13). Both builds produce 9 or 13: the known streaming class (`final-rerun-josh-{1,2,3}.txt`) | PASS |
| CSS sorted-rule diff | only the FR and CA cue rules | 5 sheets each; 3 byte-identical; 2 differ: the Footy Record cue rule (1 rule, both selectors) and the Club Archive cue rules (2 rules, `.ds-table-scroll`, `.table-wrap`): `1.75rem` fading covers become solid `calc(.5rem + 2px)` covers. Transferred +15 B, decoded -13 B. Nothing else | PASS |
| Client chunks, 165 files each | only the attributed set | 158 masked-equal; 3 differ; 4 renumbered (below) | PASS |
| Layout/error chunk gate (`html-compare --chunk-files`) | differs only by the new client module | `/layout.js` DIFFERENT (only cand 1, only base 1: the `SiteFrame` module); `/error.js` equal; `/admin/layout.js` equal after canonical renaming (INFO minifier naming) | PASS |

Chunk attribution (`final-chunks.txt`, `final-attrib.txt`, `final-keyonly2.txt`):

1. `app/layout.js` (35,439 to 37,276 B), referenced by 42 of 206 route instances: the `SiteFrame` module gained the inlined `PinnedFocusReveal` hook (focus-visible reveal and the capture-phase `pointerdown` window listener), mounted only in `SiteFrame`'s design branch (`<i/>` after `shell.after`). Nothing else in the module changed (the staff-path branch and the design frame are the same code). This is reviewer finding A1-01.
2. `app/admin/settings/page.js` (42,845 B each, loaded by 0 public instances): `SITE_DESIGN_READINESS` literal `footy-record/stats-desk/club-archive` `!1` to `!0`.
3. `main-app.js` (529 B each, 206/206 instances): the entry module id only (`55332` to `89360`); equal with 3+ digit numbers masked.
4. Four numerically renamed shared chunks: cand `215`, `4564`, `7743`, `9121` are base `9907`, `1176`, `9869`, `4588`: module membership identical, 6+4+3+7 = 20 modules, equal after canonical identifier renaming (minifier naming). They are what the three `season-*` instances load (`215.js` vs `9907.js`); no module is new.

Modules each Classic route loads that the `a557e41b` candidate did not: **only `PinnedFocusReveal`** (inside the `SiteFrame` module of `app/layout.js`, on the 42 instances that load it); DECL-01's three design headers and `header-search-scope` are in both. On Classic nothing renders it and nothing runs: `layout.tsx` renders `SiteFrame` only for a non-Classic effective design, and Chromium CDP `DOMDebugger.getEventListeners(document)` on the Classic pages (unmatched, `/seasons/1964`, `/clubs/fitzroy`, `/brownlow/2003`, 1440 and 390) gives `focusin 2 / pointerdown 2` on both cand and base (the design pages: 3 / 3, one more each); `ds-root` count 0 on Classic.
Script elements (css-bytes, 193 instances): 18 differ by +-1 with equal link and chunk counts: the streaming class.
Fonts (`classic-font-check`), computed styles (`pw-classic`) and Playwright suites were deliberately NOT run (they write telemetry; brief forbids); the C1 evidence stands for them and this change set touches no Classic style.

## F. Stats Desk CSS identity - `final-sd-css.txt|json`

| Expected | Observed | Result |
|---|---|---|
| SD sheets = `sd-20261218T0829Z` (`a557e41b`), or only FR/CA rules | 5 sheets each; 3 byte-identical; the 2 others differ only by the FR cue rule and the CA cue rules (the bundler shares one sheet across designs); no Stats Desk rule differs | PASS |

## G. LA3 focused gate tests (Linux, `ac35f473`, host workspace) - `final-vitest-focused.txt`, `final-sync-dev-remote.txt`

`.env` check: `tests/setup.ts` reads `<repo>/.env` in every worker, and that `.env` holds `AFLDB_TEST_DATABASE_URL` naming `afldb_test` (database name only was read). Setup only fills variables that are falsy, so an unset or emptied variable would be refilled and the suite would have reached `afldb_test`. The process therefore carried an UNREACHABLE `_test` DSN (`postgres://fault@127.0.0.1:1/afldb_unreachable_test`: closed loopback port, no credential): setup keeps it, `applyTestDsnPolicy` points `DATABASE_URL` at it and removes every other non-`_test` DSN variable, so no test could reach any database. `PG*` and `DATABASE_URL` were unset. `site-design.test.ts` mocks `@/db/client`; `deploy-release`, `site-settings` and `admin-settings-actions` hold no live database access.

| Test | Result |
|---|---|
| `npx vitest run tests/deploy-release.test.ts tests/site-design.test.ts tests/site-settings.test.ts tests/admin-settings-actions.test.ts` | 4 files, 613 tests passed, 0 failed (42.7 s) |
| `bash tests/sync-dev-remote.test.sh` (stub-based, temp roots) | 42 passed, 0 failed; "NOT RUN: e2e generated-payload cases" (needs `SYNC_DEV_GENERATED_DIR`, as before) |

## H. Full unit suite, final vs C1 DEV checkout (`/mnt/ssd/afldb-i388-p6-dev-20261218T2005Z/co`, `8cac2953`) - `final-vitest-full-*.txt`, `-failing.txt`, `-suitefail.txt`, `final-vitest-name-diff.txt`

Same unreachable-DSN environment as G, same host, same command (`npx vitest run`, JSON reporter). Raw JSON stays on the host: `.../cand-20261219T0451Z/p6/out/final-vitest-full-cand.json` sha256 `65a80862aeab6e1e3bb7bab49b5a34501a5761eb94bca79840aef720a5954941` (6.06 MB), `final-vitest-full-dev.json` sha256 `013f79da7bd422e2c705ef745f9cc0af358291fc50095ff9375a11a66fd3d9fc`.

| Run | Files | Tests | Passed | Failed | Skipped | Suite-level failures |
|---|---|---|---|---|---|---|
| final `ac35f473` | 322 | 14,417 | 14,270 | 91 | 56 | 100 files fail without a test (integration suites with no database, `coach-reconciliation`) |
| `8cac2953` | 322 | 14,405 | 14,258 | 91 | 56 | the same 100 |

Failing test names that differ: **none** (91 and 91 identical; the 100 suite-level files identical). Names present only in one run: 14 only in final (new RA-02, F-002 and readiness-map tests, all passed) and 2 only in `8cac2953` (the two tests that asserted "no design is ready" / "only classic ready", replaced by the readiness tests). The 91 failures are in `after-siren-normalisation`, `brownlow-season-artefact`, `draftguru-acquisition`, `father-son-reconciliation`, `fitzroy-core-import`, `height-reconciliation`, `reference-data`, `sibling-reconciliation` (database-free data/environment files) and two `integration/` files, as at S5a/P3 (92 then).

## Telemetry (read-only, kit `search-log-count.cjs`, tag `afldb-issue388-p6`)

| | Tagged | Total log | Health events | Untagged since window | Health since |
|---|---|---|---|---|---|
| Before (05:20:21Z) | 0 | 2,294 | 73 | n/a | n/a |
| After (05:32:52Z and again 05:56:52Z) | 0 | 2,294 | 73 | 0 | 0 |

Ledger: logging 0, answered 0, autocomplete 0, rsc prefetch 0; reconcile verdict `equal`. No `/search?q=`, `classic-font-check` or Playwright suite was run. Host after: no 389x listener, no P6 server pid file, no build lock, no vitest or kit process; DEV service untouched.

## Findings (none MED or above)

- INFO F-001: 9 additional route-level 404 instances newly covered by the `all-nolog` body/seo group behave as the 9 accepted in P5 (404 shell, no design frame, `noindex`); no change.
- INFO F-002: forged `__prerender_bypass` yields the framework's clearing `Set-Cookie` on a cacheable HIT; identical on `a557e41b`.
- INFO F-003: `coach-josh-carr-zero-games` inline-script ordering varies run to run on both builds.
- LOW F-004: `serve.sh stop` does not stop a server started through the `base-c1final` link (it compares `/proc/<pid>/cwd`, which is the resolved path); stopped by pid. Kit defect, no repository code.
- LOW F-005: `tests/setup.ts` refills an unset or emptied `AFLDB_TEST_DATABASE_URL` from the workspace `.env`; "run with the variable unset" is not a database guard on a host whose `.env` carries it (here `afldb_test`). The unreachable-DSN method above is.

## Files

Results: `p6/results/final-*` (about 90 files, none over 1 MB; large JSON kept on host), `final-tools/` (the tool sources), `final-tool-sha256.txt`, `final-run-sh.diff` (kit `run.sh` to `final-run.sh`: cold slugs and the `all-nolog` group only), `final-times.txt` (every phase with UTC time and rc). Host: `/mnt/ssd/afldb-i388-p6-cand-20261219T0451Z/p6/out/` (and `html-compare/`, 80 MB, `body-witness-*`, `seo-compare-*`, `fetch-cache`); kit additions `final-*.cjs|sh`, bundles `p6-final-ac35f473.bundle`, `p6-final-2fc16876.bundle`, logs `final-builds-20261219T0442Z.log`, `final-builds-20261219T0451Z.log`.
