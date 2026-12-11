<!-- DOC | Plan review at launch of AFLDB-ISSUE-388 phase P3 execution plan: interpretations P3-I-1 to P3-I-9 and P3 readiness -->
<!-- DOC-DATE: 2026-12-11 -->
# REVIEW p3: AFLDB-ISSUE-388 site designs, phase P3 launch (afldb-reviewer, 11 Dec 2026)

Scope: (a) the execution plan `documentation/plans/PLAN-issue388-p3-execution.md` (115 lines, DRAFT, read in full, HEAD
`8ef7c1af`) and its launch brief, against the contract `issues/open/AFLDB-ISSUE-388.md` (section 4 row P3, sections
3.4-3.10, 5.1-5.8, 7g), the P2 execution plan (rulings I-1 to I-16 and section 12) and the three owner decisions of
11 Dec 2026; (b) whether P3 can be built and proven as planned, against the code on disk. The design, D-388-1 to
D-388-9, 6a and the launch decisions were not reopened. Read-only: no command run, no agent spawned, no code and no
plan edited. This file is the only file written. "Plan `:N`" is the P3 execution plan; "issue `:N`" is the contract.

## 1. Verdict

**PASS-WITH-MED.** 0 CRIT, 0 HIGH, 16 MED, 4 LOW, 2 INFO. P3 may start once the MED items are folded into the plan.

When each binds:

- **Before S1** (worker A and everything built on S1): R7-388-01, -02, -03, -04, -06, -07, -08, -09, -10, -12, -13, and
  the instance lookup of R7-388-14.
- **Before S2** (workers B, C, D would otherwise each settle them differently): R7-388-11, the states of R7-388-14,
  R7-388-19, R7-388-20.
- **Before S3 writes the host kit, and before the first host command:** R7-388-05, R7-388-15.
- **Before S6:** R7-388-16 (the criterion table itself is amended now; its states are filled in as the run goes).

Rulings on the nine points: P3-I-1 accept with amendment (R7-388-05); P3-I-2 accept (R7-388-18); P3-I-3 accept with
amendment (R7-388-06); P3-I-4 accept with amendment (R7-388-07); P3-I-5 accept with amendment (R7-388-08); P3-I-6
accept with amendment (R7-388-09); P3-I-7 accept (R7-388-21); P3-I-8 accept with amendment (R7-388-04); P3-I-9 accept
(R7-388-21).

The two items closest to HIGH are R7-388-08 and R7-388-09. Both are club identity: the club page's totals and leaders
are whole-lineage figures while its heading and season table are one era's. A design that drops Classic's sentences or
files lineage-wide figures under an era prints another identity's record as this one's. They are MED only because the
dispositions make the rule explicit before any worker starts.

## 2. Findings

