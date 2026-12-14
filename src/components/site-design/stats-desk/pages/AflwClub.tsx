// components | stats-desk AflwClub presentation stub for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { AflwClubDesignProps } from '@/components/site-design/pages/types-p6';

/**
 * `/aflw/clubs/[code]` in Stats Desk (AFLDB-ISSUE-388 P6, S1a stub): Classic's trail (with its `BreadcrumbList`
 * JSON-LD, emitted by the same component) and one `h1`, in Classic's order. The record and tables are written at S2.
 */
export function StatsDeskAflwClub({ club, breadcrumbs }: AflwClubDesignProps) {
  return (
    <div className="ds-page" data-ds-page="aflw-club">
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <h1>{club.name}</h1>
    </div>
  );
}
