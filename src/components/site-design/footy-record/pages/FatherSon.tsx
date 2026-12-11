// components | footy-record FatherSon presentation stub awaiting its S2 body
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { FatherSonDesignProps } from '@/components/site-design/pages/types-p4';

/** `/records/father-son` in Footy Record (AFLDB-ISSUE-388 P4 S1a stub): Classic's trail and `h1` only. */
export function FootyRecordFatherSon({ title, breadcrumbs }: FatherSonDesignProps) {
  return (
    <div className="ds-page" data-ds-page="records-father-son">
      <Breadcrumbs items={breadcrumbs} />
      <h1>{title}</h1>
    </div>
  );
}
