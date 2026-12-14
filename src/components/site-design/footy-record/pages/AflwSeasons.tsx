// components | footy-record AflwSeasons presentation stub for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import type { AflwSeasonsDesignProps } from '@/components/site-design/pages/types-p6';

/** `/aflw/seasons` in Footy Record (AFLDB-ISSUE-388 P6, S1a stub): the frame and Classic's one `h1`. The table is written at S2. */
export const FootyRecordAflwSeasons: (props: AflwSeasonsDesignProps) => ReactElement = () => (
  <div className="ds-page" data-ds-page="aflw-seasons">
    <h1>AFLW Seasons</h1>
  </div>
);
