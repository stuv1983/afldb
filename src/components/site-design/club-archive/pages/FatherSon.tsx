// components | club-archive FatherSon presentation stub awaiting its S2 body
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { FatherSonDesignProps } from '@/components/site-design/pages/types-p4';

/** `/records/father-son` in Club Archive (AFLDB-ISSUE-388 P4 S1a stub): Classic's trail and `h1` only. */
export function ClubArchiveFatherSon({ title, breadcrumbs }: FatherSonDesignProps) {
  return (
    <div className="ds-page" data-ds-page="records-father-son">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <h1>{title}</h1>
    </div>
  );
}
