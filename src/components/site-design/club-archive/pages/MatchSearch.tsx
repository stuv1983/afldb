// components | club-archive MatchSearch presentation stub for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import type { MatchSearchDesignProps } from '@/components/site-design/pages/types-p5';

/**
 * `/match-search` in Club Archive (AFLDB-ISSUE-388 P5, S1a stub): the frame and Classic's one `h1`. Classic renders no
 * `Breadcrumbs` here, so the root carries `data-ds-shell-trail` (R7-388-11). The form and results are written at S2.
 */
export const ClubArchiveMatchSearch: (props: MatchSearchDesignProps) => ReactElement = () => (
  <div className="ds-page" data-ds-page="match-search" data-ds-shell-trail="">
    <h1>Match Search</h1>
  </div>
);
