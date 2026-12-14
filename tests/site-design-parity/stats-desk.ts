// tests | Stats Desk parity case registration, owned by its S2 worker
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { DesignCases } from './model';

/**
 * Flip a route from `'todo'` to an object (`{}` is enough) when its presentation replaces the stub: the parity file
 * then renders every fixture of that route through Classic and this design and compares them (plan 12.1). Declare a
 * Classic `h2` the design does not show under `omittedHeadings`, a changed one under `renamedHeadings`, and the
 * `data-ds-variant` values it renders under `variants`.
 */
/*
 * All five Stats Desk presentations are in. Declared differences from Classic (none of them hides a statistic or a
 * section; every Classic `h2` is shown, so no heading is omitted or renamed, and Stats Desk renders one table per
 * statistic table, so no variant is declared):
 * - the season, Brownlow and draft-history tables are not client-sortable (no client sort state in a design page):
 *   the season table keeps the query's order (Classic re-sorts it newest-first in the browser); the Brownlow and
 *   draft-history tables are newest-first, Classic's default;
 * - the reader's own section order (`ReorderableSections`) is not offered (plan 12.4);
 * - the home search box is a plain GET form with a fixed placeholder, not the animated autocomplete box;
 * - board elements with no data on the route are not drawn (SAMPLE tags and figures, the Totals/Per game toggle,
 *   Download CSV, the draft lineage column and note, the result list and filter chips on the home board).
 *
 * P4 (S2-C): all fourteen presentations are in. Declared differences from Classic (no statistic, section or heading is
 * hidden; no table reuses a Classic component, so no route declares `unhookedTables` and no heading is omitted or renamed):
 * - no P4 table is client-sortable: each is rendered in Classic's default server order on a copy of the rows;
 * - the reader's own section order (`ReorderableSections`) is not offered on first-kick-goal, award, award-season,
 *   brownlow-index or hall-of-fame (plan 12.4); sections keep Classic's default order;
 * - the section notes of the award pages sit inside their section panel rather than above it, and the Rising Star
 *   nominations note names the glyph (`n/r`), not a dash (P2PR-01);
 * - first-kick-goal shows its two milestone tiles in the same strip as the three counts (one strip, five figures);
 * - the 22 Under 22 selections table on /awards is a scroll region, not Classic's 500px tall box.
 *
 * P5 (S2): all eight presentations are in. Declared differences from Classic (no statistic, section or heading is hidden;
 * `/search` keeps `SearchBox` and the NL answer whole):
 * - the reader's own section order (`ReorderableSections`) is not offered on /matches/[id], /grid-solver or the compare
 *   page (P5-I-8); sections keep Classic's default order, the anchors `quarter-by-quarter`, `squad-<slug>`, `grid-filters`,
 *   `grid-board` and `grid-drill-down` are added on the section wrappers;
 * - the match squad tables are not client-sortable: they keep Classic's default order (disposals, highest first, a missing
 *   figure last) on a copy, and the grid filter and drill-down panels are always open;
 * - the scoreboard crowd figure keeps Classic's own mark for a match with no recorded attendance (its strip text is compared
 *   whole), with a visually hidden "not recorded" and a short note beside it, not the design glyph;
 * - the match-search form, the compare form and the player filters are re-laid out; every control keeps its name, id, type,
 *   hidden value, bounds and default; the legacy "Players with ..." and "Teams with ..." tables, AFLW tables and result lists
 *   read as hooked tables and ruled lists.
 *
 * P6 (S2): all twelve presentations are in (the nine AFLW pages, About and Privacy; the boundary form is CSS only). Declared
 * differences from Classic (no statistic, section, note or heading is hidden or renamed; AFLW statistics are typed numbers, so a
 * recorded zero prints 0 and only the 2017-2021 scorer cell can be not recorded):
 * - the reader's own section order (`ReorderableSections`) is not offered on the AFLW club, player, match and season pages
 *   (P6-I-7); sections keep Classic's default order and the anchors `season-by-season`, `career-totals`, `playing-record`,
 *   `team-sheet-<code>`, `scoring-progression`, `ladder`, `ladder-<conference>` and `leading-goalkickers` sit on the section
 *   wrappers (Classic's own panel ids `players`, `match-log` and `results` stay on the panels);
 * - the scoring progression and the leading goalkickers panels open closed, as Classic's do; the scorer column is omitted
 *   where the match does not name its scorers, and a blank scorer in a match that does reads "not recorded" with the key;
 * - on a phone the ladder, club, player and match tables pin their first column (the P6 pin family, 760px and narrower); the
 *   ladder's first column is the club (rank follows it), where Classic prints the rank first;
 * - the `/aflw` search box keeps `SearchBox` whole but takes wider phone rungs than `/search` and keeps the empty field's clear
 *   button in layout (F-S2-SD-02: the F-M7-01 rule is pinned to exactly one selector);
 * - About and Privacy keep Classic's text and outline word for word; only the frame and the cookie table's scroll region are new.
 */
export const cases: DesignCases = {
  design: 'stats-desk',
  routes: {
    home: {},
    'player-profile': {},
    'player-matches': {},
    'draft-index': {},
    'draft-year': {},
    // P3 (AFLDB-ISSUE-388, S2-C): all ten presentations are in; the two compare routes are the shared view in a bare wrapper.
    'seasons-index': {},
    'season-year': {},
    'clubs-index': {},
    'club-hub': {},
    'club-compare': {},
    'venues-index': {},
    'venue': {},
    'coaches-index': {},
    'coach': {},
    'coach-compare': {},
    // P4 (S2-C): all fourteen presentations are in; the parity table is documentation/plans/PLAN-issue388-p4-parity.md.
    // No Classic table is reused (every table is a hooked re-presentation), so no route declares `unhookedTables`.
    'records-index': {},
    'record-category': {},
    'records-after-siren': {},
    'records-coaches': {},
    'records-family': {},
    'records-father-son': {},
    'records-first-kick-goal': {},
    'awards-index': {},
    'award': {},
    'award-season': {},
    'brownlow-index': {},
    'brownlow-year': {},
    'hall-of-fame': {},
    'honour-team': {},
    // P5 (S2): all eight presentations are in; the parity table is documentation/plans/PLAN-issue388-p5-parity.md.
    // Every Classic table in the spec is re-presented as a hooked table (the reused Classic parts, `SearchBox`,
    // `NlAnswerSection`, `TableFilters`, `FilterErrors`, `Pagination`, `SortableHeader`, `PlayerPicker` and
    // `GridSolverForm`, match no spec table), so no route declares `unhookedTables`, and no Classic `h2` is omitted or renamed.
    'search': {},
    'search-qualifying-matches': {},
    'match-search': {},
    'players-index': {},
    'players-compare': {},
    'match': {},
    'venue-matches': {},
    'grid-solver': {},
    // P6 (S2): all twelve presentations are in; the binding table is documentation/plans/PLAN-issue388-p6-parity.md.
    // Every Classic table in the spec is re-presented as a hooked table; the reused Classic parts (`SearchBox`,
    // `TableFilters`, `FilterErrors`, `Pagination`, `Breadcrumbs`) match no spec table, so no route declares `unhookedTables`.
    'aflw-home': {},
    'aflw-clubs': {},
    'aflw-club': {},
    'aflw-match-search': {},
    'aflw-match': {},
    'aflw-players': {},
    'aflw-player': {},
    'aflw-seasons': {},
    'aflw-season': {},
    'aflw-venues': {},
    'about': {},
    'privacy': {},
  },
};
