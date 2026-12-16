// components | footy-record AflwVenues presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { FilterErrors } from '@/components/FilterErrors';
import { TableFilters } from '@/components/TableFilters';
import type { AflwVenuesDesignProps } from '@/components/site-design/pages/types-p6';
import { formatNumber, formatSpanLabel } from '@/lib/format';

import { FrP5Section } from './fr-p5-parts';
import { describedTail, FrP6Empty, FrP6Filters, FrP6Masthead, FrP6Table, type FrP6Column } from './fr-p6-parts';

type Venue = AflwVenuesDesignProps['venues'][number];

const COLUMNS: FrP6Column<Venue>[] = [
  {
    key: 'venue',
    label: 'Venue',
    kind: 'text',
    render: (v) => <Link href={`/aflw/match-search?venue=${encodeURIComponent(v.slug)}`}>{v.name}</Link>,
  },
  { key: 'seasons', label: 'Seasons', kind: 'text', render: (v) => formatSpanLabel(v.firstSeasonLabel, v.lastSeasonLabel) },
  { key: 'matches', label: 'Matches', kind: 'stat', render: (v) => formatNumber(v.matches) },
];

/**
 * `/aflw/venues` in Footy Record (AFLDB-ISSUE-388 P6): the grounds as one ruled table in Classic's order (most matches
 * first), the page's filters above it and the `#venues` anchor they post back to. A span with no season label prints
 * Classic's dash (absent, never marked not recorded); the venue link is the AFLW match search for that ground.
 */
export function FootyRecordAflwVenues({ venues, fields, values, described }: AflwVenuesDesignProps) {
  return (
    <div className="ds-page ds-fr-p5-page ds-p6-page" data-ds-page="aflw-venues">
      <FrP6Masthead kicker={<Link href="/aflw">AFLW</Link>} title="AFLW Venues">
        <p className="ds-fr-lede">
          {venues.length} grounds have hosted AFLW matches
          {describedTail(described)}
        </p>
      </FrP6Masthead>

      <FilterErrors errors={values.errors} />

      <FrP5Section id="venues" title="Venues" count={`${venues.length} matching`}>
        <FrP6Filters>
          <TableFilters action="/aflw/venues" anchor="venues" fields={fields} values={values} />
        </FrP6Filters>

        {venues.length === 0 ? (
          <FrP6Empty title="No venues match those filters">Try widening the name or the match count.</FrP6Empty>
        ) : (
          <FrP6Table
            id="venues"
            columns={COLUMNS}
            rows={venues}
            rowKey={(v) => v.slug}
            ariaLabel="Venues"
            caption="Venue names are the free-text strings the AFLW source publishes. They have not been reconciled with the AFL venue records, so a ground that hosts both competitions appears in each under its own name."
          />
        )}
      </FrP5Section>
    </div>
  );
}
