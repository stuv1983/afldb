<!-- DOC | Plan review at launch of AFLDB-ISSUE-388 phase P2 execution plan: interpretations I-1 to I-16 and P2 readiness -->
<!-- DOC-DATE: 2026-12-10 -->
# REVIEW p2: AFLDB-ISSUE-388 site designs, plan rev 18, phase P2 launch (afldb-reviewer, 10 Dec 2026)

Scope: (a) the execution plan `documentation/plans/PLAN-issue388-p2-execution.md` (189 lines, read in full, HEAD
`717b5d46`) against the contract `issues/open/AFLDB-ISSUE-388.md` rev 18 (header and rows 15-18, sections 3.4-3.10, 4,
5.1-5.6, 5.8, 6a outcome, 7f) and the owner decisions D-388-1 to D-388-9 and 6a; (b) whether P2 can be built and proven
as planned, against the code on disk, Next 16.3.1 and react-dom 19.2.8 under `node_modules`. The design and the owner
decisions were not reopened. Read-only: no command run, no agent spawned, no code and no plan edited. This file is the
only file written. "Plan `:N`" is the execution plan; "issue `:N`" is the contract.

## 1. Verdict

**PASS-WITH-MED.** 0 CRIT, 0 HIGH, 15 MED, 3 LOW, 2 INFO. P2 may start once the MED items are folded into the plan.

When each binds:

- **Before S1** (they bind worker A and everything built on S1): R6-388-01 to -08, -10, -11, and the instance lookup of
  R6-388-14.
- **Before S2** (they bind workers B, C, D, who would otherwise each settle them differently): R6-388-09.
- **Before S3 writes the host kit, and before the first host command:** R6-388-12, R6-388-13.
- **Before S6:** R6-388-15.

