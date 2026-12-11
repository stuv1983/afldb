// components | club-archive GridSolver presentation stub for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import type { GridSolverDesignProps } from '@/components/site-design/pages/types-p5';

/**
 * `/grid-solver` in Club Archive (AFLDB-ISSUE-388 P5, S1a stub): the frame and Classic's one `h1`. Classic renders no
 * `Breadcrumbs` here, so the root carries `data-ds-shell-trail` (R7-388-11). The page reaches it only after
 * `requireAudience`. The form, board and drill-down (`GridSolverForm` reused unchanged) are written at S2.
 */
export const ClubArchiveGridSolver: (props: GridSolverDesignProps) => ReactElement = () => (
  <div className="ds-page" data-ds-page="grid-solver" data-ds-shell-trail="">
    <h1>Grid solver</h1>
  </div>
);
