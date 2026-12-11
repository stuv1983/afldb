// components | club-archive MatchSearch presentation: the fixture finder, form, results and examples
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Pagination } from '@/components/Pagination';
import { P4Table } from '@/components/site-design/club-archive/pages/p4-parts';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, EmptyState } from '@/components/site-design/club-archive/pages/p3-parts';
import { MatchSearchForm } from '@/components/site-design/club-archive/pages/p5-match-search-form';
import { EntryList, textCol, type EntryRow } from '@/components/site-design/club-archive/pages/p5-parts';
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

const COLUMNS: DsColumn<MatchSearchResultRow>[] = [
  textCol('date', 'Date', (m) => <Link href={matchPath(m.id)}>{formatDate(m.matchDate)}</Link>, { rowHeader: true }),
  textCol('season', 'Season', (m) => <Link href={seasonPath(m.season)}>{m.season}</Link>),
  textCol('round', 'Round', (m) => formatRoundShort(m.roundType, m.roundNumber)),
  textCol('home', 'Home', (m) => <Link href={clubPath(m.homeSlug)}>{m.homeName}</Link>),
  textCol('score', 'Score', (m) => (
    <span className="ds-ca-score">
      {formatScore(m.homeGoals, m.homeBehinds, m.homeScore)}–{formatScore(m.awayGoals, m.awayBehinds, m.awayScore)}
    </span>
  ), { align: 'end' }),
  textCol('away', 'Away', (m) => <Link href={clubPath(m.awaySlug)}>{m.awayName}</Link>),
  textCol('margin', 'Margin', (m) => (m.result === 'draw' ? 'Draw' : `${m.margin} pts`), { align: 'end' }),
  textCol('venue', 'Venue', (m) => m.venueName),
];

const EXAMPLES: { href: string; text: string }[] = [
  {
    href: '/match-search?search=1&margin_min=1&margin_max=5&low_score_min=100&outcome=decided&sort=margin_asc',
    text: 'Decided by under a goal with both teams scoring 100+',
  },
  { href: '/match-search?search=1&outcome=draw&total_score_min=200&sort=total_desc', text: 'Draws with 200 or more combined points' },
  { href: '/match-search?search=1&match_type=finals&margin_max=6&sort=margin_asc', text: 'Finals decided by six points or fewer, including draws' },
  { href: '/match-search?search=1&high_score_min=180&sort=high_score_desc', text: 'Games where a team scored 180+' },
];

const exampleRows: EntryRow[] = EXAMPLES.map((e) => ({ key: e.href, title: <Link href={e.href}>{e.text}</Link> }));

/**
 * `/match-search` in Club Archive (AFLDB-ISSUE-388 P5). Classic renders no `Breadcrumbs`, so the root carries
 * `data-ds-shell-trail`. Order as Classic: the `h1` and its sentence, the filter form (every field, id, default and the
 * hidden `search=1` kept), the alert for errors or the notice for adjusted input, then the results (heading, the
 * section sentence, the table, the pager) or the empty block, or, before any search, the four example searches. Every
 * results cell is Classic's text; the score is `formatScore` text, the margin `Draw` or `N pts`, so the table has no
 * statistic cell and no glyph key.
 */
export function ClubArchiveMatchSearch({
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
  const separator = query.clubMode === 'both' ? ' v ' : ' or ';
  const clubLabel = selectedClubs.length > 1
    ? (query.clubMode === 'both' ? 'Clubs (head-to-head): ' : 'Clubs (either): ')
    : 'Club: ';
  const sentence = `${formatNumber(results.total)} matches`
    + (descriptions.length > 0 ? ` · ${descriptions.join(' · ')}` : '')
    + (selectedClubs.length > 0 ? ` · ${clubLabel}${selectedClubs.map((club) => club.name).join(separator)}` : '');

  return (
    <div className="ds-page" data-ds-page="match-search" data-ds-shell-trail="">
      <CaPageHead
        kicker="Enquiry · Fixtures by scoreline"
        title="Match Search"
        lede={(
          <>
            Find games by scoreline, season, club and match type. Every result set
            is a shareable URL. Looking for career statistics?{' '}
            <Link href="/players">Search players</Link>.
          </>
        )}
      />

      <MatchSearchForm query={query} clubs={clubs} />

      {errors.length > 0 && (
        <div className="ds-ca-notice ds-ca-notice-alert" role="alert">
          {errors.map((error) => <div key={error}>{error}</div>)}
        </div>
      )}

      {/* Input that was accepted but adjusted: saying so keeps the form, the URL and the query that ran in agreement. */}
      {errors.length === 0 && notices.length > 0 && (
        <div className="ds-ca-notice">
          {notices.map((notice) => <div key={notice}>{notice}</div>)}
        </div>
      )}

      {hasSearch && errors.length === 0 && (
        <CaSection id="results" title="Results">
          <p className="ds-ca-lede-small ds-ca-line">{sentence}</p>
          {results.total === 0 ? (
            <EmptyState title="No matches meet those criteria">Try increasing a maximum or removing a filter.</EmptyState>
          ) : (
            <>
              <P4Table
                id="results"
                ariaLabel="Match search results"
                rows={results.rows}
                rowKey={(m) => m.id}
                columns={COLUMNS}
              />
              <div className="ds-ca-pager">
                <Pagination
                  basePath="/match-search"
                  params={paginationParams}
                  page={query.page}
                  pageSize={query.pageSize}
                  total={results.total}
                />
              </div>
            </>
          )}
        </CaSection>
      )}

      {!hasSearch && (
        <CaSection id="examples" title="Example searches">
          <EntryList id="examples" rows={exampleRows} />
        </CaSection>
      )}
    </div>
  );
}
