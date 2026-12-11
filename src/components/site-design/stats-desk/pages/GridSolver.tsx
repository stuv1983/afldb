// components | stats-desk GridSolver presentation for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import type { GridSolverDesignProps } from '@/components/site-design/pages/types-p5';
import { SdHead } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { GridBoard, GridDrillDown, GridFilters } from '@/components/site-design/stats-desk/pages/sd-p5-grid';

/**
 * `/grid-solver` in Stats Desk (AFLDB-ISSUE-388 P5): reached only after the page's `requireAudience`. Classic's `h1` and
 * subtitle, then the three sections in Classic's default order with the anchors `grid-filters`, `grid-board` and
 * `grid-drill-down` (no reordering is offered): the filters (`GridSolverForm` reused whole), the board as one hooked
 * table of text squares, and the eligible players of the open square.
 */
export const StatsDeskGridSolver: (props: GridSolverDesignProps) => ReactElement = (props) => (
  <div className="ds-page" data-ds-page="grid-solver">
    <SdHead
      title="Grid solver"
      subline="Pick three row questions and three column questions from the catalogue — every square is solved as soon as its row and column are both set."
    />
    <div className="ds-board">
      <GridFilters
        state={props.state}
        boardToken={props.boardToken}
        clubs={props.clubs}
        venues={props.venues}
        awards={props.awards}
        coaches={props.coaches}
        playerNames={props.playerNames}
      />
      <GridBoard
        state={props.state}
        boardToken={props.boardToken}
        rowLabels={props.rowLabels}
        colLabels={props.colLabels}
        cells={props.cells}
        openCell={props.openCell}
        defined={props.defined}
      />
      <GridDrillDown
        boardToken={props.boardToken}
        rowLabels={props.rowLabels}
        colLabels={props.colLabels}
        openCell={props.openCell}
        drillDownTimedOut={props.drillDownTimedOut}
        drillDown={props.drillDown}
        openEmptyAxis={props.openEmptyAxis}
        page={props.page}
        pageSize={props.pageSize}
      />
    </div>
  </div>
);
