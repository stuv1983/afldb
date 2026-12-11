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
