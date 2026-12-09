# AFLDB-ISSUE-388 P1b evidence (9 December 2026)

P1b ("three shells, design CSS (light and dark), fonts, primitives, `TOOL_NAV`", plan section 4) on branch
`claude/issue-388-p1b` (local, not pushed), from `origin/main` `f76904ad`. Verified on the DEV host `streamanator` in
NEW disposable workspaces, served on loopback only. Nothing was deployed; the live DEV checkout, `afldb.service`, its
timers and ports 3100/8090 were not touched. Plan: `issues/open/AFLDB-ISSUE-388.md` (rev 11). Execution plan and the
launch-review dispositions: `documentation/plans/PLAN-issue388-p1b-execution.md` (criteria E1-E9, section 4).
Baseline: `../baseline/` (P1.0, frozen; normaliser `b5924743…` verified on the host). Images (gitignored):
`reports/ui-evidence/2026-12-09-issue388-p1b/` (`classic-cand/`, `classic-base/`, `preview/<design>/`,
`live/<design>/`; 603 PNGs), hashed in this folder's `SHA256SUMS`. Staff screenshots there show the temporary
admin's address; they stay out of Git. Observation for the owner (pre-existing, Classic too): `/seasons/1964`'s
subtitle reads "— matches · clubs" in base and candidate alike.

**State: implemented; every loopback criterion PASS (E1-E8 below; P1b-F5 resolved by the declared difference in plan
3.6 item 5 plus the font-loading equality check, `938d896f`). READY FOR REVIEW. Exit criteria PENDING owner: E6 and E8
on the DEV cluster, E9 (PR, review, DEV deploy), owner eyeball. P1b is not exited.**

## Commits

| Commit | Content |
|---|---|
| `6f3d0001` | S1+S2: nav model (`TOOL_NAV`, tray href), `getGridAudienceForNav`, `getClubIdentityMap`, primitives `StatValue`/`ClubIdentity`/`RoundLabel`, coverage manifest, fonts module, frame shape, scope and token tests |
| `11b07e90` | S3+S4: Footy Record, Stats Desk and Club Archive shells and CSS; capture and preview specs |
| `61f8cfb8` | P1b-F2: preview start navigates inside the action wrapper |
| `653bcac3` | P1b-F4: the minimal preset no longer reaches `.split` inside a design frame |
| `edb500c2` | Capture spec: settle design fonts before the preset/layout sweep (tests only; the host specs ran from here) |
| `e569937e` | Capture spec comment records P1b-F5 (comment only, not shipped to the host) |
| `fc5aa9ad` | Owner-chosen F5 fix attempt: Stats Desk fonts self-hosted under distinct family names (disproved, see P1b-F5) |
| `455f15c2` | Revert of `fc5aa9ad` (tree equals `9883619f`) |
| `938d896f` | P1b-F5: the preset/layout equality sweep loads every font the measured text uses before each measurement (tests only; `src/` unchanged since `653bcac3`) |

## Builds (Node v22.23.2, Next.js 16.3.1, `@playwright/test` 1.62.1)

| Build | Commit | Workspace | BUILD_ID | Design record |
|---|---|---|---|---|
| Same-day base | `f76904ad` (merge-base) | `/mnt/ssd/afldb-i388-p1b-base-20261209T0032Z` | `Ldl--KC8HD5_aPaiRYvIa` | classic / db |
| Candidate (final) | `938d896f` (`src/` identical to `653bcac3`) | `/mnt/ssd/afldb-i388-p1b-cand-20261209T0057Z` | `aYIA6D-s8UeD2MyavYLTH` | classic / db |
| Candidate (E1-E8 except the F5 re-run) | `653bcac3` (specs from `edb500c2`, no `src/` change) | same workspace, earlier build | `ca7m--tDMlKsQpJxamfGO` | classic / db |
| Footy Record | `653bcac3` | `/mnt/ssd/afldb-i388-p1b-fr-20261209T0057Z` | `6iZQ5Pk1Kts9rhdopyVro` | footy-record / env-unready |
| Stats Desk | `653bcac3` | `/mnt/ssd/afldb-i388-p1b-sd-20261209T0057Z` | `dl6cExait2iIlxrnK3Eji` | stats-desk / env-unready |
| Club Archive | `653bcac3` | `/mnt/ssd/afldb-i388-p1b-ca-20261209T0057Z` | `fjmPDUVB6c4I__V1iwqsf` | club-archive / env-unready |
| Early candidate (unused) | `6f3d0001` | `/mnt/ssd/afldb-i388-p1b-pre-20261209T0032Z` | `estmOjmGa8E7W9Xgc5MQQ` | classic / db |

