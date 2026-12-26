// components | Stats Desk P5 grid solver parts: the filter panel, the board and the drill-down list
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { GridSolverForm } from '@/app/grid-solver/GridSolverForm';
import { Pagination } from '@/components/Pagination';
import type { GridSolverDesignProps } from '@/components/site-design/pages/types-p5';
import { sdStat, sdText, SdTable, type SdColumn } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { SdEmpty } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { P5Block, P5Section, P5Table, P5Th } from '@/components/site-design/stats-desk/pages/sd-p5-parts';
import type { GridCellRow } from '@/db/queries/grid-solver';
import { formatNumber, formatSpan, playerPath } from '@/lib/format';

type Cells = GridSolverDesignProps['cells'];

/** One square of the board, the words and the link exactly as Classic prints them; the open square is marked, not reworded. */
function Square({
  outcome, r, c, boardToken, open, col,
}: { outcome: Cells[number][number]; r: number; c: number; boardToken: string; open: boolean; col: string }) {
  const href = `/grid-solver?g=${boardToken}&cell=${r}-${c}`;
  let body;
  if (!outcome) {
    body = <>define both axes</>;
  } else if (outcome.status === 'timeout') {
    body = <>Timed out<span className="ds-p5-sq-note">this square took too long to solve</span></>;
  } else if (outcome.status === 'invalid') {
    body = <>Invalid value<span className="ds-p5-sq-note">{outcome.message}</span></>;
  } else if (outcome.value.emptyAxis) {
    const axis = outcome.value.emptyAxis;
    body = (
      <>
        <Link href={href}>No data</Link>
        <span className="ds-p5-sq-note">
          {axis === 'both' ? 'neither question' : axis === 'row' ? 'the row question' : 'the column question'} matches any player here
        </span>
      </>
    );
  } else {
    body = (
      <>
        <Link href={href} aria-current={open ? 'true' : undefined} className="ds-p5-sq-name">
          {outcome.value.eligible === 0 ? 'No answer' : outcome.value.top?.displayName}
        </Link>
        <span className="ds-p5-sq-note">{formatNumber(outcome.value.eligible)} eligible</span>
      </>
    );
  }
  return (
    <td data-ds-col={col} data-ds-kind="text" data-ds-open={open ? '' : undefined} className="ds-p5-sq">
      {body}
      {open ? <span className="visually-hidden"> (listed below)</span> : null}
    </td>
  );
}

/** The filter panel: Classic's `GridSolverForm` kept whole inside the design's section. */
export function GridFilters({
  state, boardToken, clubs, venues, awards, coaches, playerNames,
}: Pick<GridSolverDesignProps, 'state' | 'boardToken' | 'clubs' | 'venues' | 'awards' | 'coaches' | 'playerNames'>) {
  return (
    <P5Section anchor="grid-filters" title="Search filters" note="Six axes and a ranking">
      <div className="ds-reused ds-p5-grid-form">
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
    </P5Section>
  );
}

/** The 3 by 3 board as one hooked table in three positional rows, the open square marked. */
export function GridBoard({
  state, boardToken, rowLabels, colLabels, cells, openCell, defined,
}: Pick<GridSolverDesignProps, 'state' | 'boardToken' | 'rowLabels' | 'colLabels' | 'cells' | 'openCell' | 'defined'>) {
  return (
    <P5Section anchor="grid-board" title="The board" note={`${defined} of 9 squares solved`}>
      <P5Table
        tableName="board"
        ariaLabel="The board, three row questions by three column questions"
        stats={false}
        head={<><th scope="col" aria-label="Row and column criteria" />{state.cols.map((_axis, c) => <P5Th key={c}>{colLabels[c]}</P5Th>)}</>}
      >
        {state.rows.map((_axis, r) => (
          <tr key={r} data-ds-row={String(r)}>
            <th scope="row">{rowLabels[r]}</th>
            {state.cols.map((_col, c) => (
              <Square
                key={c}
                outcome={cells[r][c]}
                r={r}
                c={c}
                boardToken={boardToken}
                open={openCell?.[0] === r && openCell?.[1] === c}
                col={`square${c}`}
              />
            ))}
          </tr>
        ))}
      </P5Table>
    </P5Section>
  );
}

const DRILL_COLUMNS: SdColumn<GridCellRow>[] = [
  sdText('player', 'Player', (p: GridCellRow) => <Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link>, { rowHeader: true }),
  sdText('span', 'Span', (p: GridCellRow) => formatSpan(p.debutSeason, p.finalSeason)),
  sdStat('games', 'Games', undefined, (p: GridCellRow) => p.games),
  sdStat('goals', 'Goals', undefined, (p: GridCellRow) => p.goals),
];

/** The eligible players of the open square: the timed-out panel, "No answer" / "No data", or the paged list. */
export function GridDrillDown({
  boardToken, rowLabels, colLabels, openCell, drillDownTimedOut, drillDown, openEmptyAxis, page, pageSize,
}: Pick<GridSolverDesignProps,
  'boardToken' | 'rowLabels' | 'colLabels' | 'openCell' | 'drillDownTimedOut' | 'drillDown' | 'openEmptyAxis' | 'page' | 'pageSize'>) {
  if (!openCell || (!drillDownTimedOut && !drillDown)) return null;
  const title = `${rowLabels[openCell[0]]} × ${colLabels[openCell[1]]}`;
  return (
    <P5Block title={title} anchor="grid-drill-down">
      {drillDownTimedOut ? (
        <SdEmpty title="Timed out">Listing this square took too long. The rest of the board is unaffected.</SdEmpty>
      ) : drillDown && drillDown.total === 0 ? (
        <SdEmpty title={openEmptyAxis ? 'No data' : 'No answer'}>{openEmptyAxis ?? 'No player satisfies both axes.'}</SdEmpty>
      ) : drillDown ? (
        <>
          <P5Section title="Eligible players" note={`${formatNumber(drillDown.total)} eligible`}>
            <SdTable
              columns={DRILL_COLUMNS}
              rows={drillDown.rows}
              rowKey={(p) => String(p.id)}
              ariaLabel="Eligible players for the open square"
              tableName="drill-down"
            />
          </P5Section>
          <div className="ds-pagination">
            <Pagination
              basePath="/grid-solver"
              params={{ g: boardToken, cell: `${openCell[0]}-${openCell[1]}` }}
              page={page}
              pageSize={pageSize}
              total={drillDown.total}
            />
          </div>
        </>
      ) : null}
    </P5Block>
  );
}
