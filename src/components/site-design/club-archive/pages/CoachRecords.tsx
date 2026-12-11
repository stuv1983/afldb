// components | club-archive CoachRecords presentation stub awaiting its S2 body
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { CoachRecordsDesignProps } from '@/components/site-design/pages/types-p4';

/** `/records/coaches` in Club Archive (AFLDB-ISSUE-388 P4 S1a stub): Classic's trail and `h1` only. */
export function ClubArchiveCoachRecords({ title, breadcrumbs }: CoachRecordsDesignProps) {
  return (
    <div className="ds-page" data-ds-page="records-coaches">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <h1>{title}</h1>
    </div>
  );
}
