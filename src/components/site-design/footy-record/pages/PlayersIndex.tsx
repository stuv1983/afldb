// components | footy-record PlayersIndex presentation for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { FilterErrors } from '@/components/FilterErrors';
import { Pagination } from '@/components/Pagination';
import { SortableHeader } from '@/components/SortableHeader';
import { TableFilters } from '@/components/TableFilters';
import type { PlayersIndexDesignProps } from '@/components/site-design/pages/types-p5';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { PlayerListRow, PlayerSort } from '@/db/queries/players';
import { formatNumber, playerPath } from '@/lib/format';

import { FrEmpty, FrP4Masthead } from './fr-p4-parts';
import { FrP5Table } from './fr-p5-parts';

/** The count columns are typed `number` and never null (Classic prints them through `formatNumber`); zero prints `0`. */
const COLUMNS: DsColumn<PlayerListRow>[] = [
  {
    key: 'player',
    label: 'Player',
    kind: 'text',
    render: (p) => <Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link>,
  },
  { key: 'clubs', label: 'Clubs', kind: 'text', render: (p) => p.clubNames ?? '—' },
  // A null season prints a bare en dash, as Classic's `{debutSeason}–{finalSeason}` does (not `formatSpan`).
  { key: 'span', label: 'Span', kind: 'text', align: 'end', render: (p) => `${p.debutSeason ?? ''}–${p.finalSeason ?? ''}` },
  { key: 'games', label: 'Games', kind: 'stat', value: (p) => p.games },
  { key: 'goals', label: 'Goals', kind: 'stat', value: (p) => p.goals },
  { key: 'finals', label: 'Finals', kind: 'stat', value: (p) => p.finals },
  { key: 'premierships', label: 'Premierships', abbr: 'Prem', kind: 'stat', value: (p) => p.premierships },
  // Brownlow: Classic's own text (`formatNumber`), never `StatValue`, never marked not recorded.
  { key: 'brownlow', label: 'Brownlow', kind: 'brownlow', align: 'end', render: (p) => formatNumber(p.brownlowVotes) },
];

/** The seven sortable headings in column order: the sort key each one carries and the `th` class that aligns it. */
const HEADINGS: { label: string; sort: PlayerSort; end: boolean; pin: boolean }[] = [
  { label: 'Player', sort: 'name', end: false, pin: true },
  { label: 'Span', sort: 'debut', end: true, pin: false },
  { label: 'Games', sort: 'games', end: true, pin: false },
  { label: 'Goals', sort: 'goals', end: true, pin: false },
  { label: 'Finals', sort: 'finals', end: true, pin: false },
  { label: 'Prem', sort: 'premierships', end: true, pin: false },
  { label: 'Brownlow', sort: 'brownlow_votes', end: true, pin: false },
];

/**
 * `/players` in Footy Record (AFLDB-ISSUE-388 P5): the register. The filter panel (`TableFilters`), the filter errors,
 * the sortable headings (`SortableHeader` with the hrefs the page built) and the pager are Classic's own components,
 * reused unchanged. The table keeps Classic's row order (the page's sort), its row identity link and its eight
 * columns; the player name is pinned. `#players` is kept as the anchor the filter form returns to.
 */
export function FootyRecordPlayersIndex({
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
  const heading = (key: PlayerSort, label: string, end: boolean, pin: boolean) => (
    <SortableHeader
      key={key}
      label={label}
      className={[end ? 'ds-th-end' : '', pin ? 'ds-th-pin' : ''].filter(Boolean).join(' ') || undefined}
      active={sort === key}
      direction={dir}
      href={sortHrefs[key]}
    />
  );
  const [playerHead, ...numberHeads] = HEADINGS;
  const head = (
    <>
      {heading(playerHead.sort, playerHead.label, playerHead.end, playerHead.pin)}
      <th scope="col" data-ds-head="clubs">Clubs</th>
      {numberHeads.map((h) => heading(h.sort, h.label, h.end, h.pin))}
    </>
  );

  return (
    <div className="ds-page ds-fr-p5-page" data-ds-page="players-index">
      <FrP4Masthead kicker="The register" title="Players">
        <p className="ds-fr-lede">
          {formatNumber(total)} players
          {described.length > 0 ? ` · ${described.join(' · ')}` : ''}
        </p>
        <p className="ds-fr-section-note">
          Search by name or combine career criteria in the filters below — every
          search is a shareable URL.{' '}
          <Link href="/players/compare">Compare two players →</Link>
        </p>
      </FrP4Masthead>

      <FilterErrors errors={values.errors} />

      <section className="ds-fr-section" id="players">
        <div className="ds-fr-section-head">
          <h2>Players</h2>
          <span className="ds-fr-section-count">{formatNumber(total)} matching</span>
        </div>

        <div className="ds-fr-p5-filters">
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
          <FrEmpty title="No players match those filters">Try widening a range or clearing the club and season.</FrEmpty>
        ) : (
          <>
            <FrP5Table
              id="players"
              ariaLabel="Players"
              caption="Career totals. Brownlow votes are season totals from 1924."
              columns={COLUMNS}
              rows={rows}
              rowKey={(p) => p.id}
              pin={1}
              head={head}
            />
            <Pagination basePath="/players" params={linkParams} page={page} pageSize={pageSize} total={total} />
          </>
        )}
      </section>
    </div>
  );
}
