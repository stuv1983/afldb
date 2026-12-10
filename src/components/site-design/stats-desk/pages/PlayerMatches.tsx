// components | Stats Desk player match log presentation: sortable full log with paging
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { CollapsibleTable } from '@/components/CollapsibleTable';
import { Pagination } from '@/components/Pagination';
import { RouteSortHeader } from '@/components/RouteSortHeader';
import type { PlayerMatchesDesignProps } from '@/components/site-design/pages/types';
import { MATCH_LOG_COLUMNS } from '@/components/site-design/stats-desk/pages/sd-columns';
import { SdCrumbs, SdDataTable } from '@/components/site-design/stats-desk/pages/sd-parts';
import { formatNumber } from '@/lib/format';

/** The headers in Classic's order: the sort key, the short label, its definition (hover and focus) and the alignment. `Res` is not sortable. */
type Head = { key: string; label: string; title?: string; end?: boolean };
const HEAD: (Head | 'result')[] = [
  { key: 'no', label: '#', title: 'Career game number', end: true },
  { key: 'date', label: 'Date' },
  { key: 'rd', label: 'Rd', title: 'Round' },
  { key: 'club', label: 'Club' },
  { key: 'opponent', label: 'Opponent' },
  'result',
  { key: 'score', label: 'Score', title: 'Score: player club then opponent', end: true },
  { key: 'g', label: 'G', title: 'Goals', end: true },
  { key: 'b', label: 'B', title: 'Behinds', end: true },
  { key: 'k', label: 'K', title: 'Kicks', end: true },
  { key: 'hb', label: 'HB', title: 'Handballs', end: true },
  { key: 'd', label: 'D', title: 'Disposals', end: true },
  { key: 'm', label: 'M', title: 'Marks', end: true },
  { key: 't', label: 'T', title: 'Tackles', end: true },
  { key: 'ho', label: 'HO', title: 'Hit-outs', end: true },
  { key: 'bv', label: 'BV', title: 'Brownlow Medal votes', end: true },
];

/**
 * Stats Desk match log (AFLDB-ISSUE-388 P2): the sortable 16-column log inside the design's focusable named scroll
 * region (the page never scrolls sideways), with Classic's paging. Sorting and paging are the page's own links
 * (`RouteSortHeader`, `Pagination`), so the order and the page come from the route's already-parsed state.
 */
export function StatsDeskPlayerMatches({
  player,
  matches,
  page,
  pageSize,
  season,
  profilePath,
  breadcrumbs,
}: PlayerMatchesDesignProps) {
  const head = HEAD.map((h) =>
    h === 'result' ? (
      <th key="result" scope="col" data-ds-align="center">
        <abbr title="Result">Res</abbr>
      </th>
    ) : (
      <RouteSortHeader
        key={h.key}
        sortKey={h.key}
        defaultSort="no"
        defaultDir="asc"
        className={h.end ? 'ds-th-end' : undefined}
      >
        {h.title ? <abbr title={h.title}>{h.label}</abbr> : h.label}
      </RouteSortHeader>
    ),
  );

  return (
    <div className="ds-page" data-ds-page="player-matches">
      <SdCrumbs items={breadcrumbs} />

      <header className="ds-page-head">
        <div className="ds-page-title">
          <h1>{player.displayName} — Match Log</h1>
          <p className="ds-subline">
            {formatNumber(matches.total)} matches
            {season ? ` in ${season}` : ''}
          </p>
        </div>
      </header>

      {matches.total === 0 ? (
        <div className="ds-empty">
          <h2>No matches found</h2>
          <p><Link href={profilePath}>Back to {player.displayName}</Link></p>
        </div>
      ) : (
        <>
          <section className="ds-section">
            <CollapsibleTable title="Match log">
              <SdDataTable
                columns={MATCH_LOG_COLUMNS}
                rows={matches.rows}
                rowKey={(m) => m.matchId}
                ariaLabel="Match log"
                tableName="matches"
                head={head}
              />
            </CollapsibleTable>
          </section>

          <div className="ds-pagination">
            <Pagination
              basePath={`${profilePath}/matches`}
              params={{ season: season ? String(season) : undefined }}
              page={page}
              pageSize={pageSize}
              total={matches.total}
            />
          </div>
        </>
      )}
    </div>
  );
}