| ID | Grade | Evidence | Statement | Recommended disposition |
|---|---|---|---|---|
| R7-388-01 | MED | Plan `:60`, `:88`; `tests/coaches.test.ts:120-127`, `:137-163`; `src/app/coaches/page.tsx:22-25`; `src/lib/site-design.ts:131-134`; `node_modules/next/dist/server/request/draft-mode.js:20-26`; `tests/seo.test.ts:345`, `:360`; `tests/coach-profile-route.test.ts:56-58`, `:188`; `tests/settle-season-revalidation.test.ts:1020-1024` | The R6-388-01 trap again. `tests/coaches.test.ts` renders the `/coaches` page export three times and mocks neither `@/lib/site-design` nor `next/headers`. After the I-1 branch the page calls `getEffectiveSiteDesign()`, whose `draftMode()` throws outside a request scope. Three cases go red. The plan's focused list never runs that suite. | S1 adds `vi.mock('@/lib/site-design', () => ({ getEffectiveSiteDesign: async () => 'classic' as const }))` to `tests/coaches.test.ts`. Focused runs at S1, S2 and S5 are the P2 list plus `tests/coaches.test.ts tests/settle-season-revalidation.test.ts tests/club-comparison-view.test.ts`. One full DB-free `npx vitest run` before records (E2). Detail 3.1 lists the other suites that import a P3 page. |
| R7-388-02 | MED | Plan `:54`; `tests/site-design.test.ts:1608-1616`, `:1636-1653`, `:1670-1673`; `src/app/clubs/compare/page.tsx:41-43`; `src/app/coaches/compare/page.tsx:39-40`; `src/app/seasons/page.tsx:52`; `src/app/venues/[slug]/page.tsx:85` | The retained page-branch test cannot hold the ten P3 pages as written. Both compare pages have no two-space `return (` (they return an element directly), so `classicReturn` is -1 and the case fails; `/clubs/compare` has two Classic returns. The guard pattern omits plain `redirect(`, so a branch placed before `/seasons`' legacy redirect passes. No insertion point is pinned for any page. | Detail 3.2: generalised patterns, the no-guard and no-`searchParams` lists, a pinned insertion point per page, and the one-time `git diff 8ef7c1af` with zero deleted lines. |
| R7-388-03 | MED | Plan `:60`, `:105`; `src/db/queries/seasons.ts:128-130`; `src/db/queries/clubs.ts:314-318`; `src/lib/format.ts:214-217`; `src/components/site-design/primitives/table-model.ts:39-43`; `tests/site-design-parity.test.ts:30-33`, `:57-60`, `:81-95`; `src/app/venues/[slug]/page.tsx:43-53`, `:122`; `src/app/coaches/page.tsx:41-42` | Parity has no definition for any P3 route (R6-388-03 carried). Three concrete traps. (1) Ladder and club-season percentage is `string or null` and Classic prints `Number(value).toFixed(1)`; a `stat` column takes a number, so a worker converts first, and `Number(null)` is 0: a missing percentage prints `0`. (2) The harness's `@/db/client` mock answers every query with the home overview row; the venue page's inline `getVenue` would read it as the venue and redirect. Its `matches`, `awards` and `coaches` mocks lack every export the P3 pages call. (3) The harness sorts both sides by identity, so row order is never compared, which is how P2PR-02 reached PR review. | Detail 3.3. S1 writes the per-route table (tables, row keys, statistic columns, text and Brownlow columns, Classic default order, sections) into the plan before S2, adds a row-order assertion, and makes the shared mocks route-aware. |
| R7-388-04 | MED | Plan `:47`; `src/app/seasons/[year]/page.tsx:255-266`, `:288-291`, `:761`, `:799`; `src/components/ClubHonours.tsx:69`; `src/components/ClubComparisonView.tsx:133-139` | P3-I-8 names `formatBrownlow`. No P3 page or component calls it. Season votes print through `formatNumber`, round votes print raw, club medallists through `formatNumber`, and the season page has an empty block with two alternative sentences plus "Winner" and "Ineligible" marks. | **P3-I-8 accepted with amendment:** each Brownlow figure renders the exact Classic text through the formatter Classic uses for that figure, as a `brownlow` column (never `StatValue`, never `data-not-recorded`). The empty block ("No votes recorded for <year>", "The medal was first awarded in 1924." or "The season count for this year is not in AFLDB."), "Winner", "Ineligible" and the in-progress notice keep Classic's words. Parity compares these texts per fixture, including a pre-1924 season. |
| R7-388-05 | MED | Plan `:40`, `:107`; `deploy/release.mjs:942-974`, `:1000-1006`; `p2/tools/isr-proof.cjs:42-46`, `:119-130`, `:177-200`, `:237`, `:249-260`; `src/app/clubs/[slug]/page.tsx:58`; `src/app/seasons/[year]/page.tsx:46` | **P3-I-1 accepted with amendment.** Its premise is wrong for one tool: `site-design-check` reads only frame markers and cache headers, never the page body, so it does not become a "page-body check". `isr-proof.cjs` knows two page ids (`home`, `player-profile`); on `/seasons/1964` it would pass a preview answer that carries no design body. `/clubs/fitzroy` is only in item 2, not item 3. The "after the window" repeat for `/clubs/fitzroy` is 86,400 s. | Detail 3.4. |
| R7-388-06 | MED | Plan `:42`, `:69`; `src/app/coaches/[slug]/page.tsx:41-53`, `:125-147`; `src/components/CoachOpponentSelector.tsx:4`, `:35-36`; `src/app/seasons/[year]/page.tsx:54-57`; `src/app/clubs/[slug]/page.tsx:61-64`; `src/app/venues/[slug]/page.tsx:35-38` | **P3-I-3 accepted with amendment.** The page has no `generateStaticParams` (the words are in a comment about what was traded away). It is fully dynamic, so "one cold coach slug" (plan `:69`) names nothing: a dynamic route never has an ISR entry. Every P3 ISR route prerenders all of its parameters, so P3 adds no cold path at all. | Correct the row. The design receives `opponent`, `organizations`, `selection`, `path`, `playingCareerPath` and the description string as props and reuses `CoachOpponentSelector` unchanged (it lives outside `src/components/site-design/`, so the request-read scan still holds). Strike "cold coach slug". 5.4 item 4 stays a cold **player** slug with the P2 `player-profile` witness. Add `/coaches/<slug>?opponent=<club>` to E7 item 5 (robots `noindex` equal to Classic). |
| R7-388-07 | MED | Plan `:43`, `:104`; `src/components/ClubComparisonView.tsx:31-55`; `src/components/CoachComparisonView.tsx:25-38`; `src/app/clubs/compare/page.tsx:6`, `:41-43`; `src/app/coaches/compare/page.tsx:36-41`; `src/app/clubs/compare/state.ts:167-170`, `:335-339`; `p2/tools/seo-compare.cjs:98` | **P3-I-4 accepted with amendment.** Three facts differ from the row: both views are Server Components (no `'use client'`); each renders its own `page-header` with the `h1`; only `/clubs/compare` has a busy state, in `./busy`. A design "section heading" around the view is a second `h1` or a duplicate title. | Detail 3.5. |
| R7-388-08 | MED | Plan `:44`, `:103`; `src/app/clubs/[slug]/page.tsx:114`, `:121-133`, `:151-155`, `:606-657`; `src/db/queries/clubs.ts:188-197`, `:215-233`, `:255-279`; `src/lib/club-lineage.ts:128-182` | **P3-I-5 accepted with amendment.** The page already loads the lineage and the merger relations by SQL and says, in three notices, what a rename and a merger mean for the figures below. The plan builds the design's lineage from a second source (helper plus cached clubs) and does not mention the notices. On `/clubs/footscray` the totals strip is the whole Western Bulldogs record; without Classic's sentence and its "whole club record" heading a design prints 100-plus seasons under the heading "Footscray". | Detail 3.6. |
| R7-388-09 | MED | Plan `:45`; `src/app/clubs/[slug]/page.tsx:129`; `src/db/queries/clubs.ts:255-258`, `:322-324`, `:335-355`, `:366-385` | **P3-I-6 accepted with amendment.** "Each era listing its seasons and records from data the page already loads" is only half possible. Season rows carry the identity they were played under, so seasons group by era. Leaders, goalkickers, players, match and crowd records and coach records are sums over the whole organisation with no identity on the row. Filed under an era they would show, for example, a 364-game total under "Footscray" that includes Western Bulldogs games. | Detail 3.6, rules 5 to 7. |
| R7-388-10 | MED | `src/app/seasons/[year]/page.tsx:662-666`; `src/db/queries/search.ts:300`; `src/search/constants.ts:51`; `src/app/seasons/page.tsx:71`, `:87`; `src/app/venues/page.tsx:42`, `:58`; `src/components/ClubComparisonMatchHistory.tsx:132` | In-page anchors are a contract with other routes and no criterion covers them. Search links to `/seasons/<year>#round-<n>`; the season page provides that id on each round block. The index filters submit to `#seasons` and `#venues`. A design body without those ids sends every such link to the top of the page, with no error. | Each design keeps the ids: `round-<n>` (and the finals ids Classic derives from the round name) on the season page, `seasons`, `venues` and `coaches` on the index tables. Parity asserts the set of `id` values Classic renders for anchors is present in each design. The capture spec loads `/seasons/1964#round-5` per design and asserts the target is in view. |
| R7-388-11 | MED | `src/styles/designs/club-archive.css:873-877`; `src/app/seasons/page.tsx:1-20`; `src/app/clubs/page.tsx:1-7`; `src/app/venues/page.tsx:1-12`; `src/app/coaches/page.tsx:1-10`; `reference/SPEC.md:79` | Club Archive hides its shell trail whenever the frame holds `[data-ds-page]`, on the P2 assumption that the page renders `Breadcrumbs`. Six P3 routes (the four indexes and both compare pages) have no `Breadcrumbs` in Classic. They would show no trail in Club Archive, against the written specification ("breadcrumbs on every page"). Adding `Breadcrumbs` there would emit JSON-LD Classic does not, failing 5.6 item 5. | Worker D keeps the shell trail on those six: the page root carries `data-ds-shell-trail` and the hide rule excludes it (`:has([data-ds-page]:not([data-ds-shell-trail]))`). P2 frames are unchanged. No `Breadcrumbs` is added where Classic has none. The capture spec asserts exactly one visible trail on every Club Archive P3 frame. |
| R7-388-12 | MED | Plan `:54-60`, `:88-90`; `src/components/site-design/pages/PlayerProfileDesign.tsx:9-15`; P2 plan `:240-247`, `:381-382`; `src/lib/site-design-coverage.ts:16-19` | Step order and shared files (R6-388-11 carried). The ten route dispatchers under `src/components/site-design/pages/` are not in the file list and are shared by the three S2 workers. S1 adds the manifest rows while every body is a stub, against P2 12.1. E1-early is not in the step table. S1 for ten routes is more than P2 gave two workers. | Detail 3.7. |
| R7-388-13 | MED | Plan `:31-32`, `:58`; `tests/site-design.test.ts:854`, `:1060-1068`; issue `:336-337`; P2 plan `:75-76` | The P2-F3 stylesheet split is left open with no owner, no timing and no acceptance. It changes shared files (the shells' imports, the scope tests' file list, the shell-import test) and may change the number of stylesheet links in Classic HTML, which E1 compares. Decided after S2 starts, three workers have each appended to a file that is then split. | Decide in S1, before S2 is dispatched, and record it in the plan. If split: files are imported only from the same shell module in a fixed order; the scope, specificity and token tests iterate every file of a design; no rule depends on file order; E1-early records the link count and CSS bytes of `/` against base (a changed count is declared under 3.6 item 1, not a FAIL). If not split: declared again as LOW. Recommended: do not split in P3 unless S1 shows a file passing about 4,000 lines. |
| R7-388-14 | MED | Plan `:63-70`, `:74-81`, `:108`; issue `:541-544`, `:585-586`; `src/app/clubs/[slug]/page.tsx:114-119`; `p2/instances.json:61-66`, `:81-86`, `:121-126`; `src/app/venues/[slug]/page.tsx:170-175`; `src/app/coaches/[slug]/page.tsx:132`, `:231-233` | The visual declaration is incomplete. Instances are deferred to S4 where 5.3 says "recorded at phase start" (R6-388-14 carried). No instance exercises the historical-identity club page, the only page where the season table is one era and the totals are the whole club. Venue and coach pages show statistics but have no nullable instance. Captures with consent declined depart from 5.6 item 3's wording without a record. E9 has no measurable definition. | Detail 3.8. |
| R7-388-15 | MED | Plan `:92`, `:94`, `:115`; brief `:20-25`; `p2/tools/run.sh:16-17`; `p2/tools/serve.sh:6`; P2 plan `:171-180`, `:343-353` | The plan still says S4b "needs an owner decision", that deleting tagged rows "needs an owner approval" and that the DEV deploy is the owner's window. The owner decided all three at launch. The plan has no authorisation section, so the first host command has nothing to point to. E8 runs twice (loopback, then the DEV cluster after the deploy) and the plan does not say how admin 21 is handled between them. The copied kit writes the tag `afldb-issue388-p2`; the approved cleanup deletes `afldb-issue388-p3`. | Detail 3.9. |
| R7-388-16 | MED | Plan `:98-109`; issue `:449`, `:577-592`; P2 plan `:355-368` | The criterion table has no state column (fourth occurrence). E4 has no check. E6 names "season and club" only. E1 does not name E1-early or the ten Classic instances. The exit conditions the owner set (contact-sheet acceptance, admin 21 deactivation, tagged-row cleanup) are in no criterion. | Detail 3.10. |
| R7-388-17 | LOW | Plan `:28-30`; `src/lib/site-content.ts:735-741`; `src/components/site-design/footer-lines.tsx:15-25` | The footer sentence is the default of an admin-editable setting and `FooterLines` prints the stored lines as they are. A design-shell override would have to match admin-authored text, and would silently stop working when the footer is edited. | Not in P3. Carried as LOW. If the owner wants it closed, the smallest change is a glyph-neutral default sentence, which alters Classic text and is the owner's decision. |
| R7-388-18 | LOW | Plan `:41`; `src/app/seasons/[year]/page.tsx:818-824`; `src/app/clubs/[slug]/page.tsx:688` | **P3-I-2 accepted.** Reader reordering is dropped in the designs and declared. | Each design uses Classic's default section order (season page: Matches first, then the rest in array order) or declares the difference. |
| R7-388-19 | LOW | Plan `:57`; `src/components/site-design/primitives/RoundLabel.tsx:12-19`; `src/app/seasons/[year]/page.tsx:131`; `src/app/venues/[slug]/page.tsx:94`, `:238` | "`RoundLabel` (rounds on season pages where Classic uses it)": Classic uses it on no P3 route. Season rounds are `formatRound(type, number)` and venue rows `formatRoundShort`; neither row has a raw round label (R6-388-08). | Strike the phrase. P3 rounds keep Classic's formatter. |
| R7-388-20 | LOW | Brief `:33-43`; issue `:869-878` | The P2 lessons are in the brief, not in the plan the workers are briefed from. P2-F5 is covered by its static test. P2-F6, P2-F10, P2PR-01 and P2PR-02 have no check before S4a. | Add them to plan section 2 as S2 rules. S1 adds a static test that every design scroll region and card rule sets `position: relative` (if none exists), and a parity assertion that no design render contains Classic's "shown as “—”" wording or a dash described as not recorded. P2-F7 and P2-F8 apply only if a P3 pass uses `/search` or adds an input placeholder. |
| R7-388-21 | INFO | Plan `:46`, `:48`; `reference/boards/`; `reference/SPEC.md:29`, `:70`, `:79`, `:82` | **P3-I-7 and P3-I-9 accepted.** No board exists for any P3 route (the folder holds home, profile and draft only). The written specification's Club Archive lines are the only reference for the club hub and are cited in the checklist. I-6 and P2-F11 apply as written, with the compare exception of detail 3.5. | None. |
| R7-388-22 | INFO | Plan `:113-115`; `src/lib/site-design-coverage.ts:18-19` | Implied work: issue 7h, the section 4 P3 row, the 5.6 item 3 wording (R7-388-14), `issues.md`, `IssuesIndex.md`, `CHANGELOG.md`, the manifest's header comment, `p3/README.md` with the declared omissions, `doc-index` after this artefact (authorised for this run). | Records. |