Kit (tools, bundles, baseline copies): `/mnt/ssd/afldb-i388-p1b-kit-20261209T0032Z`. The candidate and the three
design builds were first built at `11b07e90` and rebuilt in place (`tools/rebuild.sh`) at `61f8cfb8` (candidate) and
`653bcac3` (all four); the candidate again at `fc5aa9ad` (F5 attempt) and `938d896f` (final); earlier outputs are kept
beside the new ones (`*-11b07e90.*`, `out-61f8cfb8/`, `out-edb500c2/`, `out-fc5aa9ad/`). The three design builds stay
at `653bcac3`: `git diff 653bcac3 938d896f -- src` is empty, so they build the current tree. R4-388-01 order
on the fresh candidate checkout: `npm run typecheck` exit 0, a direct `next build --webpack` refused (no
`site-design.build.json`), `npm run build` succeeded. Non-388 commits `ecebec07..f76904ad`: `64b4e824` only (records,
opening ISSUE-390).

## Criteria (execution plan section 4)

| # | Criterion | Result | Evidence |
|---|---|---|---|
| E1 | Classic equals baseline (5.1) | **PASS.** Route table identical to base (candidate and all three design builds). 12 of 13 routes equal to base after the frozen normaliser with the declared stylesheet links removed (3.6 item 1: 1 → 4 links on every route; font preload links unchanged, no new script); the 11 data-free and public routes also equal P1.0. `/admin/settings` differs only inside the Site design section's preview forms (P1b-F3; 3.6 item 3, compared by computed style). CSS of `/`: 4 sheets 18,533 B gzip / 129,756 decoded vs base 1 sheet 8,902 / 47,296 (added 9,631 / 82,460). Classic computed style candidate vs base **78/78**; vs P1.0 70/78, same 8 as base (6 `/admin/settings`: the P1a section; 2 `home` 390 height: the vault's random draw). Status, console errors and hydration identical in all 78 captures; 0 aborted | `results/route-table-*.txt`, `results/html-compare.json`, `results/css-bytes.json`, `results/compare-styles-classic.json`, `results/capture-meta-classic-*.json` |
| E2 | Captures (5.3), public | **PASS.** Re-run at `938d896f` (candidate BUILD_ID `aYIA6D-s8UeD2MyavYLTH`, 03:40-03:52Z): Playwright **76 passed, 0 failed, 27 skipped**; same 249 captures, 0 aborted, 0 idle timeouts; preset x layout equality **PASS for all three designs** (10 combinations x 3 runs each, 0 differences, 0 font failures; Stats Desk `/seasons/1964` loads `600 IBM Plex Mono` before measuring; the fonts loaded are listed in the 1440 meta JSONs). Evidence `results/f5-938d896f/`. First run (`653bcac3` with specs from `edb500c2`), kept for the record: Preview on the 4-worker candidate, all three designs: 249 captures (9 public routes x 3 viewports x 2 stored schemes per design, system-dark/light on `/` at 390 and 1440, consent unanswered at 390/1440, menu/tabs/drawer open at 390, Stats Desk tray empty and with two players, theme toggled, preview-ended banner; plus the staff routes of E3); 0 aborted, 0 idle timeouts, no console error or hydration failure outside the unmatched URL's 404. Nav parity incl. the AFLW swap PASS for every design and width (Grid Solver omitted: DEV audience super admin). Preset x layout equality (10 combinations, 3 runs) PASS for Footy Record and Club Archive; **FAIL for Stats Desk** on `/seasons/1964` (first `th`/`td` width in the first combination only: P1b-F5). Playwright 75 passed, 1 failed, 27 skipped (by design: per-width states). The Stats Desk difference is P1b-F5, now a declared difference (plan 3.6 item 5) | `results/f5-938d896f/capture-meta.preview.*.json`, `results/f5-938d896f/pw-preview.log`; first run `results/capture-meta.preview.*.json`, `results/pw-preview.log`; images `preview/` (first run) |
| E3 | Captures (5.3), staff | **PASS.** `/admin`, `/admin/settings` in preview of each design (36) and `/admin/login`, `/beta` anonymous on each env-unready build (36): no `.site-design` wrapper; computed styles equal to the Classic base, **72/72** (html/body height excluded in preview: the banner) | `results/compare-staff-styles.json` |
| E4 | CSS-scope and computed-style tests | **PASS.** `tests/site-design.test.ts` 101/101 (scope grammar with 17 negative fixtures, specificity, token completeness, fonts scan); nav parity incl. the AFLW swap and preset/layout equality in the capture spec (E2) | test runs below |
| E5 | 5.4 items 1-5, Stats Desk witness | **PASS.** Item 1: route table identical to base (P1b adds no row). Item 2: `/seasons/1964` and `/clubs/fitzroy` HIT on workers 1-4. Item 3 (01:57:35Z): preview request on worker 4 with the banner and `data-site-design="stats-desk"`, `private, no-cache, no-store`; the anonymous request right after on worker 4 HIT, no witness; the ISR file has no witness; repeated after the 3600 s window (02:58:34Z): PASS (anonymous STALE, no witness). Item 4: cold player `alan-ruthven-174`: preview wrote no ISR file, the anonymous request then wrote it (MISS), no witness. Item 5: preview suite 8/8 and sign-out (E6). 0 blocked requests | `results/isr-proof.json`, `results/isr-proof-after-window.json`, `results/cold-slugs.json`, `results/pw-suite.log` |
| E6 | 5.5 with a non-Classic design | **PASS (loopback build).** Preview suite with Stats Desk 8/8 through `http://localhost:3891` (start full load, banner on staff, Exit, claim expiry, soft navigation after Exit, cross-origin replay refused, staff catch-all 404s); sign-out 1/1 (lands on `/admin/login`, both cookies cleared, no witness after a soft link navigation, 0 aborted). Draft Mode cookie `__prerender_bypass` stored HttpOnly, Secure, SameSite=None; `afldb_design_preview` HttpOnly, SameSite=Lax, not Secure (plain HTTP). DEV cluster PENDING deployment | `results/pw-suite.log`, `results/pw-signout.log`, `results/preview-evidence.stats-desk.json`, `results/preview-signout-evidence.stats-desk.json` |
| E7 | 5.6 items 1-3 per design (+ item 4) | **PASS for each design.** Item 1: each env-unready build's route table identical to base. Item 2: `site-design-check --expect <design> --workers 4` PASS, 7 paths, HIT on workers 1-4, incl. the on-demand player `david-mcmahon-3538` and the 404 path. Item 3: anonymous, consent unanswered, 9 public routes x 3 viewports x 2 schemes, each with the design wrapper (66 captures per design incl. `/beta` and `/admin/login`); 0 aborted. Item 4: the unmatched URL answers 404 with no hydration error. Item 3 re-run with the `938d896f` spec (03:52-04:00Z): 6 passed, 12 skipped per design, as before, 198 captures | `results/route-table-{fr,sd,ca}.txt`, `results/site-design-check-*.txt`, `results/capture-meta.live.*.json`, `results/pw-live-*.log`, `results/f5-938d896f/pw-live-*.log` |
| E8 | Redeploy observation (R-388-18, R2-388-10) | **PASS (loopback).** A Stats Desk preview cookie jar minted on the candidate (`__prerender_bypass`, `afldb_design_preview`, `afldb_admin`, `afldb_consent`) replayed against the Footy Record build: 200, no banner, Footy Record's live witness, no Stats Desk witness, `x-nextjs-cache: HIT`, `s-maxage=3600`. On DEV PENDING deployment | `results/redeploy-proof.json` |
| E9 | PR, review, DEV deploy | **PENDING owner** (not approved for this run) | — |

