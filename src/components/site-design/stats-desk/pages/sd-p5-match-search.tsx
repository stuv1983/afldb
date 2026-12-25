// components | Stats Desk P5 match search parts: the filter form, the notices, the results table and the examples
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Pagination } from '@/components/Pagination';
import type { MatchSearchDesignProps } from '@/components/site-design/pages/types-p5';
import { DS_LEADING_ROW_HEADER } from '@/components/site-design/primitives/table-model';
import { SdEmpty } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { P5Block, P5Section, P5Table, P5TextTd, P5Th } from '@/components/site-design/stats-desk/pages/sd-p5-parts';
import {
  clubPath, formatDate, formatNumber, formatRoundShort, formatScore, matchPath, seasonPath,
} from '@/lib/format';
import {
  MATCH_FIELDS, MATCH_OUTCOMES, MATCH_SORTS, MATCH_TYPES, matchFieldValue,
} from '@/search/match-spec';

const GROUP_LABELS = { scoreline: 'Scoreline', when: 'Season' } as const;
const GROUPS = ['scoreline', 'when'] as const;

/**
 * The filter form, every control as Classic names it: the hidden `search=1`, a min and a max per field (id, name, type,
 * bounds, `aria-label`, default), the two-club multi-select with its two-club mode, result, match type and sort. Only the
 * layout is the design's.
 */
