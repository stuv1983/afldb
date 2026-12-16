// components | footy-record AflwMatchSearch presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { FilterErrors } from '@/components/FilterErrors';
import { Pagination } from '@/components/Pagination';
import { TableFilters } from '@/components/TableFilters';
import type { AflwMatchSearchDesignProps } from '@/components/site-design/pages/types-p6';
import {
  aflwClubPath,
  aflwMatchPath,
  aflwSeasonPath,
  formatDate,
  formatNumber,
  formatRoundShort,
  formatScore,
} from '@/lib/format';

import { FrP5Index, FrP5Section } from './fr-p5-parts';
import { FrP6Empty, FrP6Filters, FrP6Masthead, FrP6Pager, FrP6Table, type FrP6Column } from './fr-p6-parts';

type Match = AflwMatchSearchDesignProps['rows'][number];

/** Classic's four example searches, in its order: the link text and where each goes. */
const EXAMPLES: { href: string; title: string }[] = [
  { href: '/aflw/match-search?margin_max=6&sort=margin_asc', title: 'Decided by a goal or less, closest first' },
  { href: '/aflw/match-search?match_type=grand_final&sort=date_desc', title: 'Every Grand Final' },
  { href: '/aflw/match-search?outcome=draw&sort=date_desc', title: 'Drawn matches' },
  { href: '/aflw/match-search?high_score_min=100&sort=high_score_desc', title: 'Games where a team passed 100 points' },
];

const COLUMNS: FrP6Column<Match>[] = [
  {
    key: 'date',
    label: 'Date',
    kind: 'text',
    render: (m) => <Link href={aflwMatchPath(m.matchKey)}>{formatDate(m.matchDate)}</Link>,
  },
  {
    key: 'season',
    label: 'Season',
    kind: 'text',
    render: (m) => <Link href={aflwSeasonPath(m.seasonKey)}>{m.seasonLabel}</Link>,
  },
  { key: 'round', label: 'Round', kind: 'text', render: (m) => formatRoundShort(m.roundType, m.roundNumber, m.roundCode) },
  {
    key: 'home',
    label: 'Home',
    kind: 'text',
    render: (m) => <Link href={aflwClubPath(m.homeTeamCode)}>{m.homeClubName}</Link>,
  },
  {
    key: 'score',
    label: 'Score',
    kind: 'text',
    align: 'end',
    render: (m) => `${formatScore(m.homeGoals, m.homeBehinds, m.homeScore)}–${formatScore(m.awayGoals, m.awayBehinds, m.awayScore)}`,
  },
  {
    key: 'away',
    label: 'Away',
    kind: 'text',
    render: (m) => <Link href={aflwClubPath(m.awayTeamCode)}>{m.awayClubName}</Link>,
  },
  { key: 'margin', label: 'Margin', kind: 'text', align: 'end', render: (m) => (m.result === 'draw' ? 'Draw' : `${m.margin} pts`) },
  { key: 'venue', label: 'Venue', kind: 'text', render: (m) => m.venueName },
];

/**
 * `/aflw/match-search` in Footy Record (AFLDB-ISSUE-388 P6): the enquiry form (`TableFilters` with its groups, sort, hidden
 * inputs and `defaultOpen`, reused unchanged), the results in Classic's order (the page's sort) with the date pinned, the
 * pager and the four example searches. A draw is the word `Draw`, never a missing winner; a final with no round number
 * prints Classic's round code. The `#matches` anchor is the one the form posts back to.
 */
export function FootyRecordAflwMatchSearch({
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
}: AflwMatchSearchDesignProps) {
  return (
    <div className="ds-page ds-fr-p5-page ds-p6-page" data-ds-page="aflw-match-search">
      <FrP6Masthead kicker={<Link href="/aflw">AFLW</Link>} title="AFLW Match Search">
        <p className="ds-fr-lede">
          Find AFLW games by scoreline, club, season and venue. Every result set is a shareable URL. Looking for career
          statistics? <Link href="/aflw/players">Search players</Link>.
        </p>
      </FrP6Masthead>

      <FilterErrors errors={values.errors} />

      <FrP5Section id="matches" title="Matches" count={`${formatNumber(total)} matching`}>
        <FrP6Filters>
          <TableFilters
            action="/aflw/match-search"
            anchor="matches"
            fields={fields}
            values={values}
            groups={groups}
            sort={{ name: 'sort', label: 'Sort by', value: sort, options: sortOptions }}
            submitLabel="Search matches"
            defaultOpen
          />
        </FrP6Filters>

        {described.length > 0 && <p className="ds-fr-section-note">{described.join(' · ')}</p>}

        {rows.length === 0 ? (
          <FrP6Empty title="No matches meet those criteria">Try increasing a maximum or removing a filter.</FrP6Empty>
        ) : (
          <>
            <FrP6Table id="results" columns={COLUMNS} rows={rows} rowKey={(m) => encodeURIComponent(m.matchKey)} ariaLabel="Matches" />
            <FrP6Pager>
              <Pagination basePath="/aflw/match-search" params={linkParams} page={page} pageSize={pageSize} total={total} />
            </FrP6Pager>
          </>
        )}
      </FrP5Section>

      <FrP5Section title="Example searches">
        <FrP5Index
          id="examples"
          ariaLabel="Example searches"
          items={EXAMPLES.map((example) => ({
            key: example.href,
            title: <Link href={example.href}>{example.title}</Link>,
            detail: '',
          }))}
        />
      </FrP5Section>
    </div>
  );
}
