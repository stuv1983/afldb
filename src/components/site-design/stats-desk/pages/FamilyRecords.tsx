// components | stats-desk FamilyRecords presentation stub awaiting its S2 body
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { FamilyRecordsDesignProps } from '@/components/site-design/pages/types-p4';

/** `/records/family` in Stats Desk (AFLDB-ISSUE-388 P4 S1a stub): Classic's trail and `h1` only. */
export function StatsDeskFamilyRecords({ title, breadcrumbs }: FamilyRecordsDesignProps) {
  return (
    <div className="ds-page" data-ds-page="records-family">
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <h1>{title}</h1>
    </div>
  );
}
