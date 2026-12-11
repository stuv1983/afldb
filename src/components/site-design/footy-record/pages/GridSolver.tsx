// components | footy-record GridSolver presentation stub for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import type { GridSolverDesignProps } from '@/components/site-design/pages/types-p5';

/**
 * `/grid-solver` in Footy Record (AFLDB-ISSUE-388 P5, S1a stub): the frame and Classic's one `h1`. The page reaches
 * it only after `requireAudience`. The form, board and drill-down (`GridSolverForm` reused unchanged) are written at S2.
 */
export const FootyRecordGridSolver: (props: GridSolverDesignProps) => ReactElement = () => (
  <div className="ds-page" data-ds-page="grid-solver">
    <h1>Grid solver</h1>
  </div>
);
