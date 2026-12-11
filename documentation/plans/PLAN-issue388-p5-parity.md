<!-- DOC | Binding per-route parity table for the P5 site design pages -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# ISSUE-388 P5 parity table (S1b, binding for every S2 worker)

Written by the S1b worker at HEAD `47a2da80` from the Classic pages as they stand after S1a. Where this table and a Classic
page disagree, Classic wins and the table is the defect (report it). Machine-readable twin: `tests/site-design-parity/p5-spec.ts`
(`P5_SPEC`); fixtures `fixtures-search.ts`, `fixtures-players.ts`, `fixtures-matches.ts`; cases `p5-cases.ts`, assertions
`p5-assert.ts`, NL/form readers `p5-classic.ts`. Plan references: `PLAN-issue388-p5-execution.md`, `PLAN-issue388-p5-amendments.md`
(P5-I-1 to P5-I-8), review 3.3 and 3.4.

## 0. How a design is checked (per route)

Classic is rendered per fixture and read back through `P5_SPEC`; the design is read through the hooks and must equal it.

| Hook on the design | Meaning |
|---|---|
| `data-ds-page="<route id>"` | exactly one, equal to the route id below |
| `data-ds-table` / `data-ds-row` / `data-ds-col` | table id, row key (Classic's key rule below), column key |
| `data-ds-kind="stat"` | value that can be NULL: null prints `data-not-recorded` and "—", zero prints "0" |
| `data-ds-kind="text"` | Classic's exact text, never `data-not-recorded` |
| `data-ds-kind="brownlow"` | Classic's exact text (`formatStat` / `formatNumber`), NEVER `data-not-recorded`, even for "—" |
| `data-ds-shell-trail="<route id>"` | Club Archive root only, on `search`, `search-qualifying-matches`, `match-search`, `players-index`, `players-compare`, `grid-solver`. NOT on `match` or `venue-matches` (they render `Breadcrumbs`) |

Also compared per route: row order (Classic's display order, copy-then-sort), per-row identity links (`p4.links`), JSON-LD
(equal to Classic's, same order, `p4.jsonLd` count), notices (`.notice`, `.empty`, `p.section-note`, `p.subtitle`, split on " · "),
`h1` (equal to Classic's; the qualifying-matches empty state has NO `h1`, fixture `h1Count: 0`), and no "dash" wording.
`fixture.p5.shows` / `absent` are visible-text checks; "Too many searches" is `absent` everywhere except `search / rate-limited`.
`fixture.p5.designAnchors` are ids a design must ADD (section 3). `fixture.p5.form` / `current` / `nlHeadline`: sections 1, 2, 4.

Formatters (src/lib/format.ts): `formatStat` / `formatNumber` return `NOT_RECORDED` ("—") for null (16-24);
`formatScore(goals, behinds, points)` is `g.b (p)` or `String(points)` when goals or behinds is null (80-86); `formatSpan` (184);
`formatAttendance` (204, null gives "—"); `formatAverage` (209, null total or 0 games gives "—"); `formatPercentage` (214);
`formatRoundShort` (131): `home_and_away` gives `R<n>` (or the fallback / "—" when the number is null), every other type its short label.

## 1. Reuse decisions, once for all three designs

| Classic component | Decision | Why / how |
|---|---|---|
| `NlAnswerSection` (+ `NlAnswerFeedback`) | REUSE UNCHANGED (P5-I-1) | Every design renders it as-is inside its own wrapper. Checked as a raw subtree (section 4); no spec tables. `/search` is the only route that prints it |
| `SearchBox` | REUSE UNCHANGED | the form control keeps `name="q"` and its default value; `scope` hidden input on AFLW |
| `PlayerPicker` (compare) | REUSE UNCHANGED | keeps `a`, `b` fields and `rel` / `basis` hidden inputs |
| `GridSolverForm` | REUSE UNCHANGED | holds all 9 builder pickers and the `g` token |
| `TableFilters`, `FilterErrors` | REUSE UNCHANGED | `/players` and `/match-search` filters; every control is checked by `expectFormControls` (section 2) |
| `Pagination` | REUSE UNCHANGED | `/players`, `/match-search`, `/venues/[slug]/matches` |
| `SortableHeader` | REUSE UNCHANGED (links come from `sortHrefs`) | `/players` header; the branch passes seven hrefs (S1a F-002, tested) |
| `CollapsibleTable` (players, compare tables, match periods/squads, grid board) | RE-PRESENT as `DsStatTable` / hooked table | per-design table frame; no collapse state persisted by designs. Where a design keeps Classic's frame instead, declare the table in `unhookedTables` |
| `SortableTable` (match squads) | RE-PRESENT (hooked `DsStatTable`) | default order `D` descending, NULL last (null counts as -1). The design prints Classic's order; it needs no client sort |
| `ReorderableSections` (compare, grid, match) | RE-PRESENT without reorder (P5-I-8) | designs render the sections in the fixed Classic default order, no drag, no storage |
| `CollapsiblePanel` (grid filters, drill-down) | RE-PRESENT as a plain panel | always open |
| `VenueMatchHistory` | RE-PRESENT (hooked table `match-history`) | Classic component 31-68; table with 6 columns |
| `Breadcrumbs` | per design shell | `match` and `venue-matches` only (the other six roots have none, so Club Archive adds the shell trail) |

R11-388-11: Classic custom properties named INLINE by the components designs reuse unchanged. Each design must define every one
of them (or the reused component renders with the browser fallback):

| File:line | Properties |
|---|---|
| `SearchBox.tsx:217-239` | `--bg-hover --bg-raised --border-strong --border-subtle --radius` |
| `NlAnswerSection.tsx:61` | `--text-muted` |
| `NlAnswerFeedback.tsx:18` | `--rule` (carries the fallback `rgba(128,128,128,0.25)`) |
| `PlayerPicker.tsx:163-189` | `--bg-hover --bg-raised --border --border-strong --radius --text-muted` |
| `GridSolverForm.tsx:172` | `--border --radius-lg` |
| `match-search/page.tsx` (error notice, example text) | `--loss --text-faint` |
| `grid-solver/page.tsx:259` (open square) | `--bg-hover` |

None in `CollapsibleTable`, `CollapsiblePanel`, `Pagination`, `SortableHeader`, `SortableTable`, `FilterErrors`, `TableFilters`,
`ReorderableSections` or `Breadcrumbs`.

## 2. Form controls (checked by `expectFormControls`, fixtures with `p5.form`)

Every `input` / `select` / `textarea` Classic prints (name, type, hidden value or text default, selected options) is present
in the design. Server-action plumbing (`$ACTION*`) and the NL `clientRef` are excluded. Routes: `match-search` (the whole
filter form: search hidden input, margin / club / season / round / venue controls, selected clubs), `players-index` (filter
form), `players-compare` (the two pickers, `rel`, `basis`), `grid-solver` (nine builders, `g`, `cell`), `search` (`q`, `scope`).

## 3. Anchors

Classic's section ids are STORAGE KEYS, not DOM ids (`ReorderableSections` / `CollapsiblePanel` emit none). The only real Classic
anchor is `players` (`CollapsibleTable id="players"` on `/players`). Designs must ADD (P5-I-8, `p5.designAnchors`):
`/matches/[id]`: `quarter-by-quarter`, `squad-<club slug>` (one per club that lists players; the hook table id is the same);
`/grid-solver`: `grid-filters`, `grid-board`, `grid-drill-down`. Everything else: none required.

## 4. Routes

### 4.1 `search` (`/search`, page ids `search`; branch 87-102)

Default order: states are exclusive and top to bottom: heading (h1 "Search", or "Search AFLW" with `scope=aflw`) then box
then ONE of the panels below.

| State (fixture key) | Verbatim text / result | Both designs must |
|---|---|---|
| no query (`no-query`) | the minimum-length sentence (`hasQuery` false, ~194-196); no scope link | print it; no results block |
| below minimum (`below-minimum`) | the same sentence; the box keeps the typed character | same |
| no results (`no-results`) | `.empty` h2 `No results for “<query>”` (197-201) | print it |
| rate limited (`rate-limited`) | `.empty` h2 `Too many searches` (188-192) | print it; ONLY state with this text |
| AFLW no results (`aflw-no-results`) | `.empty` h2 `No AFLW results for “<query>”` (137-138) | print it |
| AFLW results (`aflw-results`) | `AFLW players` table (2 cols), `AFLW clubs` list (131-187) | tables and list below |
| legacy player (`legacy-player-refine`, `legacy-player-no-refine`) | `Players with ...` 4-column table, "Showing the N with the most games" when refinable (249) | hooked `player-question` |
| legacy club (`legacy-club`) | `Teams with ...` 7-column table, "Showing N of M" (309) | hooked `club-question` |
| intent (`intent`) | `a.search-intent-link` text `Drawn matches — Open the match search` (316-323) | one link, whole text, group `intent` |
| every section (`every-section`) | lists `Go to`, `Coaches`, `Clubs`, `Venues`, `Seasons`, `AFLW clubs` (328-473) + `Players` table | all present, in this order |
| NL answer (`nl-<kind>`) | the NL answer section for each answer kind (below) | RAW SUBTREE EQUAL to Classic's |

Tables (hook table id, row key, columns). `players`: key = player id from the link, cols `player` (text, name only) and `career`
(text); `aflw-players`: key = tail after `/aflw/players/`; `player-question`: key = player id, `player` text, `span` text,
`games` stat, `goals` stat; `club-question`: key = `<club slug>-<season>`, `club`, `season` text, `played` `wins` `draws` `losses`
stat, `ladder` text. Lists (`ul.ruled-list` under an `h2`; not tables): `go-to`, `coaches`, `clubs`, `venues`, `seasons`,
`aflw-clubs`; row key = first link href without `#...`; texts `<list>|<row>|title` (link text) and `|detail` (muted span, leading "— " removed).
Brownlow text cells: none. JSON-LD: none. Anchors: none.

NL answer kinds (`answer-types.ts`; 15 members, 14 renderable plus `unanswerable`, so 16 fixtures with two unanswerable headlines):
`player_career`, `player_game`, `player_season`, `team_match`, `team_aggregate`, `head_to_head`, `team_streak`, `club_season`,
`coach_record`, `after_siren_event`, `after_siren_player`, `count`, `achievement_summary`, `family`, `unanswerable`.

### 4.2 `search-qualifying-matches` (`/search/qualifying-matches`; branch 35-44)

| Item | Classic |
|---|---|
| h1 | `Qualifying Matches` (58) |
| table `matches` (id from the panel title `Most recent qualifying games` or `Every qualifying game`, 4 columns) | key `<match id>-<club slug>`; cols `club`, `opponent`, `score`, `match` all `text` |
| section-note | `Showing the N most recent of M qualifying games.` (97) |
| empty state (46-53) | `.empty` h2 `No qualifying matches`, p `No matches match the requested criteria.`; NO `h1` |
| Brownlow / stat cells | none (every cell is text) |
| JSON-LD / anchors | none |

### 4.3 `match-search` (`/match-search`; form 121-232)

Order: h1 `Match Search` + subtitle, filter form (reused, section 2), then error / notice, then results, then examples.

| Item | Classic |
|---|---|
| error | `.notice[role=alert]` with `--loss` border (235); the fixture asserts a substring of the first error |
| notice | `.notice` (243), e.g. `Clubs (head-to-head): Carlton v Essendon` |
| results | `h2 Results`, section-note `N matches`; table `results` (8 columns) key = match id; cols `date` `season` `round` `home` `score` `away` `margin` `venue` ALL text |
| round | `formatRoundShort` (296); score `formatScore(...)–formatScore(...)` (301-302); margin text `Draw` when drawn |
| empty | `.empty` h2 `No matches meet those criteria` (267) |
| examples | `h2 Example searches`, `ul.ruled-list` (list `examples`, 333) |
| row links | `/matches/<id>`, `/seasons/<year>`, both club links |
| pager | `Pagination` reused (318) |

### 4.4 `players-index` (`/players`; branch 106-131, table 168-267)

| Item | Classic |
|---|---|
| h1 / subtitle / note | `Players`; subtitle `N players` (156); section-note `N matching` (171) |
| table `players` (id `players`, 8 columns) | key = player id; cols `player` text (name only), `clubs` text, `span` text, `games` `goals` `finals` `premierships` STAT, `brownlow` BROWNLOW |
| span | `{debutSeason}–{finalSeason}`: a null season prints a bare en dash "–" (not `formatSpan`) |
| count columns | typed `number`, never null; zero prints `0`. `brownlow` is `formatNumber(brownlowVotes)` (251): null prints "—" with NO `data-not-recorded` |
| default sort | `games` desc; `name` asc when `sort=name` |
| header links | seven keys in order `name debut games goals finals premierships brownlow_votes`; direction toggles on the active key, new key starts desc (asc for `name`) (133-138). `sortHrefs` of the branch equal these (F-002 test, 7 keys x 2 directions, two filter sets) |
| empty | `.empty` h2 `No players match those filters` (176) |
| JSON-LD / Brownlow cells | none / the `brownlow` column |

### 4.5 `players-compare` (`/players/compare`; pick 117-135, same 137-155, comparison 194-239)

Three states: PICK (fewer than two ids: `p.muted` `Pick a player on each side to compare them.` and the pickers), SAME (`p.notice`
`Pick two different players.`), COMPARISON. h1 `Compare players` always.

| Item | Classic |
|---|---|
| strips | `stat-strip` players strip (name, `formatSpan`, `N games · N goals`); shared strip: `As teammates` / `As opponents` counts (`formatNumber`) and span notes |
| nav (links with `aria-current="true"`) | `Comparison basis` (`total`, `best`, `per_game`) and `Relationship` (`all` ...); the marked href set is compared (`p5.current`) |
| table `career` (4 columns `Measure A B Leader`) | key = measure label; `a` / `b` STAT, except the row `Brownlow votes` which is BROWNLOW (`formatNumber`, 276-277); `leader` text |
| table `statistics` (4 columns `Statistic A B Leader`) | key = statistic label; `a` / `b` STAT (null only in basis `best` or `per_game`: 0 games gives "—" via `formatAverage`); `leader` text |
| table `match-by-match` (10 columns, `CollapsibleTable`, 440-482) | key = match id; `date` `season` `venue` `relationship` `aClub` text; `aGoals` `aDisposals` `bGoals` `bDisposals` STAT (`formatStat`); note `N matches` or `showing the most recent 500` |
| honours | two side panels (`honours-a`, `honours-b`), whole-text compare; absent `No linked award or selection rows.` (359) |
| gaps | `<details>` `N statistic(s) not comparable across these eras` and one `(span) — not comparable.` per statistic (336-344), group `gaps` |
| absent | shared empty `These two never played in the same match.` (406) |
| JSON-LD | none |

### 4.6 `match` (`/matches/[id]`; branch 114-148, periods 152-199, squads 201-267)

h1 `<home> v <away>` (295), subtitle (296), `stat-strip` scoreboard, `Crowd` strip (`formatAttendance`, null "—" as STAT `attendance`).

| Item | Classic |
|---|---|
| table `periods` (`Quarter by quarter`, key = club slug) | col 0 `club` text; columns 1..N `period1..N` STAT: cell is `formatScore(goals, behinds, points)` or `<span class="not-recorded">—</span>` when null. Four quarters, plus extra-time columns for extra-time matches |
| squad tables (one per club that lists players; id `squad-<club slug>`) | key = player id; `player` text; `goals behinds kicks handballs disposals marks tackles hitouts` STAT (`formatStat`); `bv` BROWNLOW (`formatStat(brownlowVotes)`), printed ONLY when the match has Brownlow votes (`hasBrownlow`) |
| squad default order | `D` descending, null counts as -1 and sorts last; ties keep the query order (stable) |
| squad section-note | `<club> N players` with the club link |
| links | player `/players/<slug>-<id>`, club `/clubs/<slug>`, venue `/venues/<slug>` when linked |
| JSON-LD | 2 blocks (SportsEvent + breadcrumbs), in Classic's order |
| anchors added by designs | `quarter-by-quarter`, `squad-<club slug>` |

### 4.7 `venue-matches` (`/venues/[slug]/matches`; branch 85-103, component 31-68)

| Item | Classic |
|---|---|
| h1 | `<venue name> — Match History` (114) ; subtitle `N matches` (115); the caption also states the range `matches 1–100 of 250, newest first` |
| table `match-history` (6 columns) | key = match id; `date` `round` `home` `score` `away` text, `crowd` STAT (`formatAttendance`; null "—", zero `0`); `round` text is `<season> R<n>` (`formatRoundShort`) |
| score | `<home score>–<away score>` plain integers |
| empty | `.empty` h2 `No matches found` (120), h1 kept |
| pager | `Pagination` reused |
| JSON-LD | 1 (breadcrumbs) |

### 4.8 `grid-solver` (`/grid-solver`; branch 156-178, filters 185-203, board 205-277, drill-down 280-352)

Audience: `requireAudience(settings.gridAudience)`; the fixtures set `gridAudience: 'public'`. h1 `Grid solver` (357) + subtitle.

| Item | Classic |
|---|---|
| table `board` (`The board`, 4 columns, positional rows `0 1 2`) | col 0 row question (not read), cols `square0..2` TEXT |
| square text | solved: top player name; none eligible: `No answer`; an empty axis: link `No data`; incomplete axis: `define both axes`; timeout: `Timed out` (229-261) |
| open square | highlighted with `--bg-hover`; the first solved one when none is chosen |
| table `drill-down` (`Eligible players`, 4 columns) | key = player id; `player` text, `span` text (a null span prints "—"), `games` `goals` STAT |
| drill-down states | empty `.empty` `No answer` + `No player satisfies both axes.`; empty axis: `No data` + the axis note (`No player in this database matches ...`); timeout: `.empty` h2 `Timed out` |
| JSON-LD / Brownlow | none / none |
| anchors added by designs | `grid-filters`, `grid-board`, `grid-drill-down` |

## 5. Fixtures and what they prove

| File | Fixtures |
|---|---|
| `fixtures-search.ts` | 11 `/search` state fixtures, 16 NL kind fixtures, 3 qualifying-matches fixtures (`listed`, `every-game`, `empty`) |
| `fixtures-players.ts` | match-search (examples, rows, two-clubs, none, error, adjusted notice), players (rows, paged, error), compare (pick, pick-one, same, total, best, per-game, no-stats, only-opponents) |
| `fixtures-matches.ts` | match (`full`, `extra-time-draw-no-crowd`), venue-matches (`rows`, `none-played`), grid (`default-board`, `incomplete-axis`, `open-empty-axis`, `drill-down-timeout`) |

Each fixture carries NULL and ZERO statistics where the page can (countsOnly where the page types a count column as a number).
Declared `p4` facts (texts, links, row ids, segments, JSON-LD) are READ BACK from Classic by `registerP5ClassicSelfTests` /
`registerP4ClassicSelfTests`, so a wrong fixture fails today. Design cases are `'todo'` in `footy-record.ts`, `stats-desk.ts`
and `club-archive.ts`; S2 flips a route to `{}` (plus `unhookedTables` / `headings` where needed) and `p5Run` then applies every check in section 0.

## 6. Harness rules recorded (for S2 and closure)

1. NL subtree rule (plan 15.8): the NL section is the `<section class="section">` that holds `name="clientRef"`, cut at the
   first `</section>`. Both sides replace the `clientRef` value by one token and renumber React `useId` ids (`_R_..._`) by first
   appearance, because tree depth changes them. Anything else that differs fails.
2. `P4Spec` gained `lists`, `rowCols` and `idOf` (optional); P4 behaviour is unchanged.
3. Classic has no DOM ids for sections: designs add them (section 3).
4. NL union has 15 members; the brief said 15 cases, there are 16 (two unanswerable headlines).

## 7. S1a F-002 check

`p5-cases.ts` "sortHrefs": for 7 sort keys x 2 directions x 2 filter sets the page function is called with the Footy Record
design, its element's `props.sortHrefs` (not rendered) are compared with the Classic `th a` hrefs in column order. Equal today.
