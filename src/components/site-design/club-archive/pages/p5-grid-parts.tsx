// components | Club Archive grid solver board and drill down tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { CaSection, PlainTable } from '@/components/site-design/club-archive/pages/parts';
import { P4Table } from '@/components/site-design/club-archive/pages/p4-parts';
import { statCol, textCol } from '@/components/site-design/club-archive/pages/p5-parts';
import { EmptyState } from '@/components/site-design/club-archive/pages/p3-parts';
import type { GridSolverDesignProps } from '@/components/site-design/pages/types-p5';
import { DS_LEADING_ROW_HEADER, type DsColumn } from '@/components/site-design/primitives/table-model';
import type { GridCellRow } from '@/db/queries/grid-solver';
import { formatNumber, formatSpan, playerPath } from '@/lib/format';
import { Pagination } from '@/components/Pagination';

type BoardProps = Pick<GridSolverDesignProps, 'state' | 'boardToken' | 'rowLabels' | 'colLabels' | 'cells' | 'openCell'>;
type Outcome = GridSolverDesignProps['cells'][number][number];

const emptyAxisText = (axis: 'row' | 'col' | 'both') =>
  `${axis === 'both' ? 'neither question' : axis === 'row' ? 'the row question' : 'the column question'} matches any player here`;

/** One square, in the words Classic prints for each outcome; the link opens the square's player list. */
function Square({ outcome, href, open, index }: { outcome: Outcome; href: string; open: boolean; index: number }) {
  const hooks = { 'data-ds-col': `square${index}`, 'data-ds-kind': 'text' as const };
  if (!outcome) return <td className="ds-ca-square ds-ca-square-quiet" {...hooks}>define both axes</td>;
  if (outcome.status === 'timeout') {
    return (
      <td className="ds-ca-square ds-ca-square-quiet" {...hooks}>
        <span className="ds-ca-square-name">Timed out</span>
        <span className="ds-ca-square-note">this square took too long to solve</span>
      </td>
    );
  }
  if (outcome.status === 'invalid') {
    return (
      <td className="ds-ca-square ds-ca-square-quiet" {...hooks}>
        <span className="ds-ca-square-name">Invalid value</span>
        <span className="ds-ca-square-note">{outcome.message}</span>
      </td>
    );
  }
  const cell = outcome.value;
  if (cell.emptyAxis) {
    return (
      <td className="ds-ca-square ds-ca-square-quiet" {...hooks}>
        <Link className="ds-ca-square-name" href={href}>No data</Link>
        <span className="ds-ca-square-note">{emptyAxisText(cell.emptyAxis)}</span>
      </td>
    );
  }
  return (
    <td className={open ? 'ds-ca-square ds-ca-square-open' : 'ds-ca-square'} {...hooks}>
      <Link className="ds-ca-square-name" href={href}>{cell.eligible === 0 ? 'No answer' : cell.top?.displayName}</Link>
      <span className="ds-ca-square-note">{formatNumber(cell.eligible)} eligible</span>
    </td>
  );
}

/** The 3 by 3 board: positional row keys `0`..`2`, cells `square0`..`square2` as text, the open square marked. */
export function GridBoard({ state, boardToken, rowLabels, colLabels, cells, openCell }: BoardProps) {
  return (
    <div data-ds-table="board">
      <PlainTable
        ariaLabel="The board"
        marks={DS_LEADING_ROW_HEADER}
        head={(
          <tr>
            <th scope="col" aria-label="Row and column criteria" />
            {state.cols.map((_axis, c) => <th scope="col" key={c}>{colLabels[c]}</th>)}
          </tr>
        )}
      >
        {state.rows.map((_axis, r) => (
          <tr key={r} data-ds-row={String(r)}>
            <th scope="row">{rowLabels[r]}</th>
            {state.cols.map((_col, c) => (
              <Square
                key={c}
                index={c}
                outcome={cells[r][c]}
                href={`/grid-solver?g=${boardToken}&cell=${r}-${c}`}
                open={openCell?.[0] === r && openCell?.[1] === c}
              />
            ))}
          </tr>
        ))}
      </PlainTable>
    </div>
  );
}

const DRILL_COLUMNS: DsColumn<GridCellRow>[] = [
  textCol('player', 'Player', (p) => <Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link>, { rowHeader: true }),
  textCol('span', 'Span', (p) => formatSpan(p.debutSeason, p.finalSeason)),
  statCol('games', 'Games', (p) => p.games),
  statCol('goals', 'Goals', (p) => p.goals),
];

/**
 * The open square's player list: its heading (`{row} × {column}`), then the timed-out panel, the "no answer" or "no data"
 * panel, or the eligible players table and Classic's `Pagination`. Classic's own sentences throughout.
 */
export function GridDrillDown({
  title,
  boardToken,
  openCell,
  timedOut,
  drillDown,
  openEmptyAxis,
  page,
  pageSize,
}: {
  title: string;
  boardToken: string;
  openCell: [number, number];
  timedOut: boolean;
  drillDown: GridSolverDesignProps['drillDown'];
  openEmptyAxis: string | null;
  page: number;
  pageSize: number;
}) {
  return (
    <CaSection id="grid-drill-down" title={title}>
      {timedOut && (
        <EmptyState title="Timed out">Listing this square took too long. The rest of the board is unaffected.</EmptyState>
      )}
      {!timedOut && drillDown && drillDown.total === 0 && (
        <EmptyState title={openEmptyAxis ? 'No data' : 'No answer'}>
          {openEmptyAxis ?? 'No player satisfies both axes.'}
        </EmptyState>
      )}
      {!timedOut && drillDown && drillDown.total > 0 && (
        <>
          <div className="ds-ca-sub-head">
            <h2>Eligible players</h2>
            <span className="ds-ca-section-note">{formatNumber(drillDown.total)} eligible</span>
          </div>
          <P4Table
            id="drill-down"
            ariaLabel="Eligible players"
            columns={DRILL_COLUMNS}
            rows={drillDown.rows}
            rowKey={(p) => p.id}
          />
          <div className="ds-ca-pager">
            <Pagination
              basePath="/grid-solver"
              params={{ g: boardToken, cell: `${openCell[0]}-${openCell[1]}` }}
              page={page}
              pageSize={pageSize}
              total={drillDown.total}
            />
          </div>
        </>
      )}
    </CaSection>
  );
}
