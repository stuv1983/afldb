// components | Club Archive venues index presentation: a catalogue table of grounds
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactElement } from 'react';

import { FilterErrors } from '@/components/FilterErrors';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, EmptyState, HookedTable, openingOrder } from '@/components/site-design/club-archive/pages/p3-parts';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { VenuesIndexDesignProps } from '@/components/site-design/pages/types';
import type { VenueSummary } from '@/db/queries/venues';
import { formatNumber, formatSpan, venuePath } from '@/lib/format';

const columns: DsColumn<VenueSummary>[] = [
  {
    key: 'venue',
    label: 'Venue',
    kind: 'text',
    rowHeader: true,
    render: (v) => <Link href={venuePath(v.slug)}>{v.canonicalName}</Link>,
  },
  { key: 'seasons', label: 'Seasons', kind: 'text', render: (v) => formatSpan(v.firstSeason, v.lastSeason) },
  { key: 'matches', label: 'Matches', kind: 'stat', value: (v) => v.matches },
];

/**
 * `/venues` in the Club Archive design (AFLDB-ISSUE-388 P3): the Classic `h1` and count sentence, the filter
 * errors and the page's own `TableFilters`, and the grounds most-used first (Classic's opening sort, a copy
 * sorted with Classic's own comparison). Three columns, so the table needs no card variant: it sits in the
 * named scroll region every table uses. Classic emits no trail here, so the frame keeps the shell trail.
 *
 * Dropped (declared): the collapsible section header and the client sort headers.
 */
export function ClubArchiveVenuesIndex({ venues, described, errors, filters }: VenuesIndexDesignProps): ReactElement {
  return (
    <div className="ds-page" data-ds-page="venues-index" data-ds-shell-trail="">
      <CaPageHead
        kicker="Venues · Grounds that have hosted a VFL/AFL match"
        title="Venues"
        lede={`${formatNumber(venues.length)} grounds have hosted VFL/AFL matches.${described.length > 0 ? ` · ${described.join(' · ')}` : ''}`}
      />

      <FilterErrors errors={errors} />

      <CaSection id="venues" title="Venues" note={`${formatNumber(venues.length)} matching`}>
        <div className="ds-ca-filters">{filters}</div>
        {venues.length === 0 ? (
          <EmptyState title="No venues match those filters">Try widening the name, state or match count.</EmptyState>
        ) : (
          <HookedTable
            id="venues"
            columns={columns}
            rows={openingOrder(venues, (v) => v.matches, 'number', 'desc')}
            rowKey={(v) => v.slug}
            ariaLabel="Venues"
          />
        )}
      </CaSection>
    </div>
  );
}
