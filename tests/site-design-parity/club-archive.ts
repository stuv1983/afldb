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
  },
};
