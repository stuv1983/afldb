// components | Club Archive venue profile presentation stub carrying the Classic heading
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { VenueDesignProps } from '@/components/site-design/pages/types';

/**
 * `/venues/[slug]`: the Classic trail, then the Classic `h1`.
 * S1 stub (AFLDB-ISSUE-388 P3): S2 replaces the body with the ClubArchive design and keeps the `h1` text,
 * the JSON-LD blocks and their order.
 */
export function ClubArchiveVenue({ venue, breadcrumbs }: VenueDesignProps) {
  return (
    <div className="ds-page" data-ds-page="venue">
      <Breadcrumbs items={breadcrumbs} />
      <h1>{venue.canonicalName}</h1>
    </div>
  );
}
