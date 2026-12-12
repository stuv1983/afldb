<!-- DOC | ISSUE-388 P5 end-gate code review of PR 67 -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->
<!-- DOC-DATE: 2026-12-12 -->

# ISSUE-388 P5: end-gate code review of PR #67

Reviewer: `afldb-reviewer`. Branch `claude/issue-388-p5`, head `636b859e`, base `main` = `0c75e90b`.
Brief: `.phaneslight/returns/issue388-p5-20261212/49-reviewer-endgate-brief.md`.

## 1. Verdict

**PASS-WITH-MED.** 0 CRIT, 0 HIGH, 1 MED, 2 LOW, 4 INFO.

The one MED is a missing regression guard in a test file. It is not a defect in shipped code: the condition the guard
would catch was checked by hand in all three stylesheets and is absent at `636b859e`.

What was reviewed, all read from disk at the head:

- the eight Classic page files in full (`src/app/search/page.tsx`, `search/qualifying-matches/page.tsx`,
  `match-search/page.tsx`, `players/page.tsx`, `players/compare/page.tsx`, `matches/[id]/page.tsx`,
  `venues/[slug]/matches/page.tsx`, `grid-solver/page.tsx`);
- `src/lib/site-design.ts`, `src/components/site-design/pages/types-p5.ts`, the dispatchers;
- every P5 presentation and `*p5*` helper of the three designs (Footy Record, Stats Desk, Club Archive);
- the P5 block of each stylesheet in full (`footy-record.css` from :2350, `stats-desk.css` from :2314,
  `club-archive.css` from :2230);
- `tests/site-design-parity.test.ts`, `tests/site-design-parity/p5-cases.ts`, `p5-assert.ts`, and
  `tests/site-design.test.ts` :1737-2191 (branch invariants, import boundary, root test, scoping test).

**No command was run; nothing here was measured in a browser.** Every statement below is from source. The closure
first pass (`28-closure-S5-first-pass.md`) is the record for typecheck, the focused suite, the NL suite and lint; this
review did not re-derive those and does not vouch for them.

Not read: `tests/site-design-parity/p5-spec.ts`, `p5-classic.ts`, the fixtures, and the Playwright capture files
(`tests/admin-nav/site-design-capture-p5*.ts`). The parity table in the plan was not re-read, so the two INFO items
that depend on it (R12-388-04, R12-388-05) say so.

## 2. What held, by focus area

