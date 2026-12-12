// components | footy-record MatchSearch presentation for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Pagination } from '@/components/Pagination';
import type { MatchSearchDesignProps } from '@/components/site-design/pages/types-p5';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { MatchSearchResultRow } from '@/db/queries/match-search';
import {
  clubPath,
  formatDate,
  formatNumber,
  formatRoundShort,
  formatScore,
  matchPath,
  seasonPath,
} from '@/lib/format';

import { FrEmpty, FrP4Masthead } from './fr-p4-parts';
import { FrMatchSearchForm } from './fr-p5-match-form';
import { FrP5Index, FrP5Section, FrP5Table, indexKey } from './fr-p5-parts';

const EXAMPLES: { href: string; label: string }[] = [
  {
    href: '/match-search?search=1&margin_min=1&margin_max=5&low_score_min=100&outcome=decided&sort=margin_asc',
    label: 'Decided by under a goal with both teams scoring 100+',
  },
  {
    href: '/match-search?search=1&outcome=draw&total_score_min=200&sort=total_desc',
    label: 'Draws with 200 or more combined points',
  },
  {
    href: '/match-search?search=1&match_type=finals&margin_max=6&sort=margin_asc',
    label: 'Finals decided by six points or fewer, including draws',
  },
  {
    href: '/match-search?search=1&high_score_min=180&sort=high_score_desc',
    label: 'Games where a team scored 180+',
  },
];

const COLUMNS: DsColumn<MatchSearchResultRow>[] = [
  {
    key: 'date',
    label: 'Date',
    kind: 'text',
    render: (m) => <Link href={matchPath(m.id)}>{formatDate(m.matchDate)}</Link>,
  },
  { key: 'season', label: 'Season', kind: 'text', render: (m) => <Link href={seasonPath(m.season)}>{m.season}</Link> },
  { key: 'round', label: 'Round', kind: 'text', render: (m) => formatRoundShort(m.roundType, m.roundNumber) },
  { key: 'home', label: 'Home', kind: 'text', render: (m) => <Link href={clubPath(m.homeSlug)}>{m.homeName}</Link> },
  {
    key: 'score',
    label: 'Score',
    kind: 'text',
    align: 'end',
    render: (m) =>
      `${formatScore(m.homeGoals, m.homeBehinds, m.homeScore)}–${formatScore(m.awayGoals, m.awayBehinds, m.awayScore)}`,
  },
  { key: 'away', label: 'Away', kind: 'text', render: (m) => <Link href={clubPath(m.awaySlug)}>{m.awayName}</Link> },
  {
    key: 'margin',
    label: 'Margin',
    kind: 'text',
    align: 'end',
    render: (m) => (m.result === 'draw' ? 'Draw' : `${m.margin} pts`),
  },
  { key: 'venue', label: 'Venue', kind: 'text', render: (m) => m.venueName },
];

/**
 * `/match-search` in Footy Record (AFLDB-ISSUE-388 P5): the finder. The filter form keeps every Classic control,
 * name, id and default (`FrMatchSearchForm`), the results are one ruled table (every cell is text: a score is printed
 * through `formatScore`, a draw as the word), and `Pagination` is Classic's. The states and their words are
 * Classic's: the alert (instead of results), the adjusted-input notice, the empty block, and the example searches
 * only before a search is made.
 */
export function FootyRecordMatchSearch({
  query,
  errors,
  notices,
  hasSearch,
  results,
  clubs,
  selectedClubs,
  descriptions,
  paginationParams,
}: MatchSearchDesignProps) {
  const joined = query.clubMode === 'both' ? ' v ' : ' or ';
  const clubNote = selectedClubs.length === 0
    ? ''
    : ` · ${selectedClubs.length > 1
      ? (query.clubMode === 'both' ? 'Clubs (head-to-head): ' : 'Clubs (either): ')
      : 'Club: '}${selectedClubs.map((club) => club.name).join(joined)}`;
  const note = `${formatNumber(results.total)} matches${descriptions.length > 0 ? ` · ${descriptions.join(' · ')}` : ''}${clubNote}`;

  return (
    <div className="ds-page ds-fr-p5-page" data-ds-page="match-search">
      <FrP4Masthead kicker="Find the game" title="Match Search">
        <p className="ds-fr-lede">
          Find games by scoreline, season, club and match type. Every result set
          is a shareable URL. Looking for career statistics?{' '}
          <Link href="/players">Search players</Link>.
        </p>
      </FrP4Masthead>

      <FrMatchSearchForm query={query} clubs={clubs} />

      {errors.length > 0 && (
        <div className="ds-fr-notice ds-fr-p5-alert" role="alert">
          {errors.map((error) => <div key={error}>{error}</div>)}
        </div>
      )}

      {errors.length === 0 && notices.length > 0 && (
        <div className="ds-fr-notice">
          {notices.map((notice) => <div key={notice}>{notice}</div>)}
        </div>
      )}

      {hasSearch && errors.length === 0 && (
        <FrP5Section title="Results">
          <p className="ds-fr-section-note">{note}</p>
          {results.total === 0 ? (
            <FrEmpty title="No matches meet those criteria">Try increasing a maximum or removing a filter.</FrEmpty>
          ) : (
            <>
              <FrP5Table
                id="results"
                ariaLabel="Match search results"
                columns={COLUMNS}
                rows={results.rows}
                rowKey={(m) => m.id}
                pin={1}
              />
              <Pagination
                basePath="/match-search"
                params={paginationParams}
                page={query.page}
                pageSize={query.pageSize}
                total={results.total}
              />
            </>
          )}
        </FrP5Section>
      )}

      {!hasSearch && (
        <FrP5Section title="Example searches">
          <FrP5Index
            id="examples"
            ariaLabel="Example searches"
            items={EXAMPLES.map((e) => ({
              key: indexKey(e.href),
              title: <Link href={e.href}>{e.label}</Link>,
              detail: '',
            }))}
          />
        </FrP5Section>
      )}
    </div>
  );
}
