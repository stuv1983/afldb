<!-- DOC | End-gate code review of PR 62, AFLDB-ISSUE-388 phase P3: site designs for the seasons, clubs, venues and coaches routes -->
<!-- DOC-DATE: 2026-12-11 -->
# REVIEW p3-code: AFLDB-ISSUE-388 P3, PR #62 full branch diff (afldb-reviewer, 11 Dec 2026)

Scope: `8ef7c1af..28d3a293` on `claude/issue-388-p3`, read from the working tree at the head (no Git available to this
tier; the ten page diffs are taken from `issues/open/AFLDB-ISSUE-388-evidence/p3/results/page-diff-S1.txt` and re-checked
against the files on disk). Contract: `PLAN-issue388-p3-execution.md` sections 8-10, `PLAN-issue388-site-designs-REVIEW-p3.md`
(R7-388-01 to -22), issue 3.6 and 7h, CLAUDE.md data rules. Read-only: no command run, no code edited.

## 1. Verdict

**PASS.** 0 CRIT, 0 HIGH, 0 MED, 3 LOW, 3 INFO. Nothing here blocks the merge or creates work. The three LOW items are
optional one-to-three-line hardenings that can ride with P4.

## 2. What was checked, by review focus

1. **Classic and the I-1 branch.** All ten pages: one `await getEffectiveSiteDesign()` and one conditional return, after
   the last guard and the last data statement, before the Classic return; `/clubs/compare` branches before the busy
   return. No `cookies(`, `headers(`, `draftMode(` in any page; no new `searchParams` read. `generateMetadata`,
   `revalidate` / `dynamic` exports and the data loading are untouched. `clubSchema` (`clubs/[slug]/page.tsx:188-197` vs
   `:618-627`) and `coachSchema` (`coaches/[slug]/page.tsx:163-170` vs `:185-195`) are built from the same inputs; the
   parity harness compares the JSON-LD. The only read a design adds is `getAllClubsCached()` on the club hub (R8-388-06).
2. **NULL versus zero.** No `?? 0`, `|| 0`, `Number(` or `parseFloat(` on a displayed statistic in any P3 file. The only
   `Number(` is the win-rate formatter, reached after `FormattedStatValue` has tested the source for null. `?? 0`
   appears only as a SORT key for honours and best-and-fairest years, copied from Classic (`ClubHonours.tsx:90`,
   `clubs/[slug]/page.tsx:390`); the cell prints Classic's `—`. Percentages held as strings go through `source` /
   `format` columns in all three designs. Brownlow: season and club medallist votes `formatNumber`, round votes raw,
   all `kind: 'brownlow'`, none through `StatValue` (round votes cannot be null: the query filters `rv.votes > 0`).
   Non-statistic absences (club, premier, category, position, "Not recorded" match row) keep Classic's words.
3. **Identity.** Player links `playerPath(slug, id)`, club links by slug, coach links by `coachId`. Club Archive eras
   group by the row's `identitySlug` (`club-eras.tsx:35-40`), never a year range; only season history sits in an era;
   every lineage-wide table sits under `data-ds-whole-club`. Mergers appear only as Classic's notices and the
   `LineageStrip`; no merged figure. `data-ds-era-link` is withheld from the `isSelf` era (see R8-388-01 for the one
   fallback path). Stats Desk and Footy Record keep Classic's "Played as" test `identitySlug === club.slug`.
4. **Row order.** Every sort is on a copy (`[...rows].sort` in `openingOrder` / `sortedBy`) with Classic's own
   `compareValues`, keyed as Classic's `defaultSort` (ladder rank asc, goals / votes / games desc, coach `lastSeason`
   desc, coach clubs `firstSeason` asc, names asc). Query-order tables are passed through unsorted.
5. **Boundaries and ids.** No `'use client'` added under `site-design/**/pages`; reused client components receive the
   same serialisable props as in Classic. Row keys are unique for the queries read (`getSeasonGoalkickers` and
   `getSeasonTopStats` return one row per player). `StatGroupSwitcher` ids are unique per page (`ladder`,
   `ladder-after-<anchor>`, `season-history`). Era heading `ca-era-<slug>` and `SeasonCards` ids
   `ca-era-<slug>-history-*` do not collide.
6. **CSS.** The P3 blocks define new class names only (`ds-board`, `ds-round`, `ds-reused`, `ds-fr-fit`, `ds-ca-era-*`,
   ...), used only by P3 files. Rules that touch shared classes (`.ds-table`, `.ds-table-scroll`, `.ds-ca-figures`,
   `.ds-card-pair`) are scoped to P3 `data-ds-page` ids (C-001 confirmed at `stats-desk.css:2062-2071`). `.ds-fr-fit`
   rules sit only inside `(min-width: 1000px)` and a test enforces it. See R8-388-02 for one unpositioned scroller.
