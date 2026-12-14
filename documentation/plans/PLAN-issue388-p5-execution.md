<!-- DOC | Execution plan draft for AFLDB-ISSUE-388 phase P5 search, players, match and grid solver pages -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->
# AFLDB-ISSUE-388 P5 execution plan (rev 33, LAUNCHED 12 Dec 2026)

**State: LAUNCHED (issue plan rev 33). Launch review PASS-WITH-MED (R11-388-01..20, issue plan 7j); the owner's three
launch decisions are quoted in section 13; section 15 binds.** Contract: `issues/open/AFLDB-ISSUE-388.md`: section 4 row P5, sections 3.4-3.10, 5.1-5.6 and 5.8, the 6a outcome, 7g,
7h and 7i. From `PLAN-issue388-p2-execution.md`, sections 1, 3, 4 and 12 apply unchanged unless this file says otherwise
(rulings I-1 to I-16, the parity harness, the prop contract, the host kit). From `PLAN-issue388-p3-execution.md`, sections 8
and 9 apply (page-branch invariant, anchors, CA trail rule, consent-declined captures, the "shared view in a design wrapper"
ruling for compare pages, the admin 21 sequence). From `PLAN-issue388-p4-execution.md`, sections 10 and 15 apply as lessons.
Branch `claude/issue-388-p5` from `origin/main` `0c75e90b` (P4 records, PR #66). **Assumption A-1:** its code equals
`03411d33`, the P4 merge DEV serves (every commit after `03411d33` is a `records:` commit); S1a confirms with
`git diff --stat 03411d33 0c75e90b -- src tests deploy tools` (expected empty). Tier T3.

## 0. Scope

- **Routes (section 4 P5), nine:** `/search`, `/search/qualifying-matches`, `/advanced-search`, `/match-search`, `/players`,
  `/players/compare`, `/matches/[id]`, `/venues/[slug]/matches`, `/grid-solver` (gate unchanged). Each rendered route gets a
  Footy Record (FR), Stats Desk (SD) and Club Archive (CA) presentation; `/advanced-search` renders nothing (P5-I-2).
- **Section 4 exit criteria:** no file under `src/search/` changed (E4); live-path proof (E7). Added by this plan: the Grid
  Solver gate behaves as on base (E5).
- **5.3 states owed by P5:** "empty search result"; one pre-recording-era instance per statistics route.
- **Out of scope:** P6 routes; any file under `src/search/` (imported unchanged by `/search`, `/players`, `/match-search`,
  `/advanced-search`, `/search/qualifying-matches`, `/grid-solver`); `src/db/**` (queries, `nl/answer.ts`, `nl/log.ts`,
  migrations); middleware, `src/lib/auth/**`, `requireAudience`; `grid_solver.audience` and every other stored setting;
  `/admin/grid-solver` (staff frame); readiness flips; production; the footer "—" sentence (R7-388-17, owner's).

## 1. Interpretations to confirm in the launch review

| ID | Point (evidence) | Proposed reading |
|---|---|---|
| P5-I-1 | **The NL rendering seam.** `src/search/` holds no `.tsx` (21 `.ts` files). The NL answer is rendered by `src/components/NlAnswerSection.tsx` (14 payload kinds, `:74-108`), `NlAnswerFeedback.tsx` (server form, Server Action `submitNlFeedbackForm`, `:11-34`) and `NlAnswerFeedbackControls.tsx` (client). Its strings (headline, interpretation, explain, caveats, coverage note) come from `src/db/queries/nl/answer.ts` and `src/search/nl/describe.ts`. `NlAnswerSection` imports types from `@/search/nl/answer-types` and `getQualifyingMatchesHref` from `@/search/nl/qualifying-matches-href` (`:10-15`) | No rendering lives under `src/search/`, so P5 can design `/search` without touching that tree. Proposed: each design reuses `NlAnswerSection` **unchanged** inside its page wrapper (the P3 review 3.5 "shared view in a design wrapper" precedent), styled only through tokens and selectors scoped to `[data-ds-page="search"]`; designs present the page frame, the form and the non-NL result sections. Proof (E4): the NL answer subtree of each design equals Classic's byte for byte after the P5-I-13 rule. Alternative, not proposed: per-design renderers for 14 payload kinds (three copies of answer rendering that can drift from `describe.ts`) |
| P5-I-2 | **`/advanced-search` has no body.** `src/app/advanced-search/page.tsx:23-55` only `permanentRedirect`s to `/players` with the carried parameters | No branch, no dispatcher, no presentation. E7 item 5: status and `Location` equal to base on each design build for a bare and a parameterised request. The coverage manifest (`src/lib/site-design-coverage.ts:27`) lists it for all three designs as "redirect only" so 3.3 (1) can be met; a test asserts the page has no `getEffectiveSiteDesign` and no JSX. The reviewer rules whether a redirect-only route counts as covered |
| P5-I-3 | **Invariant test fit.** `tests/site-design.test.ts:1783-1833` requires one resolver call, one `if (design !== 'classic') return`, the branch after the last `notFound/permanentRedirect/redirectPastEnd/redirect`, and **no `cookies(`/`headers(` token** (`:1828-1831`). `/search` reads both in Classic (`search/page.tsx:62`, `:69`). `/grid-solver`'s gate is `await requireAudience(...)` (`grid-solver/page.tsx:57`), not in the guard regex | One `P5_PAGES` list (eight pages; `BRANCH_PAGES` 29 → 37), not a copy. For pages whose Classic source already reads `cookies(`/`headers(`, the test asserts each token's count equals the count pinned at S1a from `0c75e90b` (`/search`: 1 and 1), never absence. The guard regex gains `requireAudience\(` for `/grid-solver`, so its branch must follow the gate. `/advanced-search` is asserted byte-identical to base |
| P5-I-4 | **`/players/compare` has three render states**: pick (`:113-121`), same player (`:123-131`), comparison (`:170-416`); the comparison's data is fetched only after the early returns (`:133-140`) | Options. (a) One branch after `:168`, passing `aPlayer`, `bPlayer`, `best`, `overlap`, honours, `headToHead`, `shared`, `gaps`, `careerShape`, `totalShared`, `rel`, `basis` and the per-stat rows built inside the conditional; the pick and same states stay Classic bodies inside the design frame (declared). (b) Additionally one branch as the first statement inside each early `if` block, each passing only that state's inputs; zero deleted lines; the invariant test allows exactly three branches on this page, each before its own Classic return. **Proposed (b):** the pick state is the Compare tool's landing page (`TOOL_NAV`, the SD compare tray). The reviewer chooses |
| P5-I-5 | **Grid Solver gate and capture access.** `requireAudience` (`src/lib/auth/audience.ts:31-38`): `'public'` returns without reading the session; otherwise `requireUploader()` (signed out → login redirect; temporary password → change-password) and a role below the audience → `notFound()`. Default audience `super_admin` (`src/lib/site-settings.ts:267-292`). The design shells show the nav entry only when the stored audience is `'public'` (3.7) | Branch after `requireAudience` (P5-I-3). **E5** (gate unchanged): on base, cand and each design build, an anonymous request and a beta-cookie request answer the same status and `Location` path; with a session at or above the audience, 200 with `data-ds-page="grid-solver"` on design builds and none on cand. A signed-in request **below** the audience needs an account we may not create: declared "no instance", covered by the unchanged `audience.ts`, the branch position and `tests/auth.test.ts`. Design-body captures of `/grid-solver` need a qualifying session: admin 21, if its role is at or above DEV's stored audience (**assumption A-2**, read-only census). Where they run follows owner decision 2 (S4b loopback, signed in; or DEV preview during E8, frames carrying the preview banner); if neither, `/grid-solver` design bodies are `VISUAL: UNVERIFIED` with parity fixtures only. Never change `grid_solver.audience`; never create an account |
| P5-I-6 | Request reads. Every P5 page but `/matches/[id]` reads `searchParams`; `/search` also reads `cookies()` and `headers()` (telemetry only) | I-3 applies: designs receive parsed values, described filters, errors, notices, `linkParams` and hrefs as props and reuse `SearchBox`, `TableFilters`, `FilterErrors`, `Pagination`, `SortableHeader`, `PlayerPicker` and `GridSolverForm` with the same props. No presentation reads a cookie, header or parameter. The `/match-search` filter form is page markup (`match-search/page.tsx:103-214`); designs keep every field name, `id`, hidden `search=1`, the multi-select and `defaultValue`s |
| P5-I-7 | Client components on P5 routes: `SearchBox`, `NlAnswerFeedbackControls`, `PlayerPicker`, `GridSolverForm`, `SortableTable`, `ReorderableSections` | Reused unchanged with serialisable props. E1-early (stubs import none) and **E1-mid** (Classic candidate rebuilt when the first design lands its bodies; R9-388-05) record scripts and chunks per P5 route. 3.6 (8) covers `/seasons/[year]` only; any split or fold on a P5 route, or a changed shared chunk, goes to the owner before acceptance |
| P5-I-8 | `ReorderableSections` on `/matches/[id]` (`:290`) and `/grid-solver` (`:338`) | As P4-I-4: no reader reordering in designs; Classic default order; section ids (`quarter-by-quarter`, `squad-<slug>`, `grid-filters`, `grid-board`, `grid-drill-down`) kept as anchors |
| P5-I-9 | **Column kinds.** Brownlow figures: `/players` Brownlow column `formatNumber` (`players/page.tsx:222`), the compare career row "Brownlow votes" (`compare/page.tsx:163`), the match `BV` column `formatStat` (`matches/[id]/page.tsx:219`) | All three are `brownlow` cells: Classic text verbatim, never `StatValue`, never `[data-not-recorded]` (3.9; P4-I-1). `stat` cells: match player statistics and period scores (`<span class="not-recorded">` at `:148`), compare statistics (`formatStat`/`formatAverage` per basis) and head-to-head G and D, attendance (P3 precedent), `/players` career counts. Text: spans, leader, relationship, club names (`clubNames ?? '—'`), margins, `formatScore`. NL answer cells are unchanged by P5-I-1. S1b writes the table into the parity companion; the reviewer confirms the `/players` count columns are never NULL or rules them `stat` |
| P5-I-10 | **E8 witnesses.** Only `/matches/[id]` is ISR (`revalidate = 3600`, `generateStaticParams` of 500 notable ids, `:32-42`). Every other P5 route is dynamic (`force-dynamic`, or `searchParams` on `/search/qualifying-matches`, per `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/page.md:119`) | Keep `/seasons/1964`, `/clubs/fitzroy`, `/brownlow/2003`; add `/matches/<a past prebuilt notable id>` (looked up; never a current-season match) with the after-window repeat. Dynamic P5 routes: item 3 checks the preview answer's witness and `private, no-store`, the anonymous answer's absence of witness, and declares "no ISR instance; no on-disk entry expected". 5.4 item 4: the cold player slug stays; **proposed** addition, a cold match id outside the prebuilt 500. `isr-proof.cjs` gains the P5 page ids; `deploy/release.mjs` and `site-design-check` defaults are not edited |
| P5-I-11 | **NL rate limiter.** 30 NL searches per minute per IP per process (`src/app/search/rate-limit.ts:6`); autocomplete 60 per minute (`src/app/api/search/autocomplete/route.ts:14`); every loopback request comes from 127.0.0.1. A rate-limited render shows "Too many searches" and logs no row | Every kit pass paces logging `/search` requests at ≤ 25 per rolling minute per server and asserts each frame's expected state (never "Too many searches") before capturing. The rate-limited state: **proposed** produced once per design build on a single-process loopback server (≈ 30 tagged rows each, in the ledger); the reviewer may strike it to "unit case only" (`tests/search-rate-limit.test.ts`) |
| P5-I-12 | **Header search versus page search.** Each design header carries a `role="search"` form with `data-ds-search` and `name="q"` (`FootyRecordHeader.tsx:167`, `TopChrome.tsx:87`, `club-archive/Header.tsx:70-76`); the page form is `SearchBox`'s `form.search-form` (`SearchBox.tsx:177`). On load with `q` the box fetches suggestions and opens a listbox (`:116-144`, `:204`) | Designs keep `SearchBox` for the page form. Selectors: page form `main#main [data-ds-page="search"] form.search-form`; the spec asserts every `[data-ds-search]` form lies outside `main#main`. Every `/search?q=` capture waits for the suggestions response, dismisses the listbox and asserts none is visible (P2-F7). Header forms are submitted only in one declared, tagged journey per design (S4a-1 defect: the header search was taken for a page form) |
| P5-I-13 | **Render-varying NL markup.** `clientRef` is a fresh UUID per render (`nl/answer.ts:89`), printed as a hidden input (`NlAnswerFeedback.tsx:25`); the Server Action ids are handled by the frozen normaliser | The frozen normaliser (5.1) is not changed. A P5 pre-step replaces `name="clientRef" value="<uuid>"` with a fixed token on both sides before normalising; it is recorded in the evidence README as a harness rule, not a Classic difference. A second Classic difference in that subtree is a FAIL |
| P5-I-14 | No reference board covers a P5 route (`reference/README.md`: `/`, `/players/[slug]`, `/draft/1986`). `reference/SPEC.md` describes the searches and tools (FR `:45-46`, SD `:51-66`, CA `:80`) | Every P5 frame: "no reference; composed from the design's primitives and SPEC; owner eyeball at phase exit". P3/P4 contact-sheet format |
| P5-I-15 | **Stylesheet size (P2-F3, P4-I-11).** At `0c75e90b`: `club-archive.css` 2,228, `stats-desk.css` 2,312, `footy-record.css` 2,348 lines (`frame.css` 107). P4's fourteen routes added 153-208 per file | Eight rendered routes, one of which (`/search`) reuses the NL view: projection +150 to +300, so about 2,400-2,650, far below the ~4,000 threshold. Proposed: **no split in P5**, decided at S1 by the orchestrator with the measured projection; a file passing the threshold during S2 is carried as LOW |
| P5-I-16 | **Search telemetry** (section 10.2): every `/search?q=` render of 2 or more characters outside `scope=aflw` writes one `nl_search_log` row (`search/page.tsx:72-76` → `globalSearch` → `answerNlQuestion` → `logNlSearch`, deferred with `after()`); the run tag applies only when the server runs with `AFLDB_NL_RUN_TAG=accept` and the request carries `x-afldb-run-tag` (`src/lib/nl-run-tag.ts:11-43`) | Tag `afldb-issue388-p5`; a request ledger in the kit; one verified deleting transaction with asserted counts; no untagged row created by this phase anywhere. On the DEV cluster no logging `/search` request is made unless DEV accepts the tag (**assumption A-3**, read-only check, section 13) |
| P5-I-17 | Section-trail coverage. `sectionTrail` (`club-archive/nav.ts:66-95`) already files `/search*`, `/players`, `/players/compare`, `/grid-solver` (via `TOOL_NAV`) and `/venues/*` | No `nav.ts` or shell edit is expected. If one becomes necessary it changes `app/layout-*.js`, which every route loads: reported to the owner with bytes before acceptance (P4-E1-LAYOUT). CA roots without Classic `Breadcrumbs` carry `data-ds-shell-trail` (R7-388-11); at most one visible trail per frame |
| P5-I-18 | E8 location (loopback, DEV, or both) | P3 and P4 chose "DEV-only E8". **Not presumed for P5**: owner decision 2 (launch brief). It also decides where `/grid-solver` design bodies are captured (P5-I-5) |

## 2. Route inventory (from code at `0c75e90b`; S1 confirms)

Dispatchers `src/components/site-design/pages/<Name>Design.tsx`; presentations `src/components/site-design/<design>/pages/`;
prop types in a new `pages/types-p5.ts` beside `types-p4.ts`. Page ids in brackets.

| Route | `page.tsx` (lines) | Rendering | Guards before the branch | Imports reused | Interactive |
|---|---|---|---|---|---|
| `/search` [`search`] | `src/app/search/page.tsx` (459) | `force-dynamic`; static metadata, `noindex, follow` | none | `SearchBox` (client), `NlAnswerSection`, `CollapsibleTable`; `globalSearch`, `aflwOnlySearch`, `getSiteSettings`, `getAdminUser` | GET form, suggestions, feedback form (Server Action), states below |
| `/search/qualifying-matches` [`search-qualifying-matches`] | `.../qualifying-matches/page.tsx` (90) | dynamic by `searchParams`; `noindex, nofollow` | `notFound()` on a refused token (`:23-25`) | `CollapsibleTable`; `answerTeamAggregateDrilldown`; `validateQualifyingMatchesRequest` (`src/search/nl/`) | none; empty state has no `h1` (`:33-40`) |
| `/advanced-search` | `src/app/advanced-search/page.tsx` (55) | `force-dynamic`; 308 only | the redirect is the page | `@/search/advanced-spec` | none |
| `/match-search` [`match-search`] | `src/app/match-search/page.tsx` (341) | `force-dynamic`; `generateMetadata` `noindex` when filtered | `redirect()` past the last page (`:78-83`) | `CollapsibleTable`, `Pagination`; `runMatchSearch`, `getClubOptions`; `@/search/match-spec` | GET form, examples, errors, notices |
| `/players` [`players-index`] | `src/app/players/page.tsx` (241) | `force-dynamic`; `generateMetadata` `noindex` when filtered | `redirectPastEnd` (`:94-100`) | `TableFilters`, `FilterErrors`, `SortableHeader`, `Pagination`, `CollapsibleTable`; `listPlayers`; `@/search/list-filters`, `@/search/table-filters` | filters, sort links, pager; anchor `#players` |
| `/players/compare` [`players-compare`] | `src/app/players/compare/page.tsx` (417) | `force-dynamic`; static metadata | none | `PlayerPicker` (client), `CollapsibleTable`; `getPlayer`, `getBestSingleGame`, overlap, honours, head-to-head; `@/lib/player-compare` | GET form, basis and relationship links, three states (P5-I-4) |
| `/matches/[id]` [`match`] | `src/app/matches/[id]/page.tsx` (293) | ISR 3600, `generateStaticParams` 500 | `notFound()` x2 (`:83`, `:86`) | `Breadcrumbs`, `JsonLd` (`matchSchema`), `ReorderableSections` (client), `SortableTable` (client), `CollapsibleTable` | section reorder, table sort |
| `/venues/[slug]/matches` [`venue-matches`] | `src/app/venues/[slug]/matches/page.tsx` (121) | `force-dynamic`; `noindex` beyond page 1 | `notFound()` x2, `permanentRedirect` to the canonical slug (`:66-71`) | `Breadcrumbs`, `VenueMatchHistory`, `Pagination` | pager |
| `/grid-solver` [`grid-solver`] | `src/app/grid-solver/page.tsx` (370) | `force-dynamic`; `noindex, nofollow` | `await requireAudience(gridAudience)` (`:57`) | `GridSolverForm` (client, keyed on `boardToken`), `CollapsiblePanel`, `CollapsibleTable`, `Pagination`, `ReorderableSections`; `@/search/grid-solver-spec` | board form, cell links, drill-down pager |

**Insertion points (S1a pins them):** `/search` before the return `:85`; `/search/qualifying-matches` after `:31` (before
the empty return, so the design owns both states); `/match-search` after `:90`; `/players` after `:102` (before
`const sortHref`; `sortHref` is passed as a built list of hrefs); `/players/compare` per P5-I-4; `/matches/[id]` after `:110`
(before the `sections` array); `/venues/[slug]/matches` after `:81`; `/grid-solver` after `:152` (before `sections`).

| Unit | Files |
|---|---|
| Page branches | the eight rendered `page.tsx` files: I-1 branch only. Classic JSX and every data, metadata and static-params export stay byte-identical; `/advanced-search` untouched |
| Prop types and dispatchers | `pages/types-p5.ts`; eight `<Name>Design.tsx` |
| Primitives | reuse `StatValue`, `ClubIdentity` (slug form), `DsStatTable`, `NotRecordedKey`, `PinnedColumnTable`, `RoundLabel` (no `href` change); new primitives only if S1 shows the need |
| CSS | `src/styles/designs/<design>.css` (P5-I-15) |
| Manifest | `src/lib/site-design-coverage.ts`: the nine routes per design as it lands (P5-I-2); readiness unchanged |
| Host kit | `issues/open/AFLDB-ISSUE-388-evidence/p5/tools/`, copied from `p4/tools/` and adapted (section 10) |

Not touched: `src/search/**`, `src/db/**`, `src/lib/auth/**`, `src/middleware.ts`, `src/app/layout.tsx`, `SiteFrame`, the
design shells and `club-archive/nav.ts` (P5-I-17), the Classic branch of any page, `src/components/NlAnswer*.tsx`,
`SearchBox.tsx`, `PlayerPicker.tsx`, `GridSolverForm.tsx`, `deploy/**`, `next.config.ts`, Classic CSS.

## 3. Classic no-change argument, declared differences and the `src/search/` guard

1. The root layout, `SiteFrame` and the shells are not edited (P5-I-17).
2. In each P5 `page.tsx`, everything before the new conditional and the Classic `return` stay byte-identical: pinned by the
   invariant test (P5-I-3) with insertion points recorded at S1a, and by `git diff 0c75e90b -- <eight files>` with zero
   deleted lines.
3. With Classic built and Draft Mode off, `getEffectiveSiteDesign()` returns `'classic'` without reading a cookie.
4. Presentations are separate modules; their CSS joins files that already ship inert on every route.
5. No new font family, weight or preload.
6. **`src/search/` guard (E4):** `git diff --name-only 0c75e90b...HEAD -- src/search` prints nothing, run at S1a, S2 close,
   S5 and on the PR head before merge; the same command over `src/db src/lib/auth src/middleware.ts` also prints nothing
   (3.10). A non-empty output stops the run and goes to the orchestrator; it is never fixed by a revert without a record.

**Declared differences 3.6 (1)-(8) as they apply in P5.**

| Item | Applies to P5 as |
|---|---|
| (1) stylesheet links and bytes | Bytes grow; recorded. Link count unchanged (P5-I-15) |
| (2) staff catch-all route rows | In base and candidate alike |
| (3) `/admin/settings` Site design section | Staff; computed style and hash only |
| (4) staff-prefix 404 | Unchanged; the `/grid-solver` login redirect lands in the Classic staff frame on every build |
| (5) design-face reflow | Design frames only; fonts loaded before measuring |
| (6) Classic `next/font/local` tokens | In base and candidate alike |
| (7) `/privacy` table wrap | Not a P5 route |
| (8) `/seasons/[year]` chunk fold or split (rev 28) | The `/seasons` instances in the E1 baseline set may show it; it does not extend to any P5 route (P5-I-7) |

Any other Classic difference is a FAIL until the owner accepts it. **Also declared, as INFO classes, never as Classic
differences:** the streaming flush-timing class on fully dynamic routes (E1-early F-001: equal content once streaming
markers are set aside; equal on at least one of two runs), and the route-level 404 error shell (S4a-F-004; R10-388-02
accepted as Classic behaviour).

**Comparison base:** `0c75e90b`, the merge-base with `main`, built the same day against the same database. The phase report
lists the non-388 commits between anchor and base.

## 4. Tests (existing homes first, CLAUDE.md section 10)

| Suite | P5 cases |
|---|---|
| `tests/site-design.test.ts` | `P5_PAGES` invariant (P5-I-3, P5-I-4 per the ruling); `/advanced-search` byte-identical and branch-free; manifest incl. the redirect-only entry; CSS scope grammar; the R10-388-01 static test extended: every P5 selector page-scoped (`[data-ds-page="<p5 id>"]`) or using a P5-only class; `position: relative` on P5 scroll regions; FR fit CSS for P5 tables |
| `tests/site-design-parity.test.ts`, `tests/site-design-parity/<design>.ts`, `tests/site-design-parity/harness.ts` | One case per rendered route, from fixture modules `fixtures-search.ts`, `fixtures-players.ts` and `fixtures-matches.ts` beside the P2-P4 modules. Checks: not-recorded and zero cells by (table, row, column); `brownlow` cells Classic text (P5-I-9); row order; per-row identity links; anchors; dash wording; NL answer subtree equal to Classic for one fixture per payload kind (P5-I-1); `/players/compare` states per P5-I-4; `/search` states: no query, below minimum, no results, rate limited, AFLW scope, NL answer, unanswerable, legacy player and club question with and without `refineHref`, intent link |
| `tests/format.test.ts` | Any new primitive case only |
| `tests/unit/qualifying-matches-gate.test.ts` | Renders `QualifyingMatchesPage` (`:4`): gains `vi.mock('@/lib/site-design', ...)` returning `'classic'` (R6-388-01 / R7-388-01) |
| `tests/seo.test.ts` | Renders `MatchPage` on refused ids (`:342-381`): not-found before the branch and no query issued; no change expected |
| `tests/unit/NlAnswerSection.test.ts`, `tests/nl-answer-feedback-boundary.test.ts`, `tests/search-rate-limit.test.ts`, `tests/auth.test.ts`, `tests/player-compare.test.ts`, `tests/grid-solver-spec.test.ts` | Unchanged; run as no-change proofs for the reused components, the limiter and the gate |
| NL suites (section 10 table): `tests/nl-parser.test.ts`, `tests/nl-plan.test.ts`, `tests/nl-describe.test.ts`, `tests/query-intent.test.ts`, `tests/nl-audit-acceptance.test.ts` | Unchanged; run at S5 and on the PR head as E4 proof. **No `nl:stress`, no corpus run** (3.9: no `src/search/` file changes) |
| `tests/admin-nav/site-design-capture.spec.ts` plus `site-design-capture-p5.ts` | P5 passes from `AFLDB_E2E_CAPTURE_ROUTES` (E3, E5-E7, E9) |
| `tests/admin-nav/site-design-preview.spec.ts`, `tests/e2e/responsive-nav.spec.ts` | Unchanged; preview run with SD for 5.5 |

**Focused run** at S1, S2 and S5: `npx vitest run tests/format.test.ts tests/site-design.test.ts
tests/site-design-parity.test.ts tests/seo.test.ts tests/unit/qualifying-matches-gate.test.ts
tests/unit/NlAnswerSection.test.ts tests/nl-answer-feedback-boundary.test.ts tests/search-rate-limit.test.ts
tests/auth.test.ts tests/player-compare.test.ts tests/grid-solver-spec.test.ts tests/family-records-surfaces.test.ts
tests/coaches.test.ts tests/coach-profile-route.test.ts`. **Assumption A-4:** the vitest include covers `tests/unit/`
(S1a confirms). NL suites at S5 and on the PR head. `npm run typecheck`, `npm run lint:gate`; one full DB-free
`npx vitest run` before records, environmental failures compared with the P4 set. `npm run build` once per host build.

## 5. Instances (looked up read-only before S1; `p5/tools/dev-instances.cjs` writes `p5/instances.json`)

Candidates below are unverified unless marked; the lookup replaces them. Logging `/search` lookups are tagged and paced.

| Route | Instances to find |
|---|---|
| `/search` | no `q`; `q=a` (below minimum, no row); `q=zzqxv` (P1.0 baseline, no result); a surname with players, coaches, clubs; one question per NL payload kind DEV answers, phrasings taken from the fixtures of `tests/nl-audit-acceptance.test.ts`; one unanswerable question; the legacy "drawn twice or more in one season" player and club questions; a matchup intent (`<club> v <club> <year>`); `scope=aflw` with and without results; rate limited (P5-I-11) |
| `/search/qualifying-matches` | a plan token harvested from one tagged team-aggregate answer on the base build (`getQualifyingMatchesHref`, deterministic; reused on every build) with a club that has rows, and one with none (empty state, no `h1`); a malformed token and a wrong-grain token (404) |
| `/advanced-search` | bare; with field bounds, a two-slug `club` and a known `sort` (308 Location keeps the first slug) |
| `/match-search` | no search (examples); each of the four example links; a no-result search; an error (a bound outside its range); a notice; two clubs `club_match=both`; page past the end (redirect) |
| `/players` | default; name filter; range filter; club plus season; no result; a filter error; page 2; past the end (redirect); sort by Brownlow ascending; a row with `clubNames` NULL, if any |
| `/players/compare` | pick (no params); same player; modern opponents with full statistics and shared matches; **pre-1965 pair** (candidate `a=6244&b=3786`, Jack Dyer v Dick Reynolds: NULL statistics, shared matches as opponents); cross-era pair that never met with era gaps (candidate `a=6244` and a modern id); `basis=per_game` and `best`; `rel=teammates` and `opponents`; a player with no linked honours |
| `/matches/[id]` | a past prebuilt notable match with full statistics and a `BV` column (E8 witness; also a 1984+ grand final); **a pre-1965 match** with NULL statistics and no `BV` (candidate `/matches/4866`, from Jack Dyer's baseline profile); a 1931-1934 match (`BV` with NULL statistics); an extra-time match (ET columns); a match with a missing period (not-recorded period cells), if any; a draw; NULL attendance; unknown id and non-canonical id (404); a cold id outside the 500 (P5-I-10) |
| `/venues/[slug]/matches` | `melbourne-cricket-ground` pages 1, 2 and last (3,202 matches, P3 lookup 11 Dec); `victoria-park` (201 NULL attendances); a venue with no match, if any (empty state); unknown slug (404); a non-canonical slug spelling (308), if `parseSlug` admits one |
| `/grid-solver` | anonymous and beta-cookie (gate); signed in (P5-I-5): the default board, a solved board token from `tests/grid-solver*` fixtures, a board with an empty-axis cell, a drill-down page 2 |
| Cold | the 5.4 item 4 player slug and the `site-design-check` on-demand slugs, unused since the build; the cold match id |

## 6. Visual evidence declaration (5.3; before any apply)

- **Viewports:** 1440x900, 834x1112, 390x844; **and 360x780 from amendment 15.13** (owner O-6, 13 Dec 2026: 360 px is the minimum
  supported mobile viewport; a 360 step inside the 390 capture project, see 15.13a). Phases P1-P4 have no 360 px evidence of any
  kind and are not claimed at 360 (a tracked follow-up on ISSUE-388). Before this run the only 360 measurement was probe P2 of
  the 13 Dec visual review, an observation on the P5 grid-solver builder. **Schemes:** stored light and stored dark on every capture.
- **Consent:** declined from the start (R7-388-14); one unanswered frame per design at 390 and 1440 on `/search`.
- **Screens:** each design at 1440 and 390 covers every section 5 instance; 834 covers one instance per route. Classic: the
  same instances on the candidate against base (E1). `/grid-solver` bodies per P5-I-5.
- **States:** empty search result; below-minimum; every NL payload kind available; unanswerable; rate limited (if kept);
  AFLW scope; suggestions dismissed (never captured open); compare pick, same and full states with `n/r` cells and the
  "not comparable" list; match not-recorded statistics and periods, `BV` column present and absent, ET columns; venue page
  with NULL crowds; filter errors and notices; each wide table at 390 after a horizontal scroll; qualifying-matches empty
  state; route-level 404s in each design frame (theme check skipped there, R10-388-02); CA with at most one visible trail;
  the SD compare tray carrying two players into `/players/compare`.
- **Reference:** none (P5-I-14). Each reviewer lists its coverage gaps.
- **Output:** `reports/ui-evidence/2026-12-<dd>-issue388-p5*/`, hashed in `p5/SHA256SUMS`. `afldb-closure` runs the visual
  checklist from captures; otherwise `VISUAL: UNVERIFIED` with a diagnosis. No prose approval.

## 7. Steps

| Step | Owner | Scope | Acceptance |
|---|---|---|---|
| S0 | `afldb-reviewer` | Launch review of this plan (P5-I list) | No CRIT/HIGH; dispositions in a new issue plan 7j; CRIT or HIGH goes to the owner |
| Instances | orchestrator | Section 5, read-only `afldb_dev`, logging lookups tagged | `p5/instances.json`; ledger opened (10.2) |
| S1a | worker A1 | `types-p5.ts`; eight dispatchers; one stub per design per route (Classic `h1`, JSON-LD equal and in order, `data-ds-page`); eight page branches; invariant (P5-I-3/-4); resolver mock (section 4); `src/search/` guard run; stylesheet projection (P5-I-15) | focused vitest, typecheck, lint gate |
| S1b | worker A2 (after S1a) | Parity fixtures and cases; per-design `it.todo`; parity table into `PLAN-issue388-p5-parity.md` (section 11) before S2 | parity green for Classic self-tests |
| E1-early | orchestrator | Base `0c75e90b` and candidate Classic builds on the host, **one build at a time** | an added script, a chunk change or a layout-chunk byte change stops S2 and goes to the owner |
| S2 | workers B (FR), C (SD), D (CA) in parallel | Only `<design>/pages/*`, that design's CSS, `tests/site-design-parity/<design>.ts` | focused vitest, parity green, CSS scope and R10-388-01 tests |
| E1-mid | orchestrator | Classic candidate rebuilt when the first design lands its bodies | differences to the owner; S2 continues |
| Manifest | orchestrator | A design's routes join `SITE_DESIGN_COVERAGE` when it lands | site-design test |
| S3 | worker E | Capture spec P5 passes; host kit `p5/tools/` with ledger and pacing | spec lists the new tests |
| S4a | orchestrator | Loopback builds base, cand, fr, sd, ca; E1, E3-E7, E9 | evidence `p5/` |
| S4b | orchestrator | E8 and `/grid-solver` signed-in captures on loopback, **or skipped** per owner decision 2 | censuses before and after |
| S5 | `afldb-closure` | Independent typecheck, focused and NL tests, lint gate, `src/search/` guard, applied vs intended, visual checklist | flag report |
| S6 | orchestrator | Commit, push, PR; end-gate review; closure re-check; merge; DEV deploy (section 9); E7 on the cluster; admin 21 stop; E8; telemetry cleanup (10.2); records PR merged and verified; workspaces deleted; stop for the owner | trackers synchronised |

Escalation follows CLAUDE.md section 15. **Host concurrency (P4-F-CONN, 7i):** one `npm run build` at a time; at most three
loopback servers running at once, each at `AFLDB_POOL_MAX=3`; before each start the kit reads `max_connections` and the
current `pg_stat_activity` count (read-only) and refuses a start that would leave fewer than 20 slots free. Ports 3890-3899;
never 3100 or 8090.

## 8. Exit criteria

| # | Criterion | How |
|---|---|---|
| E1 | Classic equals base | Route tables identical; normalised HTML (frozen normaliser after the P5-I-13 pre-step, then email redaction) of the baseline routes and every Classic P5 instance; computed style; no design font; link count; CSS bytes; scripts and chunks per route (E1-early, E1-mid, S4a final); **`app/layout-*.js` and `app/error-*.js` bytes equal to base** (P4-E1-LAYOUT), any change reported to the owner; redirect status and `Location` for `/advanced-search`, past-end and canonical-slug redirects |
| E2 | Tests | Section 4 focused list; NL suites; typecheck; lint gate; one full DB-free run |
| E3 | Captures | Section 6 on the design builds: 0 hydration errors, 0 sideways page scroll, anchors present, at most one CA trail, no open suggestions listbox, every frame's expected state asserted (P5-I-11), page form selected inside `main#main` only (P5-I-12) |
| E4 | **No file under `src/search/` changed** (section 4) | The section 3 item 6 diff guard empty at S1a, S2 close, S5 and the PR head; NL suites pass; the NL answer subtree of each design equals Classic's on every NL instance, live and in parity (P5-I-1) |
| E5 | **Grid Solver gate unchanged** | P5-I-5: anonymous and beta-cookie status and `Location` equal to base on cand and each design build; a qualifying session gets the design body; the below-audience case declared; the design nav shows no Grid Solver entry while the stored audience is not `'public'` (3.7) |
| E6 | Not-recorded and zero cells | Parity and live by (table, row, column) (P3-F2); `brownlow` cells Classic text (P5-I-9); Classic row order (P2PR-02); per-row identity links (P3-F3); design glyph wording (P2PR-01) |
| E7 | Live-path proof 5.6 items 1-5 per design | Item 1 route tables; item 2 `site-design-check --expect <design>` plus `data-ds-page` on every P5 instance (absent on Classic; `/grid-solver` with a qualifying session only); item 3 anonymous captures; item 4 `/afldb-design-check-404`; item 5 `<title>`, canonical, robots, `h1` (none on the qualifying-matches empty state) and JSON-LD equal to Classic, plus every redirect. Loopback and again on the DEV cluster |
| E8 | 5.4 items 1-5 and 5.5 with SD | P5-I-10 witnesses and dynamic-route checks; the cold slug (and cold match id if ruled in); the after-window repeat on the 3,600 s routes; preview 8/8 and sign-out. Starts with the census guard (section 9). Where: owner decision 2 |
| E9 | Layout fit and shell geometry | Wide tables in a focusable named scroll region at 390 and 834 with `position: relative`; FR desktop tables fit at 1440; notes in a `figcaption` outside the region; `::placeholder` fit for every configured search placeholder string, not only the one displayed; **shell geometry** per design frame: header, nav and wordmark boxes equal to the same design's P4 frame of `/` at each viewport, no overlap (R10-388-01) |
| E10 | Closure, PR, review, merge, DEV deploy, cleanup, owner eyeball | Closure flag report; end-gate review of the full diff; merge verified (section 9); deploy; telemetry cleanup with asserted counts; workspaces deleted; contact sheets. P5 exits only on the owner's acceptance and the confirmed deactivation of admin 21 if it was used |

`p5/README.md` keeps a "State in this run" column for E1-E10. Phase state is "implemented; exit criteria PENDING" until E10.

## 9. DEV deploy route, merge verification and admin 21

1. Fresh **verified DEV backup no older than 12 h** in a disposable workspace `/mnt/ssd/afldb-i388-p5-dev-<UTC>`
   (`BACKUP-VERIFIED`; merged checkout and a 0600 `.env` copy).
2. `deploy/sync-dev.ps1` `-Phase assess`, then `execute`, with `-ExpectedRevision <merged main>`, `-ExpectedBranch
   dev-v2-main`, `-RemoteRef dev-v2-main`, the approval window, `-BackupDir <that backup>`, `-SiteDesignPlayer
   alan-ruthven-174`. Output never redirected or piped (ISSUE-390); a hung `git fetch --prune` has only its ssh child killed.
3. Expect `STATUS PASS` and `SITE DESIGN CHECK PASS classic`; then `site-design-check --expect classic` on the four
   workers, E7 on the cluster, the admin 21 stop and E8 if chosen, workspace deletion recorded.

**Merge verification (both PRs).** A merge counts only when `git ls-remote origin refs/heads/main` returns the expected merge
commit and the API reports the PR merged with that SHA; a browser merge that does not show there has not happened (the P4
records PR; no 7i row). **Merge route (owner decision 1 and 3, R11-388-01):** exactly one GitHub API merge call per PR,
guarded by the head SHA, only after every gate passes; then the same check (verification reads may be repeated). Any
second merge attempt by any route, a retry after a 5xx included, is the fallback and is **NOT authorised**: stop and ask.

**Admin 21** (P3 section 9, binding). Stop and ask via the main session; the owner reactivates id 21 in `/admin/admins`.
The run then starts with a **read-only census guard**: enabled, 0 active sessions, role recorded against the stored
`grid_solver.audience`. **If the census reads disabled, stop at once with nothing written** and report; the run never assumes
a reactivation was saved (P4-E8: the first guard read it disabled; P4-A21: a first check read it still enabled). Then reset
on id 21 with `tools/admin/create-admin.ts`, sign-ins, checks, revoke every session, census (0 active, 0 not revoked),
shred the secrets and prove them absent. The owner deactivates afterwards; never by SQL, never scripted under the owner's
account, never a new admin. Abort path: revoke, census, ask the owner to deactivate. The after-window repeat keeps the
account enabled over an hour; the request says so.

## 10. Lessons, kit and search telemetry (binding from S1)

### 10.1 Lessons turned into controls

| Lesson (7i) | Control in P5 |
|---|---|
| P4-F-CONN (connection slots exhausted) | Section 7 host concurrency: serial builds, at most three servers, slot check before each start |
| P4-S4a-1 capture-spec defects | Route-level 404s skip the stored-theme check; P5-I-12 selectors (page form under `main#main [data-ds-page]`, header `[data-ds-search]` asserted outside `main`); every frame asserts its expected state first; tables without round or link cells are declared per route in the parity table |
| R10-388-01 (a rule reused a shell class) | Static test: P5 selectors page-scoped or P5-only classes (section 4); E9 shell-geometry check in the captures |
| P4-E1-LAYOUT (+131 B layout chunk) | E1 compares `app/layout-*.js` and `app/error-*.js` bytes; any Classic JS byte change goes to the owner |
| P4-E1-mid-F-001, 3.6 (8) | Does not extend to P5 routes; E1-mid on the first landed design (P5-I-7) |
| E1-early F-001 (streaming flake) | Declared INFO class (section 3); equal on one of two runs, content identical |
| S4a-F-004, R10-388-02 (404 error shell) | Body and SEO readers expect the error shell on route-level 404s on every build; not re-raised |
| V-SD-02 (accepted) | SD tables at 390 keep no pinned first column; not re-raised |
| P4-E8, P4-A21 (reactivation not saved) | Census guard first; stop if disabled (section 9) |
| P4 records PR merge not registered | Merge verification by `git ls-remote` and the API; one guarded API merge call; no fallback (section 9, R11-388-01) |
| P2-F7, S4a-F-003 (header search rows) | Suggestions dismissed on every `/search` frame; header search submitted only in the declared journey, tagged |

Also binding from P2-P4: descendant space after the wrapper (P2-F5); `position: relative` on scroll regions (P2-F6);
`figcaption` notes (P2-F10); FR fit at 1440 (P2-F11); `n/r` captions (P2PR-01); copy before sorting (P2PR-02); keyed
statistic filters (P3-F2); identity links (P3-F3); anchors keep Classic ids (R7-388-10). Kit copied from `p4/tools/` with its
fixes (shred, fresh-workspace check, loopback guard, `--delete 0`, React separator stripping, union style compare); tag
`afldb-issue388-p5` everywhere; workspaces `/mnt/ssd/afldb-i388-p5-<label>-<UTC>`; servers stopped and workspaces deleted at
the end, recorded.

### 10.2 Search telemetry: tagging, counting and deletion

- **Where rows come from:** only `answerNlQuestion` writes `nl_search_log` (one row per `/search?q=` render of 2+ characters,
  any outcome, not `scope=aflw`, not rate-limited). `/search/qualifying-matches`, autocomplete and every other P5 route
  write none. The feedback form would write `nl_search_feedback`: no pass ever submits it.
- **Every database touched:** `afldb_dev` only (loopback servers read the workspace `.env` copy, the DEV cluster its own).
  The kit records each server's `current_database()` once (read-only) and refuses any other name.
- **Tagging:** servers start with `AFLDB_NL_RUN_TAG=accept`; every kit request (browser contexts by `extraHTTPHeaders`, HTTP
  readers by header) carries `x-afldb-run-tag: afldb-issue388-p5`. On the DEV cluster no logging `/search` request is made
  unless the read-only check shows DEV accepts the tag; otherwise E7/E8 on DEV use only non-logging `/search` instances
  (no `q`, `q=a`, `scope=aflw`).
- **Sizing (expectation, recorded at S3):** each logging instance (about 12) is loaded per full pass by HTML compare (2
  builds x 2 runs), body and SEO readers (5 builds), overflow (4 builds x 3 viewports), Classic checks (2 builds x 3
  viewports) and captures (3 designs x 4-6 frames): about 40 loads per instance, about 500 rows per pass, plus about 30 per
  kept rate-limited capture. With P4's three S4a passes, **expect about 1,500-2,000 tagged rows** (P1b: 358; P4: 4).
- **Ledger:** the kit appends every logging request it sends; the orchestrator reconciles ledger and DB counts after each
  pass (rows are written after the response, so the count waits for idle servers). A DB count above the ledger is stopped
  and investigated before any further pass.
- **Untagged census:** after each pass, a read-only count of `run_tag IS NULL` rows within the pass window. Our runs must
  add none; any found is reported to the owner and never deleted (untagged writes are outside the authorisation).
- **Deletion (S6, after E8):** one transaction on `afldb_dev`: assert `current_database()`; count tagged rows and refuse
  unless equal to the expected number; assert 0 `nl_search_feedback` rows joined by `client_ref`, 0 `nl_search_review` rows
  and 0 `app_health_events.related_search_id` references to tagged rows (a reference would make the delete touch untagged
  rows; the transaction aborts and the owner decides); delete; refuse unless the deleted count equals the expected number;
  before and after counts recorded. `p5/tools/search-log-cleanup.cjs` refuses any tag but `afldb-issue388-p5`.

## 11. Parity table (S1b writes it before S2; binding for S2)

S1b writes the table into `documentation/plans/PLAN-issue388-p5-parity.md` (created with `new-file`), per route: tables,
row keys, `stat`/`brownlow`/text columns, Classic default order and sort keys, sections and anchors, states, and the
per-Classic-component reuse decision (decided once for all three designs).

## 12. Records

- **Issue plan:** state line, revision rows, section 4 P5 row, a new 7j (launch-review dispositions and P5 findings), the
  resume point.
- **Trackers:** `issues.md` ISSUE-388 entry and the Open Issues table; `IssuesIndex.md`; `CHANGELOG.md` `Unreleased` (the
  nine routes have design presentations; none is selectable as live).
- **Evidence:** `issues/open/AFLDB-ISSUE-388-evidence/p5/README.md` (criterion table, builds, telemetry ledger and counts,
  `SHA256SUMS`); no staff HTML and no `@` address (searched before each commit); `EYEBALL-<date>.md` with contact sheets.
- **Documentation:** `doc-index` and `doc-check` after each review artefact. **Returns:**
  `.phaneslight/returns/issue388-p5-<date>/`, verbatim, one file per return, persisted before the next dispatch.

## 13. Authorisation for this run (owner decisions at launch; GIVEN 12 Dec 2026)

**The owner's words (12 Dec 2026, verbatim; R9-388-07):**

> 1. Command approval
> I approve the commands listed in Section 13 of the P5 execution plan, subject to the existing safeguards and scope restrictions.
> This includes the read-only DEV run-tag configuration check.
> The GitHub API merge fallback requires separate explicit approval before use.
>
> 2. Admin 21 — Option A
> I approve the use of Admin 21 on both loopback and DEV for E8 and the authenticated Grid Solver design captures.
> Use existing approved authentication mechanisms. Never expose credentials, session cookies or authentication tokens in logs, screenshots or committed evidence.
> Do not change account permissions, access settings or authentication behaviour.
>
> 3. End gate
> I authorise execution through implementation, validation, push, PR creation, review, merge and DEV deployment, provided all applicable gates pass.
> Production is explicitly excluded.

Reading (main session, upheld by the launch review R11-388-01): one head-SHA-guarded API merge call per PR, verified;
the fallback (any second attempt) is not authorised. Admin 21 option (a): S4b runs and E8 runs again on DEV; the run
stops for the owner's reactivation before each; role, permissions and audience unchanged. The run ends after the merged,
verified records PR and stops for the contact sheets and the deactivation; P6 not begun; ISSUE-388 stays open.

**Owner update, 12 Dec 2026 (relayed by the main session):** "i've renabled admin 21 now as i'm busy for the day and maybe be
free when you need it". Reading: S4b and DEV E8 do not stop for reactivation; each starts with the read-only census guard
(enabled, `super_admin`, `must_change_password` false, 0 active sessions, R11-388-02). A disabled reading or any failed
precondition stops the run with nothing written (the message is not proof the change saved, P4-A21). Nothing else changes:
role, permissions and audience untouched; secrets shredded and proven absent; every session revoked after each E8; the
owner still deactivates afterwards and P5 exit waits for that. Census results: issue plan 7j.

Decision 1, **"Approve as listed"**, covers exactly these commands:

- **Workstation:** `npm run preflight -- --mode implementation --issue 388`; the section 4 `npx vitest run` lists and one
  full DB-free `npx vitest run`; `npm run typecheck`; `npm run lint:gate`; Git (`status`, `diff`, the section 3 guard
  `diff --name-only`, `add`, `commit`, `push`, `fetch`, `ls-remote`); PR, review and merge through the GitHub API with the
  stored credential (no `gh`; token never printed); `node .phaneslight/scripts/cli.js new-file`, `doc-index`, `doc-check`;
  parallel workers on disjoint files.
- **DEV host** (`ssh -o BatchMode=yes -i ~/.ssh/afldb_dev arm@10.0.40.100`): disposable workspaces
  `/mnt/ssd/afldb-i388-p5-<label>-<UTC>`; commits shipped as a git bundle; `npm ci --include=dev`; a 0600 copy of
  `/home/arm/projects/afldb/.env`; `npm run build` one at a time; loopback servers on 3890-3899 (at most three, within the
  15.6 slot budget); Playwright
  inside the workspaces; deletion of every P5 workspace at the end.
- **Read-only `afldb_dev`:** instance lookups; `max_connections` and `pg_stat_activity` count; the stored
  `grid_solver.audience`; the admin 21 census (enabled, role, session counts); tagged and windowed untagged
  `nl_search_log` counts; the reference counts of section 10.2.
- **Read-only DEV checks:** whether the DEV service accepts the run tag, printing a count only, never file content (e.g.
  `grep -c '^AFLDB_NL_RUN_TAG=accept$' /home/arm/projects/afldb/.env`; the orchestrator names the exact unit or file read).
- **Writes:** tagged `afldb-issue388-p5` search rows from the runs, deleted at the end in the section 10.2 transaction; the
  admin 21 reset, sign-ins and revocation under decision 2; the DEV deploy under decision 3.
- **Excluded:** production; untagged DB writes; changing any stored setting (`grid_solver.audience` included); creating an
  admin; `lxc`, `wsl`; ports 3100 and 8090 outside the gated deploy.

Decision 2, **admin 21 for E8**: (a) loopback (S4b) and DEV; (b) DEV-only; (c) no E8 in P5. It also decides where the
`/grid-solver` design bodies are captured (P5-I-5).

Decision 3, **end gate**: "through merge and DEV deploy" (section 7 S6 order, merge verified per section 9, records PR
merged and verified, stop for the contact sheets) or "stop before push".

The orchestrator quotes the owner's words here at launch, as P4 section 13 did (R9-388-07).

## 14. Risks

- **NL rate limit and suggestions** make `/search` captures order- and time-dependent (P5-I-11, P5-I-12). Pacing, state
  assertions and listbox dismissal are spec code, tested on base before any design run.
- **Telemetry volume** (10.2): an order of magnitude above any earlier phase; a missing header creates an untagged row we may
  not delete. Every reader sends the tag; the ledger and the untagged census catch a leak after one pass.
- **Grid Solver access** depends on admin 21's role and the owner's decision 2; without both, its bodies stay
  `VISUAL: UNVERIFIED`.
- **Reused client components** (P5-I-7) may repartition Classic chunks on P5 routes; E1-mid catches it before S4a.
- **`/players/compare` branch shape** (P5-I-4) changes the invariant test; the review rules before S1a.
- **Heavy pages:** `/matches/[id]` squads and compare head-to-head (up to 500 rows) at 390; FR fit at 1440.
- **Context:** the orchestrator hands off at a safe checkpoint near its ceiling, resume point in issue plan 7j.

## 15. Launch review amendments (S0, 12 Dec 2026; binding)

**Split out to `documentation/plans/PLAN-issue388-p5-amendments.md`** (subsections 15.1-15.11 kept there under the same
numbers; binding over any earlier section of this plan it contradicts). Review PASS-WITH-MED (R11-388-01..20) and re-review
PASS-WITH-MED (R11-388-21..28), both folded in; no owner decision needed.
