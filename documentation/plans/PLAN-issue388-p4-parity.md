<!-- DOC | Binding per-route parity table for AFLDB-ISSUE-388 P4 design workers -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# ISSUE-388 P4 parity table (S1b)

Binding for every S2 worker. It is the human form of `tests/site-design-parity/p4-spec.ts` (what the harness reads from
Classic) and the fixtures `fixtures-records.ts`, `fixtures-awards.ts`, `fixtures-brownlow.ts`. Where this file and the spec
disagree, the spec is what runs and this file is the defect. Classic file:line cites are at HEAD `13bae5b5`.

## 1. How a design is compared

One parity case per route per fixture runs in `tests/site-design-parity.test.ts` once a design flips the route from
`'todo'` to `{}` in `tests/site-design-parity/{footy-record,stats-desk,club-archive}.ts`. Until then each route is one
`it.todo` per design (14 routes x 3 designs = 42). `p4Run` (`p4-cases.ts`) asserts, in this order:

1. `data-ds-page` equals the route id; the `h1` equals Classic's; the Club Archive shell trail (section 3).
2. **Statistic cells** (`stat`): every Classic cell is hooked, and the design's not-recorded set and zero set equal
   Classic's, by `(table, row, column)`, per `data-ds-variant`, both directions (`expectP4Cells`).
3. **Text cells** (`text`): whitespace-free equal to Classic, or contained for list cells; none may carry
   `data-not-recorded`, because Classic prints a plain dash there (`expectP4Texts`).
4. **Brownlow cells** (`brownlow`): exact text per `table|row|col`; never marked not recorded (`expectBrownlow`).
5. **Links**: every link Classic puts on a row is on the same design row (P3-F3, `expectP4Links`). Card and group rows
   also contain each Classic title and meta segment (`expectP4Segments`).
6. **Row order** equals Classic's DISPLAY order (section 2), per table, per variant (`expectRowOrder`).
7. Declared **anchors** present; **JSON-LD** equal to Classic's, in order; `robots` equal; notices and empty blocks
   present; section headings present; **no "dash" wording**; no "AFLDB Round" where `noAflDbRound` is set.

Every `[data-ds-col]` in a P4 design MUST carry `data-ds-kind="stat|text|brownlow"`; a missing kind throws.

### Cell kinds (R9-388 3.1)

| Kind | Rule | Examples |
|---|---|---|
| `stat` | Rendered with `StatValue`/`formatStat`; null becomes `data-not-recorded`, `0` is a zero | `games`, `winPct`, nominations |
| `text` | Rendered as plain text, Classic's dash character kept verbatim; no hook | names, clubs, spans, rounds, `#` ranks |
| `brownlow` | Exact `formatBrownlow`/`formatNumber` text; zero medals print the dash; never a hook | vote rank, votes, medals |

Decisions that were open in the brief, now fixed: `/brownlow` and `/brownlow/[year]` `games` are `stat` (P4-I-9);
award winner `votes` and nomination `round` are `text`; nomination stat cells are `stat`; hall of fame years and career are
`text`; record-board `value` is `stat`, except `most-brownlow-votes`, where it is `brownlow`.

## 2. Order and sorts after the branch

Classic's `SortableTable` renders SSR rows already sorted by `defaultSort`/`defaultDir`, nulls last, stable. A design
sorts a COPY of the rows the page hands over (never in place) and reproduces that order. Two Classic pages also sort
BEFORE the table, and S1a passes the rows unsorted:

- `/awards`: the representative-team list is sorted in place so All-Australian precedes 22 Under 22
  (`awards/page.tsx:139`), otherwise stable.
- `/hall-of-fame`: `legends` is sorted by `(legendYear ?? 0)` ascending in place (`hall-of-fame/page.tsx:120`), then
  `SortableTable` re-sorts by `legendYear ?? inductedYear ?? 9999` (`:111`).

## 3. Per-route table

