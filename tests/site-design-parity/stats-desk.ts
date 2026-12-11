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
    // P4 (S1b): every route is `'todo'` until its S2 worker flips it to `{}`; the parity table is
    // documentation/plans/PLAN-issue388-p4-parity.md. A reused Classic table is declared under `unhookedTables`.
    'records-index': 'todo',
    'record-category': 'todo',
    'records-after-siren': 'todo',
    'records-coaches': 'todo',
    'records-family': 'todo',
    'records-father-son': 'todo',
    'records-first-kick-goal': 'todo',
    'awards-index': 'todo',
    'award': 'todo',
    'award-season': 'todo',
    'brownlow-index': 'todo',
    'brownlow-year': 'todo',
    'hall-of-fame': 'todo',
    'honour-team': 'todo',
  },
};
