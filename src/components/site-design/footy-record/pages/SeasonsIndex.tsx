// components | Footy Record seasons index presentation: the programme list of seasons
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { FilterErrors } from '@/components/FilterErrors';
import type { SeasonsIndexDesignProps } from '@/components/site-design/pages/types';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { SeasonSummary } from '@/db/queries/seasons';
import { formatNumber, seasonPath } from '@/lib/format';

import { FrBlank, FrTable, sortedBy } from './fr-p3-parts';
import { FrClub } from './fr-parts';
import { FixtureSeasonsWithoutSummary } from '@/components/fixtures/FixtureParts';

const COLUMNS: DsColumn<SeasonSummary>[] = [
  {
    key: 'season',
    label: 'Season',
    kind: 'text',
    render: (s) => <Link href={seasonPath(s.year)}>{s.year}</Link>,
  },
  { key: 'league', label: 'League', kind: 'text', render: (s) => s.league },
  {
    key: 'premier',
    label: 'Premier',
    kind: 'text',
    render: (s) => (s.premierSlug ? <FrClub slug={s.premierSlug} fallback={s.premierName} /> : <FrBlank />),
  },
  { key: 'matchCount', label: 'Matches', kind: 'stat', value: (s) => s.matchCount },
  { key: 'clubCount', label: 'Clubs', kind: 'stat', value: (s) => s.clubCount },
  {
    key: 'status',
    label: 'Status',
    kind: 'text',
    render: (s) => (s.isComplete
      ? <span className="ds-fr-muted">Complete</span>
      : <span className="ds-fr-flag ds-fr-flag-warn">In progress</span>),
  },
];

/**
 * `/seasons` in Footy Record (AFLDB-ISSUE-388 P3): the Classic list as one ruled table, newest season first (Classic's
 * default sort), the page's own filters above it and the `#seasons` anchor the filters post back to. Classic emits no
 * breadcrumb here, so none is added.
 */
export function FootyRecordSeasonsIndex({ seasons, described, errors, filters, fixtureOnlySeasons }: SeasonsIndexDesignProps) {
  return (
    <div className="ds-page ds-fr-index" data-ds-page="seasons-index">
      <header className="ds-fr-masthead ds-fr-masthead-compact">
        <p className="ds-fr-kicker">The record</p>
        <h1>Seasons</h1>
        <p className="ds-fr-lede">
          {formatNumber(seasons.length)} seasons from 1897.
          {described.length > 0 ? ` · ${described.join(' · ')}` : ''}
        </p>
      </header>

      <FixtureSeasonsWithoutSummary seasons={fixtureOnlySeasons} className="ds-fx-back" />

      <FilterErrors errors={errors} />

      <section className="ds-fr-section" id="seasons" aria-labelledby="ds-fr-seasons-title">
        <div className="ds-fr-section-head">
          <h2 id="ds-fr-seasons-title">Seasons</h2>
          <span className="ds-fr-section-count">{formatNumber(seasons.length)} matching</span>
        </div>
        <div className="ds-fr-filters">{filters}</div>

        {seasons.length === 0 ? (
          <div className="ds-fr-empty">
            <h2>No seasons match those filters</h2>
            <p>Try widening the season range or clearing the premier.</p>
          </div>
        ) : (
          <FrTable
            id="seasons"
            columns={COLUMNS}
            rows={sortedBy(seasons, (s) => s.year, 'number', 'desc')}
            rowKey={(s) => s.year}
            ariaLabel="Seasons"
          />
        )}
      </section>
    </div>
  );
}