Under the authorisation quoted at plan `:172-175` (push, PR, merge and any DEV deploy are the owner's) **P2 cannot be
exited in this run**: issue `:423` makes a PR, a review and a DEV deploy part of every phase. It can be implemented and
evidenced on loopback, and must be reported "implemented, exit criteria PENDING" (R6-388-15).

The one item closest to HIGH is R6-388-12: the repository's own admin tool re-enables a disabled account. It is MED only
because S4b already stops for the owner before any use of admin 21; without the guard in its disposition it is an
unapproved reactivation path.

## 2. Findings

| ID | Grade | Evidence | Statement | Recommended disposition |
|---|---|---|---|---|
| R6-388-01 | MED | Plan `:27`, `:94`, `:128`, `:139`; `tests/coach-profile-route.test.ts:46-97`, `:178`, `:412-432`; `tests/seo.test.ts:344`, `:362`; `node_modules/next/dist/server/request/draft-mode.js:20-26`; `src/lib/site-design.ts:133` | An existing suite renders the whole player page and mocks neither `next/headers` nor `@/lib/site-design`. After the I-1 branch the page calls `getEffectiveSiteDesign()`, whose `draftMode()` throws outside a request scope. Three cases go red. The plan's focused test list (two files) and S5 never run that suite. | S1 adds `vi.mock('@/lib/site-design', () => ({ getEffectiveSiteDesign: async () => 'classic' }))` to `tests/coach-profile-route.test.ts`. S1 and S5 acceptance add `tests/coach-profile-route.test.ts tests/seo.test.ts` to the focused run. One full DB-free `npx vitest run` before S6, result recorded under E2. |
| R6-388-02 | MED | Plan `:40`, `:89`, `:183`; `tests/site-design.test.ts:10-23`, `:37`, `:49`, `:71`, `:314-320`, `:413-450`; `vitest.config.mts:7-8`; `src/app/page.tsx:52-68`; `node_modules/react-dom/static.node.js:12` | I-14 is feasible (precedent exists) but not as worded. A hoisted `vi.mock` of the resolver or of `@/db/queries/site-settings` inside `tests/site-design.test.ts` replaces modules that file tests for real (the 3.5 resolver suite, `getGridAudienceForNav`). | Detail 3.1. Parity lives in its own file with its own mocks, or uses `vi.doMock` with `vi.resetModules()` and dynamic imports. Do not mock the resolver in `tests/site-design.test.ts`. |
| R6-388-03 | MED | Plan `:32`, `:40`, `:143`, `:186`; issue `:495`; `src/app/players/[slug]/page.tsx:562-564`, `:606`, `:613-621`; `src/app/players/[slug]/matches/page.tsx:140`; `src/app/draft/[year]/page.tsx:287-299` | "Same count and order of not-recorded cells" has no definition on the Classic side. Classic marks absence five different ways and has no cell attributes. Its season table is re-sorted descending by a client component, while the query returns ascending. | Detail 3.2. Fix the cell identity, the Classic detector, the statistic columns per route and the fixture contents in the plan before S1. |
| R6-388-04 | MED | Plan `:33`, `:88`; issue `:408-410`; `src/app/players/[slug]/page.tsx:731`, `:833`; `src/app/players/[slug]/matches/page.tsx:161`; `src/db/queries/players.ts:655-682`; `src/lib/format.ts:44-61` | I-7 gives two rules ("every statistic through `StatValue`"; Brownlow "keeps `formatBrownlow(votes, brownlowStatus, seasonStatus)` exactly as Classic") that do not cover two Brownlow figures. Per-match votes and the career total have no status on their rows, and Classic prints them with `formatStat` / `formatNumber`. Wrapped in `StatValue`, a null per-match vote of a season whose count is not yet accepted (ISSUE-367) would read "not recorded" to a screen reader and in the key. That is a claim Classic does not make. | Add to I-7: a Brownlow figure with no status on its row renders the exact Classic text through the formatter Classic uses, as plain text, never `StatValue`, never `data-not-recorded`. Extend the `format.test.ts` case "Brownlow column never via `StatValue`" to the match-log table and the career strip. Parity excludes Brownlow columns from the not-recorded set and asserts their text equals Classic's (detail 3.2). |
| R6-388-05 | MED | Plan `:27`, `:40`, `:70-73`; `src/app/players/[slug]/page.tsx:54`, `:180`, `:211-230`; `src/app/draft/[year]/page.tsx:147-168` | The static "page diff" check is not well defined as a test. "Versus `0fcf7e91`" needs Git or a copied baseline. "No new `searchParams`" fails on the base file, whose comments already contain the word. "After the last data statement" puts the player-page branch before the derived values I-7 says are reused. | Detail 3.3. A retained invariant test with no baseline, a one-time recorded Git diff with a crisp rule (zero deleted lines), and a pinned insertion point per page. |
| R6-388-06 | MED | Plan `:31`, `:58`; issue `:411-413`, `:418-421`, `:619`; `src/db/queries/clubs.ts:61`, `:93`, `:101-117`; `src/db/queries/players.ts:661`; `src/db/queries/draft.ts:26-28`; `src/app/draft/[year]/page.tsx:287-291`; `tests/format.test.ts:505-513`; `src/db/migrations/002_core_entities.sql:36` | Ruling I-5: accepted with conditions. As written it is wrong on two facts: `listClubs()` is not cached (only the id map is), and the id map's value type has no slug. A second map built "from the same cached result" is a second query. | Ruling 4.1. One cached base, slug resolves to id and then the existing path, slug only from a row field, Classic's `clubNameRaw` fallback kept. |
| R6-388-07 | MED | Plan `:34`, `:88`; `src/db/queries/clubs.ts:35-46`; `src/db/migrations/017_club_organizations.sql:14-24`, `:50-60`, `:104` | The lineage helper's contract is one sentence. The data has three shapes it does not name: an interim identity inside a continuing one (North Melbourne, Kangaroos 1999-2007, North Melbourne), a merger with two predecessors (Bears and Fitzroy), and a successor slug that is an organisation slug, not a club slug. An "ordered list" sorted by first season prints North Melbourne then Kangaroos, as if Kangaroos were the current club, on every `/draft/1999` to `/draft/2007` Club Archive page. | Detail 3.4. Define the three shapes, add the North Melbourne and Kangaroos fixture, label a merger differently from a rename, never guess a link. |
| R6-388-08 | MED | Plan `:55`; `src/components/site-design/primitives/RoundLabel.tsx:12-19`; `src/lib/format.ts:128-137`, `:148-156`; `src/db/queries/players.ts:655-678` | "Rounds through `RoundLabel` where Classic shows `formatRoundShort`" cannot be built. `RoundLabel` takes the source's raw label; `PlayerMatchRow` has `roundType` and `roundNumber` only. A worker who passes the number as the label prints "5" for "R5", and the not-recorded dash for every final (null number), where Classic prints "GF". | Strike the phrase. The match log and the profile's recent matches keep `formatRoundShort(m.roundType, m.roundNumber)` with the season, as Classic. `RoundLabel` stays for cited records (ISSUE-384). A design that wants the two-number treatment on these rows drops it and declares it (I-3). |
| R6-388-09 | MED | Plan `:32`, `:142-143`; `reference/SPEC.md:15-18`, `:29`; issue `:414-415` | Ruling I-6: accepted with conditions. Open points: keyboard access to the scroll region, the no-JavaScript state of the group switcher, a width at which neither Club Archive variant shows, duplicate ids across the two markups, and E5/E6 measuring a hidden variant. | Ruling 4.2. |
| R6-388-10 | MED | Plan `:29-30`, `:46-48`; `src/app/page.tsx:71-84`, `:197-211`; `src/app/draft/page.tsx:39-42`; `src/app/players/[slug]/page.tsx:122`, `:211-230`, `:785-794`, `:864-867`; `src/components/Breadcrumbs.tsx:31-41`; `src/components/site-design/club-archive/Trail.tsx:11-15` | The shared prop types are "one exported type per route" with no content. Behaviour that lives in page-local code is not named, so three workers will each decide. Concrete case: the super admin hides "From the vault"; Classic omits it and does not load it; a design that renders its vault block prints "No earlier meetings to draw from". | Detail 3.5. S1 writes the prop contract into the plan: admin-controlled visibility and intro text, derived values passed as props, JSON-LD objects, the breadcrumb decision for Club Archive, the reader's section order. |
| R6-388-11 | MED | Plan `:123-126`; `documentation/plans/PLAN-issue388-p1b-execution.md:36-52`; `tests/site-design.test.ts:861-875`; `package.json:8` | Sequencing. S1 ships the parity harness with stub presentations, so S1's own acceptance cannot be green. S2's "disjoint files" is not true for the parity test, the Classic-class allowlist, `types.ts`, the primitives and the manifest. S3 has no hook contract (P1b had section 2a). E1 runs only at S4a, after all the work it could invalidate. | Detail 3.6. |
| R6-388-12 | MED | Plan `:42`, `:127`, `:145`, `:157`; issue `:675`; `tools/admin/create-admin.ts:161-187`; `p1b/tools/dev-deploy-host.sh:174-190`, `:213-217`; plan `:174-175` | Ruling I-16: sequencing sound, evidence incomplete, one trap. Signing in needs a credential reset (no secret was kept). The repository's reset tool sets `disabled_at = NULL`, with no audit row. Run while the account is disabled, it is a scripted reactivation of a `super_admin`. The reset is also a DEV write that is not a tagged test row. | Ruling 4.4. The kit refuses the reset unless a read-only census taken immediately before shows the account enabled. The S4b request to the owner lists every write. |
| R6-388-13 | MED | Plan `:167-168`, `:172-179`; `p1b/tools/build.sh:31`; `documentation/plans/PLAN-issue388-p1b-execution.md:67-84`; CLAUDE.md section 9 and the third pinned deviation | The quoted authorisation is narrower than what the plan runs. Not in the quote: reading the DEV `.env` into each workspace (the P1b kit copies `/home/arm/projects/afldb/.env`, a path that predates the ISSUE-392 cut-over), deleting workspaces (claimed at `:167-168`, outside the quotation marks at `:176`), `npm run lint:gate`, the phaneslight scripts (`doc-index`), Playwright and `npm ci` on the host. | Before the first host command the orchestrator records the owner's words for each, or quotes the wider launch brief if it has them. Name the `.env` source that is correct after ISSUE-392 (not confirmable from the repository). Anything not covered is proposed to the owner and its criterion is PENDING. |
| R6-388-14 | MED | Plan `:41`, `:99-116`, `:146`; issue `:513-534`; `reference/SPEC.md:46`, `:80`; `src/styles/designs/club-archive.css:396-399`, `:735-738`; `src/components/site-design/club-archive/Header.tsx:77-85`; CLAUDE.md section 15 | The visual declaration is present but incomplete. Three instances are deferred to S4 where 5.3 says "recorded at phase start". States the P2 pages introduce are not declared. E9 measures with the input's font, not the placeholder's. Shorter placeholder copy departs from the boards and is not declared. | Detail 3.7. |
| R6-388-15 | MED | Plan `:134-147`, `:111-113`; issue `:423`, `:521`; `PLAN-issue388-p1b-execution.md:131-143` | The criterion table has no state column (third occurrence: R4-388-08, R5-388-04). "Owner eyeball at phase exit" for every no-reference frame is in section 5 but in no criterion. | Add a "State in this run" column (RUN or PENDING, with who it waits on). Add the owner eyeball to E10. E7 and E8 on the DEV cluster after the deploy are PENDING. Report P2 as "implemented; exit criteria PENDING", never complete. |
| R6-388-16 | LOW | Plan `:35`, `:54`; `src/components/site-design/stats-desk/CompareTray.tsx:15-24`, `:38-45`; `src/lib/site-nav-model.ts:200-205` | "Fires the event the tray listens to": there is none for a write in the same document. The tray's listener set is private and `storage` fires only in other documents. `parseCompareTray` keeps the first two ids, so "a third add replaces the older" needs the writer to store exactly two. | Move the store (subscribe, snapshot, write, notify) to one small client module used by the tray and `AddToCompare`; add `CompareTray.tsx` to the file list at plan `:54`. A pure `addToCompareTray(ids, id)` in `site-nav-model.ts` carries the cap and the replacement. |
| R6-388-17 | LOW | `reference/SPEC.md:36`, `:41-42`; `src/db/queries/clubs.ts:9-33` | Footy Record's club colour band has no data source (`ClubSummary` has no colour). | Under I-3 it is dropped and declared. A colour map keyed by slug would be new design data and is not in this plan. |
| R6-388-18 | LOW | Plan `:141`; issue `:434`; `CompareTray.tsx:85` | The journey passes through `/search`, whose body stays Classic markup until P5. The tray lists "Player #<id>" after an add. | Declare both in the evidence README. |
| R6-388-19 | INFO | Plan `:183`; `tests/coach-profile-route.test.ts:167-180`; `tests/site-design.test.ts:1-2` | Rendering a page's default export in vitest is not new ground: the player page is already rendered that way. `tests/site-design.test.ts` is about 1,450 lines against a 500-line soft threshold. | Reuse the precedent's mock list. |
| R6-388-20 | INFO | Plan `:160-168`; issue `:585-588` | Implied work present and correct: issue 7g, section 4 row, trackers, `CHANGELOG.md`, evidence README, `doc-index`. Add: the 3.9 and 3.10 wording for I-5 (ruling 4.1), a tool for 5.6 item 5 on the P2 routes, and the mock update at `tests/format.test.ts:505-513`. | Records. |

## 3. Detail

### 3.1 R6-388-02: where the parity harness lives and what it mocks

Feasibility, settled from disk:

- Tests are `tests/**/*.test.ts` in a `node` environment (`vitest.config.mts:7-8`). There is no JSX in tests; components
  are called as functions (`tests/format.test.ts:518`, `:585`).
- `tests/coach-profile-route.test.ts:167-180` already imports `@/app/players/[slug]/page`, calls its default export with
  `params`, and renders the result with `renderToStaticMarkup`. Its mocks are the list P2 needs: `next/navigation`
  (throwing `notFound` and `permanentRedirect`, stubbed `useRouter` and `useSearchParams`; add `usePathname` for
  `RouteSortHeader`, `src/components/RouteSortHeader.tsx:22-23`), and each query module the page imports.
- `renderToStaticMarkup` is synchronous. A design tree that contains the async `ClubIdentity`
  (`primitives/ClubIdentity.tsx:37`) needs `prerender` from `react-dom/static`, which this install exports
  (`static.node.js:12`, 19.2.8) and whose server renderer unwraps a promise returned by a component
  (`react-dom-server.node.development.js:4127`). **Not run by this review:** worker A's first act is a ten-line spike
  that prerenders `ClubIdentity` inside a parent. If it fails, the fallback that keeps Classic JSX in place is to
  resolve the club maps once in each presentation's async entry and pass plain values down, so the tree below is
  synchronous.
- `/` loads its overview with an inline `sql` call (`src/app/page.tsx:52-68`), so "query modules mocked" is not enough
  there: `@/db/client` is mocked too.

The collision: `tests/site-design.test.ts` imports the real resolver (`:10-23`) and tests it (`:71`), mocks
`@/db/client` for the settings rows (`:314`), and tests the real `@/db/queries/site-settings` through that mock
(`:413-450`). `/` and `/draft` both call `getSiteSettings()` from that module. `vi.mock` is hoisted and file-wide. A
mock of either module for parity turns the resolver suite into a test of the mock, or breaks the grid-audience suite.

Disposition, one of:

1. **Preferred:** `tests/site-design-parity.test.ts`. CLAUDE.md section 10 allows a new file when no existing suite is a
   sensible home; here the semantic home cannot host the mocks. Issue 5.2 names `tests/site-design.test.ts`, so record
   the move in 7g. The static checks, manifest, lineage and compare cases stay in `tests/site-design.test.ts`.
2. In the existing file: no resolver mock at all. Drive the design through `process.env.AFLDB_SITE_DESIGN_BUILT` with
   the existing `next/headers` mock's Draft Mode off (`:37-38`; `builtSiteDesign()` reads the variable at call time,
   `src/lib/site-design.ts:42-44`), and mock query modules with `vi.doMock`, `vi.resetModules()` and dynamic imports
   inside the parity block.

