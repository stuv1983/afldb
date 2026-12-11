// components | GridSolver design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveGridSolver } from '@/components/site-design/club-archive/pages/GridSolver';
import { FootyRecordGridSolver } from '@/components/site-design/footy-record/pages/GridSolver';
import type { GridSolverDesignProps } from '@/components/site-design/pages/types-p5';
import { StatsDeskGridSolver } from '@/components/site-design/stats-desk/pages/GridSolver';

/**
 * `/grid-solver` for a non-Classic design (AFLDB-ISSUE-388 P5). The page reaches this only after its
 * `requireAudience` gate has returned, so a design never sees a request the gate would refuse. Classic is the page's own JSX.
 */
export function GridSolverDesign(props: GridSolverDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordGridSolver {...props} />;
    case 'stats-desk': return <StatsDeskGridSolver {...props} />;
    case 'club-archive': return <ClubArchiveGridSolver {...props} />;
  }
}
