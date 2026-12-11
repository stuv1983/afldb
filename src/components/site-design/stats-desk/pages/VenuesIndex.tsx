// components | Stats Desk venues index presentation: every ground, most matches first
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { FilterErrors } from '@/components/FilterErrors';
import type { VenuesIndexDesignProps } from '@/components/site-design/pages/types';
import {
  SdSection,
  SdTable,
  sdStat,
  sdText,
  sortedBy,
  type SdColumn,
} from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import type { VenueSummary } from '@/db/queries/venues';
import { formatNumber, formatSpan, venuePath } from '@/lib/format';

const COLUMNS: SdColumn<VenueSummary>[] = [
  sdText('venue', 'Venue', (v: VenueSummary) => <Link href={venuePath(v.slug)}>{v.canonicalName}</Link>, { rowHeader: true }),
  sdText('seasons', 'Seasons', (v: VenueSummary) => formatSpan(v.firstSeason, v.lastSeason)),
  sdStat('matches', 'Matches played at the ground', 'Matches', (v: VenueSummary) => v.matches),
];

/**
 * `/venues` in Stats Desk (AFLDB-ISSUE-388 P3): the `h1` and count, Classic's own filter panel in the section, and one
 * table, most matches first (Classic's default order, applied to a copy). Each row is keyed by the venue's slug.
 * Classic emits no breadcrumb here.
 */
export function StatsDeskVenuesIndex({ venues, described, errors, filters }: VenuesIndexDesignProps) {
  return (
    <div className="ds-page" data-ds-page="venues-index">
      <header className="ds-page-head">
        <div className="ds-page-title">
          <h1>Venues</h1>
          <p className="ds-subline">
            {formatNumber(venues.length)} grounds have hosted VFL/AFL matches.
            {described.length > 0 ? ` · ${described.join(' · ')}` : ''}
          </p>
        </div>
      </header>

      <FilterErrors errors={errors} />

      <SdSection id="venues" title="Venues" note={`${formatNumber(venues.length)} matching`} filters={filters}>
        {venues.length === 0 ? (
          <div className="ds-empty">
            <h2>No venues match those filters</h2>
            <p>Try widening the name, state or match count.</p>
          </div>
        ) : (
          <SdTable
            tableName="venues"
            columns={COLUMNS}
            rows={sortedBy(venues, (v) => v.matches, 'number', 'desc')}
            rowKey={(v) => v.slug}
            ariaLabel="Venues"
          />
        )}
      </SdSection>
    </div>
  );
}
