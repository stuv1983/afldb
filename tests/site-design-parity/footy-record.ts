// tests | Footy Record parity case registration, owned by its S2 worker
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { DesignCases } from './model';

/**
 * Flip a route from `'todo'` to an object (`{}` is enough) when its presentation replaces the stub: the parity file
 * then renders every fixture of that route through Classic and this design and compares them (plan 12.1). Declare a
 * Classic `h2` the design does not show under `omittedHeadings`, a changed one under `renamedHeadings`, and the
 * `data-ds-variant` values it renders under `variants`.
 */
export const cases: DesignCases = {
  design: 'footy-record',
  routes: {
    home: {},
    'player-profile': {},
    'player-matches': {},
    'draft-index': {},
    'draft-year': {},
    // P3 (S2-B): every route is a real presentation. The compare pages wrap Classic's own view unchanged; the reused
    // Classic components (crowd records, venue player leaders, the coach biggest win and loss table and opponent record)
    // match no section 10 table, so nothing needs `unhookedTables`.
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
    // P4 (S2-B): every route is a real presentation; the parity table is documentation/plans/PLAN-issue388-p4-parity.md.
    // Every Classic table is re-presented as a hooked table, and the reused Classic parts (TableFilters, FilterErrors,
    // UnmatchedPlayer) match no spec table, so nothing needs `unhookedTables`.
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
    // P5 (S2): every route is a real presentation; the parity table is documentation/plans/PLAN-issue388-p5-parity.md. Every Classic
    // table and list is re-presented as a hooked table or list; the reused Classic components (SearchBox, NlAnswerSection,
    // PlayerPicker, GridSolverForm, TableFilters, FilterErrors, Pagination, SortableHeader) match no spec table, so nothing
    // needs unhookedTables.
    'search': {},
    'search-qualifying-matches': {},
    'match-search': {},
    'players-index': {},
    'players-compare': {},
    'match': {},
    'venue-matches': {},
    'grid-solver': {},
    // P6 (S1b): the parity contract is in place; S2 flips each route to {} when its presentation replaces the stub.
    // The binding table is documentation/plans/PLAN-issue388-p6-parity.md.
    'aflw-home': 'todo',
    'aflw-clubs': 'todo',
    'aflw-club': 'todo',
    'aflw-match-search': 'todo',
    'aflw-match': 'todo',
    'aflw-players': 'todo',
    'aflw-player': 'todo',
    'aflw-seasons': 'todo',
    'aflw-season': 'todo',
    'aflw-venues': 'todo',
    'about': 'todo',
    'privacy': 'todo',
  },
};