### 3.2 R6-388-03 and R6-388-04: what "parity" compares

Classic marks absence in five ways, none with an attribute a test can select on:

| Classic form | Where |
|---|---|
| `formatStat` / `formatNumber` returning the dash as bare cell text | `players/[slug]/page.tsx:297`, `:613-618`, `:724-730`; `matches/page.tsx:153-160` |
| `?? '—'` as bare text | `matches/page.tsx:140` (career game number); `draft/[year]/page.tsx:295` (draft age) |
| `<span class="not-recorded">—</span>` | `draft/[year]/page.tsx:293-294`, `:298` |
| `<span class="not-recorded">Not recorded</span>` | `players/[slug]/page.tsx:255`, `:275-277` (date of birth, height, weight) |
| The dash for a missing club; the raw source name for an unlinked club | `players/[slug]/page.tsx:606`; `draft/[year]/page.tsx:287-291` |

Plus Brownlow text, which is never "not recorded" by this rule: `formatBrownlow` at `:620` and plain `formatStat` at
`:731` and `matches/page.tsx:161`.

Write into the plan before S1:

1. **Statistic cells, per route.** The nullable numeric fields: season rows `goals`, `behinds`, `disposals`, `marks`,
   `tackles`, `hitouts`; match rows `goals` to `hitouts` and `careerGameNo`; career `bestGoalsGame`, `bestDisposalsGame`,
   `disposals`; draft rows `draftAge`, `careerGames`. These, and only these, go through `StatValue`.
