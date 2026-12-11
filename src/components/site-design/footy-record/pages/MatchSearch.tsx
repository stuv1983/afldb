// components | footy-record MatchSearch presentation stub for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import type { MatchSearchDesignProps } from '@/components/site-design/pages/types-p5';

/** `/match-search` in Footy Record (AFLDB-ISSUE-388 P5, S1a stub): the frame and Classic's one `h1`. The form and results are written at S2. */
export const FootyRecordMatchSearch: (props: MatchSearchDesignProps) => ReactElement = () => (
  <div className="ds-page" data-ds-page="match-search">
    <h1>Match Search</h1>
  </div>
);
