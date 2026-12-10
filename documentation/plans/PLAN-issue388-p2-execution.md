<!-- DOC | Execution plan for AFLDB-ISSUE-388 phase P2: home, player profile, match log and draft pages in three designs -->
<!-- DOC-DATE: 2026-12-10 -->
# AFLDB-ISSUE-388 P2 execution plan (main session, 10 Dec 2026; issue plan rev 18)

Contract: `issues/open/AFLDB-ISSUE-388.md` rev 18: section 4 row P2, sections 3.4-3.9, 5.1-5.6, 5.8, 6a outcome, 7f
(R5-388-06). Branch `claude/issue-388-p2` from `origin/main` `0fcf7e91` (worktree `D:\dev\afldb-issue-388`), local
commits only. Preflight `--mode implementation --issue 388`: READY (0 blockers; 3 environment warnings, none relevant).
This file says HOW P2 is executed and settles the points the issue plan leaves open. It does not redesign the plan.
**Amended 10 Dec 2026 after the S0 launch review (PASS-WITH-MED): section 12 is binding and supersedes earlier text where they conflict.**
Tier T3 (pages, primitives, shells, CSS, tests, host kit). The launch review (S0) comes before any code.

## 0. Scope

- **Routes (section 4 P2):** `/`, `/players/[slug]`, `/players/[slug]/matches`, `/draft`, `/draft/[year]`, each in
  Footy Record (FR), Stats Desk (SD) and Club Archive (CA).
- **Primitives moved here from P1b (R5-388-06):** `StatGroupSwitcher`, `PinnedColumnTable`, `SeasonCards`,
  `LineageStrip` (P3 reuses `LineageStrip`).
- **6a-4 findings assigned to P2:** V-2 (CA 390 header search: no placeholder, no visible submit), V-4 (truncated
  header-search placeholders: FR and SD at 390, CA at 1440). V-1 (SD small upper-case label gap, "MAT CHES") is part of
  the accepted F-002 difference: no code change; an optional measurement only (I-12). V-3 is P3.
- **Out of scope:** every other route (P3-P6); `src/search/**`; SQL; migrations; middleware; auth; readiness flips
  (every design stays not ready); production; the D-R1b CAND6 re-pin, ISSUE-332 G0b, ISSUE-351.

## 1. Interpretations to confirm in the launch review

