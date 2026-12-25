import type { Metadata } from 'next';
import Link from 'next/link';

import { GridSolverForm } from '@/app/grid-solver/GridSolverForm';
import { CollapsiblePanel } from '@/components/CollapsiblePanel';
import { CollapsibleTable } from '@/components/CollapsibleTable';
import { Pagination } from '@/components/Pagination';
import { ReorderableSections } from '@/components/ReorderableSections';
import { GridSolverDesign } from '@/components/site-design/pages/GridSolverDesign';
import { getClubOrganizationOptions, getVenueOptions } from '@/db/queries/advanced-search';
import { getAwardOptions } from '@/db/queries/awards';
import { getCoachOptions } from '@/db/queries/coaches';
import { createAxisSetCache, guardCellTimeout, solveCellRows, solveCellSummary, type GridCellOutcome, type GridCellSummary } from '@/db/queries/grid-solver';
import { getPlayerNames } from '@/db/queries/players';
import { getSiteSettings } from '@/db/queries/site-settings';
import { requireAudience } from '@/lib/auth/audience';
import { formatNumber, formatSpan, playerPath } from '@/lib/format';
import { firstValue, parsePage } from '@/lib/params';
import { getEffectiveSiteDesign } from '@/lib/site-design';
import {
  DEFAULT_BOARD_STATE,
  draftTypeLabel,
  GRID_AA_POSITIONS,
  GRID_BUILDERS,
  GRID_LIMITS,
  GRID_STATS,
  isAxisComplete,
  parseBoardState,
  serializeBoardState,
  type GridAxisState,
  type GridBoardState,
} from '@/search/grid-solver-spec';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Grid solver',
  robots: { index: false, follow: false },
};

/**
 * A 3x3 board of named questions — the sibling of /admin/query-builder, with
 * a catalogue of questions in place of raw column/operator/value conditions.
 *
 * It lives on a public route rather than under /admin because who may reach
 * it is a runtime setting (see /admin/settings), and /admin is gated by
 * middleware that always demands an admin cookie. The gate is
 * `requireAudience`, which is no weaker than `requireAdmin()` at the default
 * setting — it re-checks the database session the same way — but can be
 * widened as far as "everyone" without moving the page again. It stays
 * `noindex` at every setting: shareable, not crawlable.
 */
