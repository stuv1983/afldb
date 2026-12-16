// tests | Club Archive parity case registration, owned by its S2 worker
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { DesignCases } from './model';

/**
 * Flip a route from `'todo'` to an object (`{}` is enough) when its presentation replaces the stub: the parity file
 * then renders every fixture of that route through Classic and this design and compares them (plan 12.1). Declare a
 * Classic `h2` the design does not show under `omittedHeadings`, a changed one under `renamedHeadings`, and the
 * `data-ds-variant` values it renders under `variants`.
 */
export const cases: DesignCases = {
  design: 'club-archive',
  routes: {
    // Every Classic section appears (nothing omitted or renamed); `/` has no statistic cells.
    home: {},
    // SeasonCards renders the season record as a table and as cards; the harness compares each variant with Classic
    // restricted to the tables that variant renders (orchestrator fix of F-D01); career and match log sit in ''.
    'player-profile': { variants: ['table', 'cards'] },
    'player-matches': {},
    'draft-index': {},
    'draft-year': {},
    // P3: SeasonCards on the seasons index (table and cards); the compare routes keep their bare Classic wrappers.
    'seasons-index': { variants: ['table', 'cards'] },
    'season-year': {},
    'clubs-index': {},
    // V-CA-05: each era's season history is SeasonCards (table and cards); the other club tables sit in ''.
    'club-hub': { variants: ['table', 'cards'] },
    'club-compare': {},
    'venues-index': {},
    'venue': {},
    'coaches-index': {},
    'coach': {},
    'coach-compare': {},
    // P4 (S2 worker D): every route is active; the parity table is documentation/plans/PLAN-issue388-p4-parity.md.
    // No Classic table is reused (TableFilters, FilterErrors and UnmatchedPlayer are not tables), so none is declared
    // under `unhookedTables`. Every Classic section appears under its own heading (nothing omitted or renamed).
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
    // No Classic table is reused (SearchBox, NlAnswerSection, TableFilters, PlayerPicker and GridSolverForm are not
    // tables), so none is declared under `unhookedTables`. Every Classic section appears under its own heading.
    'search': {},
    'search-qualifying-matches': {},
    'match-search': {},
    'players-index': {},
    'players-compare': {},
    'match': {},
    'venue-matches': {},
    'grid-solver': {},
    // P6 (S2): all twelve presentations are in; the parity table is documentation/plans/PLAN-issue388-p6-parity.md.
    // No Classic table is reused (SearchBox, TableFilters, FilterErrors, Pagination and Breadcrumbs are not tables), so
    // none is declared under `unhookedTables`. Every Classic section appears under its own heading (nothing omitted or
    // renamed); the club column leads the clubs, ladder and team-sheet tables so it can be pinned (the column set is equal).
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