| ID | Plan text | Interpretation for P2 |
|---|---|---|
| I-1 | 3.9 "each page keeps its data loading and hands the same typed data to its Classic or design presentation"; 3.6 Classic untouched | **Early-return branch, Classic JSX not moved.** In each of the five `page.tsx` files the data loading, redirects, `notFound()` calls, `generateMetadata`, `generateStaticParams`, `revalidate`/`dynamic` exports stay byte-identical. After the last data statement the page adds `const design = await getEffectiveSiteDesign(); if (design !== 'classic') return <...Design design={design} data={...} />;` and the existing Classic `return (...)` follows unchanged. The page diff is limited to imports, that resolver call and that conditional return (a static test pins it, I-14). Classic JSX is not extracted into a component: extraction would be DOM-neutral but enlarges the Classic diff for no gain |
| I-2 | 3.5 "Pages converted in P2 to P6 call the same resolver"; Q-1/Q-2 | The page's call is the same React-`cache`d `getEffectiveSiteDesign()` the root layout already makes, so a Classic or env-built render reads no cookie and the route classification cannot change. Proven by 5.6 item 1 (route table per design equals base) and E1 (Classic route table equals base) |
| I-3 | 3.9 "No presentation reads `cookies()`, `headers()` or `searchParams` beyond what its page already reads" | Design presentations receive only the page's already-loaded data plus, on `/players/[slug]/matches` and `/draft/[year]`, the page's already-parsed query state (sort, page, view, filters) as plain props. `/` and `/players/[slug]` read no `searchParams`, so their design interactions (stat group, phone pattern) are client state only, never a URL parameter. No new query, no new `await` of a query in the design branch; a design that needs a value the page does not load drops that element (declared in the evidence) |
| I-4 | 5.6 item 5 (`<title>`, canonical, robots, `h1`, JSON-LD equal to Classic) | Metadata is untouched (`generateMetadata`/`metadata` exports are shared). Each design presentation renders exactly one `h1` with the Classic `h1` text (board headings that differ go into a kicker or subtitle), and emits the same JSON-LD blocks in the same order: `JsonLd` with the same data object, and the existing `Breadcrumbs` component with the same items (its JSON-LD comes from the items). Compared as an ordered list of parsed objects |
| I-5 | 3.9 `ClubIdentity` "takes the stable club id, never a name" | `DraftPickRow` and `PlayerSeasonRow` carry `clubSlug`/`clubName`, not a club id, and section 3.10 forbids query changes. Designs resolve a club by its **slug** (a stable unique key of `clubs`) through a derived lookup built from the same cached `listClubs()` result as `getClubIdentityMap` (P1b precedent in `src/db/queries/clubs.ts`; no SQL change, no new query call). `ClubIdentity` gains a `clubSlug` form; an unknown or null slug renders the row's own `clubName` (the club as it was named that season) or nothing when that is null, never a guessed name. Brisbane Bears and Brisbane Lions, Footscray and Western Bulldogs stay distinct (they are distinct rows). Reviewer: confirm that a derived, SQL-free map in `clubs.ts` is inside 3.10 |
| I-6 | 3.9 primitives "presentational only"; SPEC.md section 1 phone patterns | **One markup where possible.** `PinnedColumnTable` (FR): one `<table>` inside its own scroll wrapper, first column `position: sticky`, grouped `<thead>` row (Scoring, Ball use, Ruck & votes) with `colspan`; same table at every width. `StatGroupSwitcher` (SD): one `<table>`; a client control (radio group, `aria-controls` the table) sets `data-ds-group` on the wrapper and CSS hides the other groups' columns below the tablet breakpoint; Season and Club never hide; at 834/1440 every column shows and the control is hidden. `SeasonCards` (CA): a second markup (one `<article>` per season, labelled pairs) shown below the breakpoint while the table is `display: none`, and the reverse above it, so assistive technology reads one. Presentation parity (5.2) counts per rendered variant: the design table and, for CA, the cards each carry the same not-recorded set as Classic |
| I-7 | 3.9 `StatValue`; CLAUDE.md section 11 | Every statistic in a design presentation goes through `StatValue` (design glyph: FR `n/r`, SD `n/r`, CA `not rec.`; hatched cell; key under each table naming the glyph), so `null`/`undefined` and only those are "not recorded" and `0` prints `0`. Brownlow votes keep `formatBrownlow(votes, brownlowStatus, seasonStatus)` exactly as Classic (never `StatValue`). Derived values the Classic page computes (W-L-D, averages, `disposalsRecordedGames` notes) are reused, not recomputed |
| I-8 | 3.9 `LineageStrip`; SPEC.md CA "Lineage strip (Bears 1987-1996 -> Lions 1997-) files each pick under its era" | `LineageStrip` takes an ordered list of `{ clubSlug, name, firstSeason, lastSeason, current }` and renders a horizontal trail; a null year renders nothing (never 0). The lineage list is derived by a pure helper from `ClubSummary` fields already returned by `listClubs()` (`currentIdentityId`, `successorRelation`, `successorSlug`, `successorSeason`, era years). CA's `/draft/[year]` shows the strip for a pick's club when that club has a predecessor or successor; P3 reuses it on club pages. Unit-tested with Bears/Lions/Fitzroy and Footscray/Western Bulldogs fixtures |
| I-9 | 3.7 / D-388-4 compare tray; P1b I-7 ("no add control before P2") | SD's profile gets an "Add to compare" button (client; numeric `player.id`; at most two ids, the compare page takes `a` and `b`; a third add replaces the older id, stated in the button's description). It writes the P1b tray's `localStorage['afldb-compare']` key and fires the event the tray listens to (no new key). FR and CA show no compare control (the boards have none) |
| I-10 | SPEC.md: CA photograph plate (D-388-3 hidden until licensed); board figures marked SAMPLE | CA profile renders no photograph slot. Designs render AFLDB data only, never SAMPLE values or tags |
| I-11 | V-2, V-4 | **V-2:** CA's header search at 390 shows its placeholder and a visible submit button (Enter also submits; no JavaScript needed). **V-4:** each design's header-search placeholder fits its input at 390, 834 and 1440. Shorter copy is the fix where needed (one string per design, no width-dependent text); proven by a capture-spec measurement (E9). The home page's own search box follows the same rule |
| I-12 | V-1 | No code change (F-002 accepted as permanent). The capture spec records, as an observation, the advance widths of the SD label glyphs on `/` at 1440; not a pass/fail criterion |
| I-13 | 3.3 (1) coverage manifest | `SITE_DESIGN_COVERAGE` lists all three designs for the five P2 routes. `SITE_DESIGN_READINESS` is unchanged (no design ready) |
| I-14 | 5.2 "Presentation parity (from P2, each converted route)" | In `tests/site-design.test.ts`: for each converted route, render the Classic page and each design from one fixture holding null and zero statistics, by invoking the page's default export with its query modules and `getEffectiveSiteDesign` mocked (`vi.mock`) and rendering with `react-dom/static` `prerender` (async components). Assert in both directions the same count and order of not-recorded cells and the same set of zero cells. If async rendering of the page proves infeasible in vitest, the worker escalates (MED) rather than extracting the Classic JSX. Plus a static check per converted `page.tsx`: the only new identifiers versus `0fcf7e91` are the design imports, `getEffectiveSiteDesign` and the conditional return; no new `cookies(`, `headers(`, `searchParams` or `draftMode(` use |
| I-15 | 5.3 "one named instance per dynamic route recorded at phase start", "one pre-recording-era instance" | Recorded in S4 before captures, by read-only `afldb_dev` queries: Martin Leslie's slug (board subject; the 1986 National Draft pick 1, Brisbane Bears); `/players/jack-dyer-6244` (P1.0 pre-recording-era instance with not-recorded cells) and its `/matches`; `/draft`; `/draft/1986`; one Brisbane Lions-era draft year (the first year the Lions hold a pick) for the lineage case; a cold player slug outside the prebuilt 500 and never requested on that build (5.4 item 4) |
| I-16 | 5.4 and 5.5 at P2 | Section 4 does not require them at P2, but P2 is the first phase whose page bodies follow the resolver. **Owner decision 10 Dec 2026 (verbatim option chosen: "Reactivate admin 21 (Recommended)")**: the owner reactivates temporary admin `auth_users.id` 21 through `/admin/admins` before S4b; the run uses it only on loopback builds (5.4 items 1-5 with an SD witness on `/` and `/players/[slug]`, cold slug included; the preview spec with SD), revokes every session through the repo's admin tool, confirms zero active, deletes any secret files, and the owner deactivates it again. Never scripted under the owner's account |

## 2. Files per route and primitive

New presentations live under `src/components/site-design/<design>/pages/`; the shared prop types in
`src/components/site-design/pages/types.ts` (one exported type per route, built from the query row types the page
already imports). Design CSS goes into the existing `src/styles/designs/<design>.css` (scope grammar, specificity and
`ds-` prefix rules of P1b apply unchanged).

