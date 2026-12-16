// components | stats-desk AflwVenues presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactElement } from 'react';

import { FilterErrors } from '@/components/FilterErrors';
import type { AflwVenuesDesignProps } from '@/components/site-design/pages/types-p6';
import { SdEmpty, SdHead } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import {
  P6Filters, P6Section, P6Table, p6n, p6Subline, type P6Column, type P6VenueRow,
} from '@/components/site-design/stats-desk/pages/sd-p6-parts';
import { formatSpanLabel } from '@/lib/format';

const CAPTION = 'Venue names are the free-text strings the AFLW source publishes. They have not been reconciled with the AFL venue records, so a ground that hosts both competitions appears in each under its own name.';

const COLUMNS: P6Column<P6VenueRow>[] = [
  {
    key: 'venue', label: 'Venue', kind: 'text', head: true,
    render: (v) => <Link href={`/aflw/match-search?venue=${encodeURIComponent(v.slug)}`}>{v.name}</Link>,
  },
  { key: 'seasons', label: 'Seasons', kind: 'text', end: true, render: (v) => formatSpanLabel(v.firstSeasonLabel, v.lastSeasonLabel) },
  { key: 'matches', label: 'Matches', kind: 'stat', render: (v) => p6n(v.matches) },
];

/**
 * `/aflw/venues` in Stats Desk (AFLDB-ISSUE-388 P6): Classic's `h1`, count line, filter panel and caption, then one hooked
 * table in the query's order. A venue's link goes to match search for that ground; the span of seasons is Classic's text.
 */
export function StatsDeskAflwVenues({ venues, fields, values, described }: AflwVenuesDesignProps): ReactElement {
  return (
    <div className="ds-page" data-ds-page="aflw-venues">
      <SdHead title="AFLW Venues" subline={p6Subline(`${venues.length} grounds have hosted AFLW matches`, described)} />

      <div className="ds-board">
        <FilterErrors errors={values.errors} />

        <P6Section
          panelId="venues"
          title="Venues"
          note={`${venues.length} matching`}
          filters={<P6Filters action="/aflw/venues" anchor="venues" fields={fields} values={values} />}
        >
          {venues.length === 0 ? (
            <SdEmpty title="No venues match those filters">Try widening the name or the match count.</SdEmpty>
          ) : (
            <P6Table
              name="venues"
              ariaLabel="AFLW venues"
              caption={CAPTION}
              columns={COLUMNS}
              rows={venues}
              rowKey={(v) => v.slug}
            />
          )}
        </P6Section>
      </div>
    </div>
  );
}