Row keys: `read` means the key is in the markup (link id or tail); `pos` means the harness keys by position from the
fixture's `p4.rowIds`, which the design must emit as `data-ds-row` in Classic display order.

### `/records` (`records-index`)
- Tables: none. Card group `record-boards`, row = `/records/<slug>` tail, in catalogue order then the five hand-listed boards.
- Cells: none. Anchors: none. JSON-LD: 0 (no `Breadcrumbs`). Subtitle: the page intro (`settings.pageIntros.records`).
- Shell trail: Club Archive only (`data-ds-shell-trail`).
- Reuse: no database-reading module. `ClubIdentity` is forbidden here (it imports `@/db/queries/clubs`).

### `/records/[category]` (`record-category`)
- `career` (read, player id): `rank` text; `clubs` text, `—` when null (`page.tsx:296`); `span` text via `formatSpan`
  (`:298`); `value` `stat`, or `brownlow` on `most-brownlow-votes` (`valueCell`, `:165`); `games` `stat` via
  `formatNumber` (`:301`). Order `rank` asc (`:269`).
- `match` (read, `<playerId>-<matchId>`): `rank`; `value` stat; `club`, `opponent` text; `round` text = link text
  `<season> <formatRoundShort>` (null round prints the season then nothing, final prints `QF` etc.), `date` text = the muted
  span (`:352`). Order `rank` asc (`:319`). No "AFLDB Round" aside.
- `season` (read, `<playerId>-<season>-<clubSlug|none>`): `rank`, `club` (dash when no club), `season` text; `value`,
  `games` stat (`:382`). Order `rank` asc (`:373`).
- Anchor: `records` (the `CollapsibleTable` id). Subtitle: definition, then ` · ` joined `described` filters.
- JSON-LD: Breadcrumb always; the `ItemList` ONLY when `described.length === 0 && careerRows.length > 0`
  (`:222`; R9-388-06). Filtered views, match boards and season boards emit the breadcrumb only. Fixtures: career 2,
  brownlow 2, match/season/filtered/empty 1.
- Reuse: `TableFilters`, `FilterErrors` unchanged. Hooked tables replace `SortableTable`.

### `/records/after-the-siren` (`records-after-siren`)
- `most-attempts` (read, player id): `occurrences` text (`contains`), `attempts`, `goals`, `behinds`, `misses` stat.
  Order `attempts` desc. `most-goals` (read): `occurrences` text, `goals`, `goalsToWin`, `goalsToDraw` stat; order `goals` desc.
- The occurrence cell is `<season> <roundRaw>` links with the match link when `matchId` is set; no match means plain text.
  No "AFLDB Round" aside anywhere on this page. Anchors: `most-attempts`, `most-goals`. JSON-LD: 1.

### `/records/coaches` (`records-coaches`)
- `most-games` (read, coach id from the link): `rank`, `span`, `record` (`W–L–D`) text; `games`, `winPct`, `finals`,
  `grandFinals`, `premierships` stat. `winPct` is `formatPercentage` (`page.tsx:103`): null is not recorded, `'0'` is the value "0.0", NOT a zero.
- `best-win-pct` (read): `rank`, `span`; `games`, `winPct`, `premierships`. Order `rank` asc. Anchors `most-games`, `best-win-pct`. JSON-LD 1.

### `/records/family` (`records-family`)
- `families` (pos; ids = family keys): `rank` text; `members` text (`contains`; each linked member name plus `(games)`),
  `linkedMembers`, `combinedGames` stat. Strip `family-summary` row `summary`: `families`, `linkedPlayers` stat.
- Order `rank` asc. Anchor `families`. JSON-LD 1. Reuse: no `ClubIdentity`, no database-reading module.

