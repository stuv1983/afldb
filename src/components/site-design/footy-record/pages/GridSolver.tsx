// components | footy-record GridSolver presentation for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactNode } from 'react';

import { GridSolverForm } from '@/app/grid-solver/GridSolverForm';
import { Pagination } from '@/components/Pagination';
import type { GridSolverDesignProps } from '@/components/site-design/pages/types-p5';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { GridCellRow } from '@/db/queries/grid-solver';
import { formatNumber, formatSpan, playerPath } from '@/lib/format';

import { FrEmpty, FrP4Masthead } from './fr-p4-parts';
import { FrP5Section, FrP5Table } from './fr-p5-parts';

type Cell = GridSolverDesignProps['cells'][number][number];

const DRILL_COLUMNS: DsColumn<GridCellRow>[] = [
  { key: 'player', label: 'Player', kind: 'text', render: (p) => <Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link> },
  { key: 'span', label: 'Span', kind: 'text', render: (p) => formatSpan(p.debutSeason, p.finalSeason) },
  { key: 'games', label: 'Games', kind: 'stat', value: (p) => p.games },
  { key: 'goals', label: 'Goals', kind: 'stat', value: (p) => p.goals },
];

const emptyAxisWords = (axis: 'both' | 'row' | 'col'): string =>
  axis === 'both' ? 'neither question' : axis === 'row' ? 'the row question' : 'the column question';

/** What one square says, in Classic's words: a solved square names its top player, the other states say why not. */
function squareBody(outcome: Cell, href: string, open: boolean): ReactNode {
  if (!outcome) return <span className="ds-fr-p5-square-quiet">define both axes</span>;
  if (outcome.status === 'timeout') {
    return (
      <span className="ds-fr-p5-square-quiet">
        Timed out
        <span className="ds-fr-p5-square-sub">this square took too long to solve</span>
      </span>
    );
  }
  if (outcome.status === 'invalid') {
    return (
      <span className="ds-fr-p5-square-quiet">
        Invalid value
        <span className="ds-fr-p5-square-sub">{outcome.message}</span>
      </span>
    );
  }
  const cell = outcome.value;
  if (cell.emptyAxis) {
    return (
      <span className="ds-fr-p5-square-quiet">
        <Link href={href}>No data</Link>
        <span className="ds-fr-p5-square-sub">{emptyAxisWords(cell.emptyAxis)} matches any player here</span>
      </span>
    );
  }
  return (
    <span className="ds-fr-p5-square" data-ds-open={open ? '' : undefined}>
      <Link href={href}>{cell.eligible === 0 ? 'No answer' : cell.top?.displayName}</Link>
      <span className="ds-fr-p5-square-sub">{formatNumber(cell.eligible)} eligible</span>
    </span>
  );
}

/**
 * `/grid-solver` in Footy Record (AFLDB-ISSUE-388 P5): the grid as a match-day tipping card. The page reaches this only
 * after `requireAudience`. Three sections in Classic's fixed default order (P5-I-8: no reorder, no storage), each with
 * the anchor the design adds: `#grid-filters` (`GridSolverForm`, reused unchanged and always open), `#grid-board`
 * (the 3 by 3 board, the open square marked) and `#grid-drill-down` (the open square's eligible players, paged by
 * Classic's `Pagination`, or its timed-out or empty state).
 */
export function FootyRecordGridSolver({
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
}: GridSolverDesignProps) {
  const squareHref = (r: number, c: number) => `/grid-solver?g=${boardToken}&cell=${r}-${c}`;
  const boardColumns: DsColumn<number>[] = [
    { key: 'question', label: 'Row question', kind: 'text', rowHeader: true, render: (r) => rowLabels[r] },
    ...colLabels.map((label, c): DsColumn<number> => ({
      key: `square${c}`,
      label,
      kind: 'text',
      render: (r) => squareBody(cells[r][c], squareHref(r, c), openCell?.[0] === r && openCell?.[1] === c),
    })),
  ];
  const drillTitle = openCell ? `${rowLabels[openCell[0]]} × ${colLabels[openCell[1]]}` : '';

  return (
    <div className="ds-page ds-fr-p5-page" data-ds-page="grid-solver">
      <FrP4Masthead kicker="Nine squares" title="Grid solver">
        <p className="ds-fr-lede">
          Pick three row questions and three column questions from the catalogue —
          every square is solved as soon as its row and column are both set.
        </p>
      </FrP4Masthead>

      <FrP5Section id="grid-filters" title="Search filters" count="Six axes and a ranking">
        <div className="ds-fr-p5-builder">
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
      </FrP5Section>

      <FrP5Section id="grid-board" title="The board" count={`${defined} of 9 squares solved`}>
        <FrP5Table
          id="board"
          ariaLabel="The board: three row questions by three column questions"
          columns={boardColumns}
          rows={[0, 1, 2]}
          rowKey={(r) => r}
          pin={1}
        />
      </FrP5Section>

      {openCell && drillDownTimedOut && (
        <FrP5Section id="grid-drill-down" title={drillTitle}>
          <FrEmpty title="Timed out">Listing this square took too long. The rest of the board is unaffected.</FrEmpty>
        </FrP5Section>
      )}

      {openCell && drillDown && !drillDownTimedOut && (
        <FrP5Section id="grid-drill-down" title={drillTitle}>
          {drillDown.total === 0 ? (
            <FrEmpty title={openEmptyAxis ? 'No data' : 'No answer'}>
              {openEmptyAxis ?? 'No player satisfies both axes.'}
            </FrEmpty>
          ) : (
            <>
              <h2 className="ds-fr-p5-subhead">Eligible players</h2>
              <p className="ds-fr-section-note">{formatNumber(drillDown.total)} eligible</p>
              <FrP5Table
                id="drill-down"
                ariaLabel="Eligible players for the open square"
                columns={DRILL_COLUMNS}
                rows={drillDown.rows}
                rowKey={(p) => p.id}
                pin={1}
              />
              <Pagination
                basePath="/grid-solver"
                params={{ g: boardToken, cell: `${openCell[0]}-${openCell[1]}` }}
                page={page}
                pageSize={pageSize}
                total={drillDown.total}
              />
            </>
          )}
        </FrP5Section>
      )}
    </div>
  );
}