## 3. Detail

### 3.1 R7-388-01: suites that import a P3 page

| Suite | What it does | After the I-1 branch |
|---|---|---|
| `tests/coaches.test.ts:137-163` | Renders `/coaches` three times; mocks `@/db/client` and `listCoaches` only | **Red** without a resolver mock |
| `tests/coach-profile-route.test.ts:188`, `:240` | Renders `/coaches/[slug]` | Resolver already mocked (`:56-58`); stays in the focused list |
| `tests/seo.test.ts:345`, `:360` | Calls the coach and season pages with refused parameters | `notFound()` throws before the branch; the new imports load under its `sql` mock; stays in the focused list |
| `tests/settle-season-revalidation.test.ts:1020-1024` | Reads the season page source for `export const revalidate = 3600;` and `generateStaticParams` | Unchanged if I-1 holds; in the focused list as a guard |
| `tests/integration/club-comparison-route.test.ts:30`, `coach-comparison-route.test.ts:19` | Import `generateMetadata` from the compare pages | Import only; need a `_test` database, so not run here. Declared not run |

### 3.2 R7-388-02: the page-branch test and insertion points

- Add a `P3_PAGES` list (the ten files) to the retained test, or generalise the P2 block; do not copy it.
- `classicReturn`: last match of a two-space `return` followed by `(` **or** `<`.
- Guard alternation gains plain `redirect`. No-guard pages: `/clubs`, `/venues`, `/coaches`, both compare pages.
- No `searchParams` anywhere in: `/seasons/[year]`, `/clubs`, `/clubs/[slug]`, `/venues/[slug]`, `/coaches`. Four of
  these are ISR or static; a read there changes the route table.
