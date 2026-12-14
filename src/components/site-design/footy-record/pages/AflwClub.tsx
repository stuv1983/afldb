// components | footy-record AflwClub presentation stub for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { AflwClubDesignProps } from '@/components/site-design/pages/types-p6';

/**
 * `/aflw/clubs/[code]` in Footy Record (AFLDB-ISSUE-388 P6, S1a stub): Classic's trail (with its `BreadcrumbList`
 * JSON-LD, emitted by the same component) and one `h1`, in Classic's order. The record and tables are written at S2.
 */
export function FootyRecordAflwClub({ club, breadcrumbs }: AflwClubDesignProps) {
  return (
    <div className="ds-page" data-ds-page="aflw-club">
      <Breadcrumbs items={breadcrumbs} />
      <h1>{club.name}</h1>
    </div>
  );
}
