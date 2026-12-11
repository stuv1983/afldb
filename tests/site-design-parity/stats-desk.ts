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
    // P5 (S1b): the eight rendered routes are stubs until S2 flips each to {}; the parity table is documentation/plans/PLAN-issue388-p5-parity.md.
    'search': 'todo',
    'search-qualifying-matches': 'todo',
    'match-search': 'todo',
    'players-index': 'todo',
    'players-compare': 'todo',
    'match': 'todo',
    'venue-matches': 'todo',
    'grid-solver': 'todo',
  },
};