7. **Accessibility.** Design tables keep `th scope="col"` and a `th scope="row"`; scroll regions are named and
   focusable; the hidden `SeasonCards` variant is `display: none`; one `h1` per page; Classic `h2` titles kept inside
   native `details`. No regression found.
8. **Tests.** The branch-invariant block covers all fifteen pages and scans every presentation module for
   request-scoped reads. No route is left `'todo'`; no `unhookedTables`, `omittedHeadings` or `renamedHeadings` is
   declared by any design; no `.skip` / `.only` in the parity or static suites (the capture spec's skips are
   environment and viewport gates). Helper self-tests prove each P3 assertion fails on a bad input.

## 3. Launch-review amendments (R7-388-01 to -20) in code

| Item | Honoured | Where |
|---|---|---|
| -02 branch invariant, insertion points, zero deleted lines | Yes | `tests/site-design.test.ts:1673-1811`; `page-diff-S1.txt` |
| -03 parity: null on source, `'0.0'`, row order | Yes | `StatValue.tsx:60-75`; `p3-cases.ts:150-159`; `p3-assert.ts:26-34` |
| -04 Brownlow text, never `StatValue` | Yes | `season-tables.tsx:122,141`; `sd-season-parts.tsx:90,179`; `SeasonTables.tsx:126,168`; medallists in each design |
| -06 coach props, selector reused | Yes | `types.ts:379-396`; each `Coach.tsx` |
| -07 compare: bare wrapper, no heading | Yes | the six `*Compare.tsx` |
| -08 notices and whole-club heading verbatim | Yes | compared line by line with `clubs/[slug]/page.tsx:649-705` |
| -09 eras by `identitySlug`, lineage-wide outside | Yes | `club-eras.tsx`; `p3-assert.ts:97-132` |
| -10 anchors | Yes | round `id` on a never-hidden block in all three designs; `#seasons`, `#coaches` kept |
| -11 one CA trail | Yes | `data-ds-shell-trail` on the six roots; `club-archive.css:877` |
| -18 section order | Yes | Matches first on the season page; CA eras-first on the club hub is declared |
| -19 no `RoundLabel` | Yes | not imported by any P3 file |
| -20 P2 lessons | Yes | static tests `:1025-1087`; R8-388-02 is the one rule the F6 test cannot see |

-01, -05, -12 to -16 are harness, kit and records items verified by the run evidence and the closure return, not re-derived.

## 4. Findings

- **R8-388-01 (LOW)** `club-archive/pages/club-eras.tsx:36-37`. An era created from a season row whose identity is not
  in `lineage` gets `isSelf: false`. `getClubLineage` filters on `organization_id = (subquery)`, which returns no row
  when the page club's `organization_id` is NULL (nullable since migration 021, transient during a reload). In that
  state the page's own era heading becomes a link to itself carrying `data-ds-era-link`, with no "This page" badge.
  Classic decides the same thing from `s.identitySlug === club.slug`. Optional fix: pass the page slug to `buildEras`
  and use that test in the fallback.
- **R8-388-02 (LOW)** `club-archive.css:1903-1907`. `.ds-ca-classic-table` sets `overflow-x: auto` without
  `position: relative`; it gains it only below 900px (`:2066`). The wrapped Classic tables hold no `.visually-hidden`
  today, so nothing escapes; a later change to `CoachCareerRecord.tsx` could widen the page at desktop widths without
  any test failing, because the F6 test selects regions by class name. Optional fix: one declaration, one regex term.
- **R8-388-03 (LOW)** `stats-desk/pages/SeasonYear.tsx:57`. `formatNumber(season.clubCount)` against Classic's raw
  value. Differs only when the count is NULL (the DEV state for 1897-2025) or 1,000 or more.
- **R8-388-04 (INFO)** No parity fixture interleaves two identities, so Club Archive's declared per-era order is not
  exercised by `expectRowOrder`.
- **R8-388-05 (INFO)** CA empty clubs heading level; CA en dash in premiership scores.
- **R8-388-06 (INFO)** One cached clubs read per design club hub; Stats Desk's `CollapsibleTable`.

## 5. Not verified

- The diff itself: this tier cannot run Git. Files outside the listed scope were not checked for change.
- Read by pattern search, not line by line: Footy Record `ClubTables`, `ClubLists`, `CoachTables`, `VenueTables`,
  `Coach`, `Venue` and the four indexes; Stats Desk `Venue`, `Coach`, `ClubsIndex`, `SeasonsIndex`, `VenuesIndex`;
  Club Archive `VenuesIndex`, `CoachesIndex`; the Footy Record P3 CSS block; the capture spec body.
- Rendered output: taken from the `s4a3-*` / `s4a4-*` runs and the closure return, not re-run.