| # | Focus | Result | Basis |
|---|---|---|---|
| 1 | Classic no-change on the eight pages | Held | Each page gains imports, one `const design = await getEffectiveSiteDesign()` and an early return (`/players/compare` has three). Each branch sits after the last guard and the last data call: `search/page.tsx:87` after `globalSearch`; `qualifying-matches/page.tsx:35` after `notFound()` and the drill-down query; `match-search/page.tsx:94` after `redirect`; `players/page.tsx:106` after `redirectPastEnd`; `players/compare/page.tsx:118`, `:138`, `:194`; `matches/[id]/page.tsx:114` after both `notFound()` calls and the reads; `venues/[slug]/matches/page.tsx:85`; `grid-solver/page.tsx:156`, with `requireAudience(gridAudience)` at `:59`. Classic JSX below each branch is untouched. `tests/site-design.test.ts:1878-1948` pins this by position. |
| 2 | Data and access boundaries | Held | Design bodies take everything through props. Their `@/db` imports are `import type`. No `next/headers`, rate limiter, session, `cookies(`, `headers(` or `searchParams` in any design module. The Grid Solver refine link reaches a design already gated inside `results`. `tests/site-design.test.ts:2075-2088` would fail on a value import of `@/db/`. |
| 3 | Data modelling | Held | Statistic cells go through `StatValue`; only null or undefined reads as not recorded and 0 prints 0. Period scores with null points read as not recorded in all three designs (Club Archive: `p5-match-parts.tsx:69`). Brownlow cells are `kind: 'brownlow'` carrying Classic's own text (`p5-compare-parts.tsx:119-120`, `:128`; `p5-match-parts.tsx:112-114`), never `StatValue`. Player links use `playerPath(slug, id)`, clubs `clubPath`, matches by id. Squad order is taken over a copy (`p3-parts.tsx:14-16` uses `[...rows].sort` with Classic's `compareValues`; the other two designs copy before sorting). Footy Record's pinned `th scope="row"` cells keep `data-ds-col`, text and link. Club Archive row headers are the first column in every P5 table, so the sticky rule at `club-archive.css:2728` cannot pin a middle column. |
| 4 | NL answer parity (E4) | Held | `SearchBox` receives Classic's props in all three `Search.tsx`. `NlAnswerSection answer={results.nlAnswer}` is reused unchanged (`fr-p5-search.tsx:126`, `sd-p5-search.tsx:145`, `p5-search-sections.tsx:161`). The state order matches Classic. `expectNlSubtree` (`p5-assert.ts:25-36`) compares the section byte for byte after masking only `clientRef`, React ids and the per-build action id, and its self-tests (`p5-cases.ts:103-118`) prove a changed headline or a missing section fails. |
| 5 | CSS scoping (R10-388-01) | Held, by hand; see R12-388-01 for the guard | Footy Record: no selector line from :2350 lacks a `ds-fr-p5-*` class, and that prefix first appears at :2354. Stats Desk: no selector line from :2314 lacks both a `ds-p5-*` class and a page scope; `ds-p5-` first appears at :2318. Club Archive: every selector from :2239 is either under a P5 `[data-ds-page=...]` id or carries a class that first appears at :2239 or later, and those classes occur in markup only in the eight Club Archive P5 presentations and the `p5-*` helpers. No P5 rule names a shell class. The placeholder rules (`footy-record.css:2926-2948`, `stats-desk.css:2692-2710`, `club-archive.css:2746-2769`) are under the design root and `[data-ds-page="search"]`, so they cannot reach Classic or another design. The only `display: none` in a P5 block is `.ds-p5-detail:empty` (`stats-desk.css:2375`), which hides an empty span. `.ds-p5-strip { overflow: hidden }` (`stats-desk.css:2513`) could clip, but its values carry `overflow-wrap: anywhere`; whether anything is clipped at a real width was not measured. |
| 6 | Correctness and test quality | Held, with R12-388-01 | Pagination parameters, sort hrefs and empty-state words equal Classic. `GridSolverForm` is keyed and fed as Classic. The parity helpers each have a self-test that proves the negative case (`p5-cases.ts:101-164`), and `expectFormControls` requires every Classic control in the design, not the reverse. The sort-href test (`p5-cases.ts:70-84`) reads the branch props against Classic's rendered links for seven keys, two directions and two filter sets. |

## 3. R12-388-01 (MED): no scoping guard at the P5 boundary

File: `tests/site-design.test.ts:2136-2191`.

### What the source says

The only static stylesheet guard is `describe('P4 stylesheet scoping')`. `p4UnscopedSelectors` (`:2156-2182`) splits
each stylesheet once, at the **P4** banner (`P4_BANNERS`, `:2136-2140`). `earlier` (`:2163`) is the set of class
tokens used before that banner. A selector after the banner passes when it contains `[data-ds-page` or at least one
class token not in `earlier` (`:2173`).

The P5 blocks sit after the P4 banner, so the test does scan them, but against the pre-P4 class set. No test splits at
the P5 banner (`club-archive.css:2231`, `footy-record.css:2351`, `stats-desk.css:2315`).

### Failure scenario

A P5 rule, or a fix-up landing in a P5 block before merge, names only a class that P4 introduced and carries no page
scope, for example `<design root> .<class first used in club-archive.css :2082-2229> { ... }`. That class is not in
`earlier`, so `:2173` accepts the selector as "uses a P4-only class". The rule restyles every P4 page that uses the
class, and the suite stays green. This is the R10-388-01 shape moved one phase along: P4 class reused by P5, instead
of shell class reused by P4.

What the existing test does still catch in a P5 block: reuse of any shell, P2 or P3 class without a page scope, which
is the exact R10-388-01 case.

### Certainty

High that the gap exists (read from the test). High that nothing exploits it at `636b859e` (focus 5 above, checked
selector by selector for Club Archive and by pattern for the other two). So this is a missing guard, not a live
defect, which is why it is MED and not HIGH.

### Why nothing caught it

The test was written for the P4 finding and named for the P4 block. P5 added about 1,500 lines of rules beneath it
and inherited partial cover by position, which reads as cover.

### Fix plan (test-only; no code file changes)

