// components | club-archive GridSolver presentation: the filters, the nine-square board and the open square
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import { GridSolverForm } from '@/app/grid-solver/GridSolverForm';
import { GridBoard, GridDrillDown } from '@/components/site-design/club-archive/pages/p5-grid-parts';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead } from '@/components/site-design/club-archive/pages/p3-parts';
import type { GridSolverDesignProps } from '@/components/site-design/pages/types-p5';

/**
 * `/grid-solver` in Club Archive (AFLDB-ISSUE-388 P5). Classic renders no `Breadcrumbs`, so the root carries
 * `data-ds-shell-trail`; the page reaches it only after `requireAudience`. Sections in Classic's default order with
 * Classic's anchors: `grid-filters` (`GridSolverForm`, reused unchanged and keyed by the board token), `grid-board` (the
 * 3 by 3 table, positional row keys, every square Classic's words) and, when a square is open, `grid-drill-down`.
 * Declared differences: the reader's own section order is not offered (P5-I-8), and the filters and the drill-down are
 * always open (Classic's collapsible panels are not reproduced).
 */
export const ClubArchiveGridSolver: (props: GridSolverDesignProps) => ReactElement = ({
  state,
  boardToken,
  clubs,
  venues,
  awards,
  coaches,
  playerNames,
  rowLabels,
  colLabels,
  cells,
  openCell,
  drillDownTimedOut,
  drillDown,
  openEmptyAxis,
  page,
  pageSize,
  defined,
}) => (
  <div className="ds-page" data-ds-page="grid-solver" data-ds-shell-trail="">
    <CaPageHead
      kicker="Enquiry · Nine questions, nine answers"
      title="Grid solver"
      lede={(
        <>
          Pick three row questions and three column questions from the catalogue —
          every square is solved as soon as its row and column are both set.
        </>
      )}
    />

    <CaSection id="grid-filters" title="Search filters" note="Six axes and a ranking">
      <div className="ds-ca-grid-form">
        <GridSolverForm
          key={boardToken}
          initialState={state}
          clubs={clubs}
          venues={venues}
          awards={awards}
          coaches={coaches}
          playerNames={playerNames}
        />
      </div>
    </CaSection>

    <CaSection id="grid-board" title="The board" note={`${defined} of 9 squares solved`}>
      <GridBoard
        state={state}
        boardToken={boardToken}
        rowLabels={rowLabels}
        colLabels={colLabels}
        cells={cells}
        openCell={openCell}
      />
    </CaSection>

    {openCell && (drillDownTimedOut || drillDown) && (
      <GridDrillDown
        title={`${rowLabels[openCell[0]]} × ${colLabels[openCell[1]]}`}
        boardToken={boardToken}
        openCell={openCell}
        timedOut={drillDownTimedOut}
        drillDown={drillDown}
        openEmptyAxis={openEmptyAxis}
        page={page}
        pageSize={pageSize}
      />
    )}
  </div>
);
