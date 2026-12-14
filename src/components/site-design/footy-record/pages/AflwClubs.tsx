// components | footy-record AflwClubs presentation stub for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import type { AflwClubsDesignProps } from '@/components/site-design/pages/types-p6';

/** `/aflw/clubs` in Footy Record (AFLDB-ISSUE-388 P6, S1a stub): the frame and Classic's one `h1`. The table is written at S2. */
export const FootyRecordAflwClubs: (props: AflwClubsDesignProps) => ReactElement = () => (
  <div className="ds-page" data-ds-page="aflw-clubs">
    <h1>AFLW Clubs</h1>
  </div>
);
