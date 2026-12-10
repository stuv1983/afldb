# AFLDB-ISSUE-388 P1b evidence (9 December 2026)

P1b ("three shells, design CSS (light and dark), fonts, primitives, `TOOL_NAV`", plan section 4) on branch
`claude/issue-388-p1b` (draft PR #45), from `origin/main` `f76904ad`. Verified on the DEV host `streamanator` in
NEW disposable workspaces, served on loopback only. Nothing was deployed; the live DEV checkout, `afldb.service`, its
timers and ports 3100/8090 were not touched. Plan: `issues/open/AFLDB-ISSUE-388.md` (rev 13). Execution plan and the
launch-review dispositions: `documentation/plans/PLAN-issue388-p1b-execution.md` (criteria E1-E9, section 4).
Baseline: `../baseline/` (P1.0, frozen; normaliser `b5924743…` verified on the host). Images (gitignored):
`reports/ui-evidence/2026-12-09-issue388-p1b/` (`classic-cand/`, `classic-base/`, `preview/<design>/`,
`live/<design>/`; 603 PNGs), `reports/ui-evidence/2026-12-09-issue388-p1b-pr45/` (the PR #45 re-run, same layout,
603 PNGs) and `reports/ui-evidence/2026-12-09-issue388-p1b-fonts/` (the self-hosted fonts run, same layout plus
`hint-view-linux/` and `hint-view-windows/`), hashed in this folder's `SHA256SUMS`. Staff screenshots there show the temporary
admin's address; they stay out of Git. Observation for the owner (pre-existing, Classic too): `/seasons/1964`'s
subtitle reads "— matches · clubs" in base and candidate alike.

**State: implemented; every loopback criterion PASS (E1-E8 below; P1b-F5 resolved by the declared difference in plan
3.6 item 5 plus the font-loading equality check, `938d896f`). READY FOR REVIEW. PR #45 review findings R1-R3 fixed
(`be7d70ba`, checks `062beab6`; section "PR #45 review fixes"), all checks re-run PASS. Design fonts self-hosted
(`937fa0e7`), Stats Desk under its own family names after F-001 (`be3591b2`); every check re-run PASS (section
"Self-hosted design fonts"). Exit criteria PENDING owner:
E6 and E8 on the DEV cluster, E9 (review, merge, DEV deploy), owner eyeball. P1b is not exited.**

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
| `062beab6` | PR #45 review R1-R3: regression checks (tests only; they fail on the pre-fix builds) |
| `be7d70ba` | PR #45 review R1-R3: Stats Desk More panel and Browse rail close on a link tap; Club Archive Tools drawer cleared on navigation; Club Archive consent banner `bottom: 0` |
| `bee4795f` | Records (PR #45 head before the fonts work) |
| `937fa0e7` | Design fonts self-hosted with `next/font/local`: 18 files, licences, README with SHA-256s, test (not pushed alone: F-001) |
| `be3591b2` | F-001: Stats Desk's Plex faces under `AFLDB Stats Sans` / `AFLDB Stats Mono` (all seven weights), wrapper tokens, Classic-name test |

## Builds (Node v22.23.2, Next.js 16.3.1, `@playwright/test` 1.62.1)

| Build | Commit | Workspace | BUILD_ID | Design record |
|---|---|---|---|---|
| Same-day base (fonts run; rebuilt 06:20Z for the changed DEV settings) | `f76904ad` | `/mnt/ssd/afldb-i388-p1b-base-20261209T0032Z` | `qDQD4WJ0ktgSkk47o4Szy` | classic / db |
| Candidate (fonts, final) | `be3591b2` | `/mnt/ssd/afldb-i388-p1b-cand-20261209T0057Z` | `-dNVMLsdl-aszFaBmHvZH` (warm, first attempt; cold traced build `vdWJiOUX1t__OfKLFmYX1`) | classic / db |
| Stats Desk (fonts, final) | `be3591b2` | `/mnt/ssd/afldb-i388-p1b-sd-20261209T0057Z` | `LQtETgbGTSHw-KuQyHvZc` (cold traced, first attempt) | stats-desk / env-unready |
| Footy Record (fonts, final) | `be3591b2` | `/mnt/ssd/afldb-i388-p1b-fr-20261209T0057Z` | `KxkEFb1s2UXlk9ui_y3bX` (cold traced, first attempt) | footy-record / env-unready |
| Club Archive (fonts, final) | `be3591b2` | `/mnt/ssd/afldb-i388-p1b-ca-20261209T0057Z` | `A0TT8YGTH3f6d0ULxAqlO` (warm, first attempt; cold traced build `28fMec9sA81sLlt2L2itx`) | club-archive / env-unready |
| Same-day base (until 06:20Z) | `f76904ad` (merge-base) | `/mnt/ssd/afldb-i388-p1b-base-20261209T0032Z` | `Ldl--KC8HD5_aPaiRYvIa` | classic / db |
| Candidate (final, PR #45 review fixes) | `be7d70ba` | `/mnt/ssd/afldb-i388-p1b-cand-20261209T0057Z` | `MTT-Goe9QmQ0bfyLOdx46` | classic / db |
| Candidate (F5 re-run; R1-R3 "before" preview run) | `938d896f` (`src/` identical to `653bcac3`) | same workspace, earlier build | `aYIA6D-s8UeD2MyavYLTH` | classic / db |
| Candidate (E1-E8 except the F5 re-run) | `653bcac3` (specs from `edb500c2`, no `src/` change) | same workspace, earlier build | `ca7m--tDMlKsQpJxamfGO` | classic / db |
| Footy Record | `653bcac3` (not rebuilt for R1-R3) | `/mnt/ssd/afldb-i388-p1b-fr-20261209T0057Z` | `6iZQ5Pk1Kts9rhdopyVro` | footy-record / env-unready |
| Stats Desk (final) | `be7d70ba` | `/mnt/ssd/afldb-i388-p1b-sd-20261209T0057Z` | `0_QhevDQ72HvLvqynEV40` | stats-desk / env-unready |
| Stats Desk (earlier; R1-R3 "before" live run) | `653bcac3` | same workspace, earlier build | `dl6cExait2iIlxrnK3Eji` | stats-desk / env-unready |
| Club Archive (final) | `be7d70ba` | `/mnt/ssd/afldb-i388-p1b-ca-20261209T0057Z` | `_6OmrgHeFh49XC8c6_fFo` | club-archive / env-unready |
| Club Archive (earlier; R1-R3 "before" live run) | `653bcac3` | same workspace, earlier build | `fjmPDUVB6c4I__V1iwqsf` | club-archive / env-unready |
| Early candidate (unused) | `6f3d0001` | `/mnt/ssd/afldb-i388-p1b-pre-20261209T0032Z` | `estmOjmGa8E7W9Xgc5MQQ` | classic / db |

Kit (tools, bundles, baseline copies): `/mnt/ssd/afldb-i388-p1b-kit-20261209T0032Z`. The candidate and the three
design builds were first built at `11b07e90` and rebuilt in place (`tools/rebuild.sh`) at `61f8cfb8` (candidate) and
`653bcac3` (all four); the candidate again at `fc5aa9ad` (F5 attempt) and `938d896f`; the candidate, Stats Desk and
Club Archive at `be7d70ba` (PR #45 review fixes, bundle `p1b-be7d70ba.bundle`); earlier outputs are kept beside the
new ones (`*-11b07e90.*`, `out-61f8cfb8/`, `out-edb500c2/`, `out-fc5aa9ad/`, `out-938d896f/`). Footy Record stays at
`653bcac3`: the only `src/` changes since are Stats Desk and Club Archive components and `club-archive.css`, which is
inert on a Footy Record page; its `be7d70ba` code ran in the candidate's preview. R4-388-01 order
on the fresh candidate checkout: `npm run typecheck` exit 0, a direct `next build --webpack` refused (no
`site-design.build.json`), `npm run build` succeeded. Non-388 commits `ecebec07..f76904ad`: `64b4e824` only (records,
opening ISSUE-390).

## Criteria (execution plan section 4)

| # | Criterion | Result | Evidence |
|---|---|---|---|
| E1 | Classic equals baseline (5.1) | **PASS.** Route table identical to base (candidate and all three design builds). 12 of 13 routes equal to base after the frozen normaliser with the declared stylesheet links removed (3.6 item 1: 1 → 4 links on every route; font preload links unchanged, no new script); the 11 data-free and public routes also equal P1.0. `/admin/settings` differs only inside the Site design section's preview forms (P1b-F3; 3.6 item 3, compared by computed style). CSS of `/`: 4 sheets 18,533 B gzip / 129,756 decoded vs base 1 sheet 8,902 / 47,296 (added 9,631 / 82,460). Classic computed style candidate vs base **78/78**; vs P1.0 70/78, same 8 as base (6 `/admin/settings`: the P1a section; 2 `home` 390 height: the vault's random draw). Status, console errors and hydration identical in all 78 captures; 0 aborted. **PR #45 re-run at `be7d70ba`** (candidate `MTT-Goe9QmQ0bfyLOdx46` against the same base, 04:58-05:05Z; `club-archive.css` ships on every route): route tables identical (candidate, Stats Desk, Club Archive); HTML 12 of 13 routes equal to base after the frozen normaliser with the declared links removed, `/admin/settings` as before (normalised hashes of 12 routes identical to the first run on both sides; `/admin` changed on both sides alike, still equal to base); CSS of `/` 4 sheets 18,537 B gzip / 129,765 decoded (+4 / +9 bytes against the first run: the `bottom:0`); Classic computed style candidate vs base **76/78**, the two differences being `home` at 390 html/body height (2,921.61 vs 2,888.61 px, two 16.5 px text lines; the HTML of `/` is equal to base after the normaliser, which masks the vault's random draw; the P1.0 value was 2,905.11 px); status and console errors identical in all 78 captures, 0 aborted. Against P1.0, candidate and base alike 46/78: another admin (`auth_users.id` 4, not the temporary admin) saved the `afldb_dev` site settings at 04:59:04Z (stored Classic theme `modern`, layout `sidebar`, read-only check of `site_settings`), so the dynamic routes (`/admin*`, `/beta`, `/search`) rendered that theme in both builds while the ISR-cached routes still match P1.0; the same-day base comparison is unaffected | `results/route-table-*.txt`, `results/pr45-be7d70ba/` (`html-compare.json`, `css-bytes.json`, `compare-styles-classic.json`, `capture-meta-classic-*.json`), `results/html-compare.json`, `results/css-bytes.json`, `results/compare-styles-classic.json`, `results/capture-meta-classic-*.json` |
| E2 | Captures (5.3), public | **PASS.** Re-run at `be7d70ba` (PR #45 review fixes; candidate `MTT-Goe9QmQ0bfyLOdx46`, 04:35-04:48Z): **88 passed, 0 failed, 33 skipped** (the 18 new R1/R2 rows: 12 run, 6 skipped by width), 249 captures, 0 aborted, 0 idle timeouts, preset/layout equality PASS for all three designs, banner placement PASS on every consent capture (`results/pr45-be7d70ba/`; section "PR #45 review fixes"). Re-run at `938d896f` (candidate BUILD_ID `aYIA6D-s8UeD2MyavYLTH`, 03:40-03:52Z): Playwright **76 passed, 0 failed, 27 skipped**; same 249 captures, 0 aborted, 0 idle timeouts; preset x layout equality **PASS for all three designs** (10 combinations x 3 runs each, 0 differences, 0 font failures; Stats Desk `/seasons/1964` loads `600 IBM Plex Mono` before measuring; the fonts loaded are listed in the 1440 meta JSONs). Evidence `results/f5-938d896f/`. First run (`653bcac3` with specs from `edb500c2`), kept for the record: Preview on the 4-worker candidate, all three designs: 249 captures (9 public routes x 3 viewports x 2 stored schemes per design, system-dark/light on `/` at 390 and 1440, consent unanswered at 390/1440, menu/tabs/drawer open at 390, Stats Desk tray empty and with two players, theme toggled, preview-ended banner; plus the staff routes of E3); 0 aborted, 0 idle timeouts, no console error or hydration failure outside the unmatched URL's 404. Nav parity incl. the AFLW swap PASS for every design and width (Grid Solver omitted: DEV audience super admin). Preset x layout equality (10 combinations, 3 runs) PASS for Footy Record and Club Archive; **FAIL for Stats Desk** on `/seasons/1964` (first `th`/`td` width in the first combination only: P1b-F5). Playwright 75 passed, 1 failed, 27 skipped (by design: per-width states). The Stats Desk difference is P1b-F5, now a declared difference (plan 3.6 item 5) | `results/f5-938d896f/capture-meta.preview.*.json`, `results/f5-938d896f/pw-preview.log`; first run `results/capture-meta.preview.*.json`, `results/pw-preview.log`; images `preview/` (first run) |
| E3 | Captures (5.3), staff | **PASS.** `/admin`, `/admin/settings` in preview of each design (36) and `/admin/login`, `/beta` anonymous on each env-unready build (36): no `.site-design` wrapper; computed styles equal to the Classic base, **72/72** (html/body height excluded in preview: the banner) | `results/compare-staff-styles.json` |
| E4 | CSS-scope and computed-style tests | **PASS.** `tests/site-design.test.ts` 101/101 (scope grammar with 17 negative fixtures, specificity, token completeness, fonts scan); nav parity incl. the AFLW swap and preset/layout equality in the capture spec (E2) | test runs below |
| E5 | 5.4 items 1-5, Stats Desk witness | **PASS.** Item 1: route table identical to base (P1b adds no row). Item 2: `/seasons/1964` and `/clubs/fitzroy` HIT on workers 1-4. Item 3 (01:57:35Z): preview request on worker 4 with the banner and `data-site-design="stats-desk"`, `private, no-cache, no-store`; the anonymous request right after on worker 4 HIT, no witness; the ISR file has no witness; repeated after the 3600 s window (02:58:34Z): PASS (anonymous STALE, no witness). Item 4: cold player `alan-ruthven-174`: preview wrote no ISR file, the anonymous request then wrote it (MISS), no witness. Item 5: preview suite 8/8 and sign-out (E6). 0 blocked requests | `results/isr-proof.json`, `results/isr-proof-after-window.json`, `results/cold-slugs.json`, `results/pw-suite.log` |
| E6 | 5.5 with a non-Classic design | **PASS (loopback build).** Preview suite with Stats Desk 8/8 through `http://localhost:3891` (start full load, banner on staff, Exit, claim expiry, soft navigation after Exit, cross-origin replay refused, staff catch-all 404s); sign-out 1/1 (lands on `/admin/login`, both cookies cleared, no witness after a soft link navigation, 0 aborted). Draft Mode cookie `__prerender_bypass` stored HttpOnly, Secure, SameSite=None; `afldb_design_preview` HttpOnly, SameSite=Lax, not Secure (plain HTTP). **DEV cluster PASS (10 Dec, BUILD_ID `zwje8pHoft6oiSNPo04k6`):** 8/8 and sign-out 1/1 through `http://localhost:3100`, 0 aborted, stored design unchanged; see `ADDENDUM-20261210-dev-deploy.md` | `results/pw-suite.log`, `results/pw-signout.log`, `results/preview-evidence.stats-desk.json`, `results/preview-signout-evidence.stats-desk.json` |
| E7 | 5.6 items 1-3 per design (+ item 4) | **PASS for each design.** Item 1: each env-unready build's route table identical to base. Item 2: `site-design-check --expect <design> --workers 4` PASS, 7 paths, HIT on workers 1-4, incl. the on-demand player `david-mcmahon-3538` and the 404 path. Item 3: anonymous, consent unanswered, 9 public routes x 3 viewports x 2 schemes, each with the design wrapper (66 captures per design incl. `/beta` and `/admin/login`); 0 aborted. Item 4: the unmatched URL answers 404 with no hydration error. Item 3 re-run with the `938d896f` spec (03:52-04:00Z): 6 passed, 12 skipped per design, as before, 198 captures. **PR #45 re-run** (Stats Desk and Club Archive rebuilt at `be7d70ba`, Footy Record at `653bcac3`; spec `be7d70ba`, 04:49-04:57Z): item 1 route tables identical to base; item 3 6 passed, 12 skipped per design, 198 captures, 0 aborted, with the new banner placement check on 54 captures per design; item 2 `site-design-check --workers 4` PASS for all three, 7 paths each, HIT on workers 1-4 (Footy Record's player `david-mcmahon-3538` STALE, already rendered by its earlier run) | `results/route-table-{fr,sd,ca}.txt`, `results/site-design-check-*.txt`, `results/capture-meta.live.*.json`, `results/pw-live-*.log`, `results/f5-938d896f/pw-live-*.log`, `results/pr45-be7d70ba/` |
| E8 | Redeploy observation (R-388-18, R2-388-10) | **PASS (loopback).** A Stats Desk preview cookie jar minted on the candidate (`__prerender_bypass`, `afldb_design_preview`, `afldb_admin`, `afldb_consent`) replayed against the Footy Record build: 200, no banner, Footy Record's live witness, no Stats Desk witness, `x-nextjs-cache: HIT`, `s-maxage=3600`. **DEV (10 Dec): observation, not a criterion (issue plan rev 14).** The in-place redeploy kept the preview key (hash prefix `f056146e57c4` before and after); a jar minted on the old build replayed on the new one: banner `active`, Stats Desk, `private, no-store`, workers 1-4: the preview **survived** (P1b-F6) | `results/redeploy-proof.json`, `results/dev-e8-mint.json`, `results/dev-e8-replay.json` |
| E9 | PR, review, DEV deploy | PR #45 open for review (not merged). **DEV deploy PASS (10 Dec, owner-approved):** gate assess READY, execute exit 0, BUILD_ID `zwje8pHoft6oiSNPo04k6`, C1-C4 PASS; review and merge PENDING owner | `ADDENDUM-20261210-dev-deploy.md`, `results/dev-execute-workstation.log`, `results/dev-host.log` |

Owner eyeball PENDING: dark frames, 834 frames and frames with no reference board (R5-388-04).

## PR #45 review fixes (R1-R3, 9 December 2026)

Owner instruction: "Fix the three review findings and push to PR #45". Plan 7f rows PR45-R1 to R3. Evidence
`results/pr45-be7d70ba/` (logs, meta JSONs, E1 re-run); images (gitignored)
`reports/ui-evidence/2026-12-09-issue388-p1b-pr45/`, hashed in `SHA256SUMS`.

| ID | Finding | Fix (`be7d70ba`) | Check (`062beab6`) |
|---|---|---|---|
| R1 | Stats Desk's phone More panel (`BottomChrome.tsx`) and tablet Browse rail (`TopChrome.tsx`) closed only when the pathname changed, so a tap on Search from `/search?q=…` or Players on `/players` left the panel open | A click whose target is inside a link in the panel or rail closes it; pathname close, Escape, outside press and focus return kept | Capture spec "menus close on a tap on the current page's link (R1)", 390 and 834, every design: on `/players` and `/search?q=carlton`, each visible menu toggle is opened and its link to the current pathname tapped; the toggle must read `aria-expanded=false` and the panel be hidden |
| R2 | Club Archive's Tools drawer state (`openAt`, `Header.tsx`) survived a client navigation, so Back to the page it was opened on showed it open | Any pathname change clears `openAt` (state adjusted while rendering, no effect) | Capture spec "menus stay closed after a body link and Back (R2)", 390 and 1440, every design: open each toggle on `/`, follow a body link by soft navigation (marker kept on `window`), Back; the menu must be closed |
| R3 | Club Archive's consent banner rule did not reset `bottom`, so at 640 px and narrower Classic's lift (`globals.css`, `bottom: var(--tabbar-height)`) raised it 56 px above the viewport bottom with page content beneath | `bottom: 0` in `club-archive.css` (as Footy Record) | Every preview and live capture with the banner shown, every design: the banner's bottom edge must equal the viewport bottom, or the top of Stats Desk's bottom tab bar where it is shown (required at 760 px and narrower); tolerance under 1 px. Static: `tests/site-design.test.ts` "P1b consent banner bottom edge (R3)" (Footy Record and Club Archive reset `bottom` to 0; Stats Desk lifts by `--tabbar-height` in a max-width rule) |

**Before** (spec `062beab6`; preview on the candidate at `938d896f`, live on the Stats Desk and Club Archive builds at
`653bcac3`, 04:23-04:29Z; preview limited to `PW_DESIGNS=stats-desk,club-archive PW_GREP='R1|R2|state consent'`):

| Run | Result | Failures (verbatim) |
|---|---|---|
| Preview | 8 passed, **5 failed**, 6 skipped | `stats-desk at 834 on /players: "rail" after a tap on its link /players (R1): aria-expanded`; `stats-desk at 390 on /players: "more" after a tap on its link /players (R1): aria-expanded`; `club-archive at 1440: "tools" after /match-search and Back (R2): aria-expanded`; `club-archive at 390: "tools" after /match-search and Back (R2): aria-expanded`; `club-archive at 390 state consent light: consent banner bottom 788 px vs viewport bottom 844 px (R3)` |
| Live Stats Desk | 6 passed, 12 skipped | none (Stats Desk's banner sits on its tab bar by design) |
| Live Club Archive | 4 passed, **2 failed**, 12 skipped | `club-archive at 390 / light: consent banner bottom 788 px vs viewport bottom 844 px (R3)`; the same for dark |

Static R3 check: with `bottom: 0` removed from `club-archive.css` it FAILS; restored, it PASSES (workstation).
R1 for Club Archive and R2 for Stats Desk passed before as well: Club Archive's drawer already closed on a link tap,
and Stats Desk's menus already reset on navigation. Footy Record was not in the "before" run; it passes R1 and R2 after.

**After** (spec and source `be7d70ba`; candidate `MTT-Goe9QmQ0bfyLOdx46`, Stats Desk `0_QhevDQ72HvLvqynEV40`, Club
Archive `_6OmrgHeFh49XC8c6_fFo`, all three built at the first attempt; route tables identical to base; preview
04:35-04:48Z, live 04:49-04:57Z):

| Run | Result |
|---|---|
| Preview, all three designs (full spec) | **88 passed, 0 failed, 33 skipped**; 249 captures, 0 aborted, 0 idle timeouts. R1 PASS at 390 and 834 and R2 at 390 and 1440 for every design; state consent with the placement check PASS at 390 and 1440 for every design (Club Archive 390: banner bottom 844 = viewport 844; Stats Desk 390: 788 = tab-bar top 788); preset/layout equality PASS for all three designs; nav parity PASS |
| Live Stats Desk (5.6 item 3) | **6 passed, 12 skipped**, 66 captures, 0 aborted, placement checked on 54 (390: banner bottom 788 = tab-bar top) |
| Live Club Archive (5.6 item 3) | **6 passed, 12 skipped**, 66 captures, 0 aborted, placement checked on 54 (390: banner bottom 844 = viewport bottom 844; it read 788 before) |
| Live Footy Record (spec rows once; build at `653bcac3`, not rebuilt) | **6 passed, 12 skipped**, 66 captures, 0 aborted, placement checked on 54 (banner flush with the viewport bottom at every width) |

**Why R3 was missed.** No check measured where the banner sits. The capture spec's computed-style list has no `bottom`
or `top`, the 390 consent captures were checked for the banner's presence and colours only, and the closure visual
checklist likewise; the frames show the 56 px gap with page content beneath, but nothing compared the banner's edge
with the viewport. The new placement check closes that gap for every design capture with the banner, preview and live.

**Classic unchanged.** `git diff 5d1db216 be7d70ba` touches only `src/components/site-design/` and
`src/styles/designs/club-archive.css` (plus the two test files); `src/app/layout.tsx`, `globals.css` and `themes.css`
untouched. Because the design stylesheets ship (inert) on every route, the shared CSS bytes changed, so E1 was re-run
(E1 row above: PASS).

## Self-hosted design fonts (9 December 2026)

Owner instructions (verbatim): "Self-host the eight design font families and push to PR #45"; "Use the upstream
release files for Plex and Source Serif"; on F-001, "Give Stats Desk its own font family names". Files, sources,
licences, Reserved Font Names, fontkit verification and SHA-256s: `src/lib/fonts/site-design/README.md`. Evidence:
`results/fonts-be3591b2/` (`builds/`, `e1/`, `fonts/`, `captures/`, `halted-937fa0e7/`); tools in `tools/`
(`trace-build*.sh`, `net-trace*.cjs`, `strace-sum.cjs`, `media-check.cjs`, `classic-font-check.cjs`,
`measure-*.cjs`, `design-face-scan.cjs`, `hint-view.cjs`, `plex-verify.cjs`, `height-diff.cjs`, `export-fonts.sh`).

**F-001 (HIGH, fixed in `be3591b2`).** At `937fa0e7` the Stats Desk faces were declared as `'IBM Plex Sans'` 700 and
`'IBM Plex Mono'` 600. Every `@font-face` ships on every route, so after the DEV settings changed to the Classic
`modern` theme, Classic text at 650/700 outside any wrapper matched the Stats Desk face: Classic computed style vs base
70/78 (player `th` 324.45 vs 326.67 px); the Stats Desk 700 file loaded on 5 Classic routes
(`halted-937fa0e7/`). The same leak existed at `bee4795f` with Google's 700 face (`th` 332.84 px); the `be7d70ba` E1
run captured the player page in the earlier Classic theme, so it was not exercised. Fix: Stats Desk's faces are
`AFLDB Stats Sans` (400/500/600/700) and `AFLDB Stats Mono` (400/500/600), derived from `stats-desk.css` and a computed
scan of 9 routes x 2 widths (`fonts/sd-face-scan-*.json`: inside the wrapper Sans 400/500/600/700, Mono 400/500/600,
2 italic `<em>` on `/privacy`, synthesised as on the board, which loads no italic; the consent banner outside the
wrapper uses 400/500 and stays on Classic's faces). After the fix the scan asks for exactly the same weights with the
same element counts, all under the new families, and all seven faces load. `tests/site-design.test.ts` fails if any
design family or fallback name equals a family `layout.tsx` loads, or if Stats Desk's wrapper tokens read
`--font-plex-*`.

| Check | Result |
|---|---|
| Builds at `be3591b2` | Stats Desk and Footy Record cold traced builds first attempt. Candidate and Club Archive cold traced builds needed 3 and 2 attempts: each failed attempt is ISSUE-391 in **Classic's** `next/font/google` call in `src/app/layout.tsx` (`loader.js:122`, "reading '1'"; logs `builds/*-attempt*-font-kit-url.log`); their warm rebuilds at the same commit (the served builds) succeeded at the first attempt with **0** non-loopback requests (`builds/net-trace-warm-*.json`). Route tables of all four identical to base |
| No design font download | Cold traced builds (net-trace plus strace of every process): Google CSS only for `IBM Plex Mono:wght@400;500`, `IBM Plex Sans:wght@400;500;600`, `Newsreader:wght@200..800`; gstatic only `/s/ibmplexmono`, `/s/ibmplexsans`, `/s/newsreader` and Newsreader kit URLs; DNS only `fonts.googleapis.com` / `fonts.gstatic.com` (`builds/net-trace-cold-*.json`, `strace-cold-*.json`) |
| Emitted files (`media-check`) | Each build: 49 font files, the 28 committed files emitted, 0 missing, 0 design faces on another file, **0 committed files under a Classic family**; Classic faces: Plex Mono 400/500, Plex Sans 400/500/600, Newsreader (no 700 any more) |
| E1 Classic computed style | Candidate vs same-day base **76/78**. The 2 differences are `/admin/settings` at 390 (light, dark), `html`/`body` height 5,615.08 vs 5,634.58 px: the note "Live in this release: Classic (build <BUILD_ID>)" wraps onto 2 lines in the candidate and 3 in base because the candidate's BUILD_ID contains hyphens (break opportunities) and base's `qDQD4WJ0ktgSkk47o4Szy` does not; same text, same fonts loaded, same face on that `p` (`e1/admin-settings-390-height-diff.txt`). The `be7d70ba` run (both IDs hyphenated) had equal heights. Player `th` now equal to base |
| E1 HTML, CSS | HTML 12/13 equal to base after the frozen normaliser (`/admin/settings` as declared, P1b-F3). CSS of `/`: 4 sheets 18,435 B gzip / 120,938 decoded vs base 8,902 / 47,296 (added 9,533 / 73,642; vs `be7d70ba` -102 / -8,827) |
| Classic requests no design font | `classic-font-check` on 11 public/anonymous routes x 1440/390 (22 pages, Classic theme `modern`): **0** requests for a design font file (identified by SHA-256 against the committed files); status, asked faces, loaded faces and media requests identical to base on 22 of 22 (`e1/classic-font-check-*.json`). At `937fa0e7` the Stats Desk 700 file was requested on 5 routes |
| Preview spec (all designs) | **88 passed, 0 failed, 33 skipped**; equality with font loading PASS for all three designs, R1-R3 PASS, banner placement PASS, nav parity PASS; 0 aborted, 0 idle timeouts |
| 5.6 items 1-3 | Route tables identical; `site-design-check --workers 4` PASS for each design; live specs 6 passed, 0 failed for each design |

**Declared differences (measured against the `bee4795f`-era builds, Linux headless Chromium 1234 on the DEV host).**

1. Stats Desk, IBM's hinted files (F-002). Every Stats Desk sans face is now an IBM static file with TrueType hinting
   (the replaced Google files have none). Linux headless Chromium draws hinted advances, so Stats Desk sans text widths
   change: 199 of the measured rows, per route `/` -4.9% to +2.9%, `/seasons/1964` -8.3% to +1.6%,
   `/players/jack-dyer-6244` -8.9% to +8.5%, `/clubs/fitzroy` -6.9% to +8.5%, `/about` -5.7% to +7.4% (largest relative
   changes on short strings, e.g. "Date of birth" 90 → 82 px, "Richmond" 59 → 64 px; largest absolute -31 px on a
   paragraph); `/seasons/1964` `th` "Club" 33.92 → 31.92 px; mono unchanged. Page heights change by at most 39 px
   (20 of 66 live captures; `/privacy`'s pre-existing overflow, ISSUE-389, grows 28 px). **Windows Chromium draws the
   old and new files at equal widths** (Sans 400, 600, 700 and every Mono weight identical; Sans 500 within 0.05%, the
   old 500 being an instance of Classic's variable file). The font-level sample shows why this is not a departure from
   the boards (rendered in Chromium with unhinted Google files at fractional advances): at 13/14/16/20 px the Linux
   width of the old files is -0.7% to +7.0% off the Windows width, the new files -1.6% to +1.9%
   (`fonts/hint-view-*.json`). Captures inspected against the boards and the `be7d70ba` captures: same layout,
   same families and weights, glyph widths only.
2. Footy Record: Source Serif 4 SmText statics (optical size closer to the boards; captions 1-4% narrower, motto
   0.66%); measured 0 width changes on matched rows. Club Archive: 0 width changes.
3. Fallback faces (`next/font/local` metrics; drawn only before a face loads, only where Arial / Times New Roman
   exist): table in the font README (`AFLDB Stats Sans Fallback` size-adjust 101.13% vs Classic's 101.17%,
   `AFLDB Stats Mono Fallback` 131.49% vs 134.59%).
4. Latin-only ranges: code points the replaced Google latin files served that IBM's Latin1 + Pi ranges do not (font
   README) fall through to the next family; none occurs in a player or club name on `afldb_dev`.

## Tests (workstation, Windows; focused)

At `edb500c2`: `npx vitest run tests/site-design.test.ts tests/format.test.ts tests/site-settings.test.ts
tests/admin-settings-actions.test.ts tests/auth.test.ts` 5 files, **452/452**; `npm run typecheck` exit 0;
`npm run lint:gate` PASSED (ratchet 343 errors in 48 files, unchanged from the baseline). `deploy/sync-dev.ps1` and
`deploy/release.mjs` are unchanged in P1b, so their suites were not re-run. Playwright on the DEV host: see E1-E8.
At `be3591b2` (fonts): the same five files **459/459**; `npm run typecheck` exit 0; `npm run lint:gate` PASSED (343 in
48, unchanged).
At `938d896f`: the same five files **452/452**; `npm run typecheck` exit 0; `npm run lint:gate` PASSED (343 in 48,
unchanged). E1 is not re-run: `src/` is identical to the measured `653bcac3`, so Classic HTML and the shipped CSS
(+9,631 B gzip on `/`) are unchanged.
At `be7d70ba` (PR #45 review fixes): the same five files **455/455** (the 3 new R3 static tests); `npm run typecheck`
exit 0; `npm run lint:gate` PASSED (343 in 48, unchanged). E1 **re-run** because `club-archive.css` ships on every
route (see E1).

## Findings

| ID | Grade | Summary |
|---|---|---|
| P1b-F1 | MED, open as ISSUE-391 | `next/font/google` build failure on extensionless Google Fonts URLs: 3 failed builds in about 9 font-heavy builds (the early candidate in Classic's `IBM_Plex_Sans`; Club Archive twice in `Source_Serif_4`); each retry built; 0 failures in the 5 rebuilds at `61f8cfb8`/`653bcac3` |
| P1b-F2 | MED, fixed `61f8cfb8` | Starting a non-Classic preview never reached `/`: the refresh swapped the root `<body>` subtree, remounting the form before its effect ran |
| P1b-F3 | LOW | Consequence of F2: the Start forms take a client action, so without JavaScript they no longer post (`action="javascript:…"` in the server HTML); staff-only |
| P1b-F4 | MED, fixed `653bcac3` | Classic's minimal preset (`themes.css:178`, all four `.split` border colours) reached `.split` inside every design frame; caught by the preset/layout equality run |
| P1b-F5 | MED, **resolved by declared difference plus test (`938d896f`)** | **Owner decision 9 Dec: "Accept the swap and make the equality check wait for fonts".** Plan 3.6 item 5 declares that a design face with `preload: false` / `display: swap` is fetched on first use and text inside the wrapper may reflow once when it arrives (not Classic). The preset/layout sweep now enumerates every font the measured text uses from computed styles, loads each with `document.fonts.load`, waits for `fonts.ready`, and fails on any rejected, faceless or still-unloaded font; Stats Desk PASS (E2). No source change. History: In Chromium (151, headless), Stats Desk's IBM Plex Mono 600 face is not requested at first render: after `networkidle` and `document.fonts.ready` on `/seasons/1964`, 248 elements in the frame ask for Plex Mono 600 but the 600 faces are `unloaded` (only the 400 latin face is loaded); the first style recalculation (any attribute change) loads the 600 latin face and the table reflows (first `th` 68.5625 → 67.8438 px). Same on the env-unready Stats Desk build (live captures read 68.5625). The 600 face comes from a separate `preload: false` call (`site-design-fonts.ts` `plexMono600`) under the same family name as Classic's 400/500 call (one stylesheet holds all 109 `@font-face` rules). The browser-side mechanism is not established; Footy Record and Club Archive are unaffected. **Owner-chosen fix tried and disproved (9 Dec, 03:28Z):** with every Stats Desk face self-hosted under distinct family names (`fc5aa9ad`: `next/font/local`, `AFLDB Stats Sans` / `AFLDB Stats Mono`, Classic untouched), the candidate rebuilt at `fc5aa9ad` (BUILD_ID `0DXEFNXXFGy08ku6Z1rvb`) behaves the same in 3 of 3 runs: `AFLDB Stats Mono` 600 is `unloaded` at first render while 248 elements ask for it, and the first `th` is 68.5625 px, then 67.8438 px after the first recalculation. So the shared family is not the cause; `fc5aa9ad` was reverted (`455f15c2`) and the branch tree equals `9883619f`; F5 went back to the owner, who decided as above. `results/font-diag.txt`, `results/font-diag-fc5aa9ad.txt`, `tools/font-diag.cjs` |
| PR45-R1 | Important (PR #45 review), **fixed `be7d70ba`** | Stats Desk's More panel and Browse rail stayed open after a tap on a link to the current pathname; see "PR #45 review fixes" |
| PR45-R2 | Important (PR #45 review), **fixed `be7d70ba`** | Club Archive's Tools drawer reopened on Back to the page it was opened on |
| PR45-R3 | Important (PR #45 review), **fixed `be7d70ba`** | Club Archive's consent banner sat 56 px above the viewport bottom at 640 px and narrower (Classic's tab-bar lift); missed because no check measured its position, now checked on every design capture with the banner |
| P1b-F6 | MED, open follow-up | In-place rebuilds reuse `previewModeId` from `.next/cache/.previewinfo` until `expireAt` (`next/dist/build/preview-key-utils.js:50-88`): on DEV an unexpired Stats Desk preview survived the P1b redeploy (banner accurate, uncached). Issue plan 3.5 rewritten (rev 14). Production key reuse open, not decided (`release.mjs build` uses a fresh `git archive` workspace, `deploy/release.mjs:1432-1437, 1485-1525`; not verified on the host) |
| P1b-T1 | tooling | The E8 replay first omitted the Secure `__prerender_bypass` cookie (Playwright's URL filter on plain http); the tool now replays the whole jar explicitly |
| P1b-T2 | tooling | `html-compare.cjs` now removes the declared stylesheet links from both sides and records their counts (3.6 item 1) |
| P1b-T3 | tooling | The preset/layout sweep now settles `document.fonts` before the first read and after each change (`edb500c2`); first suspected as the cause of the Stats Desk difference, it is not (P1b-F5 persists with it). Superseded by `938d896f` (explicit loads per measurement) |
| P1b-T4 | tooling | `tools/run.sh` `pw-preview` takes optional `PW_DESIGNS`, `PW_GREP` and `PW_TAG` (output suffix), `pw-live` takes `PW_TAG`, so the R1-R3 "before" runs kept their own logs beside the "after" runs |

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
  PR #45 review-fix runs: reset once more (shortly after 04:10Z, output straight to the 0600 directory, nothing
  printed), loopback sign-ins only; at 05:05:26Z 6 active sessions revoked, then **0 active** of 56 total; audit rows
  kept (`admin.login` 56, `admin.logout` 4, `settings.design_preview_started` 107, `settings.design_preview_ended` 12,
  cumulative; no `settings.saved`); secret directory deleted again. `results/pr45-be7d70ba/admin-*.json`.
  Fonts runs (937fa0e7 at 06:18Z, be3591b2 at 07:20Z): reset each time, output straight to the 0600 directory,
  nothing printed, loopback sign-ins only; at 07:53:28Z 5 active sessions revoked, then **0 active** of 68 total; audit
  rows kept (`admin.login` 68, `admin.logout` 4, `settings.design_preview_started` 125, `settings.design_preview_ended`
  12, cumulative); secret directory deleted; the capture spec's saved browser state file
  (`tests/admin-nav/.auth/state.json` in the candidate workspace, a revoked session) was removed.
  `results/fonts-be3591b2/admin-*.json`.
- `nl_search_log` on `afldb_dev`: **120** rows tagged `afldb-issue388-p1b` (from `/search` renders), counted and NOT
  deleted (deletion not approved); 0 rows carry the P1a tag. `results/search-count-025912.json`. After the F5 re-run
  156; after the PR #45 review-fix runs **232** (76 added, none deleted), `results/pr45-be7d70ba/search-count-050526.json`;
  after the fonts runs **358** (none deleted), `results/fonts-be3591b2/search-count-075329.json`.
- The stored site design stayed Classic (no save in admin; preview only). At 04:59:04Z, during the PR #45 E1 re-run,
  another admin (`auth_users.id` 4) saved the `afldb_dev` site settings (Classic theme `modern`, layout `sidebar`); not
  this run (see E1).
- Workspaces kept for the owner to delete (`du -sh`, 05:10Z): base 3.5G, pre 3.7G, cand 5.7G, fr 4.1G, sd 4.1G, ca 4.1G, kit 1.1G
  (all `/mnt/ssd/afldb-i388-p1b-*`). Every server stopped at the end; no p1b process left on the host.

## PENDING

- Review of PR #45 and merge (DEV deploy, `site-design-check` and 5.5 on the DEV cluster done 10 Dec; P1b-F6 production follow-up open); the owner's eyeball of
  dark, 834 and no-reference frames; ISSUE-391 for Classic's three `next/font/google` calls (the design fonts are
  self-hosted); the owner's view of declared difference 1 (F-002, IBM hinting on Linux Chromium).
- Workspaces kept for the owner to delete (sizes above).
