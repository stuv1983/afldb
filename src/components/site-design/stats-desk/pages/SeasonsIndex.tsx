// components | Stats Desk seasons index presentation: one compact table of every season
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { FilterErrors } from '@/components/FilterErrors';
import type { SeasonsIndexDesignProps } from '@/components/site-design/pages/types';
import {
  SdSection,
  SdTable,
  sdStat,
  sdText,
  sortedBy,
  type SdColumn,
} from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import type { SeasonSummary } from '@/db/queries/seasons';
import { clubPath, formatNumber, seasonPath } from '@/lib/format';
import { FixtureSeasonsWithoutSummary } from '@/components/fixtures/FixtureParts';

const COLUMNS: SdColumn<SeasonSummary>[] = [
  sdText('season', 'Season', (s: SeasonSummary) => <Link href={seasonPath(s.year)}>{s.year}</Link>, { rowHeader: true }),
  sdText('league', 'League', (s: SeasonSummary) => s.league),
  sdText('premier', 'Premier', (s: SeasonSummary) => (
    s.premierSlug ? <Link href={clubPath(s.premierSlug)}>{s.premierName}</Link> : <span className="ds-muted">—</span>
  )),
  sdStat('matchCount', 'Matches played', 'Matches', (s: SeasonSummary) => s.matchCount),
  sdStat('clubCount', 'Clubs in the season', 'Clubs', (s: SeasonSummary) => s.clubCount),
  sdText('status', 'Status', (s: SeasonSummary) => (
    s.isComplete ? <span className="ds-muted">Complete</span> : <span className="ds-tag ds-tag-warn">In progress</span>
  )),
];

/**
 * `/seasons` in Stats Desk (AFLDB-ISSUE-388 P3): the `h1` and count, Classic's own filter panel inside the section, and
 * one table, newest season first (Classic's default order, applied to a copy). Match and club counts are statistics:
 * a season with no recorded count shows `n/r`, a recorded zero shows 0. Classic emits no breadcrumb here.
 */
export function StatsDeskSeasonsIndex({ seasons, described, errors, filters, fixtureOnlySeasons }: SeasonsIndexDesignProps) {
  return (
    <div className="ds-page" data-ds-page="seasons-index">
      <header className="ds-page-head">
        <div className="ds-page-title">
          <h1>Seasons</h1>
          <p className="ds-subline">
            {formatNumber(seasons.length)} seasons from 1897.
            {described.length > 0 ? ` · ${described.join(' · ')}` : ''}
          </p>
        </div>
      </header>

      <FixtureSeasonsWithoutSummary seasons={fixtureOnlySeasons} className="ds-fx-back" />

      <FilterErrors errors={errors} />

      <SdSection id="seasons" title="Seasons" note={`${formatNumber(seasons.length)} matching`} filters={filters}>
        {seasons.length === 0 ? (
          <div className="ds-empty">
            <h2>No seasons match those filters</h2>
            <p>Try widening the season range or clearing the premier.</p>
          </div>
        ) : (
          <SdTable
            tableName="seasons"
            columns={COLUMNS}
            rows={sortedBy(seasons, (s) => s.year, 'number', 'desc')}
            rowKey={(s) => s.year}
            ariaLabel="Seasons"
          />
        )}
      </SdSection>
    </div>
  );
}
