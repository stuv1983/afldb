<!-- DOC | Plan review at launch of AFLDB-ISSUE-388 phase P4 execution plan: interpretations P4-I-1 to P4-I-16 and P4 readiness -->
<!-- DOC-DATE: 2026-12-11 -->
# REVIEW p4: AFLDB-ISSUE-388 site designs, phase P4 launch (afldb-reviewer, 11 Dec 2026)

Scope: (a) the execution plan `documentation/plans/PLAN-issue388-p4-execution.md` (353 lines, DRAFT, read in full, HEAD
`b06f56ad`) and its launch brief, against the contract `issues/open/AFLDB-ISSUE-388.md` (section 4 row P4, 5.3, 5.4, 5.6,
7h), the P3 plan sections 8 to 10, the P3 launch and code reviews, and the three owner decisions of 11 Dec 2026;
(b) whether P4 can be built and proven as planned, against the code on disk. The design, D-388-1 to D-388-9 and the
launch decisions were not reopened. Read-only: no command run, no agent spawned, no code and no plan edited. This file
is the only file written. "Plan `:N`" is the P4 execution plan; "issue `:N`" is the contract.

## 1. Verdict

**PASS-WITH-MED.** 0 CRIT, 0 HIGH, 8 MED, 6 LOW, 2 INFO. P4 may start once the MED items are folded into the plan.

When each binds:

- **Before S1** (S1a, and the parity table S1b writes as plan section 11): R9-388-01, -02, -03, -04, -06, and the
  lists of R9-388-09.
- **Before S2** (the E1-early definition; workers B, C, D would otherwise settle these differently): R9-388-05, the
  P4-I-12 ruling (R9-388-11).
- **Before S3 writes the capture spec and kit, and before the first host command:** R9-388-07 (authorisation section),
  R9-388-08.
- **Before S6:** the step order of R9-388-07 (closure re-check after the end-gate review).

