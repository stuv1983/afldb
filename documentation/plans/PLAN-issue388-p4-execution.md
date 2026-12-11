<!-- DOC | Execution plan draft for AFLDB-ISSUE-388 phase P4 records awards Brownlow and honour pages -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->
# AFLDB-ISSUE-388 P4 execution plan (DRAFT, orchestrator, 11 Dec 2026)

**State: LAUNCHED 11 Dec 2026 (issue plan rev 27; rev 28 rewords 3.6 (8)). Launch review PASS-WITH-MED
(`PLAN-issue388-site-designs-REVIEW-p4.md`); its amendments are section 15, which is binding and overrides any earlier
section it contradicts. The owner's launch decisions are section 13.** Contract: `issues/open/AFLDB-ISSUE-388.md`, which covers the
section 4 row P4, sections 3.4-3.10, 5.1-5.6 and 5.8, the 6a outcome, 7g and 7h. Three earlier plans also apply. From
`PLAN-issue388-p2-execution.md`, sections 1, 3, 4 and 12 apply unchanged unless this file says otherwise: rulings I-1 to I-16,
the parity harness, the prop contract and the host kit. From `PLAN-issue388-p3-execution.md`, sections 8 and 9 apply: the
generalised page-branch invariant, the Brownlow formatter rule, anchors, the CA trail rule, consent-declined captures and the
admin 21 sequence. Branch `claude/issue-388-p4` from `origin/main` `033347cb` (P3 exit records). Its code is identical to
`a3dd404c`, the P3 merge that DEV serves: `git diff --stat a3dd404c 033347cb -- src tests deploy` is empty. Tier T3.

## 0. Scope

- **Routes (section 4 P4), fourteen:**
  - `/records`, `/records/[category]`, `/records/after-the-siren`, `/records/coaches`, `/records/family`, `/records/father-son`,
    `/records/first-kick-goal`;
  - `/awards`, `/awards/[slug]`, `/awards/[slug]/[season]`;
  - `/brownlow`, `/brownlow/[year]`;
  - `/hall-of-fame`, `/honour-teams/[slug]`.

  Each route gets a Footy Record (FR), Stats Desk (SD) and Club Archive (CA) presentation.
- **Section 4 exit criteria:** round asides consistent; every Brownlow absent state keeps its text in every design; live-path
  proof.
- **Moved to P4 earlier:**
  - the "Brownlow-in-each-design" case of `tests/format.test.ts` (5.2 row, R5-388-06);
  - the 5.3 capture states "Brownlow pending, no medal, not recorded (P4)".