### `/records/father-son` (`records-father-son`)
- `father-son` (pos): `father`, `son` text (name only; an unlinked side has no link); `fatherGames`, `sonGames`,
  `combinedGames` **text**, Classic verbatim (`formatNumber` or `—`, `:99`-`:102`): NULL here means the side is not linked to an AFLDB player, not a statistic that was not recorded, so no `StatValue` and no `data-not-recorded` (orchestrator ruling P4-O-01, 11 Dec 2026, as R9-388-03). Order `combined` desc.
- Strip `father-son-summary` row `summary`: `total`, `bothLinked`, `oneUnlinked`. Anchor `father-son`. JSON-LD 1. No `ClubIdentity`.

### `/records/first-kick-goal` (`records-first-kick-goal`)
- `players` (pos; order `season` desc, ties keep raw order): `club`, `season`, `round`, `opponent`, `note` text. `round` text
  is the link text plus the aside ` (AFLDB Round N)` from `aflDbRoundAside` (`page.tsx:63`, E4); the aside is absent when the
  numbers agree or there is no linked match. `club`/`opponent` print the muted dash when no slug. `note` joins
  `Goal with each of first N kicks`, `Only career kick`, `Only career goal`, `No kick in first N matches` with ` · `, else a dash.
- `by-club` (read, club slug; order `club`): `players` stat; `first`, `last` text. `by-decade` (read, decade; order `decade` desc): `players` stat.
- Strip `summary`: `total`, `multiKick`, `onlyCareerGoal` stat. Tiles `highlights`: rows `earliest`, `latest`; cols `season`
  (value text, dash when none) and `round` (the note after ` · `, including the aside on Most recent).
- `UnmatchedPlayer` renders nothing on SSR for non-admins; reuse it. Anchors `players`, `by-club`, `by-decade`. JSON-LD 1.

### `/awards` (`awards-index`)
- Card groups (row = link tail): `brownlow-card`, `awards-honour_team`, `awards-award`, `awards-club_best_and_fairest`,
  `awards-draft_pick`, `hall-of-fame-card`, `honour-teams`, `elsewhere`. Titles and meta segments are compared.
- `under22-leaders` (read, player id, else name): `selections` stat, `seasons` text; order `selections` desc (`:213`).
  `under22-winners` (pos): `season`, `player`, `roles` (`(c)`, `(vc)`), `position` text; order `season` desc (`:242`).
- No anchors. JSON-LD 0 (no `Breadcrumbs`). Shell trail on Club Archive. Reuse: no `ClubIdentity`.

### `/awards/[slug]` (`award`)
- `nominations-by-season` (read, season; rising-star only): `nominations` stat; `winner` text. Order `season` desc.
- `teams-by-season` (read, season; teams only): `selected` stat; `captain` text. Order `season` desc.
- `multiple-winners` (read, player id else name): `wins` stat; `seasons` text. `nominations-by-club` (read, club slug):
  `nominations`, `winners` stat. `winners` (pos): `season` text (`—` when null, sorted last), `player` (name only),
  `club` (`clubNameRaw` or dash), `votes` text (`?? —`, shown only under `showVotes`).
- Strip `award-summary`. Anchor `winners`. Unlinked winners are plain text with the dash title, no link.
- JSON-LD 1. Reuse: `TableFilters`, `FilterErrors`, `UnmatchedPlayer` unchanged. No "AFLDB Round".

### `/awards/[slug]/[season]` (`award-season`)
- `members` (pos): `position`, `player` + `roles`, `club` (raw club or dash), `note` text. `nominations` (pos; order `rd` asc,
  null round last): `round` text (`n.roundNumber ?? '—'`, `:223`), `player` + `status` (`winner`, `Ineligible`; compared
  case-insensitively), `club`, `opponent` text; the stat columns D K HB M T G B HO are `stat` (`formatStat`), shown only for
  the columns in `shownStats`. A null `statLine` makes every shown stat not recorded.
- Group `pager` row `seasons`: the older season link (`← 2022`), the `All seasons` index link and the newer link (`2024 →`), each absent at the ends of the range. Nomination note wording says the design glyph, never "dash". JSON-LD 1.

