// components | club-archive PlayersIndex presentation: the register of every player with filters and sort
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { FilterErrors } from '@/components/FilterErrors';
import { Pagination } from '@/components/Pagination';
import { SortableHeader } from '@/components/SortableHeader';
import { TableFilters } from '@/components/TableFilters';
import { CaSection, CaStatTable } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, EmptyState } from '@/components/site-design/club-archive/pages/p3-parts';
import { brownlowCol, statCol, textCol } from '@/components/site-design/club-archive/pages/p5-parts';
import type { PlayersIndexDesignProps } from '@/components/site-design/pages/types-p5';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { PlayerListRow } from '@/db/queries/players';
import { formatNumber, playerPath } from '@/lib/format';

/** `{debut}–{final}` exactly as Classic prints it: a null season prints nothing, so a player with no career row shows a bare en dash. */
const COLUMNS: DsColumn<PlayerListRow>[] = [
  textCol('player', 'Player', (p) => <Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link>, { rowHeader: true }),
  textCol('clubs', 'Clubs', (p) => p.clubNames ?? '—'),
  textCol('span', 'Span', (p) => <span className="ds-ca-nowrap">{p.debutSeason}–{p.finalSeason}</span>, { align: 'end' }),
  statCol('games', 'Games', (p) => p.games),
  statCol('goals', 'Goals', (p) => p.goals),
  statCol('finals', 'Finals', (p) => p.finals),
  statCol('premierships', 'Prem', (p) => p.premierships),
  // Classic's own text (`formatNumber`): a Brownlow figure is never a `StatValue` and never `data-not-recorded`.
  brownlowCol('brownlow', 'Brownlow', (p) => formatNumber(p.brownlowVotes)),
];

/**
 * `/players` in Club Archive (AFLDB-ISSUE-388 P5). Classic renders no `Breadcrumbs`, so the root carries
 * `data-ds-shell-trail`. The head carries Classic's `h1`, the count and filter sentence and the pointer to the player
 * comparison; the register is one section anchored `#players` (the filter form returns to it), holding Classic's
 * `TableFilters` (same fields, hidden `sort` and `dir`), the table and Classic's `Pagination`. The header cells are
 * `SortableHeader` with the page's own `sortHrefs`, so the seven sort links and their direction rule are Classic's.
 * Rows are in the order given (the query's). Games, goals, finals and premierships are statistics that are never null.
 */
export function ClubArchivePlayersIndex({
  rows,
  total,
  page,
  pageSize,
  sort,
  dir,
  fields,
  values,
  groups,
  described,
  linkParams,
  sortHrefs,
}: PlayersIndexDesignProps) {
  const head = (key: string, label: string, active: boolean, className?: string) => (
    <SortableHeader label={label} active={active} direction={dir} href={sortHrefs[key]} className={className} />
  );

  return (
    <div className="ds-page" data-ds-page="players-index" data-ds-shell-trail="">
      <CaPageHead
        kicker="Register · Every player since 1897"
        title="Players"
        lede={`${formatNumber(total)} players${described.length > 0 ? ` · ${described.join(' · ')}` : ''}`}
      >
        <p className="ds-ca-lede-small">
          Search by name or combine career criteria in the filters below — every
          search is a shareable URL.{' '}
          <Link href="/players/compare">Compare two players →</Link>
        </p>
      </CaPageHead>

      <FilterErrors errors={values.errors} />

      <CaSection id="players" title="Players" note={`${formatNumber(total)} matching`}>
        <div className="ds-ca-filters">
          <TableFilters
            action="/players"
            anchor="players"
            fields={fields}
            values={values}
            groups={groups}
            hidden={{ sort, dir }}
          />
        </div>
        {rows.length === 0 ? (
          <EmptyState title="No players match those filters">Try widening a range or clearing the club and season.</EmptyState>
        ) : (
          <>
            <div data-ds-table="players">
              <CaStatTable
                columns={COLUMNS}
                rows={rows}
                rowKey={(p) => p.id}
                ariaLabel="Players"
                caption="Career totals. Brownlow votes are season totals from 1924."
                head={(
                  <tr>
                    {head('name', 'Player', sort === 'name')}
                    <th scope="col">Clubs</th>
                    {head('debut', 'Span', sort === 'debut', 'num')}
                    {head('games', 'Games', sort === 'games', 'num')}
                    {head('goals', 'Goals', sort === 'goals', 'num')}
                    {head('finals', 'Finals', sort === 'finals', 'num')}
                    {head('premierships', 'Prem', sort === 'premierships', 'num')}
                    {head('brownlow_votes', 'Brownlow', sort === 'brownlow_votes', 'num')}
                  </tr>
                )}
              />
            </div>
            <div className="ds-ca-pager">
              <Pagination basePath="/players" params={linkParams} page={page} pageSize={pageSize} total={total} />
            </div>
          </>
        )}
      </CaSection>
    </div>
  );
}
