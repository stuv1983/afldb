// components | club-archive AflwVenues presentation: the register of AFLW grounds
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { FilterErrors } from '@/components/FilterErrors';
import { TableFilters } from '@/components/TableFilters';
import { P6Table } from '@/components/site-design/club-archive/pages/p6-parts';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, EmptyState } from '@/components/site-design/club-archive/pages/p3-parts';
import { statCol, textCol } from '@/components/site-design/club-archive/pages/p5-parts';
import type { AflwVenuesDesignProps } from '@/components/site-design/pages/types-p6';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import { formatSpanLabel } from '@/lib/format';

type VenueRow = AflwVenuesDesignProps['venues'][number];

const COLUMNS: DsColumn<VenueRow>[] = [
  textCol('venue', 'Venue', (v) => (
    <Link href={`/aflw/match-search?venue=${encodeURIComponent(v.slug)}`}>{v.name}</Link>
  ), { rowHeader: true }),
  textCol('seasons', 'Seasons', (v) => (
    <span className="ds-ca-nowrap">{formatSpanLabel(v.firstSeasonLabel, v.lastSeasonLabel)}</span>
  ), { align: 'end' }),
  statCol('matches', 'Matches', (v) => v.matches),
];

/**
 * `/aflw/venues` in Club Archive (AFLDB-ISSUE-388 P6). Classic's trail here is a hand-written `nav`, so the root carries
 * `data-ds-shell-trail`. One section (`#venues`). Each ground links to the AFLW match search for that ground; its row is
 * keyed by the venue's own slug (as the link carries it), and its season span is Classic's own text.
 */
export function ClubArchiveAflwVenues({ venues, fields, values, described }: AflwVenuesDesignProps) {
  return (
    <div className="ds-page" data-ds-page="aflw-venues" data-ds-shell-trail="">
      <CaPageHead
        kicker="AFLW · Register of grounds"
        title="AFLW Venues"
        lede={`${venues.length} grounds have hosted AFLW matches${described.length > 0 ? ` · ${described.join(' · ')}` : ''}`}
      />

      <FilterErrors errors={values.errors} />

      <CaSection id="venues" title="Venues" note={`${venues.length} matching`}>
        <div className="ds-ca-filters">
          <TableFilters action="/aflw/venues" anchor="venues" fields={fields} values={values} />
        </div>
        {venues.length === 0 ? (
          <EmptyState title="No venues match those filters">Try widening the name or the match count.</EmptyState>
        ) : (
          <P6Table
            id="venues"
            ariaLabel="AFLW venues"
            columns={COLUMNS}
            rows={venues}
            rowKey={(v) => v.slug}
            caption={
              'Venue names are the free-text strings the AFLW source publishes. They '
              + 'have not been reconciled with the AFL venue records, so a ground that '
              + 'hosts both competitions appears in each under its own name.'
            }
          />
        )}
      </CaSection>
    </div>
  );
}