The two items closest to HIGH are R9-388-02 and R9-388-03. Both are data truth: vote figures the plan does not name
(the `most-brownlow-votes` record board and the award winners' votes column) would default to a statistic column in a
design, which prints "not recorded" for an absence AFLDB cannot characterise and moves the figure out of the Brownlow
text comparison. They are MED only because the parity table fixes the column kind before any worker starts.

Rulings on the sixteen points:

| Point | Ruling | Amendment |
|---|---|---|
| P4-I-1 | Accept with amendment | (a) seven inputs, not six: add `complete` with `0` (prints `0`); each cell is `data-ds-kind="brownlow"`. (b) minus games (R9-388-01), plus the figures of R9-388-02. (c) as written: status 404, design frame present, no `data-ds-page="brownlow-year"`. **(d) accepted as the intended reading:** no P4 route can show the three states (ISSUE-367 makes the year page 404), so they are captured on P2 player-profile instances in each design. A state with no instance on DEV (likely `pending`) is declared "no live instance; unit case (a) only" and is never produced by a write |
| P4-I-2 | Accept with amendment | R9-388-08: per row, never a set. `href` is optional and nullable; the existing `RoundLabel` cases (`tests/format.test.ts:631-645`) stay unchanged |
| P4-I-3 | Accept with amendment | R9-388-04 (filter anchors) |
| P4-I-4 | Accept | Default order is the `sections` array order of each page |
| P4-I-5 | Accept | Guard lists in detail 3.5 |
| P4-I-6 | Accept with amendment | R9-388-05 (E1-early cannot see S2's imports), R9-388-10 (which components are client) |
| P4-I-7 | Accept | Boards on disk are home, profile and draft only |
| P4-I-8 | Accept | `StatValue` on `n.statLine?.[s.key] ?? null`. The fixture carries a nomination with a null round (Classic sorts it last, `[season]/page.tsx:192`) and one with `statLine` null |
| **P4-I-9** | **`StatValue`** | Games is a statistic, on both Brownlow routes (R9-388-01). Votes, vote rank and medals stay Classic text |
| P4-I-10 | Accept | The `/brownlow` intro is rendered `white-space: pre-wrap` in Classic (`brownlow/page.tsx:287`); designs keep the line breaks |
| **P4-I-11** | Accept with amendment | Decide at S1; no split below a ~4,000-line projection. **No split after S2 is dispatched:** a file that passes the threshold during S2 is carried as LOW and split as the first S1 act of P5 |
| **P4-I-12** | Accept with amendment | **Fold in R8-388-02 and R8-388-03; leave R8-388-01 as a recorded LOW with no work** (R9-388-11) |
| P4-I-13 | Accept | Not in P4 |
| P4-I-14 | Accept with amendment | The witness is a past accepted year (2003), never the current season (R9-388-14) |
| **P4-I-15** | **Keep** | As a control, not only an eyeball frame (R9-388-13) |
| P4-I-16 | Answered by the owner | DEV-only E8; S4b skipped by ruling (R9-388-07) |

Evidence check: every `file:line` cite in plan sections 1, 2 and 4 that this review opened is correct
(`src/lib/format.ts:44-61`; `brownlow/[year]/page.tsx:67`, `:70`, `:118-122`, `:146`, `:151`, `:153-154`;
`brownlow/page.tsx:43-53`, `:103-106`, `:136`, `:137`, `:173-176`, `:207`, `:235-237`; `first-kick-goal/page.tsx:44-68`,
`:176-178`; `after-the-siren/page.tsx:35-36`; `after-siren.ts:8`, `:49`; `[category]/page.tsx:192`, `:319`;
`awards/[slug]/page.tsx:53`, `:74`; `[season]/page.tsx:56`, `:76`, `:100-101`, `:168-171`, `:202`, `:233-237`,
`:264-272`; `RoundLabel.tsx:12-32`; the three profile Brownlow cells; the stylesheet line counts; the test cites
`family-records-surfaces.test.ts:103-145`, `settle-season-revalidation.test.ts:730-735`). Two statements are wrong:
R9-388-05 and R9-388-10.

## 2. Findings

| ID | Grade | Evidence | Statement | Recommended disposition |
|---|---|---|---|---|
| R9-388-01 | MED | Plan `:56` (b), `:64`; `brownlow/[year]/page.tsx:141`, `:151`; `brownlow/page.tsx:137`; `src/db/queries/brownlow.ts:76`, `:121` | The plan contradicts itself on games. P4-I-1 (b) lists games among the absent texts that "stay verbatim in each design"; P4-I-9 proposes `StatValue` for the same cell. The year row's `games` is `number or null`; the leaders' `games` is a number. Left open, S1b and three workers each pick one. | **P4-I-9: `StatValue`.** Games is a `stat` column on `/brownlow/[year]` (null is not recorded, design glyph) and on `/brownlow` leaders. Strike games from P4-I-1 (b). The parity fixture has a year row with `games: null` and one with `games: 0`. Vote rank `?? '—'` stays a `brownlow` text cell, so one design table can show both a dash and `n/r`; the design key describes `n/r` only. |
| R9-388-02 | MED | Plan `:56`; `records/[category]/page.tsx:79`, `:161-168`, `:268`; `src/db/queries/records.ts:69`; `brownlow/[year]/page.tsx:110`, `:150`; `brownlow/page.tsx:135`, `:136`, `:210`; `src/components/site-design/primitives/table-model.ts:13-15` | P4-I-1 says no P4 route outside the two Brownlow pages prints a Brownlow figure. `/records/most-brownlow-votes` does: its ranked value is `c.brownlow_votes`, printed by the `valueCell` every category shares. A design that models "value" as one `stat` column sends career Brownlow votes through `StatValue` and files them under E6's statistic sets, so E5 never compares them. The Brownlow pages also use three different formatters for votes, which the plan does not record. | Detail 3.1. The parity table names each figure and its Classic formatter as a `brownlow` column. |
| R9-388-03 | MED | `awards/[slug]/page.tsx:131`, `:378`, `:386`, `:414-416` | The plan never mentions the award winners' votes column. It is shown when any winner of the award has votes and prints `w.votes ?? —`. A null there can mean the award carried no count that year, which AFLDB does not record. As a `stat` column a design prints `n/r` with the hidden text "not recorded" for such a season: a claim Classic does not make. | The column is `text` (Classic's raw number, Classic's muted dash), never `StatValue`, never `data-not-recorded`, shown under the same `showVotes` test passed as a prop. Fixture: one award with votes on some winners and null on others, one award with none (column absent). |
| R9-388-04 | MED | Plan `:90`, `:143`, `:228`; `brownlow/page.tsx:82-84`, `:94`, `:156-158`, `:164`, `:228-230`; `src/components/TableFilters.tsx:69`; `src/components/CollapsibleTable.tsx:43`; `first-kick-goal/page.tsx:117`, `:125`, `:332`, `:339`; `[category]/page.tsx:172`, `:230`; `awards/[slug]/page.tsx:345`, `:355`; `tests/site-design-parity.test.ts:240` | Section 2 names three anchors for `/brownlow`. The page has six ids: the three named (search links) and `leaders`, `winners`, `multiple` on the tables. `TableFilters` submits to `action#anchor`, so the reused forms go to `/brownlow?...#leaders` and `#winners`. A design that keeps only the named three lands every filter submission at the top of the page, with no error. The parity harness checks only the anchors a fixture declares. | Detail 3.2: the id list per route goes into the fixtures; the capture spec submits one filter per filterable route and asserts the target is in view. |
| R9-388-05 | MED | Plan `:61`, `:207`, `:349`; issue `:939`, `:942`; `awards/[slug]/page.tsx:407`; `[season]/page.tsx:141`, `:212`; `hall-of-fame/page.tsx:181`; `honour-teams/[slug]/page.tsx:102`; `first-kick-goal/page.tsx:165` | "E1-early catches it before S2" is contradicted by the P3 record. P3's E1-early passed on the stubs; the chunk repartition (P3-F1) appeared at S4a, after the design bodies imported `UnmatchedPlayer`. Five P4 routes import that component in Classic and the designs will reuse it there, so the same fold is likely, and as planned it is found only after all S2 work. | Correct the claim in P4-I-6 and section 14. Add **E1-mid**: when the first design has landed its fourteen bodies, rebuild the Classic candidate on the host and compare script and chunk counts on the P4 instances against base; a difference goes to the owner then (owner decision 3), while S2 continues. Whether a stub that imports the client components would already reproduce the partition is bundler behaviour this review cannot confirm from the repository: the orchestrator decides, with the library documentation. |
| R9-388-06 | MED | `[category]/page.tsx:46-68`, `:191-201`; plan `:163`, `:232` | The record board's `ItemList` JSON-LD is emitted only when no filter is applied and the board is a career board. Section 5's only filtered instance is "a filter with no result", which emits none either way. A design that drops the `described.length === 0` test marks a club-filtered cut up as the record, and E7 item 5 passes. | Add a filtered-with-rows instance (`/records/most-goals?club=<slug>`) and a single-match board to the parity fixtures and to E7 item 5: JSON-LD absent on both, robots `noindex` on the filtered one, equal to Classic. The dispatcher receives the condition's inputs, not a recomputed one. |
| R9-388-07 | MED | Plan `:71`, `:212`, `:214`, `:233`, `:235`, `:324-338`; brief `:30-37`; owner decisions 1 to 3 | The plan still asks what the owner has answered. S4b reads "or skipped", E8 "is the owner's launch decision", section 13 is placeholders. The step table has closure only before the PR; the owner's end gate puts an `afldb-closure` re-check after the end-gate review. | Detail 3.4. |
| R9-388-08 | MED | Plan `:57`, `:229`, `:230`; `first-kick-goal/page.tsx:44-56`, `:319`, `:328` | E4 compares "aside text set equal to Classic". A set passes when the right asides sit on the wrong rows. The highlight tiles (Earliest, Most recent) carry asides too and "Most recent" is the row most likely to have one; E4 names list rows only. The cross-route check has no fallback when DEV holds no row with an aside. | Detail 3.3. |
| R9-388-09 | LOW | `tests/site-design.test.ts:1696-1716`, `:1733-1735`, `:1752-1758` | The invariant generalises cleanly: all fourteen pages end in one two-space `return (`, and helper returns precede it. The lists S1a needs are verified here so they are not rediscovered. | Detail 3.5. |
| R9-388-10 | LOW | Plan `:61`; `src/components/SortableTable.tsx`, `UnmatchedPlayer.tsx`, `ReorderableSections.tsx` (the only three with `'use client'`) | P4-I-6 calls `CollapsibleTable` and `TableFilters` client components. They are Server Components. No design primitive is a client component either. The chunk risk is `UnmatchedPlayer` and `SortableTable` only. | Correct the row. |
| R9-388-11 | LOW | Plan `:67`; `club-archive/pages/Coach.tsx:97`, `:118`; `club-archive.css:1903`, `:2066`; `stats-desk/pages/SeasonYear.tsx:57`; P3 code review `:76-87` | **P4-I-12 ruling.** R8-388-02 is one declaration and becomes P4's own rule the moment Club Archive wraps a Classic table again (section 10 makes `position: relative` binding). R8-388-03 is one line and is visible on DEV today (a dash in Stats Desk where Classic prints nothing, 1897-2025). R8-388-01 changes era logic in a P3 file for a transient state; it stays a LOW with no work. The class is used only on the Club Archive coach page, so `/clubs/fitzroy` proves nothing for -02. | S1a applies -02 and -03 before S2. Proof: the F6 static test extended to the class; the P3 parity cases in the focused run; recapture Stats Desk `/seasons/1911` at 1440 and 390 and one Club Archive coach frame at 1440. Strike the `/clubs/fitzroy` recapture. |
| R9-388-12 | LOW | Plan `:147`; `tests/integration/brownlow-pending-projection.test.ts:6-9` | The suite gets a resolver mock it is never run with in this phase. A wrong mock shows at the next integration run, far from this change. No other integration suite imports a P4 page. | Record in 7i the one-suite command for the next authorised `_test` run. No work now. |
| R9-388-13 | LOW | Plan `:70`, `:278`; issue `:950` | **P4-I-15 ruling: keep.** The C-001 lesson ("scope shared-class rules to P4 page ids") has no check, and no E-criterion opens a P2 or P3 design page. The Stats Desk P2 frame is the only control P4 has for that class of leak. | Capture a P2 instance that has an accepted P2 frame, at 834 and 1440, and compare with it. |
| R9-388-14 | LOW | Plan `:69`, `:144`; `tests/settle-season-revalidation.test.ts:721-727`; `tests/family-records-surfaces.test.ts:22-28`; issue `:940` | The settle fan-out revalidates `/brownlow/<current season>`, so the current season is a poor 3,600 s witness. Separately, the family-records suite mocks `@/db/client` as a bare function: a presentation of `/records`, `/records/father-son` or `/records/family` whose import chain reads the database turns it red (P3 CA F-001). | Witness year 2003. The three presentations keep database-reading modules out of their import chain; the suite is already in the focused list. |
| R9-388-15 | INFO | `after-the-siren/page.tsx:35-36`; `after-siren.ts:47-56` | Classic prints the source round with no aside on this page, and the row carries no AFLDB round. The plan's reading (no aside without a query change) is correct under 3.10. Whether a 2024-or-later row exists whose source round differs is a question for ISSUE-384, not P4. | None. |
| R9-388-16 | INFO | Plan `:314-322`; `src/lib/site-design-coverage.ts:41-67` | Implied work: issue 7i and the section 4 P4 row; the manifest rows (fourteen exist, empty); the invariant test's title and length (15 to 29); `CHANGELOG.md`; `doc-index` after this artefact. | Records. |

## 3. Detail

### 3.1 R9-388-01 to -03: column kinds S1b writes into plan section 11

| Route / table | Cell | Classic text | Kind |
|---|---|---|---|
| `/brownlow` leaders | votes | `formatNumber(row.votes)` (`:135`) | brownlow |
| `/brownlow` leaders | medals | `row.medals > 0 ? row.medals : '—'` (`:136`) | brownlow; **no `data-not-recorded`** (zero is known) |
| `/brownlow` leaders | games | `formatNumber(row.games)` (`:137`) | stat |
| `/brownlow` winners | votes | raw `row.votes` (`:210`) | brownlow |
| `/brownlow` winners | club with no slug | `—` in `.not-recorded` (`:207`) | text, Classic's dash |
| `/brownlow/[year]` | vote rank | `row.voteRank ?? '—'` (`:146`) | brownlow |
| `/brownlow/[year]` | votes | raw `row.votes` (`:150`) | brownlow |
| `/brownlow/[year]` | games | `formatNumber(row.games)` (`:151`) | stat, nullable |
| `/brownlow/[year]` | subtitle | "Won by" / "Shared by" ... `with {winners[0].votes} votes` (`:103-110`) | text, verbatim |
| `/records/most-brownlow-votes` | value | `formatNumber(value)` (`:163`) | brownlow |
| other `/records/[category]` boards | value, games | `formatNumber` | stat |
| `/awards/[slug]` every winner | votes | `w.votes ?? —` (`:415`) | text (R9-388-03) |
| `/awards/[slug]/[season]` nominations | stat line | `formatStat(... ?? null)` (`:235`) | stat, nullable |
| `/awards/[slug]/[season]` nominations | round | `n.roundNumber ?? '—'` (`:202`) | text |
| `/records/coaches` | win % | `formatPercentage(r.winPct)` (`:88`, `:134`) | formatted stat; fixtures with null and `0` |
| `/hall-of-fame` | inducted and elevated years, career | `?? '—'` (`:118`, `:124`, `:165`, `:195`) | text |

Fixture for medals: one leader with `medals: 0`; the design prints `—` with `data-ds-kind="brownlow"` and no
not-recorded hook.

### 3.2 R9-388-04: anchor ids per route (fixture `anchors`, all present in each design)

| Route | Ids |
|---|---|
| `/brownlow` | `brownlow-leaders`, `brownlow-winners`, `multiple-winners`, `leaders`, `winners`, `multiple` |
| `/records/[category]` | `records` |
| `/records/first-kick-goal` | `players` (also the target of the two stat-strip links), `by-club`, `by-decade` |
| `/records/after-the-siren` | `most-attempts`, `most-goals` |
| `/records/coaches` | `most-games`, `best-win-pct` |
| `/records/family`, `/records/father-son` | `families`, `father-son` |
| `/awards/[slug]` | `winners` |

Capture spec: on `/brownlow` (both forms), `/records/<category>`, `/records/first-kick-goal` and `/awards/<slug>`,
submit a filter in each design and assert the element named by the URL fragment exists and is in view. On `/brownlow`
the same submission also proves the other form's carried values survive (plan `:346-348`).

### 3.3 R9-388-08: E4 and E5 as amended

- **E4.** Per row, keyed on the row id: each design's round cell text (label plus aside) equals Classic's on the same
  row, for the list and for both highlight tiles. After-the-siren, record boards and nominations: round text equal per
  row and no `AFLDB Round` string anywhere on the page. Cross-route check on one linked player with an aside. If DEV
  has no first-kick-goal row with an aside, the fixture case stands and the live check is declared "no instance".
- **E5.** (a) seven inputs; (b) the `brownlow` and text cells of detail 3.1 per row, live, on the Brownlow instances
  and on `/records/most-brownlow-votes`; (c) and (d) as ruled in section 1.
- **E1.** Names E1-early, E1-mid (R9-388-05) and the S4a run.
- **E7 item 5.** Adds the instances of R9-388-06 and the two `brownlow-medal` redirects (status and `Location`).

### 3.4 R9-388-07: consistency with the owner's launch decisions

1. Section 13 quotes the three decisions as given to the orchestrator and maps each host step to them. The 0600
   `.env` copy, `npm ci` and Playwright on the host are named explicitly.
2. P4-I-16, the S4b row, E8 and section 9: "S4b skipped by owner ruling 11 Dec 2026; E8 runs once, on the DEV cluster,
   after the deploy and E7". The run stops for the admin 21 reactivation only then.
3. S6 order, as the owner listed it: commit, push, PR through the GitHub API; `afldb-reviewer` end-gate review of the
   full diff; `afldb-closure` re-check (S5 runs before the PR and again after any review fix); head-SHA-guarded merge;
   backup; assess and execute; E7; admin 21 stop; E8; tagged-row cleanup; records PR; every DEV workspace deleted; stop.
4. E10 and section 3: any Classic difference outside 3.6 (1) to (8), a chunk repartition included, goes to the owner
   before it is accepted.
5. The tagged-row cleanup runs even at an expected count of 0, on `afldb_dev` only, with before and after counts.

A consequence the owner has already accepted with DEV-only E8: an E8 failure is found after the merge and the deploy.

### 3.5 R9-388-09: lists for the generalised invariant (verified at `b06f56ad`)

- **No guard (9):** `/records`, `/records/after-the-siren`, `/records/coaches`, `/records/family`,
  `/records/father-son`, `/records/first-kick-goal`, `/awards`, `/brownlow`, `/hall-of-fame`.
- **Guarded (5), last guard:** `/records/[category]` `:92`; `/awards/[slug]` `:76`; `/awards/[slug]/[season]` `:89`;
  `/brownlow/[year]` `:70`; `/honour-teams/[slug]` `:52`.
- **No `searchParams` (9):** `/records`, the four static record pages (after-the-siren, coaches, family, father-son),
  `/awards`, `/awards/[slug]/[season]`, `/brownlow/[year]`, `/honour-teams/[slug]`.
- **Branch before the Classic `sections` array** where the page builds one: `/brownlow` after `:72`,
  `/records/first-kick-goal` after `:107`, `/awards/[slug]` after `:131`, `/awards/[slug]/[season]` after `:101`.
  `/brownlow/[year]` after `:74`; `/records/[category]` after `:178`. The others are pinned by S1a.
- **Suites that import a P4 page:** `tests/family-records-surfaces.test.ts` (three pages, needs the mock),
  `tests/seo.test.ts:361` (throws before the branch), `tests/integration/brownlow-pending-projection.test.ts` (needs
  the mock, not run), `tests/settle-season-revalidation.test.ts:731` (source read). No other suite does.

## 4. What this review could not settle from the repository

- Whether a stub that imports `UnmatchedPlayer` reproduces the chunk partition the design bodies will cause
  (R9-388-05). It is bundler behaviour; the orchestrator confirms it or relies on E1-mid.
- Whether DEV holds a `pending` Brownlow season, a first-kick-goal row with an aside, an award with partly recorded
  votes, or a Brownlow year row with null games or rank. The instance lookup answers each.
- That the fourteen P4 trees render under the parity harness's mocks (read, not run).
- The owner's exact launch words: this review had them only as summarised in its brief.