- One-time evidence: `git diff 8ef7c1af -- <ten files>` under `p3/results/`, zero deleted lines, imports plus one
  contiguous block.

Insertion points (line numbers at `8ef7c1af`):

| Page | After line | Note |
|---|---|---|
| `/seasons` | `:72` | Past the legacy `redirect(` at `:52`; passes the page's `filters` element, as `/draft/[year]` does |
| `/seasons/[year]` | `:147` | Before the Classic `sections` are built; `rounds`, both round maps, `prev`, `next`, `risingStarWinner` are passed |
| `/clubs` | `:21` | `settings.pageIntros.clubs` is passed |
| `/clubs/[slug]` | `:155` | `isContinuing`, `showsCurrentLeadership`, `winRate`, `otherEras`, `hasLineage`, `clubRecordName` are passed |
| `/clubs/compare` | `:41` | Before the busy return; the design handles both states (detail 3.5) |
| `/venues` | `:43` | Passes `filters` |
| `/venues/[slug]` | `:132` | `PREVIEW_MATCHES` and `matchesPath` are passed; `OverviewMatchRow` stays private |
| `/coaches` | `:23` | |
| `/coaches/[slug]` | `:147` | The result of the private `coachDescription` is passed, not the function |
| `/coaches/compare` | `:39` | |

