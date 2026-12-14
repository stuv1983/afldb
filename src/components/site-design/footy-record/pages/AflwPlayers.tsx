// components | footy-record AflwPlayers presentation stub for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import type { AflwPlayersDesignProps } from '@/components/site-design/pages/types-p6';

/** `/aflw/players` in Footy Record (AFLDB-ISSUE-388 P6, S1a stub): the frame and Classic's one `h1`. The sort row, filters and table are written at S2. */
export const FootyRecordAflwPlayers: (props: AflwPlayersDesignProps) => ReactElement = () => (
  <div className="ds-page" data-ds-page="aflw-players">
    <h1>AFLW Players</h1>
  </div>
);
