// components | Footy Record venues index presentation: grounds ranked by matches hosted
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { FilterErrors } from '@/components/FilterErrors';
import type { VenuesIndexDesignProps } from '@/components/site-design/pages/types';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { VenueSummary } from '@/db/queries/venues';
import { formatNumber, formatSpan, venuePath } from '@/lib/format';

import { FrTable, sortedBy } from './fr-p3-parts';

const COLUMNS: DsColumn<VenueSummary>[] = [
  {
    key: 'venue',
    label: 'Venue',
    kind: 'text',
    render: (v) => <Link href={venuePath(v.slug)}>{v.canonicalName}</Link>,
  },
  { key: 'seasons', label: 'Seasons', kind: 'text', render: (v) => formatSpan(v.firstSeason, v.lastSeason) },
  { key: 'matches', label: 'Matches', kind: 'stat', value: (v) => v.matches },
];

/**
 * `/venues` in Footy Record (AFLDB-ISSUE-388 P3): the grounds as one ruled table, most matches first (Classic's
 * default sort), the page's own filters above it and the `#venues` anchor they post back to. Classic emits no
 * breadcrumb here, so none is added.
 */
export function FootyRecordVenuesIndex({ venues, described, errors, filters }: VenuesIndexDesignProps) {
  return (
    <div className="ds-page ds-fr-index" data-ds-page="venues-index">
      <header className="ds-fr-masthead ds-fr-masthead-compact">
        <p className="ds-fr-kicker">The grounds</p>
        <h1>Venues</h1>
        <p className="ds-fr-lede">
          {formatNumber(venues.length)} grounds have hosted VFL/AFL matches.
          {described.length > 0 ? ` · ${described.join(' · ')}` : ''}
        </p>
      </header>

      <FilterErrors errors={errors} />

      <section className="ds-fr-section" id="venues" aria-labelledby="ds-fr-venues-title">
        <div className="ds-fr-section-head">
          <h2 id="ds-fr-venues-title">Venues</h2>
          <span className="ds-fr-section-count">{formatNumber(venues.length)} matching</span>
        </div>
        <div className="ds-fr-filters">{filters}</div>

        {venues.length === 0 ? (
          <div className="ds-fr-empty">
            <h2>No venues match those filters</h2>
            <p>Try widening the name, state or match count.</p>
          </div>
        ) : (
          <FrTable
            id="venues"
            columns={COLUMNS}
            rows={sortedBy(venues, (v) => v.matches, 'number', 'desc')}
            rowKey={(v) => v.slug}
            ariaLabel="Venues"
          />
        )}
      </section>
    </div>
  );
}
