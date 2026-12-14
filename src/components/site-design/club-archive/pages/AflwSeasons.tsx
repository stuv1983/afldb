// components | club-archive AflwSeasons presentation stub for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import type { AflwSeasonsDesignProps } from '@/components/site-design/pages/types-p6';

/**
 * `/aflw/seasons` in Club Archive (AFLDB-ISSUE-388 P6, S1a stub): the frame and Classic's one `h1`. Classic renders no
 * `Breadcrumbs` here (its trail is a hand-written `nav`), so the root carries `data-ds-shell-trail` (R7-388-11). The
 * table is written at S2.
 */
export const ClubArchiveAflwSeasons: (props: AflwSeasonsDesignProps) => ReactElement = () => (
  <div className="ds-page" data-ds-page="aflw-seasons" data-ds-shell-trail="">
    <h1>AFLW Seasons</h1>
  </div>
);
