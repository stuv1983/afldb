// components | stats-desk VenueMatches presentation stub for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { VenueMatchesDesignProps } from '@/components/site-design/pages/types-p5';

/** `/venues/[slug]/matches` in Stats Desk (AFLDB-ISSUE-388 P5, S1a stub): Classic's trail and one `h1`. The match history and pager are written at S2. */
export function StatsDeskVenueMatches({ venue, breadcrumbs }: VenueMatchesDesignProps) {
  return (
    <div className="ds-page" data-ds-page="venue-matches">
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <h1>{venue.canonicalName} — Match History</h1>
    </div>
  );
}
