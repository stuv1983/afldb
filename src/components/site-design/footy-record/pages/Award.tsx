// components | footy-record Award presentation stub awaiting its S2 body
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { AwardDesignProps } from '@/components/site-design/pages/types-p4';

/** `/awards/[slug]` in Footy Record (AFLDB-ISSUE-388 P4 S1a stub): Classic's trail and `h1` only. */
export function FootyRecordAward({ award, breadcrumbs }: AwardDesignProps) {
  return (
    <div className="ds-page" data-ds-page="award">
      <Breadcrumbs items={breadcrumbs} />
      <h1>{award.name}</h1>
    </div>
  );
}
