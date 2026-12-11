// components | club-archive Award presentation stub awaiting its S2 body
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { AwardDesignProps } from '@/components/site-design/pages/types-p4';

/** `/awards/[slug]` in Club Archive (AFLDB-ISSUE-388 P4 S1a stub): Classic's trail and `h1` only. */
export function ClubArchiveAward({ award, breadcrumbs }: AwardDesignProps) {
  return (
    <div className="ds-page" data-ds-page="award">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <h1>{award.name}</h1>
    </div>
  );
}
