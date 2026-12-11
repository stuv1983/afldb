// components | stats-desk PlayersIndex presentation stub for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import type { PlayersIndexDesignProps } from '@/components/site-design/pages/types-p5';

/** `/players` in Stats Desk (AFLDB-ISSUE-388 P5, S1a stub): the frame and Classic's one `h1`. The filters, table and pager are written at S2. */
export const StatsDeskPlayersIndex: (props: PlayersIndexDesignProps) => ReactElement = () => (
  <div className="ds-page" data-ds-page="players-index">
    <h1>Players</h1>
  </div>
);