| Unit | Files touched or added |
|---|---|
| `/` | `src/app/page.tsx` (I-1 branch); `src/components/site-design/{footy-record,stats-desk,club-archive}/pages/Home.tsx` |
| `/players/[slug]` | `src/app/players/[slug]/page.tsx` (I-1 branch); `.../<design>/pages/PlayerProfile.tsx`; SD `AddToCompare.tsx` (client, I-9) |
| `/players/[slug]/matches` | `src/app/players/[slug]/matches/page.tsx`; `.../<design>/pages/PlayerMatches.tsx` (reuses `Pagination` and `RouteSortHeader` links unchanged; rounds through `RoundLabel` where Classic shows `formatRoundShort`) |
| `/draft` | `src/app/draft/page.tsx`; `.../<design>/pages/DraftIndex.tsx` |
| `/draft/[year]` | `src/app/draft/[year]/page.tsx`; `.../<design>/pages/DraftYear.tsx` (reuses `DraftCategoryNav`, `TableFilters`, `FilterErrors`, `Pagination`, `RouteSortHeader`, `UnmatchedPlayer` behaviour; CA adds `LineageStrip`) |
| Primitives | `src/components/site-design/primitives/{StatGroupSwitcher,PinnedColumnTable,SeasonCards,LineageStrip}.tsx`; `ClubIdentity.tsx` (`clubSlug` form, I-5); `src/db/queries/clubs.ts` (derived slug map, no SQL, I-5); `src/lib/club-lineage.ts` (pure lineage helper, I-8) |
| Shell fixes | V-2/V-4: `club-archive/Header.tsx`, `footy-record/FootyRecordHeader.tsx`, `stats-desk/TopChrome.tsx` (placeholder copy, CA visible submit), the three design CSS files |
| Manifest | `src/lib/site-design-coverage.ts` (I-13) |
| Tests | see section 4 |
| Host kit | `issues/open/AFLDB-ISSUE-388-evidence/p2/tools/` (copied from `p1b/tools/` and adapted; P1b's copies stay as they are) |

Not touched: `src/app/layout.tsx`, `SiteFrame`, the Classic branch of any page, `src/search/**`, any SQL, middleware,
auth, `deploy/**`, `next.config.ts`, Classic CSS (`globals.css`, `themes.css`, `layouts.css`).

## 3. Classic no-change argument

1. The root layout's Classic branch and `SiteFrame` are not edited (P1a F2 tree shape kept).
2. In each P2 `page.tsx`, the Classic `return` and everything before the new conditional are byte-identical (static
   test, I-14). With `AFLDB_SITE_DESIGN_BUILT = 'classic'` and Draft Mode off, `getEffectiveSiteDesign()` returns
   `'classic'` without reading a cookie (resolver tests since P1a), so the conditional never fires and the same JSX
   renders.
3. The design presentations are separate modules imported by the page. Their CSS joins the existing design files, which
   already ship inert on every route (declared 3.6 item 1). Stylesheet bytes change, the link count does not; recorded.
4. No new font family, weight or preload: designs use only the P1b faces (3.8, F-001 name rule kept); the E1 check that
   no Classic page requests a design font is re-run.
5. Proof (E1): same-day base `0fcf7e91` vs candidate, both `npm run build` with the stored design (Classic): route
   table identical; normalised HTML (frozen normaliser `b5924743…`, then the email redaction) of the 13 baseline routes
   plus the Classic P2 instances (I-15) equal to base except declared stylesheet bytes; Classic computed styles equal;
   the data-free routes also against P1.0; staff HTML compared by recorded hash only. Non-388 commits
   `ecebec07..0fcf7e91` listed in the evidence.

## 4. Tests (existing homes first, CLAUDE.md section 10)

| Suite | P2 cases |
|---|---|
| `tests/format.test.ts` | The four primitives (R5-388-06 row): `PinnedColumnTable` (sticky first column class, group header `colspan` sums to column count); `StatGroupSwitcher` (Season and Club in every group, every stat column in exactly one group, Brownlow column never via `StatValue`); `SeasonCards` (one card per season; null → `not rec.` with hidden "not recorded"; 0 → `0`); `LineageStrip` (order, null years render nothing, Bears/Lions and Footscray/Western Bulldogs distinct); `ClubIdentity` by slug (unknown slug → row name or nothing) |
| `tests/site-design.test.ts` | Presentation parity per converted route (I-14); page-diff static check (I-14); coverage manifest lists the three designs for the five routes and readiness unchanged; CSS scope/specificity/token tests pass over the grown design files unchanged; lineage helper; compare add (numeric ids only, cap two) |
| `tests/admin-nav/site-design-capture.spec.ts` | P2 passes, driven by `AFLDB_E2E_CAPTURE_ROUTES` as in P1b: journey (E4); mobile season-table assertions (E5); live not-recorded count vs Classic (E6); SD add-to-compare → tray count 1 then 2; header-search placeholder fit and CA 390 submit (E9); V-1 observation (I-12) |
| `tests/admin-nav/site-design-preview.spec.ts` | Unchanged; run with SD for 5.5 (I-16) |
| `tests/e2e/responsive-nav.spec.ts` | Unchanged (Classic parity) |

Workstation per step: focused `npx vitest run tests/format.test.ts tests/site-design.test.ts`, `npm run typecheck`,
`npm run lint:gate`. `npm run build` once on the host per build (Client Component imports).

## 5. Visual evidence declaration (before any apply; 5.3)

- **Viewports:** 1440x900, 834x1112, 390x844. **Schemes:** stored light and stored dark on every capture; system-dark
  and system-light (nothing stored) on `/` at 390 and 1440 per design (the home body is new).
- **Screens (per design, anonymous on the env-unready design builds, consent unanswered, per 5.6 item 3):** `/`;
  `/players/<martin-leslie>`; `/players/jack-dyer-6244`; `/players/jack-dyer-6244/matches`;
  `/players/<martin-leslie>/matches`; `/draft`; `/draft/1986`; `/draft/<first Lions year>` (1440 and 390 only).
  Classic: the same routes on the candidate vs base (E1).
- **States:** FR season table at 390 after a horizontal scroll (season column pinned); SD each stat group selected at
  390; CA season cards at 390; not-recorded cells with the key under the table (Jack Dyer); SD add-to-compare with the
  tray at one and two players (390 and 1440); journey end frames (search result, profile, draft year) at 1440 and 390;
  header search at 390 (V-2/V-4) and 1440 (CA V-4); theme toggled on `/players/<martin-leslie>` at 390.
- **Reference board per frame:** `/` 1440 → `fr-home`, `sd-home`, `ca-home`; `/` 390 → `*-home-m`;
  `/players/<martin-leslie>` 1440 → `*-profile`; 390 → `*-profile-m` (the phone season-table pattern); `/draft/1986`
  1440 → `*-draft`. **Every other frame** (all 834, all dark, `/draft`, every `/matches`, `/draft/1986` at 390, Jack
  Dyer, the Lions year, all states) has **no reference**: "composed from the design's primitives; owner eyeball at phase
  exit". Board figures marked SAMPLE are not compared (I-10).
- **Output:** `reports/ui-evidence/2026-12-<dd>-issue388-p2/{classic-cand,classic-base,live/<design>,preview/<design>}/`,
  hashed in `issues/open/AFLDB-ISSUE-388-evidence/p2/SHA256SUMS`. `afldb-closure` runs the visual checklist; any
  frame it cannot verify is `VISUAL: UNVERIFIED` with a diagnosis. No prose approval.

## 6. Steps

| Step | Owner | Scope | Acceptance |
|---|---|---|---|
| S0 | `afldb-reviewer` (spawned by the orchestrator) | Launch review of this plan against issue plan rev 18 | No CRIT/HIGH; dispositions recorded as issue plan 7g; CRIT/HIGH stops and goes to the owner |
| S1 | worker A | Primitives, `ClubIdentity` slug form, slug map, lineage helper, prop types, coverage manifest, the five `page.tsx` branches (stubs returning the Classic-text `h1` until S2), tests in `format.test.ts` and `site-design.test.ts` (parity harness included) | focused vitest, typecheck, lint gate |
| S2 | workers B (FR), C (SD), D (CA), parallel, disjoint files | Each design's five presentations, CSS (light and dark), its V-2/V-4 shell fix; SD `AddToCompare` | focused vitest (parity green for that design), typecheck, CSS scope test |
| S3 | worker E | Capture spec P2 passes; host kit `p2/tools/` | spec lists the new tests; typecheck |
| S4a | orchestrator (+ worker) | DEV host, new disposable workspaces `/mnt/ssd/afldb-i388-p2-<label>-<UTC>` (base `0fcf7e91`, cand, fr, sd, ca); I-15 instances; E1; E3-E7, E9 | evidence `p2/` |
| S4b | orchestrator | Stop and ask the owner to reactivate admin 21; then E8 (5.4, 5.5) on the loopback candidate; revoke sessions, confirm zero active; ask the owner to deactivate | evidence `p2/`, census before/after |
| S5 | `afldb-closure` | Independent typecheck, focused tests, lint gate, API baseline, applied vs intended, visual checklist | flag report |
| S6 | orchestrator | Records (section 9), local commits; stop and report | trackers synchronised |

Escalation per CLAUDE.md section 15: workers MED and above to the orchestrator; the orchestrator handles MED and runs
the decision matrix on HIGH/CRIT.

## 7. Exit criteria (section 4 P2 row plus the standing rules)

| # | Criterion | How |
|---|---|---|
| E1 | Classic equals baseline (3.6, 5.1) | Section 3 item 5 |
| E2 | Tests (5.2) | Section 4 suites pass on the workstation; capture spec lists every new test with a non-zero count on the host |
| E3 | Captures (5.3) | Section 5, per design, on the env-unready builds (no admin needed) |
| E4 | Journey search → profile → draft in each design | Capture spec on each design build: from `/` submit "Martin Leslie" in the page's search box (and once in the header search), follow the player result, follow the profile's draft-year link to `/draft/1986`, find the pick row; 1440 and 390. Requests carry `x-afldb-run-tag: afldb-issue388-p2` (servers with `AFLDB_NL_RUN_TAG=accept`); the tagged `nl_search_log` rows are counted and reported, not deleted (deletion needs a separate owner approval, the 6a-5 pattern) |
| E5 | Mobile season tables | At 390 per design on Martin Leslie and Jack Dyer: FR the season cell's left edge is unchanged after `scrollLeft` moves; SD each group shows Season, Club and only its columns; CA card count equals the season-row count; no page-level horizontal scroll (`documentElement.scrollWidth <= innerWidth`) |
| E6 | Not-recorded cells | Parity unit test (I-14) plus live: on Jack Dyer per design, the set of `[data-not-recorded]` cells in the season table equals the set of cells Classic renders as not recorded, by row and column; zero cells print `0` |
| E7 | Live-path proof 5.6 items 1-5 per design | Item 1 route table vs base; item 2 `site-design-check --expect <design> --workers 4` incl. the on-demand slug; item 3 anonymous captures of the P2 routes (section 5); item 4 unmatched URL with no hydration error; item 5 `<title>`, canonical, robots, `h1`, JSON-LD of the P2 routes equal to the same-day Classic candidate build |
| E8 | 5.4 items 1-5 and 5.5 (owner decision I-16) | SD witness `data-site-design="stats-desk"`, the banner, and a page-body witness (an SD presentation class) on `/` and `/players/<martin-leslie>`; item 4 on the cold slug; preview spec 8/8 and sign-out with SD through `http://localhost:<port>` |
| E9 | V-2, V-4 | Per design and viewport: placeholder text width (canvas `measureText` with the input's computed font) not greater than the input's content-box width; CA at 390 shows the placeholder and a visible submit button, and Enter submits to `/search?q=` |
| E10 | Closure, PR, review, DEV deploy | S5 flag report; then the owner pushes, opens or approves the PR, merges, and approves the DEV window (section 8) |

## 8. DEV deploy route (owner-approved window only; after merge)

Only through the current `deploy/sync-dev.ps1` (the tripwire refuses pre-392 copies). Pinned run: `-Phase assess`, then
`execute`, with `-ExpectedRevision <merged main>`, `-ExpectedBranch dev-v2-main`, `-RemoteRef dev-v2-main`, the
approval window, `-BackupDir <verified DEV backup no older than 12 h>` (a fresh one; the 10 Dec backup was deleted) and
`-SiteDesignPlayer alan-ruthven-174`. Its output is never redirected or piped in PowerShell (ISSUE-390). If the opening
`git fetch --prune` hangs, kill only its ssh child (nothing has changed before the gate). Afterwards:
`site-design-check --expect classic` on the four workers; the stored design stays Classic; 5.5 against the DEV cluster
through `http://localhost:3100` with SD needs admin 21 again (owner reactivates and deactivates). DEV deploy evidence:
`p2/ADDENDUM-<date>-dev-deploy.md`.

## 9. Records (5.8, CLAUDE.md section 5)

Issue plan: state line, rev 18 row (this plan), 7g (S0 dispositions and P2 findings), section 4 P2 row with the E1-E10
outcome. `issues.md` ISSUE-388 entry and the Open Issues table; `IssuesIndex.md` row; `CHANGELOG.md` `Unreleased`
entry (the five routes have design presentations, not yet selectable as live: no design is ready). Evidence
`issues/open/AFLDB-ISSUE-388-evidence/p2/README.md` with the criterion table, builds table and `SHA256SUMS`; no staff
HTML and no `@` address in the evidence (searched before each commit). `doc-index` after the review artefact. Disposable
workspaces and their servers are stopped and deleted at the end of S4 (owner-authorised for this task); the deletion is
recorded.

## 10. Authorisation for this run, verbatim from the owner's launch brief (10 Dec 2026)

"Under CLAUDE.md §9 the owner authorises for this task: workstation build, typecheck, test and Git read commands;
local commits on `claude/issue-388-p2`; disposable workspaces and loopback servers on the DEV host, with read-only
`afldb_dev` queries. These still need explicit owner approval at the time: any DEV deploy; writes to the DEV database
other than tagged test rows; push, PR merge, reactivating or creating an admin account; anything touching production."
Design builds: `AFLDB_SITE_DESIGN=<design>` with `AFLDB_SITE_DESIGN_ALLOW_UNREADY=1`, loopback only, then delete the
workspace and stop its server. DEV host: `ssh -o BatchMode=yes -i ~/.ssh/afldb_dev arm@10.0.40.100`, PATH prefixed with
`/home/arm/.nvm/versions/node/v22.23.2/bin`; never `lxc`, never `wsl`; never ports 3100/8090 except the 5.5 DEV run
after an approved deploy. Pushing, PRs and merges are the owner's.

## 11. Risks noted at launch

- Presentation parity through async page rendering in vitest (I-14) is new ground; fallback is escalation, not
  extraction of Classic JSX.
- The player page is 870 lines with many sections; each design must cover every Classic section (or declare an omission
  in the evidence) so no data disappears from a design. Section list checked by the parity harness (section headings).
- `SeasonCards` doubles the season markup on CA pages (hidden variant); HTML bytes recorded.
- E4 writes tagged `nl_search_log` rows on `afldb_dev` (authorised as tagged test rows); count reported.
- Context: the phase is large; the orchestrator hands off at a safe checkpoint near 150k with state in the issue plan.

## 12. Launch review amendments (S0, 10 Dec 2026; binding, they supersede earlier text of this plan where they conflict)

Review `documentation/plans/PLAN-issue388-site-designs-REVIEW-p2.md`: **PASS-WITH-MED** (0 CRIT, 0 HIGH, 15 MED, 3 LOW,
2 INFO). Every MED is accepted and folded in below; dispositions in the issue plan section 7g. Return persisted in
`.phaneslight/returns/issue388-p2-20261210/`.

### 12.1 Tests and harness (R6-388-01, -02, -03, -04, -05, -11, -19)

- **Parity home moves** to a new file `tests/site-design-parity.test.ts` (hoisted mocks of the resolver, query modules,
  `@/db/client` and `next/navigation` would replace modules `tests/site-design.test.ts` tests for real; CLAUDE.md 10
  allows a new file when the semantic home cannot host the mocks). Static checks, manifest, lineage and compare cases
  stay in `tests/site-design.test.ts`. Mocks follow `tests/coach-profile-route.test.ts:46-97` (add `usePathname`).
  Rendering: `react-dom/static` `prerender` (async children). Worker A's first act is a ten-line spike prerendering
  `ClubIdentity` inside a parent; if it fails, presentations resolve the club maps once in their async entry and pass
  plain values down (Classic JSX is never extracted).
- `tests/coach-profile-route.test.ts` renders the player page and gains `vi.mock('@/lib/site-design', ...)` returning
  `'classic'` (else `draftMode()` throws outside a request scope after the I-1 branch). Focused runs at S1, S2 and S5:
  `npx vitest run tests/format.test.ts tests/site-design.test.ts tests/site-design-parity.test.ts
  tests/coach-profile-route.test.ts tests/seo.test.ts`. One full DB-free `npx vitest run` before S6, recorded under E2.
- **Parity definition (R6-388-03):** statistic cells per route are the nullable numeric fields: season rows `goals`,
  `behinds`, `disposals`, `marks`, `tackles`, `hitouts`; match rows `goals` to `hitouts` and `careerGameNo`; career
  `bestGoalsGame`, `bestDisposalsGame`, `disposals`; draft rows `draftAge`, `careerGames`. These and only these go
  through `StatValue`. Identity is (row key, column key): designs carry `data-ds-row="<season|match id|pick id>"` on the
  row and `data-ds-col="<key>"` on each statistic cell; Classic is read by header position. Both sides are sorted by
  identity before comparing (Classic's season table is re-sorted on the client). Classic detector: whole cell text is
  `NOT_RECORDED` (not recorded) or `0` (zero); nothing else counts. Variants (`data-ds-variant="table|cards"`) are
  counted separately and each equals Classic. One fixture per route fills every conditional section (Brownlow table,
  honours, draft history, family, coaching career, after-the-siren, a two-club season, an in-progress season, a
  zero-game variant); the section-heading comparison then is not vacuous. A self-test proves the Classic side
  reproduces the fixture's known null and zero sets.
- **Brownlow (R6-388-04, amends I-7):** season Brownlow cells keep `formatBrownlow(...)`; per-match votes and the
  career total, which carry no status, render the exact Classic text (`formatStat` / `formatNumber`) as plain text,
  never `StatValue`, never `data-not-recorded`. Parity excludes Brownlow columns and asserts their text equals Classic's
  for a fixture season in each state (`complete` with votes, `complete` with null, `pending` in a complete and an
  in-progress season, `not_applicable`, `not_collected`). The "never via `StatValue`" test covers the match log and
  career strip too.
- **Non-statistic absences** keep Classic's own words (date of birth, height, weight "Not recorded"; origin club,
  signing; a null season club prints Classic's dash; a draft row with no club slug prints `clubNameRaw`).
- **Page-diff check replaced (R6-388-05, amends I-14):** (a) retained invariant test in `tests/site-design.test.ts`,
  comments stripped: each of the five `page.tsx` has exactly one `await getEffectiveSiteDesign()` and one
  `if (design !== 'classic') return`, after the last `notFound(`/`permanentRedirect(`/`redirectPastEnd(` and before
  the Classic `return (`; identifiers from `@/components/site-design/` only inside that return; no `cookies(`,
  `headers(`, `draftMode(`; no `searchParams` in `/` and `/players/[slug]`. The same scan over
  `src/components/site-design/**` and `src/lib/club-lineage.ts` refuses `cookies(`, `headers(`, `draftMode(`,
  `useSearchParams(`, `searchParams` (the cached clubs read is the one data exception 3.9 grants). (b) one-time evidence
  `git diff 0fcf7e91 -- <five files>` in `p2/results/`, rule: zero deleted lines, added lines are imports plus one
  contiguous block. **Insertion points:** `/` after `src/app/page.tsx:84`; `/players/[slug]` after `:230`;
  `/players/[slug]/matches` after `:88`; `/draft` after `:33`; `/draft/[year]` after `:168` (line numbers at `0fcf7e91`).
- **Step order (R6-388-11, amends S1/S2):** S1 owns every shared file: `tests/site-design-parity.test.ts`, the Classic
  class allowlist in `tests/site-design.test.ts`, `pages/types.ts`, `ClubIdentity.tsx`, the four primitives, the
  clubs/lineage helpers, `frame.css`. S2 workers own only their design's `pages/*`, design CSS, shell header and a
  per-design parity case module `tests/site-design-parity/<design>.ts` imported by the parity file; a route still on a
  stub is `it.todo`, not red. A worker needing a shared-file change escalates to the orchestrator. The coverage
  manifest gains a design's five routes when that design lands (orchestrator, end of S2). **E1-early:** straight after
  S1, one base and one candidate Classic build on the host and the Classic HTML comparison of the five P2 routes
  (client primitives now imported by the pages); an added script element is not a declared difference and stops S2.
- **Hook contract (S1 fixes it; S3 and E5/E6/E8 select on it):** FR scroll region `[data-ds-scroll]` (focusable, named)
  and pinned cell `[data-ds-pin]`; SD group control `[data-ds-groups]` with radio inputs `value=<group>` and stat cells
  `[data-ds-group-of]`; CA `[data-ds-variant]`; `[data-ds-row]`, `[data-ds-col]`; page body `[data-ds-page="<route-id>"]`
  on each presentation root (E8 page-body witness); home search form `[data-ds-home-search]`; SD add-to-compare
  `[data-ds-compare-add]`.

### 12.2 Data, clubs and lineage (R6-388-06 = ruling I-5, R6-388-07, -08, -16, -17)

- **I-5 accepted with conditions.** A derived, SQL-free lookup in `clubs.ts` is inside 3.9/3.10 (3.10's "no query file
  changes" read with 3.9: no SQL, signature or result-shape change). (1) One `cache`d no-argument reader of
  `listClubs()` (`getAllClubsCached`), from which the id map, the slug lookup and the lineage input are derived;
  `getClubIdentityMap` keeps its signature and is derived from it. (2) The slug form resolves slug → id and delegates to
  the existing by-id path. (3) Only a row field is passed, never a user filter value. (4) Fallbacks are Classic's (row
  `clubName`; `clubNameRaw` on a draft row with no slug; the dash on a season row with no club). (5) The match log has
  no club slug or id and prints the row's `clubName` as Classic. (6) Issue 3.9 gains the slug wording (rev 19) and the
  phase report states the reading. `tests/format.test.ts:505-513` module mock gains the new exports.
- **Lineage helper (R6-388-07):** `src/lib/club-lineage.ts` (pure). Shapes: rename = same organisation
  (`currentIdentityId`), merger/relocation = organisation relation; labelled differently in text, not by arrow alone.
  The current identity is last; an identity whose span lies inside the current one's (Kangaroos 1999-2007 inside North
  Melbourne) is an interim name, never a successor. Multiple predecessors (Bears and Fitzroy → Lions) are held as one
  list of steps with a `kind` per step. At most one successor (the query takes the first relation). `successorSlug` is an
  organisation slug: matched to the club that is its own current identity with that slug; no match omits the link. A
  null year renders nothing. Fixtures from DEV rows (`p2/instances.json`): Bears(2)/Fitzroy(7) → Lions(3) merged 1997;
  Footscray(8) → Western Bulldogs(24) renamed; South Melbourne(19) → Sydney(21) relocated (current identity, no relation
  row); Kangaroos(14) interim of North Melbourne(16); University(22) folded 1915, no successor.
- **R6-388-08:** struck "rounds through `RoundLabel`" for the match log; match rows keep
  `formatRoundShort(m.roundType, m.roundNumber)` as Classic.
- **R6-388-16 (LOW, accepted):** one shared compare store module (`src/components/site-design/stats-desk/compare-store.ts`,
  S1) used by `CompareTray.tsx` and `AddToCompare.tsx` (same `afldb-compare` key, a same-document subscribe; adding a
  third id drops the older one). `CompareTray.tsx` joins the file list (S1).
- **R6-388-17 (LOW, accepted):** FR's club colour band has no data source: dropped, declared under I-3.

### 12.3 Phone patterns (R6-388-09 = ruling I-6)

- FR `PinnedColumnTable`: scroll wrapper `tabindex="0"`, `role="region"`, `aria-label`; season cell is a row header
  (`th scope="row"`); group headings `scope="colgroup"`; pinned cell opaque background.
- SD `StatGroupSwitcher`: **no client JavaScript**: the control is a radio group (server-rendered, first group
  `checked`), and design CSS hides the other groups' columns below the tablet breakpoint with `:has(:checked)`; works
  without JavaScript and needs no storage read. Above the breakpoint the control is `display: none`. A visible caption
  names the group shown. If the CSS scope grammar refuses `:has(...)`/`input` selectors, worker A extends the grammar's
  reasoned allowlist in S1 with a negative fixture (shared file, S1 only).
- CA `SeasonCards`: one media query with a default (cards are the default; `@media (min-width: <bp>)` swaps), so no
  width hides both; ids unique across the two markups; the key under whichever variant shows; the hidden variant is
  `display: none`.
- Match log (16 columns) and draft table: every design wraps them in the design's focusable named scroll region (FR may
  pin the first column); the page itself never scrolls sideways.
- E5/E6 measure the visible variant and assert the other is `display: none`; E5's overflow check covers every P2 frame.

### 12.4 Prop contract (R6-388-10; `src/components/site-design/pages/types.ts`, S1)

- `/`: `visible` (ordered section ids from `visibleHomeSections`), record definition, search placeholders, interval,
  animation, plus the loaded section data; a design renders only sections in `visible` (hidden ones were not loaded).
- `/draft`: `settings.pageIntros.draft` plus the loaded data.
- `/players/[slug]`: the lede string (result of the page's private `careerSentence`, computed in the page and passed;
  not moved or exported), `stillPlaying`, `partialDisposals`, `captaincyByClub`, `coachingCareerPath`, the
  `playerSchema` object, the breadcrumb items, plus the loaded data.
- Every design renders the existing `Breadcrumbs` component with the same items (visible trail and JSON-LD equal to
  Classic by construction). Club Archive shows one trail: `club-archive.css` hides the shell's section trail
  `[data-ds-trail]` when the frame contains `[data-ds-page]` (CSS only; no shell change).
- The reader's section order (`ReorderableSections`): not offered in the designs in P2; declared dropped.
- Classic components reused inside a design (`Pagination`, `TableFilters`, `DraftCategoryNav`, `RouteSortHeader`,
  `FilterErrors`, the family, coaching and after-the-siren cards) are styled through tokens and `ds-` wrappers; the
  Classic class allowlist is S1's.

### 12.5 Instances and visual declaration (R6-388-14; amends I-15 and section 5)

Looked up 10 Dec 2026 by a read-only `afldb_dev` query (`p2/tools/dev-instances.cjs`, output `p2/instances.json`):
Martin Leslie = `/players/martin-leslie-9175` (1986 National pick 1, `brisbane-bears`); `/players/jack-dyer-6244`;
`/draft/1986` (71 picks, 39 unlinked: the nullable instance); first Brisbane Lions draft year **1996** (`/draft/1996`,
the lineage case). Cold slugs (outside the prebuilt 500, never used in P1b or the DEV deploy): 5.4 item 4 on the
candidate `maurie-sheahan-9360`; `site-design-check` on-demand slugs fr `chris-dawes-2756`, sd `percy-scown-10426`,
ca `ryan-schoenmakers-11592`, cand `tom-morrow-12622`; spares `george-bell-4869`, `jim-thoms-7199`. `/` and `/draft`
show counts with no nullable statistic: no pre-recording-era instance (not applicable).

States added: a season row in each Brownlow absent state DEV has (Jack Dyer's war years; a current player's pending
text if present); the match log empty state (`?season=` with no matches); `/draft/1986` in a category view, the
Father-Son view and a filter with no result, at 1440 and 390. Checklist for no-reference frames: the 6a-4 criteria as
accepted by the owner (issue section 6a); boarded frames compare layout, type and colour, not SAMPLE figures or
elements dropped under I-3. Placeholder copy (V-4): width or padding first; a shorter string is a recorded difference
from `SPEC.md:46`/`:80`. CA at 390: the visible label above the input already carries the prompt
(`club-archive.css:735-738`); V-2 is fixed by a visible submit button, and the placeholder stays hidden where the label
shows the same words (recorded). **E9 measures `getComputedStyle(input, '::placeholder')`** (font, letter spacing, text
transform). E3/E5: no page-level horizontal scroll and no hydration error on every P2 frame, including after a group
switch and an add to compare.

### 12.6 Host steps, authorisation and S4b (R6-388-12 = ruling I-16, R6-388-13)

- **Scope reading (R6-388-13).** The owner's verbatim authorisation (section 10) plus the launch brief's operating
  lines for this task, quoted: "Disposable workspaces only: `/mnt/ssd/afldb-i388-p2-<label>-<UTC>`, refuse an existing
  path; ship commits as a git bundle; `npm ci --include=dev`; copy the live checkout's `.env` 0600 read-only." and "At
  the end stop your servers and delete your workspaces (authorised), and record the deletion." `.env` source after
  ISSUE-392: `/home/arm/projects/afldb/.env` (the `afldb.service` `EnvironmentFile=`, checked read-only 10 Dec).
  `npm run lint:gate` is read as a workstation test. Playwright runs inside the disposable workspaces against loopback
  servers. `doc-index` (a phaneslight script writing `documentation/` indexes) is not named: proposed to the owner,
  PENDING. Anything else not covered is proposed and its criterion PENDING.
- **S4b (ruling I-16).** (1) The `p2/tools` credential reset refuses unless a read-only census immediately before shows
  id 21 enabled; it never runs before the owner's reactivation, after the deactivation, or during S4a. (2) The S4b
  request to the owner lists every write for approval at the time: password and TOTP reset of id 21 (the tool rewrites
  role `super_admin`), session rows, `admin.login` and `settings.design_preview_started`/`_ended` audit rows, session
  revocation. (3) Census three times: after reactivation (enabled, 0 active), after revocation (0 active, 0 not revoked,
  audit counts), after the owner's deactivation. (4) Secret files (password, TOTP secret, reset output, browser state
  `tests/admin-nav/.auth/state.json`, any trace/video/HAR of the signed-in run): 0600 in the workspace, never printed,
  never in `reports/ui-evidence` or evidence; removed and checked absent before the workspace is deleted. (5) Abort
  path: any failure still revokes, censuses and asks the owner to deactivate. (6) Cold slug per 12.5. (7) 5.4 item 3
  repeats after the 3600 s window, so the account stays enabled over an hour: the request says so. The candidate
  cluster stays up until S4b ends; workspaces are deleted after S4b.