export function MatchSearchForm({ query, clubs }: Pick<MatchSearchDesignProps, 'query' | 'clubs'>) {
  return (
    <form method="get" action="/match-search" className="ds-p5-form">
      <input type="hidden" name="search" value="1" />

      {GROUPS.map((group) => (
        <fieldset key={group} className="ds-p5-fieldset">
          <legend>{GROUP_LABELS[group]}</legend>
          <div className="ds-p5-fields">
            {Object.values(MATCH_FIELDS)
              .filter((field) => field.group === group)
              .map((field) => (
                <div key={field.key} className="ds-p5-field">
                  <label htmlFor={`${field.key}_min`}>{field.label}</label>
                  <div className="ds-p5-range">
                    <input
                      id={`${field.key}_min`}
                      name={`${field.key}_min`}
                      type="number"
                      inputMode="numeric"
                      step="1"
                      placeholder="min"
                      min={field.min}
                      max={field.max}
                      defaultValue={matchFieldValue(query, field.key, 'min')}
                      aria-label={`${field.label} minimum`}
                    />
                    <input
                      id={`${field.key}_max`}
                      name={`${field.key}_max`}
                      type="number"
                      inputMode="numeric"
                      step="1"
                      placeholder="max"
                      min={field.min}
                      max={field.max}
                      defaultValue={matchFieldValue(query, field.key, 'max')}
                      aria-label={`${field.label} maximum`}
                    />
                  </div>
                  {field.help && <p className="ds-p5-help">{field.help}</p>}
                </div>
              ))}
          </div>
        </fieldset>
      ))}

      <fieldset className="ds-p5-fieldset">
        <legend>Match details</legend>
        <div className="ds-p5-fields">
          <div className="ds-p5-field">
            <label htmlFor="club">Club</label>
            <select id="club" name="club" multiple size={6} defaultValue={query.clubSlugs} aria-describedby="club-help">
              {clubs.map((club) => (
                <option key={club.slug} value={club.slug}>
                  {club.name}{club.isCurrent ? '' : ' (historical)'}
                </option>
              ))}
            </select>
            <p id="club-help" className="ds-p5-help">
              Select up to two. Leave empty for any club; two clubs match games involving either, or choose
              &ldquo;between the two&rdquo; below.
            </p>
            <label htmlFor="club_match">Two clubs</label>
            <select id="club_match" name="club_match" defaultValue={query.clubMode ?? 'any'}>
              <option value="any">Games involving either club</option>
              <option value="both">Games between the two clubs</option>
            </select>
          </div>
          <div className="ds-p5-field">
            <label htmlFor="outcome">Result</label>
            <select id="outcome" name="outcome" defaultValue={query.outcome}>
              {Object.entries(MATCH_OUTCOMES).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
          <div className="ds-p5-field">
            <label htmlFor="match_type">Match type</label>
            <select id="match_type" name="match_type" defaultValue={query.matchType}>
              {Object.entries(MATCH_TYPES).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
          <div className="ds-p5-field">
            <label htmlFor="sort">Sort by</label>
            <select id="sort" name="sort" defaultValue={query.sort}>
              {Object.entries(MATCH_SORTS).map(([key, option]) => (
                <option key={key} value={key}>{option.label}</option>
              ))}
            </select>
          </div>
        </div>
      </fieldset>

      <div className="ds-p5-actions">
        <button className="ds-primary-button ds-p5-submit" type="submit">Search matches</button>
        <Link className="ds-link-button" href="/match-search">Reset</Link>
      </div>
    </form>
  );
}

const EXAMPLES = [
  {
    href: '/match-search?search=1&margin_min=1&margin_max=5&low_score_min=100&outcome=decided&sort=margin_asc',
    title: 'Decided by under a goal with both teams scoring 100+',
  },
  { href: '/match-search?search=1&outcome=draw&total_score_min=200&sort=total_desc', title: 'Draws with 200 or more combined points' },
  {
    href: '/match-search?search=1&match_type=finals&margin_max=6&sort=margin_asc',
    title: 'Finals decided by six points or fewer, including draws',
  },
  { href: '/match-search?search=1&high_score_min=180&sort=high_score_desc', title: 'Games where a team scored 180+' },
];

/** Error, adjusted-input notice, results (or the empty block) and examples, in Classic's order. */
export function MatchSearchOutcome({
  query, errors, notices, hasSearch, results, selectedClubs, descriptions, paginationParams,
}: Omit<MatchSearchDesignProps, 'design' | 'clubs'>) {
  return (
    <>
      {errors.length > 0 && (
        <div className="ds-notice ds-p5-error" role="alert">
          {errors.map((error) => <div key={error}>{error}</div>)}
        </div>
      )}
      {errors.length === 0 && notices.length > 0 && (
        <div className="ds-notice">
          {notices.map((notice) => <div key={notice}>{notice}</div>)}
        </div>
      )}

      {hasSearch && errors.length === 0 && (
        <P5Section
          title="Results"
          intro={(
            <>
              {formatNumber(results.total)} matches
              {descriptions.length > 0 && <> · {descriptions.join(' · ')}</>}
              {selectedClubs.length > 0 && (
                <>
                  {' · '}
                  {selectedClubs.length > 1
                    ? (query.clubMode === 'both' ? 'Clubs (head-to-head): ' : 'Clubs (either): ')
                    : 'Club: '}
                  {selectedClubs.map((club) => club.name).join(query.clubMode === 'both' ? ' v ' : ' or ')}
                </>
              )}
            </>
          )}
        >
          {results.total === 0 ? (
            <SdEmpty title="No matches meet those criteria">Try increasing a maximum or removing a filter.</SdEmpty>
          ) : (
            <>
              <P5Table
                tableName="results"
                ariaLabel="Match search results"
                marks={{ ...DS_LEADING_ROW_HEADER, 'data-ds-date-home': '4' }}
                stats={false}
                head={(
                  <>
                    <P5Th>Date</P5Th><P5Th>Season</P5Th><P5Th>Round</P5Th><P5Th>Home</P5Th><P5Th end>Score</P5Th>
                    <P5Th>Away</P5Th><P5Th end>Margin</P5Th><P5Th>Venue</P5Th>
                  </>
                )}
              >
                {results.rows.map((match) => (
                  <tr key={match.id} data-ds-row={String(match.id)}>
                    <P5TextTd col="date" rowHeader><Link href={matchPath(match.id)}>{formatDate(match.matchDate)}</Link></P5TextTd>
                    <P5TextTd col="season"><Link href={seasonPath(match.season)}>{match.season}</Link></P5TextTd>
                    <P5TextTd col="round">{formatRoundShort(match.roundType, match.roundNumber)}</P5TextTd>
                    <P5TextTd col="home"><Link href={clubPath(match.homeSlug)}>{match.homeName}</Link></P5TextTd>
                    <P5TextTd col="score" end>
                      {formatScore(match.homeGoals, match.homeBehinds, match.homeScore)}–
                      {formatScore(match.awayGoals, match.awayBehinds, match.awayScore)}
                    </P5TextTd>
                    <P5TextTd col="away"><Link href={clubPath(match.awaySlug)}>{match.awayName}</Link></P5TextTd>
                    <P5TextTd col="margin" end>{match.result === 'draw' ? 'Draw' : `${match.margin} pts`}</P5TextTd>
                    <P5TextTd col="venue">{match.venueName}</P5TextTd>
                  </tr>
                ))}
              </P5Table>
              <div className="ds-pagination">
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
        </P5Section>
      )}

      {!hasSearch && (
        <P5Block title="Example searches">
          <div className="ds-p5-list" data-ds-table="examples">
            <ul className="ds-p5-list-rows">
              {EXAMPLES.map((example) => (
                <li key={example.href} data-ds-row={example.href}>
                  <span data-ds-col="title" data-ds-kind="text"><Link href={example.href}>{example.title}</Link></span>
                  <span className="ds-p5-detail ds-muted" data-ds-col="detail" data-ds-kind="text" />
                </li>
              ))}
            </ul>
          </div>
        </P5Block>
      )}
    </>
  );
}