JSON-LD: `clubSchema` (`clubs/[slug]/page.tsx:570-579`) and `coachSchema` (`coaches/[slug]/page.tsx:156-166`) are
built inside the Classic JSX, which may not be edited. The design branch builds the same object from the same inputs
and passes it; the S1 stub contract (one `h1`, JSON-LD equal and in order) is the unit guard and E7 item 5 the live one.

### 3.3 R7-388-03: parity for the P3 routes

Written into the plan by S1 before S2, one row per table on each route:

1. **Table id, row key, columns.** For example season ladder: `data-ds-table="ladder"`, row key `clubId`, statistic
   columns `ladderRank`, `pointsFor`, `pointsAgainst`, `premiershipPoints`, percentage. Club seasons: row key `season`.
   Venue matches: row key match id, statistic `attendance`. Coach career: per `CoachCareerBody`'s tables.
2. **Statistics that are not whole numbers or not numbers** (percentage, win percentage, averages): the cell prints
   Classic's own formatter output and carries `data-not-recorded` only when the **source value** is `null`. The null test
   comes before any conversion. `Number(x)` on a nullable value is refused by a parity fixture row whose percentage is
   null and another whose percentage is `'0.0'`. If `DsStatColumn` cannot express this, S1 adds the column kind
   (shared file).