### 12.7 Criteria state (R6-388-15, -18, -20)

| # | State in this run |
|---|---|
| E1 | RUN (E1-early after S1; full at S4a) |
| E2 | RUN |
| E3 | RUN on loopback design builds |
| E4 | RUN (tagged rows counted, not deleted) |
| E5 | RUN |
| E6 | RUN (unit + loopback) |
| E7 | RUN on loopback builds; DEV cluster PENDING (owner DEV window) |
| E8 | RUN on the loopback candidate after the owner reactivates admin 21; DEV cluster PENDING |
| E9 | RUN |
| E10 | PENDING (closure RUN; push, PR, review, merge, DEV deploy and the **owner eyeball of the no-reference frames** are the owner's) |

P2 is reported "implemented; exit criteria PENDING". Declared in the evidence README (R6-388-18): the journey passes
through the Classic-bodied `/search`; the tray lists "Player #id". Records add (R6-388-20) the 3.9 slug wording and a
tool for 5.6 item 5 (`p2/tools/seo-compare.cjs`: `<title>`, canonical, robots, `h1`, JSON-LD).

### 12.8 S1 outcome notes (orchestrator, 10 Dec 2026)

- Hook contract as built (supersedes 12.1's list where they differ): statistic cells are `[data-ds-col="<key>"]`
  with `data-ds-kind="stat"` inside `[data-ds-row]` inside `[data-ds-table="seasons|matches|career|picks"]`;
  Brownlow cells `data-ds-col="brownlowVotes"`; SD group control is `[data-ds-groups]` radios with cells
  `[data-ds-group-of]`; FR scroll region `[data-ds-scroll]` with `[data-ds-pin]`; CA `[data-ds-variant="table|cards"]`;
  page root `[data-ds-page="home|player-profile|player-matches|draft-index|draft-year"]`; `[data-ds-compare-add]`.
- `prerender` spike PASS (both S1 workers). Lineage and compare-store tests live in `tests/format.test.ts` with the
  primitives (two parallel workers could not share `tests/site-design.test.ts`).
