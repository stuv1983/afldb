// components | footy-record PlayersCompare presentation stub for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import type { PlayersCompareDesignProps } from '@/components/site-design/pages/types-p5';

/**
 * `/players/compare` in Footy Record (AFLDB-ISSUE-388 P5, S1a stub): one frame for the `pick`, `same` and
 * `comparison` states, each with Classic's one `h1`. The picker and the comparison are written at S2.
 */
export const FootyRecordPlayersCompare: (props: PlayersCompareDesignProps) => ReactElement = () => (
  <div className="ds-page" data-ds-page="players-compare">
    <h1>Compare players</h1>
  </div>
);
