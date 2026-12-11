// components | club-archive BrownlowYear presentation stub awaiting its S2 body
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import type { BrownlowYearDesignProps } from '@/components/site-design/pages/types-p4';

/** `/brownlow/[year]` in Club Archive (AFLDB-ISSUE-388 P4 S1a stub): Classic's trail, `ItemList` and `h1` only. */
export function ClubArchiveBrownlowYear({ year, itemList, breadcrumbs }: BrownlowYearDesignProps) {
  return (
    <div className="ds-page" data-ds-page="brownlow-year">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <JsonLd data={itemList} />
      <h1>{year} Brownlow Medal</h1>
    </div>
  );
}
