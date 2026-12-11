// components | stats-desk PlayersIndex presentation for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactElement } from 'react';

import { FilterErrors } from '@/components/FilterErrors';
import { Pagination } from '@/components/Pagination';
import { SortableHeader } from '@/components/SortableHeader';
import { TableFilters } from '@/components/TableFilters';
import type { PlayersIndexDesignProps } from '@/components/site-design/pages/types-p5';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import { SdEmpty, SdHead } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { sdStat, sdText } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { SdDataTable } from '@/components/site-design/stats-desk/pages/sd-parts';
import { P5Section } from '@/components/site-design/stats-desk/pages/sd-p5-parts';
import type { PlayerListRow } from '@/db/queries/players';
import { formatNumber, playerPath } from '@/lib/format';

/** The eight columns of Classic's table. Games, goals, finals and premierships are counts (never NULL); Brownlow is Classic's text. */
const COLUMNS: readonly DsColumn<PlayerListRow>[] = [
  sdText('player', 'Player', (p: PlayerListRow) => <Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link>, { rowHeader: true }),
  sdText('clubs', 'Clubs', (p: PlayerListRow) => p.clubNames ?? '—'),
  sdText('span', 'Span', (p: PlayerListRow) => <>{p.debutSeason}–{p.finalSeason}</>, { align: 'end' }),
  sdStat('games', 'Games', undefined, (p: PlayerListRow) => p.games),
  sdStat('goals', 'Goals', undefined, (p: PlayerListRow) => p.goals),
  sdStat('finals', 'Finals', undefined, (p: PlayerListRow) => p.finals),
  sdStat('premierships', 'Prem', undefined, (p: PlayerListRow) => p.premierships),
  { key: 'brownlow', label: 'Brownlow', kind: 'brownlow', align: 'end', render: (p: PlayerListRow) => formatNumber(p.brownlowVotes) },
];

/**
 * `/players` in Stats Desk (AFLDB-ISSUE-388 P5): Classic's `h1`, subtitle and note, the filter panel (`TableFilters`,
 * `FilterErrors` reused whole), then the players as one hooked table in the query's order (never re-sorted here), with
 * Classic's `SortableHeader` links from `sortHrefs`, and `Pagination` reused. Brownlow is Classic's `formatNumber` text.
 */
export const StatsDeskPlayersIndex: (props: PlayersIndexDesignProps) => ReactElement = ({
  rows, total, page, pageSize, sort, dir, fields, values, groups, described, linkParams, sortHrefs,
}) => {
  const header = (key: string, label: string, sortKey: string, className?: string) => (
    <SortableHeader label={label} className={className} active={sort === sortKey} direction={dir} href={sortHrefs[key]} />
  );
  return (
    <div className="ds-page" data-ds-page="players-index">
      <SdHead
        title="Players"
        subline={`${formatNumber(total)} players${described.length > 0 ? ` · ${described.join(' · ')}` : ''}`}
      >
        <p className="ds-section-note">
          Search by name or combine career criteria in the filters below — every search is a shareable URL.{' '}
          <Link href="/players/compare">Compare two players →</Link>
        </p>
      </SdHead>

      <div className="ds-board">
        <FilterErrors errors={values.errors} />

        <P5Section
          panelId="players"
          title="Players"
          note={`${formatNumber(total)} matching`}
          filters={(
            <div className="ds-reused ds-p5-filters">
              <TableFilters
                action="/players"
                anchor="players"
                fields={fields}
                values={values}
                groups={groups}
                hidden={{ sort, dir }}
              />
            </div>
          )}
        >
          {rows.length === 0 ? (
            <SdEmpty title="No players match those filters">Try widening a range or clearing the club and season.</SdEmpty>
          ) : (
            <>
              <SdDataTable
                columns={COLUMNS}
                rows={rows}
                rowKey={(p) => String(p.id)}
                ariaLabel="Players, career totals"
                tableName="players"
                caption="Career totals. Brownlow votes are season totals from 1924."
                head={(
                  <>
                    {header('name', 'Player', 'name')}
                    <th scope="col">Clubs</th>
                    {header('debut', 'Span', 'debut', 'ds-th-end')}
                    {header('games', 'Games', 'games', 'ds-th-end')}
                    {header('goals', 'Goals', 'goals', 'ds-th-end')}
                    {header('finals', 'Finals', 'finals', 'ds-th-end')}
                    {header('premierships', 'Prem', 'premierships', 'ds-th-end')}
                    {header('brownlow_votes', 'Brownlow', 'brownlow_votes', 'ds-th-end')}
                  </>
                )}
              />
              <div className="ds-pagination">
                <Pagination basePath="/players" params={linkParams} page={page} pageSize={pageSize} total={total} />
              </div>
            </>
          )}
        </P5Section>
      </div>
    </div>
  );
};