2. **Cell identity.** (row key, column key): season year, match id or pick id, and a fixed column key. Designs carry
   `data-ds-col="<key>"` on each statistic cell and a row key on the row. The Classic side is read by header position.
   "Same order" is compared after sorting both sides by this identity, because Classic's season table is sorted
   descending on the client (`:562-564`) and a design may not be.
3. **Classic detector.** A statistic cell is not recorded when its whole text is `NOT_RECORDED`; it is zero when its
   whole text is `0`. Nothing else counts.
4. **Brownlow columns** are outside the set on both sides. A separate assertion: each Brownlow cell's text in each
   design equals Classic's, for a fixture season in each state (`complete` with votes, `complete` with null,
   `pending` with the season complete and in progress, `not_applicable`, `not_collected`). P2 is the first phase that
   renders these states in a design, although the dedicated case is P4's.
5. **Non-statistic absences** keep Classic's own words in every design (date of birth, height and weight "Not
   recorded"; origin club and signing; a null club). A draft row with no club slug prints `clubNameRaw`, as Classic
   does. I-5's "or nothing when that is null" would drop a name Classic shows (R6-388-06).
6. **Variants.** Club Archive's markup holds the table and the cards. Count inside `[data-ds-variant="table"]` and
   `[data-ds-variant="cards"]` separately; each equals Classic.