export default async function GridSolverPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { gridAudience } = await getSiteSettings();
  await requireAudience(gridAudience);

  const params = await searchParams;
  const token = firstValue(params.g);
  const state: GridBoardState = (token && parseBoardState(token)) || DEFAULT_BOARD_STATE;
  // One token per board, reused for every link on the page and as the
  // form's key: the form keeps its own copy of the board in client state,
  // and on a soft navigation React keeps that state unless the element is
  // keyed, so without this "Reset" cleared the board but left the filters
  // showing the old questions (AFLDB-ISSUE-221).
  const boardToken = serializeBoardState(state);

  const axisPlayerIds = [...state.rows, ...state.cols]
    .filter((a) => GRID_BUILDERS[a.builder]?.params.some((p) => p.kind === 'player'))
    .map((a) => Number(a.params.player))
    .filter((id) => Number.isSafeInteger(id) && id > 0);

  const [clubOptions, venueOptions, awardOptions, coachOptions, playerNames] = await Promise.all([
    getClubOrganizationOptions(),
    getVenueOptions(),
    getAwardOptions(),
    getCoachOptions(),
    getPlayerNames(axisPlayerIds),
  ]);
  const clubNames = new Map(clubOptions.map((c) => [c.id, c.name]));
  const venueNames = new Map(venueOptions.map((v) => [v.id, v.name]));
  const awardNames = new Map(awardOptions.map((a) => [a.id, a.name]));
  const coachNames = new Map(coachOptions.map((c) => [c.id, c.name]));
  const lookups = { clubs: clubNames, venues: venueNames, players: playerNames, awards: awardNames, coaches: coachNames };

  // Solve every cell whose row and column are both fully specified --
  // an incomplete axis just says "define both axes", the same first-load
  // state the reference starts from. A statement timeout is confined to
  // its own square (guardCellTimeout) so the other eight still render. The
  // six axis sets are fetched once and shared by the nine cells.
  const axisCache = createAxisSetCache();
  const cellResults = await Promise.all(
    state.rows.map((rowAxis) => Promise.all(
      state.cols.map((colAxis) => (
        isAxisComplete(rowAxis) && isAxisComplete(colAxis)
          ? guardCellTimeout(() => solveCellSummary(rowAxis, colAxis, state.order, axisCache))
          : Promise.resolve(null)
      )),
    )),
  );
  const cells: (GridCellOutcome<GridCellSummary> | null)[][] = cellResults;
  cells.forEach((row, r) => row.forEach((cell, c) => {
    if (cell?.status === 'timeout') {
      console.error(`[grid-solver] cell ${r}-${c} timed out: ${state.rows[r].builder} x ${state.cols[c].builder}`);
    }
  }));
  // "No answer" is honest only when both questions have answers of their
  // own. An axis that matches nobody in this database (a question whose
  // dataset is unlinked or absent) is reported as such on every square it
  // touches, so a reader is not told "no player satisfies both" about a
  // pair the database never evaluated.
  const emptyAxisNote = (r: number, c: number, emptyAxis: GridCellSummary['emptyAxis']): string | null => {
    if (!emptyAxis) return null;
    const which = emptyAxis === 'both'
      ? `${describeAxis(state.rows[r], lookups)} and ${describeAxis(state.cols[c], lookups)}`
      : describeAxis(emptyAxis === 'row' ? state.rows[r] : state.cols[c], lookups);
    return `No player in this database matches ${emptyAxis === 'both' ? 'either question' : 'this question'}: ${which}.`;
  };

  // The first solved cell opens automatically, so the page never lands on
  // an empty drill-down panel.
  const cellParam = firstValue(params.cell);
  const requested = cellParam ? /^([0-2])-([0-2])$/.exec(cellParam) : null;
  let openCell: [number, number] | null = null;
  if (requested) {
    const r = Number(requested[1]);
    const c = Number(requested[2]);
    if (cells[r][c]?.status === 'solved') openCell = [r, c];
  }
  if (!openCell) {
    for (let r = 0; r < 3 && !openCell; r++) {
      for (let c = 0; c < 3 && !openCell; c++) {
        if (cells[r][c]?.status === 'solved') openCell = [r, c];
      }
    }
  }

  const page = parsePage(firstValue(params.page));
  const open = openCell;
  const drillDownOutcome = open
    ? await guardCellTimeout(() => solveCellRows(
      state.rows[open[0]], state.cols[open[1]], state.order,
      { limit: GRID_LIMITS.defaultRowsPerCell, offset: (page - 1) * GRID_LIMITS.defaultRowsPerCell },
      axisCache,
    ))
    : null;
  const drillDown = drillDownOutcome?.status === 'solved' ? drillDownOutcome.value : null;
  const openSummary = open && cells[open[0]][open[1]];
  const openEmptyAxis = open && openSummary?.status === 'solved' ? emptyAxisNote(open[0], open[1], openSummary.value.emptyAxis) : null;

  const defined = cells.flat().filter((cell) => cell?.status === 'solved').length;

  const design = await getEffectiveSiteDesign();
  if (design !== 'classic') return (
    <GridSolverDesign
      design={design}
      state={state}
      boardToken={boardToken}
      clubs={clubOptions}
      venues={venueOptions}
      awards={awardOptions}
      coaches={coachOptions}
      playerNames={Object.fromEntries(playerNames)}
      rowLabels={state.rows.map((axis) => describeAxis(axis, lookups))}
      colLabels={state.cols.map((axis) => describeAxis(axis, lookups))}
      cells={cells}
      openCell={openCell}
      drillDownTimedOut={openCell !== null && drillDownOutcome?.status === 'timeout'}
      drillDown={drillDown}
      openEmptyAxis={openEmptyAxis}
      page={page}
      pageSize={GRID_LIMITS.defaultRowsPerCell}
      defined={defined}
    />
  );

  // The board and its controls reorder and collapse like any other stack of
  // sections on the site: with nine questions set up, the filters are what a
  // reader wants out of the way, and the drill-down is what they want first.
  const sections = [
    {
      id: 'grid-filters',
      label: 'Search filters',
      node: (
        <section className="section">
          <CollapsiblePanel title="Search filters" note="Six axes and a ranking">
            <div style={{ padding: '0.75rem 0.9rem 0.9rem' }}>
              <GridSolverForm
                key={boardToken}
                initialState={state}
                clubs={clubOptions}
                venues={venueOptions}
                awards={awardOptions}
                coaches={coachOptions}
                playerNames={Object.fromEntries(playerNames)}
              />
            </div>
          </CollapsiblePanel>
        </section>
      ),
    },
    {
      id: 'grid-board',
      label: 'The board',
      node: (
        <section className="section">
          <CollapsibleTable title="The board" note={`${defined} of 9 squares solved`}>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col" aria-label="Row and column criteria" />
                    {state.cols.map((axis, c) => (
                      <th scope="col" key={c}>{describeAxis(axis, lookups)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {state.rows.map((rowAxis, r) => (
                    <tr key={r}>
                      <th scope="row">{describeAxis(rowAxis, lookups)}</th>
                      {state.cols.map((_colAxis, c) => {
                        const outcome = cells[r][c];
                        const isOpen = openCell?.[0] === r && openCell?.[1] === c;
                        if (!outcome) {
                          return <td key={c} className="muted">define both axes</td>;
                        }
                        if (outcome.status === 'timeout') {
                          return (
                            <td key={c} className="muted">
                              Timed out
                              <div style={{ fontSize: '0.78rem' }}>this square took too long to solve</div>
                            </td>
                          );
                        }
                        if (outcome.status === 'invalid') {
                          return (
                            <td key={c} className="muted">
                              Invalid value
                              <div style={{ fontSize: '0.78rem' }}>{outcome.message}</div>
                            </td>
                          );
                        }
                        const cell = outcome.value;
                        if (cell.emptyAxis) {
                          return (
                            <td key={c} className="muted">
                              <Link href={`/grid-solver?g=${boardToken}&cell=${r}-${c}`}>No data</Link>
                              <div style={{ fontSize: '0.78rem' }}>
                                {cell.emptyAxis === 'both' ? 'neither question' : cell.emptyAxis === 'row' ? 'the row question' : 'the column question'} matches any player here
                              </div>
                            </td>
                          );
                        }
                        return (
                          <td key={c} style={isOpen ? { background: 'var(--bg-hover)', fontWeight: 650 } : undefined}>
                            <Link href={`/grid-solver?g=${boardToken}&cell=${r}-${c}`}>
                              {cell.eligible === 0 ? 'No answer' : cell.top?.displayName}
                            </Link>
                            <div className="muted" style={{ fontSize: '0.78rem' }}>
                              {formatNumber(cell.eligible)} eligible
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CollapsibleTable>
        </section>
      ),
    },
  ];

  if (openCell && drillDownOutcome?.status === 'timeout') {
    sections.push({
      id: 'grid-drill-down',
      label: 'Eligible players',
      node: (
        <section className="section">
          <h2>
            {describeAxis(state.rows[openCell[0]], lookups)} × {describeAxis(state.cols[openCell[1]], lookups)}
          </h2>
          <div className="empty">
            <h2>Timed out</h2>
            <p>Listing this square took too long. The rest of the board is unaffected.</p>
          </div>
        </section>
      ),
    });
  }

  if (openCell && drillDown) {
    sections.push({
      id: 'grid-drill-down',
      label: 'Eligible players',
      node: (
        <section className="section">
          <h2>
            {describeAxis(state.rows[openCell[0]], lookups)} × {describeAxis(state.cols[openCell[1]], lookups)}
          </h2>

          {drillDown.total === 0 ? (
            <div className="empty">
              <h2>{openEmptyAxis ? 'No data' : 'No answer'}</h2>
              <p>{openEmptyAxis ?? 'No player satisfies both axes.'}</p>
            </div>
          ) : (
            <>
              <CollapsibleTable title="Eligible players" note={`${formatNumber(drillDown.total)} eligible`}>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Player</th>
                        <th scope="col">Span</th>
                        <th scope="col" className="num">Games</th>
                        <th scope="col" className="num">Goals</th>
                      </tr>
                    </thead>
                    <tbody>
                      {drillDown.rows.map((p) => (
                        <tr key={p.id}>
                          <td><Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link></td>
                          <td>{formatSpan(p.debutSeason, p.finalSeason)}</td>
                          <td className="num">{formatNumber(p.games)}</td>
                          <td className="num">{formatNumber(p.goals)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CollapsibleTable>

              <Pagination
                basePath="/grid-solver"
                params={{ g: boardToken, cell: `${openCell[0]}-${openCell[1]}` }}
                page={page}
                pageSize={GRID_LIMITS.defaultRowsPerCell}
                total={drillDown.total}
              />
            </>
          )}
        </section>
      ),
    });
  }

  return (
    <>
      <div className="page-header">
        <h1>Grid solver</h1>
        <p className="subtitle">
          Pick three row questions and three column questions from the catalogue —
          every square is solved as soon as its row and column are both set.
        </p>
      </div>

      <ReorderableSections storageKey="/grid-solver" sections={sections} />
    </>
  );
}

function describeAxis(
  axis: GridAxisState,
  lookups: {
    clubs: Map<number, string>; venues: Map<number, string>;
    players: Map<number, string>; awards: Map<number, string>; coaches: Map<number, string>;
  },
): string {
  const def = GRID_BUILDERS[axis.builder];
  if (!def) return axis.builder;
  if (def.params.length === 0) return def.label;

  const parts = def.params.map((p) => {
    const raw = (axis.params[p.key] ?? '').trim();
    if (!raw) return '…';
    switch (p.kind) {
      case 'club': return lookups.clubs.get(Number(raw)) ?? `Club #${raw}`;
      case 'venue': return lookups.venues.get(Number(raw)) ?? `Venue #${raw}`;
      case 'player': return lookups.players.get(Number(raw)) ?? `Player #${raw}`;
      case 'award': return lookups.awards.get(Number(raw)) ?? `Award #${raw}`;
      case 'coach': return lookups.coaches.get(Number(raw)) ?? `Coach #${raw}`;
      case 'stat': return Object.hasOwn(GRID_STATS, raw) ? GRID_STATS[raw as keyof typeof GRID_STATS].label : raw;
      case 'aaPosition': return GRID_AA_POSITIONS.find((o) => o.value === raw)?.label ?? raw;
      case 'draftType': return draftTypeLabel(raw);
      default: return raw;
    }
  });
  return `${def.label} (${parts.join(', ')})`;
}
