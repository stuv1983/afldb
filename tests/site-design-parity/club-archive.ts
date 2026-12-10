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
    home: 'todo',
    'player-profile': 'todo',
    'player-matches': 'todo',
    'draft-index': 'todo',
    'draft-year': 'todo',
  },
};