7. **Fixture.** One fixture per route that populates every conditional section (Brownlow table, honours, draft history,
   family, coaching career, after-the-siren, a two-club season, an in-progress season, a zero-game player variant), so
   the section-heading comparison at plan `:186` is not vacuous.

E6 live uses the same identity and detector, on the variant that is visible at that viewport.

### 3.3 R6-388-05: the page-diff check

Split it:

- **Retained test, no baseline.** For each of the five `page.tsx` files, with comments stripped: exactly one
  `await getEffectiveSiteDesign()` and exactly one `if (design !== 'classic') return`; the pair comes after the last
  `notFound(`, `permanentRedirect(` or `redirectPastEnd(` call and before the Classic `return (`; identifiers imported
  from `@/components/site-design/` appear only inside that conditional return; no `cookies(`, `headers(` or
  `draftMode(`; `searchParams` does not appear in `/` and `/players/[slug]`. The same scan over
  `src/components/site-design/**` and `src/lib/club-lineage.ts` refuses `cookies(`, `headers(`, `draftMode(`,
  `useSearchParams(` and `searchParams`. That is 3.9's rule (issue `:406-407`) checked on the presentations, which
  the plan's test does not reach.
- **One-time evidence, Git read (authorised).** `git diff 0fcf7e91 -- <the five files>` saved under `p2/results/`.
  Rule closure checks: **zero deleted lines** in each file; added lines are import lines and one contiguous block.
  That is "the Classic branch is byte-identical" stated so it can be checked. A hash pinned in a unit test would fail
  on the next unrelated edit to any of these pages, and on a CRLF checkout.
- **Insertion points**, so derived values are reused and not recomputed three times: `/` after `page.tsx:84`;
  `/players/[slug]` after `:230` (not `:209`: `stillPlaying`, `partialDisposals`, `captaincyByClub` are derived at
  `:211-230`); `/players/[slug]/matches` after `:88`; `/draft` after `:33`; `/draft/[year]` after `:168` (past
  `redirectPastEnd` at `:147` and the `filters` element).

Route classification (I-1, I-2): sound. The root layout already awaits the same cached state on every route
(`src/app/layout.tsx:87`), Draft Mode off returns the build constant and reads nothing else
(`src/lib/site-design.ts:131-135`), and three of the five routes are `force-dynamic` already. E7 item 1 is the proof.

### 3.4 R6-388-07: the lineage helper

- `successorSlug` comes from `club_organizations` (`clubs.ts:41`), not from `clubs`. The two were equal when 017 seeded
  them (`017:50-60`) and nothing keeps them equal. The helper matches it to the club that is its own current identity
  with that slug, and omits the link when there is no match.
- A rename is the same organisation (`currentIdentityId`); a merger is a link between organisations and never combines
  records (`017:19-24`). The strip labels them differently in text, not by arrow alone.
- North Melbourne has an interim identity inside its own span (`017:17`). Rule: the current identity is last; an
  identity whose span lies inside the current one is shown as an interim name, not as a successor.
- The Lions have two predecessors. `LineageStrip`'s input is a list per predecessor branch, or one list with a `kind`
  per step; a single linear trail cannot hold both.
- `club_organization_relations` allows one row per (organisation, relation) (`017:104`) and the query takes the first
  (`clubs.ts:43-44`): state that the helper shows at most one successor.