3. **Classic's five absence forms** on these pages, each named: `?? '—'` (ladder rank, club season rank), the
   `not-recorded` span (attendance, a missing club), the `muted` dash (position, category), "Not recorded" (a venue with
   no first match), and a null win rate. Non-statistic absences keep Classic's words (P2 12.1).
4. **Row order.** Each design's `data-ds-row` sequence equals Classic's server-rendered row sequence per table (Classic
   sorts in `SortableTable` by `defaultSort`, for example coaches by name ascending). Copy, then sort.
5. **Sections.** Each fixture fills every conditional section and lists every Classic section heading; a design renders
   the same set or the omission is declared in the README.
6. **Classic components** (`ClubPremierships`, `ClubMatchRecords`, `ClubCrowdRecords`, `ClubPlayers`,
   `ClubPremiershipPlayers`, `ClubHonours`, `ClubLeadership`, `ClubCoachRecords`, `VenueRecords`, `VenueClubRecords`,
   `VenuePlayerLeaders`, `CoachCareerBody`, `CoachOpponentRecordBody`): S1 decides per component, once for all three
   designs, whether it is re-presented through the primitives (hooks, glyph, parity) or reused under a `ds-` wrapper.
   A reused component prints Classic's dash beside the design's `n/r`; that is declared and its cells are excluded from
   the glyph key, never counted as equal by default.
7. **Harness mocks (shared file, S1).** `@/db/client` answers by route (the venue page's inline queries need a venue
   row); `@/db/queries/{matches,awards,coaches,clubs,seasons,rounds,venues,club-leadership}` gain the P3 reads; the
   compare routes mock `@/app/clubs/compare/state` and `@/app/coaches/compare/state`.

### 3.4 R7-388-05: P3-I-1, the ISR witnesses

What stays true: `site-design-check` still proves, per worker, the frame marker and `HIT` or `STALE` on
`/seasons/<year>` and `/clubs/<slug>`. After P3 those two answers are design bodies, so the caching assertion now
covers a converted ISR route. That is the gain. `deploy/release.mjs` is not edited.

What the kit must add (`p3/tools`):

1. `expectedPageId` maps the ten P3 routes to their ids (detail 3.7); `witnessRoutes` holds `/seasons/1964` and
   `/clubs/fitzroy`, so item 3 runs on both and requires the body witness on the preview answer.
