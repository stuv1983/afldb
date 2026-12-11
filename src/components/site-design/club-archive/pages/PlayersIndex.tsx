// components | club-archive PlayersIndex presentation stub for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import type { PlayersIndexDesignProps } from '@/components/site-design/pages/types-p5';

/**
 * `/players` in Club Archive (AFLDB-ISSUE-388 P5, S1a stub): the frame and Classic's one `h1`. Classic renders no
 * `Breadcrumbs` here, so the root carries `data-ds-shell-trail` (R7-388-11). The filters, table and pager are written at S2.
 */
export const ClubArchivePlayersIndex: (props: PlayersIndexDesignProps) => ReactElement = () => (
  <div className="ds-page" data-ds-page="players-index" data-ds-shell-trail="">
    <h1>Players</h1>
  </div>
);