| File | Change |
|---|---|
| `tests/site-design.test.ts` | After `P4_BANNERS`, add `P5_BANNERS`: `'club-archive': /P5 pages \(AFLDB-ISSUE-388\)/`, `'stats-desk': /P5 page presentations \(AFLDB-ISSUE-388/`, `'footy-record': /P5 page presentations \(AFLDB-ISSUE-388/`. Add a second `describe('P5 stylesheet scoping')` that runs the same loop with `p4UnscopedSelectors(css, banner)` over `P5_BANNERS`. The helper already takes the banner as a parameter; renaming it is optional. |

- **Expected result on the current tree:** green for all three designs, from the reading in focus 5. I did not run
  it. If a case fails, the selector it prints is a real unscoped P5 rule and should come back to the reviewer graded
  as a stylesheet finding, not be fixed by loosening the test.
- **Proving the guard (static case):** temporarily append to one P5 block a rule whose only class is one first used
  inside that design's P4 block, with no `[data-ds-page`. The new P5 case must fail and name that selector; the P4
  case must stay green. Remove the rule.
- **Risk of the change:** none to shipped behaviour. The one false-positive route is a later phase appending rules
  after the P5 block that legitimately reuse P5 classes unscoped; that phase would add its own banner, as P5 should
  have.
- **Gate to re-run (proposed, user-executed per CLAUDE.md section 9):** `npx vitest run tests/site-design.test.ts`.

## 4. LOW (no work)

- **R12-388-02**, `src/components/site-design/footy-record/pages/fr-p5-compare.tsx:207`, `:211`;
  `stats-desk/pages/sd-p5-compare.tsx:167-168`; `club-archive/pages/p5-compare-parts.tsx:135`. The statistics table
  decides "not recorded" by comparing Classic's formatted text with `NOT_RECORDED`. `formatStat` returns that text
  only for null, but `formatAverage` (`src/lib/format.ts:209-212`) also returns it when `games` is 0. On the per-game
  basis (`players/compare/page.tsx:177`) a zero-game player with non-null totals therefore reads "not recorded" in a
  design where Classic prints the bare dash. No null becomes 0 and no 0 becomes null; the design and Classic mark
  the same cell. The wording is slightly stronger than the fact (an average over no games). Passing the numeric
  `x`/`y` instead of re-reading the text would remove the inference, but nothing fails today.
- **R12-388-03**, `footy-record/pages/fr-p5-parts.tsx:179`, used at `fr-p5-search.tsx:100` over the combined list at
  `:121`; `club-archive/pages/p5-search-sections.tsx:27`. List keys strip the URL fragment. A round result's href is
  `/seasons/<year>#round-<n>` (`src/db/queries/search.ts:300`, `:324`), so two rounds of one season would share a
  React key and a `data-ds-row`. Not reachable today: `searchRounds` returns at most one row (`search.ts:297`, `:321`)
  and seasons render in their own section. Classic keys on `type-slug-id` and has no such dependency.

## 5. INFO

- **R12-388-04**, `club-archive/pages/p5-compare-parts.tsx:178`. The gaps sentence prints `Name (1897–1900)`; Classic
  (`players/compare/page.tsx:343-344`), Footy Record and Stats Desk print `Name(1897–1900)` because JSX drops the line
  break. One space of difference inside a closed `details`. Whether the parity table declares it was not checked.
- **R12-388-05**, `club-archive/pages/p5-match-parts.tsx:117`. The squad section's club link reads
  `<club> club page`; Classic's reads `<club>` (`matches/[id]/page.tsx:210`). Same destination. Whether the parity
  table declares it was not checked.
- **R12-388-06**, `src/components/SearchBox.tsx:239`. `--border-subtle` is defined for `/search` by Footy Record
  (`footy-record.css:2366`) and Stats Desk (`stats-desk.css:2328`) and by nothing else in `src/`, Classic included.
  Club Archive therefore matches Classic: the suggestion-row rule does not paint. Not a P5 defect.
- **R12-388-07**, `club-archive.css:2316-2318`. `.ds-ca-entry-detail:not(:empty)::before` draws an em dash between a
  search entry's title and its detail. It is generated content on a text list, not a statistic cell, and is not in
  the DOM text, so it cannot be read as a not-recorded mark by the parity reader.

## 6. Ruled items, not re-raised

V-SD-01, V-SD-02, V-FR-01, V-FR-02, V-CA-01, R10-388-02, P5-E1-LAYOUT, F-S4a-01, F-S4a-02, R11-388-18, the null-crowd
dash LOW, and C-001/C-002 file size. Nothing read in this review contradicts any of those rulings.