2. E7 item 2 gains a body assertion beside `site-design-check`: on each design build an anonymous answer for every P3
   instance contains `data-ds-page="<id>"`, and on the Classic candidate none does.
3. Item 3's after-window repeat is on `/seasons/1964` (3,600 s). `/clubs/fitzroy` (86,400 s) is declared not repeated;
   its on-disk entry is still checked for a witness.
4. Item 4 is unchanged: a cold player slug.

### 3.5 R7-388-07: P3-I-4, the compare pages

1. The design presentation is a root `<div class="ds-page" data-ds-page="club-compare|coach-compare">` around the
   unchanged view. No heading, eyebrow or trail is added. The view's `h1` is the one `h1`.
2. It is a "Classic component reused inside a design" (P2 12.4): styled through tokens and `ds-` wrapper element
   selectors; the Classic class allowlist is S1's.
3. The view's tables sit in Classic `.table-wrap`, which is not a focusable named region. Ruling I-6 cannot be met
   without forking the view. Declared; E5 for these two routes is "no page-level sideways scroll at 390, 834, 1440".
4. `/clubs/compare`: the branch precedes the busy return and the design wraps `ClubCompareBusy` the same way.
5. No hydration risk from URL state: the page resolves state on the server and the controls are GET forms
   (`ClubComparisonView.tsx:31-33`). No double frame once item 1 holds.
6. The comparison runs behind a concurrency gate. Each compare capture asserts the `h1` reads "<A> v <B>" before the
   frame is taken, so a busy answer is never filed as the comparison.
7. Recorded in issue 7h and the README: the two compare bodies are the shared view in design styling. The manifest
   lists them as covered on that basis, and the contact sheets flag them for the owner's eyeball.

### 3.6 R7-388-08 and R7-388-09: lineage and the era hub

1. The page's own `lineage` and `relations` rows are the source for what is said. Every design renders Classic's three
   notices with Classic's words: the "one era of a club that has also played as" sentence with the era caption from
   `eraTotals`, each merger or folded sentence, and the "<club> whole club record" heading above the totals.
2. `LineageStrip` (helper plus `getAllClubsCached()`, the one extra read 3.9 allows) is an addition, not a
   replacement. Unit check: for each fixture its same-organisation steps equal the page's `lineage` ids and its merger
   steps equal the `relations` slugs.
3. Passed as props: `isContinuing`, `hasLineage`, `otherEras`, `clubRecordName`, `eraTotals`, `relations`.
4. "Historical names by club id": every club name in a season, ladder or match row is the row's own name and slug
   (joined by id in the query). E4 compares, per design, each row's club text and link with Classic's on
   `/seasons/1964` (Footscray, South Melbourne, Fitzroy) and on one season from 1999 to 2007 (Kangaroos).
5. Club Archive eras group **season rows by the row's `identitySlug`**, never by year range (Kangaroos 1999-2007 lies
   inside North Melbourne's range).
6. Only seasons, and premierships through their season, go into an era block. Totals, leaders, goalkickers, players,
   match and crowd records, honours and coach records stay in one block headed with `clubRecordName`.
7. An era with no loaded rows (the other identity on a historical page; a merger predecessor) shows name, years and a
   link, and no figure.

### 3.7 R7-388-12: step order and shared files

- **S1 owns:** the ten dispatchers `src/components/site-design/pages/<Route>Design.tsx`, a stub file per design per
  route, `pages/types.ts`, the primitives, the parity harness and fixtures, `tests/site-design.test.ts`,
  `tests/format.test.ts`, `frame.css`, the R7-388-13 decision. Split it as P2 did: S1a (types, dispatchers, stubs,
  branches, invariants) and S1b (parity harness and fixtures), on disjoint files.
- **S2 workers own** only `<design>/pages/*`, their design CSS and `tests/site-design-parity/<design>.ts`. Anything
  else is an escalation.
- **Manifest:** a design's ten routes are added by the orchestrator when that design lands, not in S1.
- **E1-early** after S1: base and candidate Classic builds on the host; route table identical (four P3 routes are ISR
  or static); normalised HTML of the ten Classic P3 instances equal; an added script element stops S2.
- **Hook contract:** page ids `seasons-index`, `season-year`, `clubs-index`, `club-hub`, `club-compare`,
  `venues-index`, `venue`, `coaches-index`, `coach`, `coach-compare`; table ids and column keys per detail 3.3.