- Fixtures: Bears, Fitzroy and Lions; Footscray and Western Bulldogs; South Melbourne and Sydney; North Melbourne and
  Kangaroos; University (no successor). A null year renders nothing.
- Whether the live `clubs` rows match 017's comment is data this review cannot read. The I-15 read-only lookup records
  the rows for these five cases.

### 3.5 R6-388-10: the prop contract

To be written into plan section 2 before S1:

- **`/`:** `visible` (ordered section ids from `visibleHomeSections`), the record definition, the search placeholders,
  interval and animation. A design renders only sections in `visible`. Hidden sections were not loaded
  (`page.tsx:78-84`), so an empty array is not "no data".
- **`/draft`:** `settings.pageIntros.draft` (`draft/page.tsx:39-42`).
- **`/players/[slug]`:** the lede string (`careerSentence` is private to the page, `:122`; pass its result, do not move
  or export it), `stillPlaying`, `partialDisposals`, `captaincyByClub`, `coachingCareerPath`, the `playerSchema` object
  (`:785-794`).
- **JSON-LD and `h1` (I-4, 5.6 item 5):** sound. One `h1` with Classic's text; the same objects in the same order.
- **Breadcrumbs.** `Breadcrumbs` renders Classic's visible `nav.breadcrumbs` together with its JSON-LD (`:31-41`). In
  Club Archive the shell already shows a section trail that was written to sit above the page's own "until its phase"
  (`Trail.tsx:11-15`). P2 is that phase for these routes. Decide once: each design renders the same crumb items in its
  own markup and emits `breadcrumbSchema` over the same trail (JSON-LD equal to Classic by construction), and Club
  Archive shows one trail, not two.
- **Reader's section order.** Classic lets the reader reorder profile sections (`ReorderableSections`, `:864-867`).
  Keep it or drop it per design; a drop is declared.
- **Classic components reused inside a design** (`Pagination`, `TableFilters`, `DraftCategoryNav`, `RouteSortHeader`,
  `FilterErrors`, the family, coaching and after-the-siren cards) are styled through tokens and `ds-` wrappers with
  element selectors. The allowlist at `tests/site-design.test.ts:861-875` is not a worker's to extend (R6-388-11).

### 3.6 R6-388-11: step order and shared files

