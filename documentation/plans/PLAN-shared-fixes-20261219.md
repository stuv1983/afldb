<!-- DOC | Execution plan for the shared application fixes run of 19 December 2026 -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set; -->
# PLAN: shared application fixes, 19 December 2026 (ISSUE-395, 396, 399, 400, 401, 403; 404 read-only; 405 section F)

Authority: `docs/v2/evidence/shared-fixes-20261219/OWNER-BRIEF.md` (verbatim owner instruction; wins over this plan).
Tier T3 (app boundaries, layout-adjacent components, CSS, lib, three design trees, tests). Orchestrator: afldb-orchestrator.
Worktree `D:\dev\afldb-shared-fixes-20261219`, branch `claude/shared-fixes-20261219` from `40a24823` (= origin/main, PR #80).
Returns: `.phaneslight/returns/shared-fixes-20261219/` (gitignored; ledger `LEDGER.md`). Evidence: `docs/v2/evidence/shared-fixes-20261219/`.

## 0. Binding constraints (repeated in every spawn prompt)

- No production access. No design activation; no change to `SITE_DESIGN_READINESS` (`src/lib/site-design-names.ts`) or
  `site.frontend_design`. Admin 21 stays disabled; no credential reset; no signed-in checks. No modification of existing DEV
  application data (loopback builds read `afldb_dev`; no `/search?q=` loads; health beacons answered locally by the kit's
  browser contexts; fault-injection servers never write telemetry). `.codex/` untouched. ISSUE-388 worktree, branch, archives,
  `D:\afldb-retained\*`, `/home/arm/backups/*`, `/home/arm/afldb-releases/*` untouched. No ISSUE-405 execution, no `lxc`, no `wsl`.
- Owner authorises (this task): shell, Git, GitHub (scratchpad `gh.cjs`), SSH to DEV, Playwright on the DEV host, builds, tests,
  read-only DEV DB queries, commits, pushes, PRs, head-guarded merges, ONE consolidated normal DEV deploy (`deploy/sync-dev.ps1`,
  no `-AcceptSiteDesign`).
- Classic changes approved ONLY for: 395 footer line, 396 Classic mobile (/players identity, /search placeholders, directly related
  a11y/overflow), 399/401 shared boundaries, 400, 403. Everything else in Classic stays equal: proved with the kit's html/style
  compare tools against a `40a24823` base build (HTML compared with the footer line masked, since 395 changes every page's footer).
- NULL is "not recorded", never zero. No fabricated club identity. No data change.

## 1. Baseline (verified 19 Dec 2026 by the orchestrator, read-only)

origin/main `40a24823`; DEV `current` -> `c0696402165f-6JMvTHwB5DFXw-6e6Zp4c`, `previous` -> `8cac2953a4a6-lGt3nUklaZtsbW2xsln5s`;
health ok; `afldb.service` active; backups B1 `afldb-i388-p6-dev-20261218T201327Z`, B0 `afldb-i388-p6-dev-20261219T090224Z`;
`/mnt/ssd` 49%. Worktree `node_modules` is a junction to `D:\dev\afldb\node_modules` (package-lock SHA-256 equal, `984b4422…`).

## 2. Issues: hypotheses to confirm, change set, acceptance

### 2.1 ISSUE-399 (Try again does not recover)
- Hypothesis (from P6 E1-early evidence + Next 16.3 docs `error.md:117-157`): `src/app/error.tsx:53` calls `reset()`, which
  re-renders without re-fetching; `retry()` (stable 16.3.0) re-fetches and re-renders the boundary's children.
- Investigate on the base loopback build with a TOGGLEABLE fault (S1): a loopback TCP proxy between the server and PostgreSQL that
  can refuse new connections and destroy open ones, then forward again. Compare `reset()` vs `retry()` (and note router.refresh /
  reload only if `retry()` fails) for: request issued, recovery after the fault clears, focus, beacon count, a11y.
- Change (expected): `error.tsx` uses `retry` (guarded `typeof retry === 'function' ? retry() : reset()` is NOT needed if the
  prop is always supplied in 16.3.1, to be confirmed in `node_modules/next/dist`); a pending state (`useTransition`) that disables
  the button while a retry is in flight and announces it politely (prevents a click storm; no automatic retry, no timer).
  New `src/app/global-error.tsx` (owner: "global error boundaries"; layouts unavailable): own `<html>/<body>`, the
  `THEME_INIT_SCRIPT`, self-contained styling honouring `data-theme` and `prefers-color-scheme`, h1, Try again (`retry`), home
  link, digest reference only, same PAGE_CRASH beacon contract (no `error.message` from server errors).
- Acceptance (owner): transient fault clears -> one click recovers (document content replaces boundary, RSC request observed);
  persistent fault -> boundary stays, message understandable, button works each time, no loop (request count = clicks); no cache
  invalidation (no `revalidatePath`/`router.refresh()` of unrelated segments; layout not re-requested beyond the segment); no
  internal detail exposed (digest only); URL and nav preserved (no full reload).

### 2.2 ISSUE-401 (theme, AFLW context, consistency, a11y on error and not-found pages)
- Hypotheses to confirm on the base loopback build (S1), stage by stage: (a) `data-theme` is set by the pre-paint script and then
  REMOVED when React client-renders the document root on these paths (React 19 resets attributes of the `<html>` singleton it
  acquires on a client render; console shows #441 on error frames, #418 on `/aflw/zz-not-a-page`); (b) the AFLW nav is lost on
  error frames because the nav/pathname on the error render path does not see `/aflw/...` (mechanism to be measured: SSR markup vs
  post-hydration DOM, `usePathname` value). Find the first wrong stage; fix there.
- Source fact (read 19 Dec): React's `commitHostSingletonAcquisition` removes EVERY attribute of a singleton (`<html>`) before
  setting its props (`node_modules/next/dist/compiled/react-dom/cjs/react-dom-client.production.js`, "removeAttributeNode"), so
  any client render (not hydration) of the root drops the script-set `data-theme`. S1 must show which event triggers the root
  client render on each path (error: #441; unmatched AFLW: #418).
- Change (expected, final shape decided on evidence): remove the trigger if it is ours (a hydration mismatch we cause);
  and/or re-apply the stored theme in a layout effect of a client component already present in every frame (the Classic
  `ThemeToggle` and the design shells' theme controls, via one shared hook) or of the boundary components themselves, never a new
  child of `<body>` (Classic tree positions, `layout.tsx:174-179`). The chosen form keeps Classic HTML of unaffected routes equal. AFLW
  context: the not-found/error body offers AFLW-appropriate actions under `/aflw` (link to AFLW home/search) and the nav reflects
  the path. Applies to Classic and the three design frames (SiteFrame wraps the same boundaries).
- Acceptance: stored dark -> dark on root error boundary, route-level `notFound()`, unmatched URL, global-error; stored light ->
  light; nothing stored -> follows OS; AFLW nav/context on `/aflw/*` error and 404 frames; Tab reaches actions with visible focus;
  no new console error class; all four designs; 360/390/1440 light/dark.

### 2.3 ISSUE-395 (footer wording)
- Change: `DEFAULT_SITE_FOOTER` line 3 (`src/lib/site-content.ts:740`) to the owner's wording adapted to the real glyphs
  (Classic "—", Footy Record/Stats Desk "n/r", Club Archive "not rec." — glyph map confirmed from `StatValue` use per design):
  "Statistics that were not recorded are shown as “—”, “n/r” or “not rec.”, depending on the site design. A zero means the
  statistic was recorded and the result was zero." Check for a stored footer override on DEV read-only (`site_settings` footer
  key): if present, the code default does not show there; record it and leave the stored row unchanged (owner decision).
- Acceptance: every design's footer shows the new text (default footer); existing footer tests extended; no data change.

### 2.4 ISSUE-396 (Classic mobile)
- Change: Classic `/players` table keeps the player identity visible when scrolled horizontally at narrow widths (sticky first
  column, opaque background, edge cue), with focused cells never hidden under the pinned column (reuse the P5/P6 pattern:
  `PinnedFocusReveal` or CSS scroll-padding, whichever the evidence shows works in Classic). `/search` placeholders: all seven fit
  the Classic field at 360/390/430 without changing stored settings (CSS sizing at narrow widths and/or shorter compiled defaults;
  decided by measurement in S1: no Classic width numbers exist in the ISSUE-388 evidence; defaults are 6 AFL + 5 AFLW strings,
  `src/lib/site-settings.ts:521-536`, while O-5 counted 7, so the stored `search.placeholders_afl(w)` on DEV are read read-only
  and both the stored and the default sets are measured). Pin pattern reference: Stats Desk `stats-desk.css:2782-2806` (sticky
  first cell, opaque background, inset edge); Classic markup `src/app/players/page.tsx:181-243` (`.table-wrap`, first `td.wide`).
  `PinnedFocusReveal` only acts inside `.ds-root` (`primitives/PinnedFocusReveal.tsx:120`), so Classic needs its own focus rule
  (CSS `scroll-padding-inline-start` on `.table-wrap` first, measured; a JS reveal only if CSS fails). Directly related a11y/overflow only.
- Acceptance: 360/390/430 + 834 + 1440 light/dark; identity visible at max scroll; Tab through row links never lands under the pin;
  no page-level horizontal overflow; placeholders fully visible (measured text width <= field content width); other Classic routes
  style-equal to base.

### 2.5 ISSUE-400 (AFLW missing club labels)
- Change: one pure helper (e.g. `src/lib/aflw-club-label.ts`) giving a contextual fallback ("Home team" / "Away team") for a
  null/blank club name, used by every string interpolation of a club name on the AFLW match page (breadcrumb, team-sheet labels,
  table titles, metadata) in Classic and the three design presentations. No guessed names; links/codes untouched.
  Sites (digest, to re-verify): Classic `src/app/aflw/matches/[key]/page.tsx:40,42-43,70-71,93,103,107,228`; Footy Record
  `footy-record/pages/AflwMatch.tsx:145,153`; Stats Desk `stats-desk/pages/AflwMatch.tsx:37,81,84`; Club Archive
  `club-archive/pages/AflwMatch.tsx:41` (already `?? ''`) and `club-archive/pages/p6-match-parts.tsx:111,114`. JSX text nodes
  (null renders empty) get the same fallback so a reader never sees an empty link/heading.
- Acceptance: unit test on the helper + render/parity test with a null-name fixture: no "null"/"undefined" anywhere in the output.

### 2.6 ISSUE-403 (five owner decisions)
1. Hall of Fame: genuinely empty filter choices removed or disabled; a URL that selects an empty filter shows an explicit
   "no inductees match" message instead of heading-only tables; URL params unchanged.
2. Grid Solver: label/input spacing, accessible names, instructions; solver logic untouched (tests prove results equal).
3. Stats Desk compare tray: not rendered on `/aflw` and `/aflw/*`; stored selection preserved (store not cleared).
4. Unfinished seasons: the premier cell keys on `hasGrandFinal` alone (Classic `src/app/aflw/seasons/page.tsx:130`, designs
   `*/pages/AflwSeasons.tsx`). The view already exposes a data signal, `status` = 'in_progress' when any `staging_aflw.fixtures`
   row of the season is `scheduled` (`src/db/migrations/027_aflw_read_model_fixes.sql:98-102`, `src/db/queries/aflw.ts:76`), used by
   the same page's status cell (`:142-146`). Change: no premier + status 'in_progress' -> "Not yet decided" (wording final at
   implementation, consistent with the men's "Season in progress", `src/app/seasons/[year]/page.tsx:824-826`); "No premiership
   awarded" only for a complete season without a premier (e.g. AFLW 2020). No query, view or calendar inference.
5. Reduced motion: the SearchBox placeholder cycling (typewriter `SearchBox.tsx:78-106` and the interval swap `:107-113`) shows
   a static first placeholder under `prefers-reduced-motion: reduce` (matchMedia in the effect; server/first render unchanged, so
   no hydration difference); `PinnedFocusReveal`'s scroll reveal (`:122-127`) uses instant scrolling (check whether it already
   does). CSS motion is covered by the global rule `globals.css:1880-1885` (design CSS has no transitions/animations, 0 matches).
- Acceptance per sub-finding as above, in each design where the surface exists, with the closest existing test suites extended.

### 2.7 ISSUE-405 section F (maintenance; disposition recorded in ISSUE-405, which stays open)
- C-06 comment `src/lib/site-design-coverage.ts:21-22`; old-path comments `src/lib/site-design-names.ts:9`, three
  `src/styles/designs/*.css` headers, `tests/admin-nav/site-design-capture.spec.ts:34`,
  `tests/admin-nav/site-design-capture-p5-tables.ts:17` -> `issues/closed/AFLDB-ISSUE-388*`. Comments only (CSS header comments
  change CSS bytes of designs only; Classic unaffected). C-07: closure re-derives the API baseline at the phase close
  (`regen-registry`, `api-diff`; `.phaneslight/registry/` is gitignored) and reconciles any new exports.

### 2.8 ISSUE-404 (read-only, parallel, lower priority)
- One worker: read-only `SELECT … LIMIT` on `afldb_dev` (app read role, PG* env, session read-only), exact records, classification
  (source / imported / identity mapping / presentation), legitimate exceptions, recommended corrections + validation, external URLs
  listed for the main session to verify. Writes `docs/v2/evidence/shared-fixes-20261219/ISSUE-404-ASSESSMENT.md`; orchestrator
  writes the `issues.md` update. No DB writes, importer changes, merges or corrections.

## 3. Steps

| Step | What | Who | Gate |
|---|---|---|---|
| S0 | Plan review (afldb-reviewer) | reviewer | CRIT/HIGH -> stop to main session |
| S1 | DEV-host kit for this run (adapted P6 tools in `docs/v2/evidence/shared-fixes-20261219/tools/`); baseline telemetry counts, admin 21 census, stored footer/placeholder keys (read-only); base build `40a24823`; 399/401 investigation with the toggleable fault proxy | worker H1 | evidence file + return |
| S2 | ISSUE-404 assessment (parallel from S1 on) | worker D1 | return + assessment file |
| S3 | Implementation, file-disjoint workers: W-A 399/401 boundaries (after S1 evidence); W-B 395 + 400 + 403(1,2,4); W-C 396 + 403(3,5); orchestrator: 405-F comments | workers | focused unit tests pass locally |
| S4 | Consolidated candidate: typecheck, lint:gate, focused + full DB-free unit run; push branch | orchestrator | green |
| S5 | One Linux build set on the DEV host: candidate Classic (`npm run build`) + fr/sd/ca loopback builds; `site-design-check --expect <design> --workers 4` per build; fault injection (transient + persistent) on Classic and one design; visual/keyboard/reduced-motion checks of the changed surfaces; Classic equality on unaffected routes vs base | worker H1 | evidence |
| S6 | Independent review of the combined diff (reviewer) + closure (re-runs typecheck/tests/build facts, API baseline, drift) | reviewer, closure | material findings fixed in scope |
| S7 | PR to main, verify head, head-guarded merge | orchestrator | merged sha |
| S8 | ONE DEV deploy of merged main via `deploy/sync-dev.ps1` (verified backup first; fresh cold player slug read-only); confirmations list (owner REVIEW AND DEPLOYMENT) | orchestrator | all confirmations |
| S9 | Records: issues.md entries + Open Issues table, IssuesIndex.md, CHANGELOG.md, 405-F disposition, run README + SHA256SUMS; records PR + merge | orchestrator | merged |
| S10 | Cleanup after every worker/browser/server is confirmed finished (logged); evidence preserved first | orchestrator | inventory logged |

Build set: base `40a24823` (Classic, S1) + candidate Classic + candidate fr/sd/ca (S5). An extra build only if a fix changes after
S5 (then the smallest set that re-proves the change). One heavy step at a time under `flock /mnt/ssd/afldb-claude-heavy.lock`.

## 4. Validation matrix (scoped by the diff)

| Surface | Designs | Widths | Themes | Other |
|---|---|---|---|---|
| Root error boundary (fault) `/aflw/clubs`, `/players/<slug>` | 4 | 360, 390, 1440 | light, stored dark, none | transient recovery, persistent retry, keyboard Enter/Space, focus visible, console, beacons |
| global-error (forced via a loopback-only fault in the root layout path if attainable without code; else unit test + VISUAL: UNVERIFIED) | Classic | 390, 1440 | light, dark | |
| not-found: `notFound()` route, unmatched URL, `/aflw/<absent>`, `/aflw/zz-not-a-page` | 4 | 360, 390, 1440 | light, stored dark | AFLW nav, keyboard |
| Footer (any page) | 4 | 390, 1440 | light | text |
| `/players` pin, `/search` placeholders | Classic | 360, 390, 430, 760, 834, 1440 | light, dark | Tab order, focus not obscured, overflow, reduced motion |
| `/hall-of-fame` filters, Grid Solver labels, `/aflw/seasons`, AFLW match page (fixture), compare tray `/aflw/*` vs `/players` | 4 (tray: Stats Desk) | 390, 1440 (+360 for labels) | light, dark | keyboard, reduced motion, missing data |
| Unaffected Classic routes | Classic | — | — | html-compare (footer masked), compare-styles vs base |
| Safeguards | — | — | — | `tests/deploy-release.test.ts`, `tests/site-design.test.ts`, `tests/admin-settings-actions.test.ts`, sync-dev static/remote tests |

Visual Evidence Mandate: viewports and screens are declared above before apply; only captured PNGs (gitignored
`reports/ui-evidence/2026-12-19-shared-fixes/`, listed with hashes in the run README) or an explicit `VISUAL: UNVERIFIED` count.

## 5. Telemetry and data guard

Before and after every DEV-host session: `nl_search_log` and `app_health_events` totals, admin 21 census (read-only). Any row
attributable to this run is recorded exactly and left for the owner (never deleted).

## 6. Amendments after the S0 plan review (PASS-WITH-MED, return 02; all MED folded in, these override sections 2-5)

- **A-1 (R-01) 399 acceptance restated.** `retry()` is `startTransition(() => { router.refresh(); reset(); })`
  (`node_modules/next/dist/client/components/error-boundary.js:43-48`): a client router refresh of the current URL is inherent and
  declared. Acceptance: one RSC request for the current URL per click; transient fault cleared -> the page content replaces the
  boundary without a document reload, URL unchanged; persistent fault -> boundary stays (or, if Next hard-navigates on a non-200
  RSC answer, the server's error page returns: S1 records which), button works each time, requests = clicks, no timer, no loop; no
  server-side revalidation (no `revalidatePath`/`revalidateTag`; an ISR witness page's cache unchanged); beacon contract: one
  `PAGE_CRASH` per failed attempt (documented, not suppressed); digest only. Focus/announcement criteria set from S1 evidence.
- **A-2 (R-02) tests and pins this change moves, re-pinned as a RECORDED supersession of ISSUE-388 P6-I-1** (issue entries and
  CHANGELOG), keeping the no-design-import assertions: `tests/site-design.test.ts:2729-2733` (SHA-256 of `error.tsx`,
  `not-found.tsx`), `:3130-3142, 3254-3256, 3264` (boundary render passes `reset`, pins the button markup), `:930-931`;
  `tests/site-design-parity/fixtures-aflw.ts:309` and `p6-spec.ts:226` ("No premiership awarded" for in-progress 2026); design
  boundary CSS `footy-record.css:3625`, `stats-desk.css:3614` (any new boundary element/class needs design CSS + class registry).
- **A-3 (R-03, R-04) theme fix form.** (a) `ThemeToggle` (present in all four frames) re-applies the stored theme in a
  `useLayoutEffect`, `localStorage` access in try/catch (as `theme.ts:18`); unit test with a throwing storage and with a stored
  value. (b) `global-error.tsx` applies the stored theme in a guarded layout effect (an inline script does not run when React
  client-renders the `__next_error__` document, `app-render.js:2452-2454`), default palette from `prefers-color-scheme` CSS.
  (c) global-error is exercised on the loopback build without code: a Playwright `route` rewrites one root-layout client chunk to
  throw at render. (d) Any AFLW-aware not-found content renders identically on server and first client render (path-dependent part
  after hydration) so it adds no mismatch.
- **A-4 (R-05) single owner per shared file.** W-1 (batch 1) owns `src/app/error.tsx`, `src/app/global-error.tsx`,
  `src/app/not-found.tsx`, `src/components/ThemeToggle.tsx`, `src/lib/theme.ts`, `tests/site-design.test.ts` and the theme/boundary
  tests. W-2 (batch 2) owns `src/styles/globals.css`, `src/styles/designs/*.css` (except the 405-F header comments), the pages and
  design components of 395/396/400/403, `src/lib/site-content.ts`, `src/components/SearchBox.tsx`, the parity fixtures/specs and
  their tests. A worker needing a change in the other's file reports it; the orchestrator applies it after both return. The
  orchestrator applies 405-F comments and R-11 comments after the workers return.
- **A-5 (R-06) Classic equality.** Before S5 the orchestrator writes `docs/v2/evidence/shared-fixes-20261219/APPROVED-DIFFS.md`:
  approved-difference routes and exact masks (footer line on every page; chunk/CSS hash references; the global-error Flight
  reference if present; SearchBox routes `/`, `/aflw`, `/search`; `/players`; `/hall-of-fame`; `/grid-solver`; `/aflw/seasons`;
  AFLW match pages; error/404 frames). A base-vs-base self-compare measures noise first. Any other difference is a finding.
- **A-6 (R-07) S8 post-deploy checks (method each):** `release.mjs site-design-check --expect classic --workers 4` (fresh cold
  slug read read-only); `/api/health` by curl; `site.frontend_design` read-only SELECT; readiness diff of
  `src/lib/site-design-names.ts` vs `40a24823` empty; admin 21 census; `nl_search_log`/`app_health_events` totals before/after;
  changed pages by curl status + the kit's body witness / beacon-intercepting contexts only (no `/search?q=`, no plain browser on
  `/aflw/<unmatched>`). On failure: `release.mjs rollback` to `previous`, verify, stop for the owner. No second deploy.
- **A-7 (R-08) stored settings.** S1 reads (read-only) the stored footer and placeholder keys. 395: if a stored footer exists, the
  acceptance is the unit test + a recorded owner decision item and the entry states it. 396: the placeholder fit is CSS-based and
  proved on the stored DEV set AND the defaults; shorter defaults alone is not accepted.
- **A-8 (R-09..R-12).** R-09 declared limit in 403 (status reads complete once no fixture is scheduled, before finals load). R-10:
  the Classic pin is scoped by a class on `/players` only, width capped at narrow widths, z-index below the header (20), expanded
  table state added to the matrix. R-11: comments `src/lib/site-design.ts:153-155`, `src/db/queries/site-settings.ts:104-106`
  updated; apex footer noted in 395. R-12: integration tests not applicable unless a query changes (none planned; 403-4 uses an
  existing column); the reviewer's DIFF review moves between S4 and S5 (closure stays at the phase close); commits grouped by issue;
  404 decision table in S2; the ten-item final report in S9.

- **A-9 (S1 evidence, return 03; orchestrator decisions).** (a) Error and route-level `notFound()` frames are served as a bare
  `<html id="__next_error__">` document (no head, no theme script, no nav) and React client-renders the whole root: the theme was
  never set there (not "set then removed"); `ThemeToggle`'s layout effect (W-1) covers it. React #441 is the Flight client
  rethrowing the server error, not ours. (b) Unmatched `/aflw/*` is served from the static not-found prerender with the AFL nav;
  hydration mismatches (#418), the root re-renders and strips `data-theme` (the layout effect re-applies it). The mismatch itself
  is inherent in a static not-found (the server cannot know the path); making the not-found dynamic would change the release
  tooling's static 404 witness, so it is a DECLARED LIMIT (page reads correctly after hydration; one recoverable-hydration beacon
  per such visit, pre-existing). AFLW context in the not-found body: a client island renders an AFLW home/search link under
  `/aflw` after hydration only (null on server and first client render, so no new mismatch). (c) The hydrated nav is correct on
  every error/404 frame; "AFLW navigation lost on error frames" does not reproduce on base `40a24823` (served error documents carry
  no nav; the client render shows the AFLW nav). (d) No-JS readers get an empty shell on error/route-404 frames: framework
  behaviour, INFO. (e) 396 placeholders (F-001 MED, resolved here): 16 px strings of 295-426 px cannot fit 248-300 px by CSS
  without sub-legible sizes; the stored DEV sets equal the defaults; changing stored data is forbidden. Decision: (1) Classic's
  existing stacked search form (button under the field, today at <=380 px) extends to <=430 px, which removes the 390 px
  narrowing (F-002) — Classic-only selector, designs unchanged; (2) SearchBox shows, in its placeholder cycle, only the
  configured strings that fit the field (measured in an effect with canvas text metrics on the input's computed font after
  `document.fonts.ready`, re-measured on resize; the first string is always kept and, if even it does not fit, is shown with
  `text-overflow: ellipsis`); server/first render unchanged; stored settings unchanged. Acceptance: every placeholder actually
  displayed at 360/390/430/760/834/1440 is fully visible (or the explicit ellipsis on the first string), measured on the stored set.
  (f) Telemetry S1: deltas 0/0; admin 21 disabled, 0 active; no stored footer (395 shows the new default on DEV).

## 7. Resume point

Checkpoint 1 (19 Dec 2026, ~22:30 AEDT): S0-S4 done. Branch pushed at `0f004571` (commits d4d7b0c9 399/401, 4615d1a0
395/396/400/403, 174588d5 405-F comments, 0f004571 docs). Local: typecheck 0, lint gate 338/43 (ratchet unchanged), focused suites
green. Host: base workspace `/mnt/ssd/afldb-shared-fixes-base-20261219T103938Z` (BUILD_ID `sK-ffgRthi1u2fZbnxEqM`) and kit dir
`/mnt/ssd/afldb-shared-fixes-kit-20261219T103938Z` kept; no server running. Next: reviewer diff review (return 08), then S5.

**Checkpoint 2 = HANDOVER (19 Dec 2026, ~23:10 AEDT; first orchestrator at its context ceiling).** Returns 01-09 persisted in
`.phaneslight/returns/shared-fixes-20261219/` (ledger `LEDGER.md`). Branch head **`2ea395d7`** (pushed): d4d7b0c9 399/401,
4615d1a0 395/396/400/403, 174588d5 405-F comments, 0f004571 docs, 2eb2d787 V-01..V-03 placeholder follow-ups (diff review 08
PASS-WITH-MED, all three MED fixed), 2ea395d7 test-only re-pin of the F-M7-01 cancel-button census (H2 F-101, my omission).
**Product code is identical at 2eb2d787 and 2ea395d7** (2ea395d7 changes tests/docs only), so the S5a builds remain valid.
Local at 2ea395d7: typecheck 0; lint gate 338/43 PASS (at 2eb2d787); focused suites 2070 passed / 25 skipped / 0 failed
(site-design, site-settings, site-design-parity, format, grid-solver-spec, deploy-release, admin-settings-actions);
`tests/sync-dev-static.test.ps1` PASS (local, Windows). Windows full vitest: only environmental failures (integration needs
`_test` DB; python/data) — Linux diff below is authoritative.
**S5a done (return 09):** builds at 2eb2d787 — cand `/mnt/ssd/afldb-shared-fixes-cand-20261219T112037Z` BUILD_ID
`KHatnsarqKSvrRSxT-x7V` (Classic, db), fr `/mnt/ssd/afldb-shared-fixes-fr-20261219T112037Z` `Qcu5Mvt2VsQ-o1FofbGfY`; sd and ca
were BUILDING unattended at handover (`build-chain.sh`, status `out/s5a/build-chain.log` in the kit dir; workspaces
`…-sd-20261219T112037Z`, `…-ca-20261219T112037Z`); `tests-chain.sh` running lint:gate (cand) then `tests/sync-dev-remote.test.sh`
(results `out/s5a/s5a-lint-gate-cand.txt`, `s5a-sync-dev-remote-cand.txt`). Linux DB-free full vitest: base 110 failing files,
cand 111; the ONLY cand-only failure was F-101, now re-pinned (re-run `tests/site-design.test.ts` in cand after `git fetch` +
checkout of 2ea395d7's test file, or accept the local pass). Readiness all true in cand/fr bundles; built CSS has the new selectors.
Telemetry at 11:20Z: nl_search_log 2294, app_health_events 73 (unchanged since S1); admin 21 disabled, 0 active.
**Successor: exact next actions, in order.**
1. Check the host chains finished (`ps -eo pid,etime,cmd | grep -E 'build-chain|tests-chain|flock'`), read build-chain.log
   (sd/ca BUILD_IDs, readiness all true in their bundles), lint and sync-dev-remote results; confirm
   `/mnt/ssd/afldb-shared-fixes-base-20261219T103938Z/repo/.env` exists (H2 moved it aside for vitest).
2. Finish S5a: `site-design-check --expect <design> --workers 4 --expect-build <id>` on cand/fr/sd/ca (kit `s5a-run.sh sdcheck`,
   `fault-server.cjs --four-workers`); Classic equality base-vs-base then base-vs-cand (`s5a-run.sh html`, `styles`; masks ONLY
   from `docs/v2/evidence/shared-fixes-20261219/APPROVED-DIFFS.md`); telemetry + census after.
3. S5b (can split into two workers on separate ports): (a) 399/401 fault + theme on cand and one design build with
   `fault-proxy.cjs`/`fault-server.cjs`: transient recovery (one RSC request, no reload, URL kept), persistent (requests = clicks,
   hard navigation or not, one PAGE_CRASH per failure, digest only, time to failure), focus after failed retry (keyboard and
   pointer), `data-theme` for stored dark/light/none on error frame, route `notFound()`, unmatched URL, `/aflw/zz-not-a-page`
   (after #418), AFLW home link under /aflw on not-found, all four designs at 360/390/1440; global-error via a Playwright `route`
   rewrite of one root-layout client chunk (theme, focus ring, retry). (b) changed-surface visuals per review 08 "Mandatory S5
   checks" 3-9 and return 06/07 lists: /players pin (360/390/430/834/1024/1440, light/dark, max scroll, hover, Shift+Tab focus
   not under pin, expanded state), placeholders all displayed strings fully visible on /, /search, /aflw at
   360/390/430/760/834/1440 in Chromium AND WebKit if installed (else declare "Chromium only"), designs' forms unchanged at
   381-430, Hall of Fame empty state, Grid Solver label gap, /aflw/seasons "Not yet decided", Stats Desk tray absent on /aflw*
   with two-column grid at >=1024 and selection kept, reduced-motion static placeholder, no new #418. PNGs gitignored under
   `reports/ui-evidence/2026-12-19-shared-fixes/` (or host), listed with hashes; else `VISUAL: UNVERIFIED`.
4. afldb-closure at the phase close (re-run typecheck/tests/build facts itself; `regen-registry`/`api-diff` for C-07 incl. the new
   exports: aflw-club-label, aflw-season-premier, hall-of-fame-empty, NotFoundAflwLink, theme helpers, SearchBox helpers; review
   `git diff 40a24823..HEAD -- tests` for removed `expect(` lines, V-10).
5. PR to main from `claude/shared-fixes-20261219`, verify head, head-guarded merge (`gh.cjs PUT /repos/stuv1983/afldb/pulls/<n>/merge`
   with `sha`; `MSYS_NO_PATHCONV=1`).
6. ONE DEV deploy via `deploy/sync-dev.ps1` (PowerShell tool, no output redirection, no `-AcceptSiteDesign`; verified backup
   first; fresh cold player slug never used on DEV — avoid bailey-banfield-938, ben-mckay-1114, fred-bamford-4519,
   lachlan-keeffe-8368, bruce-reid-2407, beau-mccreery-1060, esava-ratugolea-4255). Confirmations per plan A-6 (rollback release
   should become `c0696402165f-6JMvTHwB5DFXw-6e6Zp4c`). On failure: `release.mjs rollback`, stop for the owner.
7. Records (S9): issues.md entries 395/396/399/400/401/403 (+ Open Issues table), 404 (from `ISSUE-404-ASSESSMENT.md`, external
   URLs PENDING main session; include D1 F-001 MED: Haydn Bunton Jr hall_of_fame id 47 linked to player 5744 = Sr), 405 section F
   dispositions (C-06 + old paths DONE in 174588d5 and 4615d1a0; C-07 per closure); declared limits: R-09/V-05 (403-4 window),
   V-06 (null club names on other AFLW lists, empty link), A-9(b) #418 on unmatched /aflw/* (pre-existing beacon), A-9(d) no-JS
   empty shell on error/route-404, V-04 no in-flight state, placeholders fit proven per engine as measured; P6-I-1 supersession
   of both boundary pins and the F-M7-01 census re-pin; IssuesIndex.md; CHANGELOG.md Unreleased; run README + SHA256SUMS;
   records PR + merge.
8. Cleanup after confirming no worker/browser/server/chain is alive (log it): host workspaces
   `/mnt/ssd/afldb-shared-fixes-{base,cand,fr,sd,ca}-*`, kit dir (after copying any evidence), build lock dir; keep backups,
   releases, `D:\dev\afldb-issue-388`, `D:\afldb-retained\*`.

**Checkpoint 3 = HANDOVER (20 Dec 2026, orchestrator 2 at its context ceiling).** Returns 10-16 persisted (ledger `LEDGER.md`).
Branch head **`d3220d80`** (pushed): new product commit after review 08 = the F-501/F-502 fix (H5 MED: Shift+Tab left links
under the Classic `/players` pin at 390/430/834; sort links had no focus ring). Shape: `usePinnedFocusReveal(scope)` in
`PinnedFocusReveal.tsx` (DESIGN_FOCUS_SCOPE unchanged for designs; PLAYERS_PIN_FOCUS_SCOPE), Classic-only island
`src/components/PlayersPinFocusReveal.tsx` mounted in `src/app/players/page.tsx`, `.sort-control:focus-visible` ring in
`globals.css` (also C-004 test strengthening). Local: typecheck 0, lint 338/43, six suites 2015/0 (return 15). The S5 builds at
`2eb2d787` are now STALE for `/players`, `PinnedFocusReveal` (designs) and `.sort-control` focus.
**Done at 2eb2d787 (still valid for everything else):** site-design-check --workers 4 PASS x4 (slugs cand brian-parker-2301,
fr percy-kimberley-10411, sd alec-mawhinney-283, ca bruce-campbell-2362; results/s5a-site-design-check-*.txt); Classic equality
(return 11): body HTML differs only on 22 approved routes, 112/112 unaffected style combos equal, F-301/F-302 LOW judged in
APPROVED-DIFFS; H5 (return 13): placeholders whole on every displayed string at 360-1440 in Classic and designs (Chromium ONLY,
WebKit not installed: declared limit), reduced motion static, SD tray 2-col on /aflw* with selection kept both ways, 0 hydration
errors in 72 loads, 403-1/2/4 frames, footer text x4; closure (return 14): no MED+, C-001..C-005 LOW, C-006..C-009 INFO, C-07 api-diff
21 added/0 removed/1 changed reconciled. Linux lint 338/43, sync-dev-remote 42/0. H4 (399/401 fault/theme): see return 12.
**Successor: exact next actions, in order.**
1. Return 12 (H4) is in: 399/401 acceptance MET at 2eb2d787 (transient recovers with 1 RSC request, no reload; persistent requests = clicks, no loop, digest only; theme 0 wrong in 180 frames x4 designs; AFLW home link correct; global-error theme/focus/retry OK). F-401 LOW (= V-04, no pending state) recorded, no work. No host process or listener of this run remains (checked 20 Dec).
2. Reviewer focused DELTA review of `2ea395d7..d3220d80` (src only: F-501/F-502) - src changed after review 08.
3. Host (one worker, ports 3890-3899, kit unchanged): rebuild cand (Classic) and sd at the final head (`build.sh`, labels cand/sd, new
   stamp; old workspaces can be removed first after confirming no process uses them); `site-design-check` cand + sd (fresh slugs
   bert-mccomb-1243, ollie-lord-10128; check prebuilt/ISR first); re-run `probe-h5-pin.cjs` on cand (Shift+Tab never under the pin at
   360/390/430/834/1023 light+dark, focus ring visible on sort links, pointer click does not scroll) and the sort-link ring on sd;
   `html cand` equality (expect only the approved rows + F-301 chunk refs; `/players` may add a client reference only);
   DB-free Linux `s5a-run.sh vitest cand focus tests/site-design.test.ts` (closes C-009); telemetry + admin 21 census after.
4. Steps 5-8 of checkpoint 2 (PR -> merge head-guarded -> ONE DEV deploy, reserve DEV slug john-yeates-7765 / simon-tregenza-11894,
   verify not prebuilt and not in DEV ISR first -> records -> records PR -> cleanup). Records ALSO carry: F-501/F-502 fixed (396),
   declared LOW: F-503 (forward Tab partly clipped at right edge), F-504 (/players at 1024 scrolls 130 px with no pin), F-509 (sticky
   header can cover focus; pre-existing), F-601 (Stats Desk sort ring 2px vs 3px in FR/CA), C-005 (fixture coverage), Chromium-only
   placeholder fit; H5's two disclosed read-only git commands (no effect); ISSUE-404: cite
   `docs/v2/evidence/shared-fixes-20261219/ISSUE-404-EXTERNAL-CHECKS.md` (main session's file; commit it, never edit): X-1 Bunton Jr
   identity defect CONFIRMED; Lee/Phillips separator genuine; (S6)/(S7) legitimate; Adamson 11 games genuine gap; Carr 23 / Fraser 16
   (assessment's 15 stale) on AFL Tables, PROD confirmation NOT done (production forbidden) = owner decision; apostrophes absent at
   source (convention); Hudson 1977 small genuine gap.
5. Untracked evidence to commit with the next commit: results/s5a-*, results/s5b-h4-*, results/s5b-h5-*, tools/s5b-*.cjs,
   tools/probe-h5-*.cjs, APPROVED-DIFFS.md (modified), ISSUE-404-EXTERNAL-CHECKS.md.

**Checkpoint 4 (20 Dec 2026, orchestrator 3).** Returns 16-20 in `.phaneslight/returns/shared-fixes-20261219/` (ledger `LEDGER.md`).
Done: delta review of `d3220d80` PASS (16; D-001..D-003 LOW). FR/CA not rebuilt (design path behaviourally equivalent, unit-pinned;
Stats Desk live stand-in). H6 (17) at `ba5e4aec`: Classic `aCRE4O0whNsMFvFxP2Sas` + Stats Desk `A-G2P2dDX3onQcets8iTb` built,
site-design-check x2 PASS, /players pin probe 0 fail (422 keys, 60 clicks), SD hook probe 0 fail, Classic equality only approved rows
(island adds a script pair only), styles 112/112, Linux site-design.test 488/488 (C-009 closed), lint 338/43, telemetry 2294/73 unchanged.
Closure (19) at the final head: no MED+, api-diff 26/0/2 reconciled (C-07). Evidence commit `bca085cd`; **PR #81 merged head-guarded:
origin/main `9393220a`**. Records DRAFT (18) uncommitted in the worktree with `{{PLACEHOLDERS}}` (issues.md, IssuesIndex.md,
CHANGELOG.md, evidence README). New issue to add in records: ISSUE-406 (sticky header / fixed Classic mobile tab bar can cover keyboard
focus; F-509 + H6-2; pre-existing).
**Next:** H7 (row 20) = the ONE DEV deploy of `9393220a` (slugs john-yeates-7765 / simon-tregenza-11894). If H7 is not persisted, check
DEV state read-only first (`current`, `previous`, BUILD_ID per worker) and NEVER start a second execute. Then: fill placeholders,
add ISSUE-406, run README + SHA256SUMS, records commit -> records PR -> head-guarded merge; cleanup (host cand/sd/fr/ca/base/kit/dev
workspaces after evidence copy and process check; archive PNGs with hashes or keep them); final report.

**Checkpoint 5 = RUN COMPLETE (20 Dec 2026, orchestrator 3).** H7 (return 20): ONE sync-dev execute, exit 0: DEV `current`
`9393220a2dcb-zOcOl6HUXK-JwUDVaeBuv` (BUILD_ID `zOcOl6HUXK-JwUDVaeBuv`), `previous` `c0696402165f-6JMvTHwB5DFXw-6e6Zp4c`; verified
backup copy `/home/arm/backups/afldb-shared-fixes-dev-20261219T1428Z`; all A-6 confirmations PASS; telemetry 2294/73 +0/+0; admin 21
disabled, 0 active; stored selection "classic". Records completed (395/396/399/400/401/403 RESOLVED; 404 assessed, open; 405-F done;
new ISSUE-406), run README + SHA256SUMS; cleanup done (`results/s8-cleanup.txt`; archive `D:\afldb-retained\shared-fixes-20261219\`).
Records go in through a records PR merged head-guarded. Nothing is running. Worktree and branch kept for the main session and owner.