### 3.8 R7-388-14: instances and the visual declaration

- **Looked up before S1** by a read-only `afldb_dev` query (`p3/tools/dev-instances.cjs`, output `p3/instances.json`).
  The four club slugs in plan section 3 exist (`p2/instances.json:41`, `:51`, `:111`, `:131`).
- **Add:** `/clubs/footscray` (historical identity: era-scoped seasons, whole-club totals, era caption);
  `/clubs/kangaroos` (interim name); `/clubs/university` (folded, no successor); a season before 1924 (Brownlow empty
  block and nullable ladder cells); an in-progress season if DEV has one; a venue where some matches have no
  attendance; a zero-game coach; `/coaches/<slug>?opponent=<club>` resolved and with an unknown club; each compare
  page unselected, invalid, same subject and compared; `/seasons?from=1990` (the legacy redirect answers the same in
  every build); an index filter with no result.
- **Consent.** 5.6 item 3 says "consent unanswered". Capturing declined is the P2 lesson; record the change in issue
  5.6 and 7h, with one unanswered frame per design at 390 and 1440 for banner placement.
- **E9 (V-3).** Name the element and the limit: at 390 in Club Archive each round disclosure heading's computed
  font size is no larger than the design's section-heading size, and one heading occupies no more than a stated
  fraction of the viewport height. Recorded per heading with a frame.
- **Checklist** for no-reference frames: the 6a-4 criteria; Club Archive club frames also against `SPEC.md:70`, `:79`.

### 3.9 R7-388-15: authorisation, E8 and the tag

1. Add a section quoting the owner's three launch decisions as given to the orchestrator, and map each host step to
   them. The copy of the live `.env` into a workspace, `npm ci` and Playwright on the host are named explicitly; if the
   owner's words do not cover one, it is proposed and its criterion is PENDING. Replace plan `:92`, `:94` and `:115`.
2. E8 runs on the loopback candidate (S4b) and again on the DEV cluster after the deploy. State one sequence: the
   owner reactivates once; the run stops and asks before each use; each use is census guard, reset, sign-ins, checks,
   revoke, census (0 active), shred; between the two uses the account is enabled with no known credential and 0
   sessions; the owner deactivates after the cluster run. The request tells the owner the account stays enabled across
   the PR and deploy. P2 12.6 items 1 to 7 apply to both uses, the abort path included.
3. The kit's tag is `afldb-issue388-p3` everywhere. Acceptance: no `issue388-p2` string remains in `p3/tools` apart
   from path references to P2 evidence. No P3 pass uses `/search`, so the expected tagged-row count is 0; the cleanup
   still records before and after counts on `afldb_dev` in one verified transaction.

### 3.10 R7-388-16: exit criteria

Add a "State in this run" column. Amend:

| # | Amendment |
|---|---|
| E1 | E1-early after S1 and the full run at S4a; the ten Classic P3 instances named; link count and CSS bytes recorded |
| E2 | The focused list of R7-388-01; the capture spec lists each P3 pass with a non-zero count |
| E3 | Also: anchors (R7-388-10), one trail on Club Archive (R7-388-11), compare `h1` state (detail 3.5) |
| E4 | The row-by-row name comparison and the notice texts of detail 3.6, per design, on the club instances of detail 3.8 |
| E5 | The compare exception of detail 3.5 |
| E6 | Season, club, venue and coach instances; row order equal to Classic (detail 3.3); Brownlow text per R7-388-04 |
| E7 | Run on loopback and on the DEV cluster; item 2 with the body assertion of detail 3.4; item 5 on the ten routes including the `?opponent=` and compared states |
| E8 | Per detail 3.4 and 3.9: both runs, the 3,600 s repeat on the season route only |
| E10 | In this run through merge and DEV deploy (owner decision 3). P3 exits only on the owner's acceptance of the contact sheets and the confirmed deactivation of admin 21; tagged-row cleanup recorded |

## 4. What this review could not settle from the repository

- Whether a stylesheet split changes the number of stylesheet links in Classic HTML (R7-388-13); E1-early measures it.
- Whether DEV has an in-progress season, a venue with unrecorded attendance and a zero-game coach (detail 3.8); the
  instance lookup answers it.
- That `prerender` renders the ten P3 trees in vitest (client components that read the router are stubbed in the P2
  harness; read, not run).
- The owner's exact launch words (R7-388-15): this review had them only as summarised in its brief.