- **S1 cannot be green as written.** With stubs "returning the Classic-text `h1`" a design has no not-recorded cells.
  S1 ships the harness, a self-test (the Classic side reproduces the fixture's known null and zero sets), and per-design
  cases that register from a per-design module each S2 worker owns; a route still on a stub is `it.todo`, not red.
- **Not disjoint in S2:** the parity test, the allowlist, `pages/types.ts`, `ClubIdentity.tsx` and the four primitives,
  `frame.css`, `site-design-coverage.ts`. Rule for the S2 briefs: these are S1's or the orchestrator's; a worker that
  needs a change escalates. The manifest gains a design's five routes when that design's presentations land, not in S1.
- **Hook contract (P1b section 2a precedent).** S1 fixes the attributes the S3 spec and E5/E6 select on: the scroll
  region and pinned column, `data-ds-group` and its control, `data-ds-variant`, `data-ds-col`, row keys, the home
  search form, the add-to-compare button, the page-body witness E8 needs for Stats Desk.
- **E1 early.** After S1, one base and one candidate build on the host and the Classic HTML comparison of the five P2
  routes, with the stubs importing the client primitives. The page modules now import client components; whether that
  changes the set of `<script>` elements in Classic HTML under the webpack build (`package.json:8`) cannot be settled by
  reading. An added script element is not a declared difference (3.6, issue `:321-328`; R5-388-11). Finding it at S4a
  costs the whole phase; finding it after S1 costs a stub.

### 3.7 R6-388-14: the visual declaration

- **Instances at phase start.** Martin Leslie's slug, the first Lions draft year and the cold slug are found by one
  read-only query now, not in S4 (issue `:525`). Workers B, C and D and the S3 spec need them.
- **Not applicable, said so.** `/` and `/draft` show counts with no nullable statistic: no pre-recording-era instance.
  `/draft/1986` is the nullable instance for `/draft/[year]` if it has an unlinked selection; confirm in the lookup.
- **States to add:** a season table row in each Brownlow absent state present on DEV (Jack Dyer's war years give "No
  medal"; a current player gives the pending text and the in-progress badge, if DEV has one); the match log empty state
  (`?season=` with no matches); `/draft/[year]` in a category view, the Father-Son view and a filter with no result,
  at 1440 and 390.
- **Checklist.** For no-reference frames use the 6a-4 criteria as accepted by the owner (issue `:653-662`). For boarded
  frames name what is compared (layout, type, colour) and what is not (SAMPLE figures, elements dropped under I-3).
- **Placeholder copy.** The boards' search prompts are in `SPEC.md:46` and `:80`. A shorter string is a difference from
  the reference: record it. Prefer width or padding first. Club Archive at 390 hides its placeholder on purpose because
  the label above already carries the same words (`club-archive.css:735-738`, `Header.tsx:77-85`); showing both repeats
  the prompt, so decide which one stays visible.
- **E9 measures the wrong style.** Measure with `getComputedStyle(input, '::placeholder')` (font, letter spacing, text
  transform), not the input's. The P1b banner defect passed for the same reason: no check measured the thing itself
  (issue `:815`).
- **Add to E3 and E5:** no page-level horizontal scroll on every P2 frame, not only the two profiles; no hydration
  error on any P2 capture, including after a group switch and an add to compare.

## 4. Rulings requested

### 4.1 I-5: club by slug through a derived map. ACCEPTED, with conditions

A derived, SQL-free lookup in `src/db/queries/clubs.ts` is inside the contract. 3.9 itself prescribes a cached map
built from `listClubs()` (issue `:411-413`) and says what must not change is "queries, SQL and data semantics" (issue
`:407`); P1b put `getClubIdentityMap` in that file and it was reviewed and merged. 3.10's "no query file changes" (issue
`:421`) is read with 3.9: no SQL, signature or result-shape change. Record that reading in 7g.

A slug is not a name in 3.9's sense. `clubs.slug` is `NOT NULL UNIQUE` (`002:36`), Bears and Lions have different
slugs, and every slug the designs hold came out of a join on the stable id in the same request (`players.ts:627`,
`draft.ts:176`). Resolving it selects the same row the id named. The owner's requirement reads "stable club ids"
(issue `:619`), so the reading is stated in the phase report, not left implicit.

Conditions:

1. **One cached base.** `listClubs()` is not cached (`clubs.ts:61`); only the id map is (`:101`), and its value type has
   no slug (`:93`). Add one `cache`d no-argument reader of `listClubs()` and derive the id map, the slug lookup and the
   lineage input from it. Then "no new query call" at plan `:31` is true. Without it a design render issues up to three
   club queries.
2. **Slug to id, then the existing path.** `ClubIdentity`'s contract stays "by id". The slug form is a thin lookup that
   resolves to the id and delegates, so there is one rendering path and the P1b cases still hold.
3. **Only a row field.** The slug passed is a field of a row the page loaded. Never the user's filter value
   (`draft/[year]/page.tsx:109`), never built from a name.
4. **Fallback is Classic's.** Unknown slug: the row's own `clubName` (itself joined by id). Null slug on a draft row:
   `clubNameRaw`, as Classic (`:287-291`). Null club on a season row: Classic's dash (`:606`).
5. **The match log has no slug or id** for the player's club (`players.ts:661`). It prints the row's `clubName`, as
   Classic. Say so in I-5.
6. **Issue text.** 3.9 gains "or, where the page's row type carries no id, the `clubs.slug` the row's own join
   produced". `tests/format.test.ts:505-513` mocks the module with one export and must gain the new ones.

The alternative that needs no ruling is a query change to add the id to the row types. 3.10 forbids it; not recommended.

### 4.2 I-6: one-markup phone patterns. ACCEPTED, with conditions

Conformance with `SPEC.md:29` is exact for all three. Assistive technology reads one variant provided the hiding is
`display: none`, which removes content from the accessibility tree.

1. **Footy Record.** The scroll wrapper is keyboard reachable and named (`tabindex="0"`, `role="region"`, a label). The
   season cell is a row header. Group headings use `scope="colgroup"`. The pinned cell has an opaque background.
2. **Stats Desk.** A default group is in the server HTML, identical on first client render (no storage read during
   render; the tray's pattern, `CompareTray.tsx:10-13`). State what a phone without JavaScript sees. Either all columns
   in a scroll region until hydration, or build the control from radio inputs and `:has(:checked)` so it needs no script
   at all, which also keeps the primitive "presentational only" (issue `:414-415`); the scope grammar would need to
   accept it. Above the breakpoint the control is `display: none`, not merely invisible. The visible caption or key
   names the group shown.
3. **Club Archive.** One media query with a default, not a `max-width` and a `min-width` pair: at a fractional width
   between the two (browser zoom) both variants would be hidden and the season record would vanish. The spec asserts at
   the breakpoint and one pixel either side that exactly one variant has a box. Ids are unique across the two markups.
   The key sits under whichever variant shows.
4. **Counting.** Unit parity counts each variant separately (detail 3.2, item 6). E6 live compares the variant visible
   at that viewport and asserts the other is `display: none`. E5 as written reads "the season table" at 390, which on
   Club Archive is the hidden one.
5. **Other wide tables.** The match log has 16 columns and the draft table 7. The plan names no phone pattern for them
   and E5 checks overflow on the two profiles only. Name the primitive each design uses there and extend the overflow
   check (detail 3.7).

### 4.3 I-14: parity by rendering the page export. FEASIBLE; the static check needs redefining

Feasible in this repository's vitest setup: detail 3.1 (precedent, mocks, `prerender` for async children, the spike).
`server-only` is already stubbed (`vitest.config.mts:39-42`). `notFound` and `permanentRedirect` are mocked as throws
in the precedent. `next/headers` is reached only through the resolver. Not feasible as worded inside
`tests/site-design.test.ts` (R6-388-02). The "page diff" check is not well defined as a test and is replaced by an
invariant test plus a recorded Git diff with a zero-deleted-lines rule (detail 3.3). No Git in a test, no baseline copy.

### 4.4 I-16: admin 21 for 5.4 and 5.5. SEQUENCING SOUND; add the guard and the list of writes

Sound: S4b is the last host step, the owner reactivates and deactivates through `/admin/admins`, nothing runs under
the owner's account, and E8's witness includes a page-body class, which matters because P2 is the first phase where a
preview response of a cached route carries a design body.

Missing:

1. **The reset is a reactivation path.** `tools/admin/create-admin.ts:164-180` sets `disabled_at = NULL` on conflict
   and writes no audit row. The P1b kit's reset phase calls it (`dev-deploy-host.sh:174-190`). In `p2/tools` the reset
   refuses unless a read-only census taken immediately before shows id 21 enabled. It never runs before the owner's
   reactivation, never after the owner's deactivation, and not as preparation during S4a.
2. **Every write, approved at the time.** Plan `:174-175` requires approval for DEV writes other than tagged test rows.
   The S4b request lists them: password and TOTP reset of id 21 (role `super_admin` rewritten by the tool); session
   rows and `admin.login`, `settings.design_preview_started` and `_ended` audit rows; session revocation. Record the
   owner's words.
3. **Census three times:** after the owner's reactivation and before the reset (enabled, 0 active); after revocation
   (0 active, 0 not revoked, audit counts); after the owner's deactivation (`disabled_at` set, the lifecycle audit rows
   by the owner's id). P1b recorded before, after and audit-after (issue `:675`).
4. **Secret files.** Password, TOTP secret, the reset tool's output, and the browser state file
   (`tests/admin-nav/.auth/state.json`, `dev-deploy-host.sh:217`), plus any Playwright trace, video or HAR from the
   signed-in run: mode 0600 inside the workspace, never printed, never copied to `reports/ui-evidence` or the evidence
   folder, removed and checked absent before the workspace is deleted.
5. **Abort path.** If any S4b check fails, revocation, the census and the request to deactivate still happen.
6. **Cold slug.** One per build that needs one, named in I-15: the candidate's 5.4 item 4 slug must not be the slug
   E7's `site-design-check` uses, nor any slug S4a requested on the candidate.
7. **Duration.** 5.4 item 3 repeats after the 3600 s window. The account is enabled for more than an hour; tell the
   owner so in the request. The candidate cluster stays up until S4b ends; "deleted at the end of S4" means S4b.
8. **Section 8's later run** against the DEV cluster repeats items 1 to 5.

### 4.5 The other points asked

| Point | Finding |
|---|---|
| I-1 keeps static/ISR classification (3.3, 5.6 item 1) | Yes (detail 3.3, last paragraph). |
| I-3: no new request-API reads in presentations | Rule sound; no test reaches the presentations. Added in detail 3.3. I-3's "no new query" needs the one exception 3.9 grants: the cached clubs read. |
| I-4: one `h1`, same JSON-LD (5.6 item 5) | Sound. Breadcrumb markup decision in detail 3.5. No shell renders an `h1`. |
| I-7 and CLAUDE.md section 11; `formatBrownlow` | Null and undefined only, zero prints `0`: sound (`StatValue.tsx:38`). Two Brownlow figures uncovered: R6-388-04. |
| E1-E10 against the section 4 row and 5.x | Journey E4, season tables E5, not-recorded E6, live path E7, primitives and V-2/V-4 covered. Gaps: R6-388-01 (5.2), -03 and -04 (E6), -09 (E5), -11 (E1 timing), -14 (5.3), -15 (phase exit). |
| Visual Evidence Mandate | Declared before apply: viewports, screens, states, references, output, closure, no prose approval. Incomplete: R6-388-14. |
| Parallel S2 workers | Design CSS files and shell headers are disjoint. Shared files listed in detail 3.6. |
| S4a and S4b inside the quoted authorisation | Not wholly: R6-388-13, and S4b's writes in ruling 4.4. |
| Exitable in this run | No, by the authorisation's own terms: R6-388-15. |

## 5. What this review could not settle from the repository

- Whether importing client components into the page modules changes the script elements of Classic HTML (detail 3.6).
- That `prerender` renders this tree in vitest: read, not run (detail 3.1).
- The DEV `.env` source after ISSUE-392, and whether DEV's `clubs` rows match 017's description (R6-388-13, detail 3.4).
- Whether a `page.tsx` may export a helper under Next 16.3.1. The prop contract avoids the question (detail 3.5).
