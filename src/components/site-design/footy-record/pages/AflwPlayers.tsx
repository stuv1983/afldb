// components | footy-record AflwPlayers presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { FilterErrors } from '@/components/FilterErrors';
import { Pagination } from '@/components/Pagination';
import { TableFilters } from '@/components/TableFilters';
import type { AflwPlayersDesignProps } from '@/components/site-design/pages/types-p6';
import { aflwPlayerPath, formatNumber, formatSpanLabel } from '@/lib/format';

import { FrP5Section } from './fr-p5-parts';
import { describedTail, FrP6Empty, FrP6Filters, FrP6Masthead, FrP6Pager, FrP6Table, type FrP6Column } from './fr-p6-parts';

type Player = AflwPlayersDesignProps['rows'][number];

const COLUMNS: FrP6Column<Player>[] = [
  { key: 'player', label: 'Player', kind: 'text', render: (p) => <Link href={aflwPlayerPath(p.slug)}>{p.displayName}</Link> },
  { key: 'clubs', label: 'Clubs', kind: 'text', render: (p) => p.clubNames ?? '—' },
  {
    key: 'span',
    label: 'Span',
    kind: 'text',
    align: 'end',
    render: (p) => formatSpanLabel(p.debutSeasonLabel, p.finalSeasonLabel),
  },
  { key: 'games', label: 'Games', kind: 'stat', render: (p) => formatNumber(p.games) },
  { key: 'goals', label: 'Goals', kind: 'stat', render: (p) => formatNumber(p.goals) },
  { key: 'disposals', label: 'Disposals', kind: 'stat', render: (p) => formatNumber(p.disposals) },
  { key: 'marks', label: 'Marks', kind: 'stat', render: (p) => formatNumber(p.marks) },
  { key: 'tackles', label: 'Tackles', kind: 'stat', render: (p) => formatNumber(p.tackles) },
  {
    key: 'prem',
    label: 'Premierships',
    abbr: 'Prem',
    kind: 'text',
    align: 'end',
    render: (p) => (p.premierships > 0 ? p.premierships : '—'),
  },
];

/**
 * `/aflw/players` in Footy Record (AFLDB-ISSUE-388 P6): the register of AFLW players. The sort links (Classic's own
 * `sortHrefs`), the filter panel (`TableFilters`, reused unchanged with the current sort carried as a hidden input) and the
 * pager (`Pagination`) keep Classic's behaviour; the table keeps the page's sort order and its row identity link, the name
 * pinned. A player with no premiership prints Classic's dash (absent), a counted zero prints `0`.
 */
export function FootyRecordAflwPlayers({
  rows,
  total,
  page,
  pageSize,
  sort,
  sortOptions,
  fields,
  values,
  groups,
  described,
  linkParams,
  sortHrefs,
}: AflwPlayersDesignProps) {
  return (
    <div className="ds-page ds-fr-p5-page ds-p6-page" data-ds-page="aflw-players">
      <FrP6Masthead kicker={<Link href="/aflw">AFLW</Link>} title="AFLW Players">
        <p className="ds-fr-lede">
          {formatNumber(total)} players
          {describedTail(described)}
        </p>
      </FrP6Masthead>

      <FilterErrors errors={values.errors} />

      <div className="ds-p6-sort" data-ds-table="sort">
        <nav aria-label="Sort players" data-ds-row="links">
          <span className="ds-p6-sort-body" data-ds-col="text" data-ds-kind="text">
            <span className="ds-p6-sort-label">Sort by</span>
            {sortOptions.map((option) => (
              <Link
                key={option.value}
                href={sortHrefs[option.value]}
                className="ds-p6-sort-link"
                aria-current={option.value === sort ? 'true' : undefined}
              >
                {option.label}
              </Link>
            ))}
          </span>
        </nav>
      </div>

      <FrP5Section id="players" title="Players" count={`${formatNumber(total)} matching`}>
        <FrP6Filters>
          <TableFilters
            action="/aflw/players"
            anchor="players"
            fields={fields}
            values={values}
            groups={groups}
            hidden={{ sort }}
          />
        </FrP6Filters>

        {rows.length === 0 ? (
          <FrP6Empty title="No players match those filters">Try widening a range or clearing the club and season.</FrP6Empty>
        ) : (
          <>
            <FrP6Table
              id="players"
              columns={COLUMNS}
              rows={rows}
              rowKey={(p) => encodeURIComponent(p.slug)}
              ariaLabel="Players"
              caption="Career totals across every AFLW season. A player who did not score in a match is recorded as nought, which is what the source means by an empty scoring cell."
            />
            <FrP6Pager>
              <Pagination basePath="/aflw/players" params={linkParams} page={page} pageSize={pageSize} total={total} />
            </FrP6Pager>
          </>
        )}
      </FrP5Section>
    </div>
  );
}