Owner eyeball PENDING: dark frames, 834 frames and frames with no reference board (R5-388-04).

## Tests (workstation, Windows; focused)

At `edb500c2`: `npx vitest run tests/site-design.test.ts tests/format.test.ts tests/site-settings.test.ts
tests/admin-settings-actions.test.ts tests/auth.test.ts` 5 files, **452/452**; `npm run typecheck` exit 0;
`npm run lint:gate` PASSED (ratchet 343 errors in 48 files, unchanged from the baseline). `deploy/sync-dev.ps1` and
`deploy/release.mjs` are unchanged in P1b, so their suites were not re-run. Playwright on the DEV host: see E1-E8.
At `938d896f`: the same five files **452/452**; `npm run typecheck` exit 0; `npm run lint:gate` PASSED (343 in 48,
unchanged). E1 is not re-run: `src/` is identical to the measured `653bcac3`, so Classic HTML and the shipped CSS
(+9,631 B gzip on `/`) are unchanged.

## Findings

| ID | Grade | Summary |
|---|---|---|
| P1b-F1 | MED, open as ISSUE-391 | `next/font/google` build failure on extensionless Google Fonts URLs: 3 failed builds in about 9 font-heavy builds (the early candidate in Classic's `IBM_Plex_Sans`; Club Archive twice in `Source_Serif_4`); each retry built; 0 failures in the 5 rebuilds at `61f8cfb8`/`653bcac3` |
| P1b-F2 | MED, fixed `61f8cfb8` | Starting a non-Classic preview never reached `/`: the refresh swapped the root `<body>` subtree, remounting the form before its effect ran |
| P1b-F3 | LOW | Consequence of F2: the Start forms take a client action, so without JavaScript they no longer post (`action="javascript:…"` in the server HTML); staff-only |
| P1b-F4 | MED, fixed `653bcac3` | Classic's minimal preset (`themes.css:178`, all four `.split` border colours) reached `.split` inside every design frame; caught by the preset/layout equality run |
| P1b-F5 | MED, **resolved by declared difference plus test (`938d896f`)** | **Owner decision 9 Dec: "Accept the swap and make the equality check wait for fonts".** Plan 3.6 item 5 declares that a design face with `preload: false` / `display: swap` is fetched on first use and text inside the wrapper may reflow once when it arrives (not Classic). The preset/layout sweep now enumerates every font the measured text uses from computed styles, loads each with `document.fonts.load`, waits for `fonts.ready`, and fails on any rejected, faceless or still-unloaded font; Stats Desk PASS (E2). No source change. History: In Chromium (151, headless), Stats Desk's IBM Plex Mono 600 face is not requested at first render: after `networkidle` and `document.fonts.ready` on `/seasons/1964`, 248 elements in the frame ask for Plex Mono 600 but the 600 faces are `unloaded` (only the 400 latin face is loaded); the first style recalculation (any attribute change) loads the 600 latin face and the table reflows (first `th` 68.5625 → 67.8438 px). Same on the env-unready Stats Desk build (live captures read 68.5625). The 600 face comes from a separate `preload: false` call (`site-design-fonts.ts` `plexMono600`) under the same family name as Classic's 400/500 call (one stylesheet holds all 109 `@font-face` rules). The browser-side mechanism is not established; Footy Record and Club Archive are unaffected. **Owner-chosen fix tried and disproved (9 Dec, 03:28Z):** with every Stats Desk face self-hosted under distinct family names (`fc5aa9ad`: `next/font/local`, `AFLDB Stats Sans` / `AFLDB Stats Mono`, Classic untouched), the candidate rebuilt at `fc5aa9ad` (BUILD_ID `0DXEFNXXFGy08ku6Z1rvb`) behaves the same in 3 of 3 runs: `AFLDB Stats Mono` 600 is `unloaded` at first render while 248 elements ask for it, and the first `th` is 68.5625 px, then 67.8438 px after the first recalculation. So the shared family is not the cause; `fc5aa9ad` was reverted (`455f15c2`) and the branch tree equals `9883619f`; F5 went back to the owner, who decided as above. `results/font-diag.txt`, `results/font-diag-fc5aa9ad.txt`, `tools/font-diag.cjs` |
| P1b-T1 | tooling | The E8 replay first omitted the Secure `__prerender_bypass` cookie (Playwright's URL filter on plain http); the tool now replays the whole jar explicitly |
| P1b-T2 | tooling | `html-compare.cjs` now removes the declared stylesheet links from both sides and records their counts (3.6 item 1) |
| P1b-T3 | tooling | The preset/layout sweep now settles `document.fonts` before the first read and after each change (`edb500c2`); first suspected as the cause of the Stats Desk difference, it is not (P1b-F5 persists with it). Superseded by `938d896f` (explicit loads per measurement) |

Declared (R5-388-08..11, LOW): "How the data works" links `/about`; Footy Record's menu groups `TOOL_NAV` under
"Tools"; under `/aflw` the shells swap to the AFLW lists and keep `TOOL_NAV` and the search form; Club Archive's
section trail can sit above a page's own trail until that page's phase; tray ids are canonical positive int4, read
after mount (the tray shows `Player #<id>` until a later phase supplies names); an added `<script>` in Classic HTML
would fail E1 (none found). Page content inside the frames keeps its Classic markup until P2-P6; for the owner's
eyeball, Stats Desk's home statistic labels render with uneven letter gaps ("MAT CHES") at 1440, not investigated
(possibly P1b-F5's face substitution).

## No request left loopback

Every browser context used the black-hole proxy and the route guard: 0 aborted requests in every capture and proof
run. The only console errors are the 404 resource on the unmatched URL and the CSP-blocked beta-gate prefetches on
`/beta` and `/admin/login` (towards the `.env` base URL; blocked by the page's `connect-src 'self'`, nothing sent),
identical in candidate and base and as recorded at P1.0 and P1a.

## Side effects on `afldb_dev` (authorised for this run)

- Temporary admin `auth_users.id` 21 (role `super_admin`, created 8 Dec for P1a): password and TOTP reset with the
  repo's admin tool (`tools/admin-create.sh`), secrets only in a 0600 directory on the candidate workspace. The reset
  was run a second time at 01:10:36Z because a partial rendering of the TOTP QR code had been printed into the session
  transcript while confirming the first reset; the exposed values were therefore invalidated before use. Sign-ins only
  to loopback builds. At the end every session was revoked through the tool's revoke path: before 46 sessions (29
  active), after **0 active**; audit rows kept (`admin.login` 46, `admin.logout` 4, `settings.design_preview_started` 78,
  `settings.design_preview_ended` 12, cumulative since 8 Dec); secret directory deleted (only the address file kept,
  0600, for a later census). Account kept. `results/admin-sessions-revoke.json`, `results/admin-census-025913.json`.
- `nl_search_log` on `afldb_dev`: **120** rows tagged `afldb-issue388-p1b` (from `/search` renders), counted and NOT
  deleted (deletion not approved); 0 rows carry the P1a tag. `results/search-count-025912.json`.
- The stored site design stayed Classic (no save in admin; preview only).
- Workspaces kept for the owner to delete (`du -sh`): base 3.5G, pre 3.7G, cand 5.1G, fr 4.1G, sd 4.1G, ca 4.1G, kit 1.1G
  (all `/mnt/ssd/afldb-i388-p1b-*`). Every server stopped at the end; no p1b process left on the host.

## PENDING

- PR, review and DEV deploy (issue section 4); `site-design-check` and 5.5 on the DEV cluster; the owner's eyeball of
  dark, 834 and no-reference frames; ISSUE-391 decision.
- Workspaces kept for the owner to delete (sizes above).