- **Carried LOWs:**
  - R8-388-01..03 from the P3 code review (`PLAN-issue388-site-designs-REVIEW-p3-code.md` section 4; "optional hardenings
    that can ride with P4");
  - P2-F3, the design stylesheets over the 500-line soft ceiling (R7-388-13; carried as LOW to P4).
- **Not P4, unless the owner rules otherwise:**
  - the shared footer sentence that says not-collected statistics show as "—". R7-388-17 calls it admin-editable content and
    the owner's decision. P3 EYEBALL V-SD-04 and V-CA-09 say "Owner to judge".
  - the P3 visual LOW list (accepted as recorded, no work).
- **Out of scope:**
  - P5-P6 routes;
  - `src/search/**`. `/brownlow`, `/hall-of-fame` and others import `@/search/list-filters` and `@/search/table-filters`; they
    are imported unchanged and no file there changes;
  - SQL, migrations, middleware, auth;
  - readiness flips (every design stays not ready);
  - production;
  - the D-R1b CAND6 re-pin, ISSUE-332 G0b, ISSUE-351.

## 1. Interpretations to confirm in the launch review

| ID | Point (evidence) | Proposed reading |
|---|---|---|
| P4-I-1 | **"Every Brownlow absent state keeps its text in every design".** No P4 route renders `formatBrownlow` (`src/lib/format.ts:44-61`). `/brownlow` lists winners and career leaders only. `/brownlow/[year]` answers 404 for a season with no accepted rows (`brownlow/[year]/page.tsx:67`, `:70`; AFLDB-ISSUE-367). The absent texts the P4 Brownlow pages do print are: vote rank `?? '—'` (`[year]:146`), games `formatNumber` (`[year]:151`, `brownlow/page.tsx:137`), the winners' club with no slug `—` (`page.tsx:207`), a career leader's medals `0` printed as `—` (`page.tsx:136`), "Winner" and "Recorded ineligible" (`[year]:153-154`), the recorded-eligibility note (`[year]:118-122`) and three empty-filter states (`page.tsx:103-106`, `:173-176`, `:235-237`) | Four parts. **(a)** The moved `format.test.ts` case covers each design's season Brownlow cell (FR `footy-record/pages/ProfileTables.tsx:97`, SD `stats-desk/pages/sd-columns.tsx:96`, CA `club-archive/pages/profile-tables.tsx:88`). For each of the six `formatBrownlow` inputs (complete with votes, complete null, pending in a complete season, pending otherwise, `not_applicable`, `not_collected`) the cell's text equals `formatBrownlow`'s, and the cell is never `StatValue` and never `[data-not-recorded]`. **(b)** On the two Brownlow routes every absent text above stays verbatim in each design. Vote figures are `kind: 'brownlow'` and never go through `StatValue` (R7-388-04). The medals `—` is Classic's choice for a zero count and is kept as text; it is recorded as an observation, not P4 work. **(c)** An unaccepted season (a no-medal year and, if DEV has one, a pending year) still answers 404 in each design's frame. **(d)** The 5.3 capture states "pending, no medal, not recorded" are visible on no P4 route, so they are captured on the P2 player-profile instance that carries them, in each design. The reviewer rules whether (d) is the intended reading |
| P4-I-2 | **"Round asides consistent".** The source-round surfaces are: `/records/first-kick-goal` highlights and list rows (Classic `RoundAside` → `aflDbRoundAside`, `first-kick-goal/page.tsx:44-68`, `:176-178`); `/records/after-the-siren` occurrences (`roundRaw` only, `after-the-siren/page.tsx:35-36`), whose row type has no `matchRoundNumber` (`src/db/queries/after-siren.ts:8`, `:49`); `/records/[category]` single-match boards (`formatRoundShort`, AFLDB's own round, `[category]/page.tsx:319`); and Rising Star nominations (`roundNumber ?? '—'`, `awards/[slug]/[season]/page.tsx:202`). The P2 player-profile honour already uses `aflDbRoundAside` in all three designs | "Consistent" means each design shows the aside on exactly the rows where Classic shows it, with the same text, and adds none elsewhere. A design cannot add an aside to after-the-siren without a query change, which 3.10 forbids. Record boards and nominations keep Classic's round text. First-kick-goal rows render through `RoundLabel` (`primitives/RoundLabel.tsx:12-32`). RoundLabel gains an optional `href` that links only the source label, with the aside outside the link as in Classic; S1 owns this shared file and adds a `format.test.ts` case. A cross-route check is added: for one player, the aside on `/records/first-kick-goal` equals the aside on that player's profile honour in each design |
| P4-I-3 | Request reads. `/brownlow` and `/hall-of-fame` are `force-dynamic` and read `searchParams`. `/records/[category]`, `/awards/[slug]` and `/records/first-kick-goal` read `searchParams` under a `revalidate` | I-3 applies. Designs receive the parsed filter fields, values, described filters, carried hidden values and errors as props. They reuse `TableFilters` and `FilterErrors` unchanged and make no new read. Each route-table row stays identical (E7 item 1) |
| P4-I-4 | `ReorderableSections` on `/records/first-kick-goal`, `/awards/[slug]`, `/awards/[slug]/[season]`, `/brownlow` and `/hall-of-fame` | As P3-I-2 and R7-388-18: designs offer no reader reordering, keep Classic's default section order, and declare both |
| P4-I-5 | Guards before the branch: `permanentRedirect` of `brownlow-medal` (`awards/[slug]/page.tsx:53`, `:74`; `[season]/page.tsx:56`, `:76`), and `notFound()` for an unknown category, award, empty award season, honour team and Brownlow year | The branch sits after every guard (the P3 invariant). E7 item 5 adds the redirect status and `Location` unchanged in each design build |
| P4-I-6 | Classic client components reused inside designs: `UnmatchedPlayer` (awards, award season, hall of fame, honour teams, first-kick-goal), `SortableTable`, `CollapsibleTable`, `TableFilters` | Reused with the same serialisable props (P2 draft precedent). E1-early records the Classic script and chunk count per P4 route. A chunk repartition is **not** declared in advance: if one appears, it goes to the owner as P3-F1 did before it is accepted as a 3.6 item |
| P4-I-7 | No reference board covers any P4 route (`reference/README.md`: boards are `/`, `/players/[slug]`, `/draft/1986`) | Every P4 frame has no reference: "composed from the design's primitives; owner eyeball at phase exit". Contact sheets as in P3 |
| P4-I-8 | Rising Star nomination statistics are `formatStat(n.statLine?.[s.key] ?? null)` under a note that says "A dash means the statistic was not collected" (`[season]/page.tsx:168-171`, `:233-237`). The page decides which columns to show (`shownStats`, `:100-101`) | The nomination stat cells are statistics, so they go through `StatValue` (design glyph). The design's own note names its glyph (`n/r`, or `not rec.` for CA), never a dash (P2PR-01). `shownStats` is passed as a prop and not recomputed. Null is tested on the source value before any conversion (R7-388-03) |
| P4-I-9 | `/brownlow/[year]` games: `formatNumber(row.games)` of a nullable count | Proposed: a statistic, so `StatValue` in designs, with parity by (table, row, column). The alternative is Classic text verbatim, as for votes. The reviewer chooses one and S1b records it in the parity table |
| P4-I-10 | Page intros: `/records` and `/brownlow` render `settings.pageIntros.*` | Passed as props (P2 12.4 precedent) and rendered only when present |
| P4-I-11 | **P2-F3 / R7-388-13.** Design stylesheets are 2,075-2,140 lines at `033347cb`. Fourteen P4 routes may take them towards 3,000-3,500 | Decided at S1 by the orchestrator, as in P3 8.3: no split unless the projection passes the review's ~4,000-line threshold. A split is a shell change and an added Classic stylesheet link, declared under 3.6 (1) with E1-early link count and bytes |
| P4-I-12 | **R8-388-01..03** (LOW, P3 files). 01: CA era `isSelf` fallback (`club-archive/pages/club-eras.tsx:36-37`). 02: `.ds-ca-classic-table` lacks `position: relative` at 900px and wider (`club-archive.css:1903-1907`), and the F6 test cannot see it. 03: SD `formatNumber(season.clubCount)` against Classic's raw value (`stats-desk/pages/SeasonYear.tsx:57`) | Proposed: fold all three in at S1. They are one to three lines each and touch design files only. 02 matters for P4 if CA wraps Classic tables in `.ds-ca-classic-table` again. Proof: parity rerun on the P3 routes, the F6 static test extended to the class, and a recapture of CA `/clubs/fitzroy` and SD `/seasons/1911` at 1440 and 390. The reviewer may instead leave them as recorded LOWs with no work (CLAUDE.md section 15) |
| P4-I-13 | The footer "—" sentence (R7-388-17) | Not in P4. The brief lists it as an open owner item, which does not block launch |
| P4-I-14 | **E8 witness routes.** `/seasons/1964` and `/clubs/fitzroy` have had page-body witnesses since P3 | Keep both witnesses. Add `/brownlow/<year>` (`revalidate = 3600`, prebuilt through `generateStaticParams`) as the P4 body witness, including the after-window repeat. `p4/tools/isr-proof.cjs` gains the fourteen page ids. `deploy/release.mjs` and `site-design-check` defaults are not edited (P3 8.2). The cold path stays a cold player slug |
| P4-I-15 | P3 coverage gap: the C-001 fix (`28d3a293`) changed P2 SD tables and no P2 page was recaptured (P3 EYEBALL "Coverage gaps") | Optional: one SD `/players/martin-leslie-9175` recapture at 1440 and 834 in the P4 pass, for the owner eyeball. The reviewer may strike it |
| P4-I-16 | E8 at the loopback stage | In P3 the owner chose verbatim "skip loopback E8, run it only on DEV". That was an owner choice for P3 and is **not presumed** for P4: the launch brief asks again (S4b row) |

## 2. Files per route and primitive (expected; S1 confirms)

Dispatchers live in `src/components/site-design/pages/<Name>Design.tsx` and presentations in
`src/components/site-design/<design>/pages/<Name>.tsx`. Page ids (`data-ds-page`) are given in brackets.

| Route | `page.tsx` (lines at `033347cb`) | Presentation `<Name>` [page id] | Classic pieces reused or mirrored |
|---|---|---|---|
| `/records` | `src/app/records/page.tsx` (77) | `RecordsIndex` [`records-index`] | card grid, `settings.pageIntros.records`; no `Breadcrumbs` (CA shell trail) |
| `/records/[category]` | `src/app/records/[category]/page.tsx` (387) | `RecordCategory` [`record-category`] | `Breadcrumbs`, `JsonLd` `itemListSchema` (`:192`), `TableFilters`, `FilterErrors`, `SortableTable`, `CollapsibleTable`; `formatRoundShort` on match boards |
| `/records/after-the-siren` | `.../after-the-siren/page.tsx` (159) | `AfterSiren` [`records-after-siren`] | `Breadcrumbs`, `OccurrenceNote` text (`:30-43`), tables |
| `/records/coaches` | `.../coaches/page.tsx` (161) | `CoachRecords` [`records-coaches`] | `Breadcrumbs`, tables |
| `/records/family` | `.../family/page.tsx` (113) | `FamilyRecords` [`records-family`] | `Breadcrumbs`, tables |
| `/records/father-son` | `.../father-son/page.tsx` (127) | `FatherSon` [`records-father-son`] | `Breadcrumbs`, tables |
| `/records/first-kick-goal` | `.../first-kick-goal/page.tsx` (374) | `FirstKickGoal` [`records-first-kick-goal`] | `Breadcrumbs`, highlights, `RoundLabel` (P4-I-2), `TableFilters`, `FilterErrors`, `UnmatchedPlayer` |
| `/awards` | `src/app/awards/page.tsx` (272) | `AwardsIndex` [`awards-index`] | cards (Brownlow card to `/brownlow`), `SortableTable`; no `Breadcrumbs` |
| `/awards/[slug]` | `src/app/awards/[slug]/page.tsx` (489) | `Award` [`award`] | `Breadcrumbs`, filters, `UnmatchedPlayer`, nomination tables (Rising Star) |
| `/awards/[slug]/[season]` | `.../[slug]/[season]/page.tsx` (280) | `AwardSeason` [`award-season`] | `Breadcrumbs`, season pager `nav.pagination` (`:264-272`), members and nominations (P4-I-8) |
| `/brownlow` | `src/app/brownlow/page.tsx` (308) | `BrownlowIndex` [`brownlow-index`] | two independent filter forms with carried hidden values; anchors `#brownlow-leaders`, `#brownlow-winners`, `#multiple-winners`; no `Breadcrumbs` |
| `/brownlow/[year]` | `src/app/brownlow/[year]/page.tsx` (164) | `BrownlowYear` [`brownlow-year`] | `Breadcrumbs`, `JsonLd` (`:88`), shared-winner subtitle (`:101-111`), eligibility note `data-brownlow-recorded-eligibility` |
| `/hall-of-fame` | `src/app/hall-of-fame/page.tsx` (254) | `HallOfFame` [`hall-of-fame`] | `Breadcrumbs`, filters, `UnmatchedPlayer` |
| `/honour-teams/[slug]` | `src/app/honour-teams/[slug]/page.tsx` (116) | `HonourTeam` [`honour-team`] | `Breadcrumbs`, `UnmatchedPlayer` |

| Unit | Files |
|---|---|
| Page branches | the fourteen `page.tsx` files: I-1 branch only (imports, one resolver call, one conditional return). Classic JSX and every data, metadata and static-params export stay byte-identical |
| Prop types | `src/components/site-design/pages/types.ts`: one type per route from the row types the page already imports |
| Primitives | reuse `StatValue`, `ClubIdentity` (slug form), `DsStatTable`, `NotRecordedKey`, `PinnedColumnTable`, `StatGroupSwitcher` where useful; `RoundLabel` gains `href` (P4-I-2); new primitives only if S1 shows the need |
| CSS | `src/styles/designs/<design>.css`, or a split per P4-I-11 |
| Manifest | `src/lib/site-design-coverage.ts`: the fourteen routes for each design as it lands; readiness unchanged |
| Carried LOWs (if ruled in) | `club-archive/pages/club-eras.tsx`, `club-archive.css`, `stats-desk/pages/SeasonYear.tsx` (P4-I-12) |
| Host kit | `issues/open/AFLDB-ISSUE-388-evidence/p4/tools/`, copied from `p3/tools/` and adapted (section 10) |

Not touched: `src/app/layout.tsx`, `SiteFrame`, the Classic branch of any page, `src/search/**`, any SQL or query file,
middleware, auth, `deploy/**`, `next.config.ts`, Classic CSS (`globals.css`, `themes.css`, `layouts.css`).

## 3. Classic no-change argument and declared differences

1. The root layout and `SiteFrame` are not edited.
2. In each P4 `page.tsx`, everything before the new conditional and the Classic `return` stay byte-identical. This is pinned
   by the generalised invariant test (P3 8.1), with insertion points recorded at S1a from `033347cb`, and by a one-time
   `git diff 033347cb -- <fourteen files>` with zero deleted lines.
3. With Classic built and Draft Mode off, `getEffectiveSiteDesign()` returns `'classic'` without reading a cookie, so the
   conditional never fires.
4. The presentations are separate modules. Their CSS joins files that already ship inert on every route.
5. No new font family, weight or preload. E1 re-runs the "no design font on a Classic page" check.

**Declared differences 3.6 (1)-(8) as they apply in P4.**

| Item | Applies to P4 as |
|---|---|
| (1) stylesheet links and bytes | Bytes grow; recorded per phase. The link count changes only if P4-I-11 splits a file |
| (2) the two staff catch-all route rows | Present in base and candidate alike; route tables compare identical |
| (3) `/admin/settings` Site design section | Staff; compared by computed style and recorded hash only |
| (4) staff-prefix 404 in the Classic staff frame | Unchanged since P1a |
| (5) design-face reflow on first use | Design frames only; fonts are loaded before each measurement |
| (6) Classic `next/font/local` tokens | In base and candidate alike; differs only against P1.0 |
| (7) `/privacy` table wrap | Not a P4 route; affects only P1.0 comparisons of `/privacy` |
| (8) `/seasons/[year]` chunk fold or split (reworded, issue plan rev 28) | The `UnmatchedPlayer` chunk may be folded into the page chunk or split out (one async chunk script more or fewer, same 7,007 bytes of code); anything else goes to the owner |

Any other Classic difference is a FAIL until the owner accepts it (P4-I-6).

**Comparison base:** `033347cb`, which is the merge-base with `main` and has the same code as `a3dd404c`. It is built the same
day against the same database. The phase report lists the non-388 commits between anchor and base (none at drafting time).

## 4. Tests (existing homes first, CLAUDE.md section 10)

| Suite | P4 cases |
|---|---|
| `tests/format.test.ts` | Brownlow in each design (P4-I-1 (a)); `RoundLabel` `href` form: link on the source label only, aside outside the link, null label prints the dash; any new primitive |
| `tests/site-design.test.ts` | Invariant generalised to the fourteen pages (one `P4_PAGES` list or the P3 block extended, not copied; no-guard pages named at S1a); manifest; scope grammar; the `position: relative` test extended to `.ds-ca-classic-table` (R8-388-02); FR fit CSS test for P4 tables |
| `tests/site-design-parity.test.ts` plus `tests/site-design-parity/<design>.ts` | One case per P4 route. New fixture modules `fixtures-records.ts`, `fixtures-awards.ts` and `fixtures-brownlow.ts` sit beside the P2/P3 fixture modules, so no new suite is added. The cases check: not-recorded and zero cells by (table, row, column) (P3-F2); row order (P2PR-02); per-row identity links (P3-F3); Brownlow text; round aside text per row (P4-I-2); anchors; dash wording in design keys and captions (P2PR-01) |
| `tests/family-records-surfaces.test.ts` | Renders `/records`, `/records/father-son` and `/records/family` (`:103-145`), so it gains `vi.mock('@/lib/site-design', ...)` returning `'classic'` (lesson R6-388-01 / R7-388-01) |
| `tests/seo.test.ts` | `/brownlow/[year]` non-canonical seasons still throw not-found before the branch; no change expected |
| `tests/settle-season-revalidation.test.ts` | `:730-735` asserts `/awards/[slug]/[season]` has no `generateStaticParams`; the branch adds none |
| `tests/integration/brownlow-pending-projection.test.ts` | Renders `BrownlowYearPage` (`:335`, `:345`), so it gains the resolver mock. It needs a `_test` database, so it is declared not run unless authorised (P3 precedent for integration suites) |
| `tests/admin-nav/site-design-capture.spec.ts` plus a `site-design-capture-p4.ts` helper | P4 passes from `AFLDB_E2E_CAPTURE_ROUTES`: E3 to E6 and E9 live checks |
| `tests/admin-nav/site-design-preview.spec.ts`, `tests/e2e/responsive-nav.spec.ts` | Unchanged; preview run with SD for 5.5 |

**Focused run** at S1, S2 and S5: `npx vitest run tests/format.test.ts tests/site-design.test.ts
tests/site-design-parity.test.ts tests/coach-profile-route.test.ts tests/seo.test.ts tests/coaches.test.ts
tests/settle-season-revalidation.test.ts tests/club-comparison-view.test.ts tests/family-records-surfaces.test.ts`. Also
`npm run typecheck` and `npm run lint:gate`. Before records, one full DB-free `npx vitest run`; its environmental failures are
compared with the P3 set. `npm run build` runs once per host build.

## 5. Instances (looked up read-only before S1; `p4/tools/dev-instances.cjs` writes `p4/instances.json`)

The candidates below are unverified; the lookup replaces this list with real instances.

| Route | Instances to find |
|---|---|
| `/records/[category]` | Every key of `RECORD_CATEGORIES`, or at least one career board, one single-match board (round column), `most-goals-in-a-season` and `most-brownlow-votes`; an unknown category (404); a filter with no result |
| `/records/first-kick-goal` | A row whose aside shows (a 2024 or later source round that differs from AFLDB's); a row with no aside; a row with no linked match; the player whose profile honour shows the same aside (cross-route check); an empty filter |
| `/records/after-the-siren`, `/coaches`, `/family`, `/father-son` | Default; a row with no linked match or no opponent |
| `/awards/[slug]` | `rising-star` (nominations); one other award; one honour-team award; `brownlow-medal` (308 to `/brownlow`); an unknown slug (404) |
| `/awards/[slug]/[season]` | A Rising Star season with a statistic not collected (`shownStats` short, null cells); an honour-team season with positions; `brownlow-medal/<year>` (308); an empty season (404) |
| `/brownlow` | Default; leaders filter with no result; winners filter by club; a winner row with no club slug, if any |
| `/brownlow/[year]` | A shared count (2003); a year with "Recorded ineligible" rows; an early year (1924); a no-medal year (404); a pending year (404) if DEV has one; a row with a null games or vote rank, if any |
| `/hall-of-fame` | Default; a filter with no result |
| `/honour-teams/[slug]` | Each team slug or a representative two; an unknown slug (404) |
| P2 player profile | One player per Brownlow absent state (P4-I-1 (d)) |
| Cold slugs | The 5.4 item 4 player and the `site-design-check` on-demand slugs, all unused since the last build (continue P3's list) |

## 6. Visual evidence declaration (5.3; before any apply)

- **Viewports:** 1440x900, 834x1112, 390x844. **Schemes:** stored light and stored dark on every capture.
- **Consent:** declined from the start, so no banner covers content (R7-388-14, recorded as a departure from 5.6 item 3).
  One unanswered frame per design at 390 and 1440 checks banner placement.
- **Screens (per design, anonymous, on the env-unready design builds):** the section 5 instances of the fourteen routes. Each
  design at 1440 and 390 covers every instance; 834 covers one instance per route. Classic: the same instances on the
  candidate against base (E1).
- **States:**
  - each filterable route's empty-filter state;
  - each wide table at 390 after a horizontal scroll;
  - first-kick-goal rows with and without the aside;
  - the shared 2003 Brownlow count;
  - "Recorded ineligible" rows;
  - Rising Star nominations with `n/r` cells;
  - the 404 for an unaccepted Brownlow year in each design frame;
  - the Brownlow pending, no medal and not recorded cells on the P2 instance (P4-I-1 (d));
  - the `/brownlow#brownlow-winners` anchor in view;
  - CA with one visible trail.
- **Reference board per frame:** none (P4-I-7). Every frame is "no reference; composed from the design's primitives; owner
  eyeball at phase exit". The 6a-4 criteria and the P3 contact-sheet format apply. Each reviewer lists its coverage gaps.
- **Output:** `reports/ui-evidence/2026-12-<dd>-issue388-p4*/`, hashed in `p4/SHA256SUMS`. `afldb-closure` runs the visual
  checklist from captures. Otherwise the frame is `VISUAL: UNVERIFIED` with a diagnosis. No prose approval.

## 7. Steps

| Step | Owner | Scope | Acceptance |
|---|---|---|---|
| S0 | `afldb-reviewer` | Launch review of this plan | No CRIT/HIGH; dispositions in issue plan 7i; CRIT or HIGH goes to the owner |
| Instances | orchestrator | Section 5, read-only `afldb_dev` | `p4/instances.json` |
| S1a | worker A1 | `pages/types.ts`; fourteen dispatchers; one stub per design per route (Classic `h1`, JSON-LD equal and in order, `data-ds-page`); fourteen page branches; generalised invariant; resolver mocks (section 4); `RoundLabel` `href`; carried LOWs if ruled in; the P4-I-11 decision input (line projection) | focused vitest, typecheck, lint gate |
| S1b | worker A2 (after S1a) | Parity fixtures and cases for the fourteen routes; per-design `it.todo`; writes the per-route parity table into this plan as section 11 before S2 | parity file green for Classic self-tests |
| E1-early | orchestrator | Base `033347cb` and candidate Classic builds on the host: route table, normalised HTML of the fourteen Classic instances, link count, CSS bytes, script and chunk count per route | an added script or a chunk change stops S2 and goes to the owner (P4-I-6) |
| S2 | workers B (FR), C (SD), D (CA) in parallel | Only `<design>/pages/*`, that design's CSS and `tests/site-design-parity/<design>.ts`. Disjoint files; anything shared escalates to the orchestrator | focused vitest, parity green per design, CSS scope test |
| Manifest | orchestrator | A design's fourteen routes join `SITE_DESIGN_COVERAGE` when it lands | site-design test |
| S3 | worker E | Capture spec P4 passes; host kit `p4/tools/` | spec lists the new tests |
| S4a | orchestrator | DEV host loopback builds base, cand, fr, sd, ca; E1, E3-E7, E9 | evidence `p4/` |
| S4b | orchestrator | E8 on the loopback candidate, **or skipped** if the owner chooses DEV-only E8 again (P4-I-16); admin 21 per section 9 | censuses before and after |
| S5 | `afldb-closure` | Independent typecheck, focused tests, lint gate, applied vs intended, visual checklist | flag report |
| S6 | orchestrator | Records, push, PR, end-gate code review, merge, DEV deploy (section 8), E7/E8 on the cluster, cleanup, contact sheets; stop for the owner | trackers synchronised |

Escalation follows CLAUDE.md section 15. **Parallel work:**
- S2 workers own disjoint files.
- Each host build has its own disposable workspace and loopback port in 3890-3899. Builds run at most two at a time, and
  servers start with `AFLDB_POOL_MAX=3` (P3 kit fix; five 4-worker servers exhausted `afldb_dev` connections).
- Never ports 3100 or 8090.

## 8. Exit criteria

| # | Criterion | How |
|---|---|---|
| E1 | Classic equals base | Route tables; normalised HTML of the baseline routes and the fourteen Classic P4 instances (frozen normaliser, then email redaction); computed style; no design font request; link count and CSS bytes recorded; data-free routes also against P1.0 |
| E2 | Tests | Section 4 focused list; typecheck; lint gate; one full DB-free run |
| E3 | Captures | Section 6 on the design builds: 0 hydration errors, 0 pages scrolling sideways (`documentElement.scrollWidth <= innerWidth`), Classic anchors present and the `#brownlow-*` target in view, exactly one visible CA trail |
| E4 | **Round asides consistent** (section 4) | Parity per row on first-kick-goal (aside text set equal to Classic); after-the-siren, record boards and nominations keep Classic's round text and add no aside; the cross-route check (P4-I-2) live in each design |
| E5 | **Brownlow absent states keep their text** (section 4) | P4-I-1 (a) unit case; (b) live per row on the Brownlow instances in each design; (c) the unaccepted year answers 404 in each design build; (d) the capture states |
| E6 | Not-recorded and zero cells | Parity and live by (table, row, column), keyed on table and column, never a route-wide column set (P3-F2); row order equal to Classic's server order (copy, then sort; P2PR-02); each Classic per-row player, club or match link present on the same row (P3-F3); captions and keys say the design glyph (P2PR-01) |
| E7 | Live-path proof 5.6 items 1-5 per design | Item 1 route tables; item 2 `site-design-check --expect <design>` with caching and on-demand slugs, plus the body assertion `data-ds-page` on every P4 instance (absent on Classic); item 3 anonymous captures; item 4 `/afldb-design-check-404` with no hydration error; item 5 `<title>`, canonical, robots, `h1` and JSON-LD equal to Classic, plus the `brownlow-medal` redirects unchanged. On loopback and again on the DEV cluster after the deploy |
| E8 | 5.4 items 1-5 and 5.5 with SD | Witnesses `/seasons/1964`, `/clubs/fitzroy` and `/brownlow/<year>` (P4-I-14); the cold slug; the after-window repeat on the 3,600 s routes; preview 8/8 and sign-out. Where it runs (loopback, DEV, or both) is the owner's launch decision |
| E9 | Layout fit | Wide tables in a focusable named scroll region at 390 and 834 with `position: relative` (P2-F6, I-6); FR desktop tables fit at 1440 (`min-width: 0` plus a wrapping text column under `(min-width: 1000px)`, CSS test; P2-F11); table notes in a `figcaption` outside the scroll region (P2-F10); every `TableFilters` text placeholder fits its input, measured with `getComputedStyle(input, '::placeholder')` (P2-F8) |
| E10 | Closure, PR, review, merge, DEV deploy, owner eyeball | Closure flag report; end-gate code review of the full branch diff; merge; section 8 deploy; tagged-row cleanup; contact sheets. P4 exits only on the owner's acceptance and the confirmed deactivation of admin 21 (if it was used) |

`p4/README.md` keeps a "State in this run" column for E1-E10 (R7-388-16). Phase state is reported as "implemented; exit
criteria PENDING" until E10.

## 9. DEV deploy route (after merge, in the owner-approved window)

The deploy goes only through the current `deploy/sync-dev.ps1` on the release route (ISSUE-392), as in P3
(`p3/results/dev-execute-console.txt`).

1. Make a **fresh verified DEV backup no older than 12 h**. `p4/tools/dev-deploy-host.sh` makes it in a disposable workspace
   `/mnt/ssd/afldb-i388-p4-dev-<UTC>` and it must read `BACKUP-VERIFIED`. The workspace holds the merged checkout and a 0600
   `.env` copy.
2. Run the pinned `-Phase assess`, then `execute`, with: `-ExpectedRevision <merged main>`, `-ExpectedBranch dev-v2-main`,
   `-RemoteRef dev-v2-main`, the approval window, `-BackupDir <that backup>` and `-SiteDesignPlayer alan-ruthven-174`.
   - Never redirect or pipe its output in PowerShell (ISSUE-390).
   - If the opening `git fetch --prune` hangs, kill only its ssh child.
3. Expect `STATUS PASS` and `SITE DESIGN CHECK PASS classic`.
4. Then:
   - run `site-design-check --expect classic` on the four workers;
   - run E7 on the cluster;
   - run E8 on the cluster through `http://localhost:3100`, with admin 21, if the owner chose it;
   - delete the deploy workspace and record the deletion.

The stored design stays Classic. Evidence: `p4/results/dev-*` and the P4 README.

**Admin 21 sequence:** P3 section 9, binding.
- Stop and ask via the main session.
- The owner reactivates admin 21 in `/admin/admins`.
- Then: census guard (enabled, 0 active) → reset on id 21 with `tools/admin/create-admin.ts` → sign-ins → checks → revoke
  every session → census (0 active, 0 not revoked) → shred the secrets and prove them absent.
- The owner deactivates it afterwards. Self-deactivation is refused. Never deactivate by SQL, never script under the owner's
  account, never create an admin.
- Abort path: any failure still revokes, runs the census and asks the owner to deactivate.
- The after-window repeat keeps the account enabled for over an hour; the request says so.

## 10. Lessons and kit (binding from S1; static checks where one exists)

- **CSS:**
  - Descendant space after the wrapper selector; a static test refuses a `ds-` page class compounded onto it (P2-F5).
  - Every scroll region and card container is `position: relative`, and the static test covers the classes P4 adds
    (P2-F6, R8-388-02).
  - FR desktop fit at 1440 (P2-F11).
  - Scope any rule that touches a shared class to P4 `data-ds-page` ids (P3 C-001).
- **Markup:**
  - Notes go in a `figcaption` outside the scroll region (P2-F10).
  - Captions and keys say `n/r` (or CA `not rec.`), never a dash (P2PR-01).
  - Sort a copy; keep Classic's row order (P2PR-02).
  - Keep Classic's per-row identity links in every variant (P3-F3).
  - Anchors keep Classic's ids (R7-388-10).
  - Non-statistic absences keep Classic's words.
- **Harness:**
  - Statistic filters are keyed on table and column (P3-F2).
  - Placeholder fit is measured on `::placeholder` (P2-F8).
  - Any pass that uses `/search` or a header search dismisses the suggestions before clicking a result (P2-F7). No P4 pass
    needs `/search`, so the expected tagged-row count is 0.
- **Chunks:** a Classic chunk repartition is reported to the owner first; 3.6 (8) is the precedent (P3-F1), not a licence.
- **Kit (copied from `p3/tools/`, fixes kept):**
  - `run.sh` shred (P2-F12);
  - the `dev-deploy-host.sh` fresh-workspace check (refuse an existing path; ignore `out/`);
  - the `isr-proof.cjs` loopback guard (P2PR-03);
  - `search-log-cleanup.cjs` with `--delete 0` allowed (it still verifies db, tag and count);
  - `seo-compare.cjs` stripping React `<!-- -->` separators (P2-F9);
  - style compare over the union of capture keys;
  - servers at `AFLDB_POOL_MAX=3`, builds two at a time.
- **Tag:** `afldb-issue388-p4` everywhere in `p4/tools`.
- **Host:**
  - Disposable workspaces `/mnt/ssd/afldb-i388-p4-<label>-<UTC>`; commits shipped as a git bundle; `npm ci --include=dev`.
  - A 0600 copy of `/home/arm/projects/afldb/.env`.
  - Playwright inside the workspaces.
  - Servers stopped and workspaces deleted at the end, recorded.

## 11. Parity table (S1b writes it here before S2; binding for S2)

To keep this file under the 500-line ceiling, S1b writes the table into the companion file
`documentation/plans/PLAN-issue388-p4-parity.md` (created with `new-file`), which is binding for S2 as this section. S1b fills in, per route: tables, row keys, statistic, text, Brownlow and round columns, Classic default order and
sort keys, sections and anchors, and the per-Classic-component reuse decision (decided once for all three designs).

## 12. Records

- **Issue plan:** state line, revision rows, section 4 P4 row, a new 7i (launch-review dispositions and P4 findings) and the
  resume point.
- **Trackers:** `issues.md` ISSUE-388 entry and the Open Issues table; `IssuesIndex.md`; `CHANGELOG.md` `Unreleased`. The
  entry says the fourteen routes have design presentations; none is selectable as live.
- **Evidence:** `issues/open/AFLDB-ISSUE-388-evidence/p4/README.md` with the criterion table, builds table and `SHA256SUMS`.
  It holds no staff HTML and no `@` address (searched before each commit), plus `EYEBALL-<date>.md` with the contact sheets
  and the LOW list.
- **Documentation:** `doc-index` and `doc-check` after each review artefact.
- **Returns:** `.phaneslight/returns/issue388-p4-<date>/`, verbatim, one file per return, persisted before the next dispatch.

## 13. Authorisation for this run (owner, 11 Dec 2026, as given to the orchestrator; R9-388-07)

1. **Commands, "Approve as listed":** workstation build, test and Git commands; disposable DEV-host workspaces and loopback
   servers; read-only `afldb_dev` queries; tagged `afldb-issue388-p4` search rows, deleted at the end in one verified
   transaction on `afldb_dev` only, checking the database name and the expected count, with before and after counts
   recorded; `node .phaneslight/scripts/cli.js doc-index` and `doc-check`; parallel workers on disjoint files. Production,
   untagged DB writes and creating admin accounts stay excluded.
   **Host steps mapped to decision 1:** disposable workspaces `/mnt/ssd/afldb-i388-p4-<label>-<UTC>`, commits shipped as a
   git bundle, `npm ci --include=dev`, a 0600 copy of `/home/arm/projects/afldb/.env`, `npm run build`, loopback servers on
   3890-3899, Playwright inside the workspaces.
2. **E8, "DEV-only E8":** skip the loopback E8 (S4b), recorded as skipped by owner ruling in 7i and the evidence README.
   Run straight through to merge, the DEV deploy and E7 on the DEV cluster, then STOP and report to the main session that
   admin 21 needs reactivating; do not touch admin 21 before that. After the main session says it is reactivated: census
   guard (`p2/tools/admin21-census.cjs`, read-only, or the P4 driver phases); password/TOTP reset on the existing id 21 with
   `tools/admin/create-admin.ts`; E8 on DEV (5.4 items 1-5 with the SD witness, the cold slug and the after-3600 s check;
   5.5 8/8 and sign-out through `http://localhost:3100`); revoke every session, census (0 active), shred the secrets and
   prove them absent. The 3600 s wait is used to prepare the records. The owner deactivates admin 21 afterwards
   (self-deactivation is refused; never by SQL; never scripted under the owner's account).
3. **End gate, "Through merge and DEV deploy":** commit, push, PR via the GitHub API with the stored git credential (no
   `gh`; the token never printed); `afldb-reviewer` code review of the full branch diff; `afldb-closure` re-check; merge with
   a head-SHA guard after validation, verified through the API and a fetch; a fresh restore-verified DEV backup no older
   than 12 h; `deploy/sync-dev.ps1` `-Phase assess` then `execute` with `-ExpectedRevision <merged main>`,
   `-ExpectedBranch dev-v2-main`, `-RemoteRef dev-v2-main`, an approval window set by the orchestrator, `-BackupDir`,
   `-SiteDesignPlayer alan-ruthven-174` (output never redirected or piped; a hung `git fetch --prune` has only its ssh child
   killed); E7 on the DEV cluster; the admin 21 stop; E8; the tagged-row cleanup; a records PR (issue plan, `issues.md`,
   `IssuesIndex.md`, `CHANGELOG.md`, `p4/README.md`, `SHA256SUMS`, `p4/EYEBALL-<date>.md` with contact sheets) merged and
   verified; every DEV workspace deleted. Stop for the owner's contact-sheet acceptance and admin 21 deactivation; P4 exits
   only on those. Any new Classic chunk repartition or other undeclared Classic difference goes to the owner (as P3-F1),
   with independent work continuing where possible.
4. **Rulings carried from the launch review:** section 15.

## 14. Risks

- **Size.** Fourteen routes against P3's ten, and `/awards/[slug]` (489 lines) and `/records/[category]` (387 lines) have
  many sections. Each design must cover every Classic section or declare an omission. The parity harness compares section
  headings.
- **Stylesheet growth** (P4-I-11). Measured at S1. A late split forces a shell change and a new E1-early run.
- **Two independent filter forms on `/brownlow`** carry each other's values as hidden inputs (`page.tsx:43-53`). A design
  that drops a carried input silently clears the other table's filters. The capture spec submits each form and checks that
  the other form's values survive.
- **Classic chunk repartition** from the client components reused on more pages (P4-I-6). E1-early catches it before S2.
- **Context.** The orchestrator hands off at a safe checkpoint near its ceiling, with the resume point in issue plan 7i.
- **DEV state.** If `seasons.match_count` / `club_count` are still NULL on DEV (P3 lookup F-001), every design prints the
  same nothing as Classic; this is not P4 scope.

## 15. Launch review amendments (S0, 11 Dec 2026; binding)

Review `documentation/plans/PLAN-issue388-site-designs-REVIEW-p4.md` ("artefact"): **PASS-WITH-MED**, 0 CRIT, 0 HIGH, 8 MED,
6 LOW, 2 INFO. Every MED is accepted as the artefact recommends; its detail sections 3.1-3.5 are binding text of this plan.
Return persisted in `.phaneslight/returns/issue388-p4-20261211/01-reviewer-S0-launch-review.md`.

### 15.1 Rulings

P4-I-4, -5, -7, -8, -10, -13 accepted. P4-I-1, -2, -3, -6, -11, -12, -14 accepted with amendment; P4-I-9 ruled `StatValue`;
P4-I-15 kept; P4-I-16 answered by the owner (DEV-only E8, S4b skipped).

- **P4-I-1:** (a) seven `formatBrownlow` inputs (adds `complete` with `0`, which prints `0`), each design cell
  `data-ds-kind="brownlow"`, never `StatValue`, never `[data-not-recorded]`. (b) the `brownlow` and text cells of artefact
  3.1 (games struck: R9-388-01). (c) as written: status 404, design frame present, no `data-ds-page="brownlow-year"`. (d)
  the three states are captured on P2 player-profile instances in each design; a state with no DEV instance is declared
  "no live instance; unit case (a) only" and is never produced by a write.
- **P4-I-2 / E4 (R9-388-08):** per row, keyed on the row id, never a set: each design's round cell text (label plus aside)
  equals Classic's on the same row, for the list and for both highlight tiles (Earliest, Most recent). After-the-siren,
  record boards and nominations: round text equal per row and no `AFLDB Round` string anywhere on the page. Cross-route
  check on one linked player with an aside; if DEV has no first-kick-goal row with an aside, the fixture case stands and the
  live check is declared "no instance". `RoundLabel` `href` is optional and nullable; the existing cases at
  `tests/format.test.ts:631-645` stay unchanged.
- **P4-I-3 / anchors (R9-388-04):** each design keeps every id of artefact 3.2 (`/brownlow` has six: `brownlow-leaders`,
  `brownlow-winners`, `multiple-winners`, `leaders`, `winners`, `multiple`). The parity fixtures declare the id list per
  route. The capture spec submits one filter per filterable route (`/brownlow` both forms, `/records/<category>`,
  `/records/first-kick-goal`, `/awards/<slug>`) in each design and asserts the fragment target exists and is in view; on
  `/brownlow` it also asserts the other form's carried values survive.
- **P4-I-6 (R9-388-05, -10):** the client components are `SortableTable`, `UnmatchedPlayer` and `ReorderableSections` only;
  `CollapsibleTable` and `TableFilters` are Server Components. E1-early on stubs cannot see S2's imports, so **E1-mid** is
  added: when the first design has landed its fourteen bodies, the Classic candidate is rebuilt on the host and its script
  and chunk counts on the P4 instances compared against base; a difference goes to the owner then, while S2 continues. S1a
  stubs import no client component (orchestrator decision: the partition is decided by the bodies, and E1-mid measures it).
- **P4-I-9 (R9-388-01):** games is a `stat` column on `/brownlow/[year]` (nullable) and on `/brownlow` leaders. Vote rank,
  votes and medals stay Classic text as `brownlow` cells. Fixture rows with `games: null` and `games: 0`; one leader with
  `medals: 0` printing `—` with no not-recorded hook. The design key describes `n/r` only.
- **R9-388-02, -03 (column kinds):** artefact 3.1 is the column-kind table S1b copies into section 11:
  `/records/most-brownlow-votes` value is `brownlow` (`formatNumber`); other record boards' values `stat`; award winners'
  votes on `/awards/[slug]` are `text` (`w.votes ?? —`, Classic's muted dash), shown under `showVotes` passed as a prop;
  nomination stat line `stat`, nomination round `text`; `/records/coaches` win % a formatted stat with null and `0`
  fixtures; hall-of-fame years and career `text`.
- **R9-388-06:** fixtures and E7 item 5 add `/records/most-goals?club=<slug>` (filtered with rows) and a single-match
  board: `ItemList` JSON-LD absent on both, robots `noindex` on the filtered one, equal to Classic. The dispatcher receives
  the condition's inputs from the page, never a recomputed condition.
- **P4-I-11 (decided at S1 by the orchestrator, 11 Dec 2026): no split in P4.** The files are 2,075-2,140 lines; P3's ten
  routes added about 250 lines per file, so fourteen routes project to about 2,500-2,700, well below the ~4,000 threshold.
  No split after S2 is dispatched; a file that passes the threshold during S2 is carried as LOW and split as P5's first S1
  act. P2-F3 stays a LOW.
- **P4-I-12 (R9-388-11):** S1a folds in R8-388-02 (`position: relative` on `.ds-ca-classic-table` at 900px and wider, F6
  static test extended to the class) and R8-388-03 (SD `SeasonYear.tsx:57` prints Classic's raw `clubCount`). R8-388-01
  stays a recorded LOW with no work. Proof: the extended F6 test, the P3 parity cases in the focused run, recaptures of SD
  `/seasons/1911` at 1440 and 390 and one CA coach frame at 1440. The `/clubs/fitzroy` recapture is struck.
- **P4-I-14 (R9-388-14):** the `/brownlow` body witness is a past accepted year, **2003**, never the current season (settle
  revalidates `/brownlow/<current season>`). The `/records`, father-son and family presentations keep database-reading
  modules out of their import chain (`tests/family-records-surfaces.test.ts` mocks `@/db/client` as a bare function).
- **P4-I-15 (R9-388-13): keep** as a control against P4 CSS reaching P2 pages: SD `/players/martin-leslie-9175` (or another
  P2 instance with an accepted P2 frame) at 834 and 1440, compared with the accepted P2 frame.

### 15.2 Steps and criteria as amended (R9-388-05, -07, -08)

- **Step table:** S4b is **skipped by owner ruling 11 Dec 2026** ("DEV-only E8"). E1-mid sits between S2's first landing
  and S4a. S6 order: commit, push, PR through the GitHub API; `afldb-reviewer` end-gate review of the full diff;
  `afldb-closure` re-check (S5 runs before the PR and again after any review fix); head-SHA-guarded merge; backup; assess and
  execute; E7 on the cluster; admin 21 stop; E8; tagged-row cleanup (run even at an expected 0, on `afldb_dev` only, before
  and after counts); records PR; every DEV workspace deleted; stop.
- **E1** names E1-early, E1-mid and the S4a run. **E5** is (a) seven inputs; (b) the `brownlow` and text cells of artefact
  3.1 per row, live, on the Brownlow instances and on `/records/most-brownlow-votes`; (c) and (d) as 15.1. **E7 item 5** adds
  the R9-388-06 instances and the two `brownlow-medal` redirects (status and `Location`). **E8** runs once, on the DEV
  cluster after the deploy and E7, with witnesses `/seasons/1964`, `/clubs/fitzroy` and `/brownlow/2003`; the after-window
  repeat on the 3,600 s routes (`/seasons/1964`, `/brownlow/2003`). **E10:** any Classic difference outside 3.6 (1)-(8), a
  chunk repartition included, goes to the owner before it is accepted. An E8 failure is found after the merge and the
  deploy, a consequence the owner accepted with DEV-only E8.

### 15.3 Invariant lists (R9-388-09, verified by the artefact at `b06f56ad`; S1a re-pins line numbers)

- **No guard (9):** `/records`, `/records/after-the-siren`, `/records/coaches`, `/records/family`, `/records/father-son`,
  `/records/first-kick-goal`, `/awards`, `/brownlow`, `/hall-of-fame`.
- **Guarded (5), branch after the last guard:** `/records/[category]` `:92`; `/awards/[slug]` `:76`;
  `/awards/[slug]/[season]` `:89`; `/brownlow/[year]` `:70`; `/honour-teams/[slug]` `:52`.
- **No `searchParams` (9):** `/records`, `/records/{after-the-siren,coaches,family,father-son}`, `/awards`,
  `/awards/[slug]/[season]`, `/brownlow/[year]`, `/honour-teams/[slug]`.
- **Insertion before the Classic `sections` array** where the page builds one: `/brownlow` after `:72`,
  `/records/first-kick-goal` after `:107`, `/awards/[slug]` after `:131`, `/awards/[slug]/[season]` after `:101`;
  `/brownlow/[year]` after `:74`; `/records/[category]` after `:178`. S1a pins the others. Test length 15 to 29 pages.

### 15.3a Orchestrator rulings during S1

- **P4-O-01 (MED, resolved at S1b, 11 Dec 2026):** `/records/father-son` `fatherGames`, `sonGames` and `combinedGames` are
  `text` cells, Classic verbatim (`formatNumber` or `—`): NULL there means a side not linked to an AFLDB player, not a
  statistic not recorded, so no `StatValue` and no `data-not-recorded` (same reasoning as R9-388-03). S1b's spec and fixture
  corrected before S2; `/records/family` `combinedGames` is never NULL and stays `stat`.
- **P4-E1-mid-F-001 (MED, owner; 11 Dec 2026):** at `bf651aa8` the Classic `/seasons/[year]` instances load one more async
  chunk script than base (13/12 scripts, 10/9 chunks): the 7,007-byte client chunk is split back out of the season page
  chunk (135 bytes), the exact pre-P3 shape that P3-F1 folded. **Accepted by the owner, 11 Dec 2026** ("accept P4-F-001,
  reword declared difference 8 as recommended"): 3.6 (8) reworded (issue plan rev 28, table in section 3). E1 is judged
  under the reworded (8); S4a re-measures at the final head, and a split or fold differing in anything but this chunk (other
  code bytes, another route) is a new owner item. Issue plan 7i.

### 15.4 LOW and INFO (no work beyond what is stated)

R9-388-10 (row corrected above); R9-388-12 (the integration suite gains the resolver mock; 7i records the one-suite command
`npx vitest run tests/integration/brownlow-pending-projection.test.ts` for the next authorised `_test` run); R9-388-13 and
-14 (above); R9-388-15 (after-the-siren keeps no aside; INFO); R9-388-16 (records work, section 12).