### `/brownlow` (`brownlow-index`)
- `leaders` (read, player id; order `rank` asc): `rank` text; `votes`, `medals` brownlow (`medals` 0 prints the dash,
  `page.tsx:197`); `games` stat. `winners` (read, `<season>-<playerId>`; order `season` desc): `season`, `club` text (dash when no
  club slug, `:230`), `votes` brownlow. `multiple` (read, player id; order `medals` desc): `medals` stat; `seasons` text (linked).
- Anchors (six): `leaders`, `winners`, `multiple`, `brownlow-leaders`, `brownlow-winners`, `multiple-winners`.
- Both filter forms carry the OTHER form's applied values as hidden inputs, and both are described in the subtitle as
  `Leaders: ...` and `Winners: ...`. JSON-LD 0. Shell trail on Club Archive. Reuse: `TableFilters`, `FilterErrors` unchanged.

### `/brownlow/[year]` (`brownlow-year`)
- `vote-count` (read, player id; order `voteRank ?? 9999` asc, stable): `voteRank` brownlow (null prints the dash), `votes`
  brownlow, `games` stat (null = not recorded, 0 = zero), `status` text (`Winner`, `Recorded ineligible`).
- Group `subtitle` row `winners` (whole text): `Won by`/`Shared by A, B and C with N votes · <year> season`. Winner links
  and the season link are compared. A recorded-eligibility paragraph (`data-brownlow-recorded-eligibility`) is kept verbatim.
- JSON-LD 2 (breadcrumb and `ItemList`). No anchors.

### `/hall-of-fame` (`hall-of-fame`)
- `legends` (pos; see section 2): `name`, `elevated` (`legendYear ?? inductedYear ?? —`, `:140`), `club`, `career` text.
- `all-inductees` (pos; order `inducted` asc): `inducted` text (`—` when null), `name` + `status` (`Legend`, `Removed`),
  `category` (`CATEGORY_LABELS`), `club` (`Adelaide (AFLW)` form), `career`. AFLW inductees link to `/aflw/players/<slug>`.
- Strip `hall-summary`: `inductees`, `legends`, `linked` stat. JSON-LD 1. No anchors.

### `/honour-teams/[slug]` (`honour-team`)
- `selections` (pos; a plain table in the query's order, no `SortableTable`): `position`, `player` (name only), `club`, `role` text. Unlinked members are
  plain text. Notices `N selected.` and the unlinked-count sentence. JSON-LD 1. Reuse: `UnmatchedPlayer`.

## 4. Reuse decision, once for all three designs

| Classic component | Decision |
|---|---|
| `TableFilters`, `FilterErrors` | Reuse unchanged (P4-I-3). Props arrive from the page; never re-parsed in a design. |
| `SortableTable` | Re-present as a hooked table (`DsStatTable`), sorting a copy. Reusing it needs `unhookedTables` (parity cannot read it). |
| `CollapsibleTable`, `CollapsiblePanel` | Keep the same title and `id` (the anchor lands on `<details>`). Panel title is part of Classic's table match. |
| `UnmatchedPlayer` | Reuse unchanged; it renders null on SSR. |
| `ReorderableSections` | Not reused; adds no ids, only wrapper divs. |
| `Breadcrumbs` | Rendered by the page props `breadcrumbs`; it emits the `BreadcrumbList` JSON-LD. |
| `ClubIdentity` | Not in `/records`, `/records/family`, `/records/father-son` presentations (database import chain). |

## 5. Not machine-checked (S2 manual, F-S1B-02)

Hidden carried filter inputs, the `UnmatchedPlayer` admin control, `ReorderableSections` wrappers and the metadata
`robots` noindex are not asserted by the harness hooks; the `robots` meta in the render and the carried values are covered by
reuse of `TableFilters` unchanged. E7 live checks cover the metadata.
