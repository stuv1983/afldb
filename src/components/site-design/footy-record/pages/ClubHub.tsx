// components | Footy Record club hub presentation stub carrying the Classic heading
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import type { ClubHubDesignProps } from '@/components/site-design/pages/types';

/**
 * `/clubs/[slug]`: the Classic trail, the `SportsTeam` JSON-LD, then the Classic `h1`.
 * S1 stub (AFLDB-ISSUE-388 P3): S2 replaces the body with the FootyRecord design and keeps the `h1` text,
 * the JSON-LD blocks and their order.
 */
export function FootyRecordClubHub({ club, breadcrumbs, clubSchema }: ClubHubDesignProps) {
  return (
    <div className="ds-page" data-ds-page="club-hub">
      <Breadcrumbs items={breadcrumbs} />
      <JsonLd data={clubSchema} />
      <h1>{club.name}</h1>
    </div>
  );
}
