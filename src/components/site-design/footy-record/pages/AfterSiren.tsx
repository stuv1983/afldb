// components | footy-record AfterSiren presentation stub awaiting its S2 body
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { AfterSirenDesignProps } from '@/components/site-design/pages/types-p4';

/** `/records/after-the-siren` in Footy Record (AFLDB-ISSUE-388 P4 S1a stub): Classic's trail and `h1` only. */
export function FootyRecordAfterSiren({ title, breadcrumbs }: AfterSirenDesignProps) {
  return (
    <div className="ds-page" data-ds-page="records-after-siren">
      <Breadcrumbs items={breadcrumbs} />
      <h1>{title}</h1>
    </div>
  );
}
