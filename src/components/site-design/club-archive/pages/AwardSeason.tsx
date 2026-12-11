// components | club-archive AwardSeason presentation stub awaiting its S2 body
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { AwardSeasonDesignProps } from '@/components/site-design/pages/types-p4';

/** `/awards/[slug]/[season]` in Club Archive (AFLDB-ISSUE-388 P4 S1a stub): Classic's trail and `h1` only. */
export function ClubArchiveAwardSeason({ award, year, breadcrumbs }: AwardSeasonDesignProps) {
  return (
    <div className="ds-page" data-ds-page="award-season">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <h1>{year} {award.name}</h1>
    </div>
  );
}
