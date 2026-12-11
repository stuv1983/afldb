// components | club-archive PlayersCompare presentation stub for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import type { PlayersCompareDesignProps } from '@/components/site-design/pages/types-p5';

/**
 * `/players/compare` in Club Archive (AFLDB-ISSUE-388 P5, S1a stub): one frame for the `pick`, `same` and
 * `comparison` states, each with Classic's one `h1`. Classic renders no `Breadcrumbs` here, so the root carries
 * `data-ds-shell-trail` (R7-388-11). The picker and the comparison are written at S2.
 */
export const ClubArchivePlayersCompare: (props: PlayersCompareDesignProps) => ReactElement = () => (
  <div className="ds-page" data-ds-page="players-compare" data-ds-shell-trail="">
    <h1>Compare players</h1>
  </div>
);
