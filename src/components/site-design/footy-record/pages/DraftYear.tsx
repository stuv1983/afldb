// components | Footy Record draft year presentation stub
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { DraftYearDesignProps } from '@/components/site-design/pages/types';

/** STUB (P2 S1): the Classic `h1` and trail only; the S2 worker for this design replaces the body. */
export function FootyRecordDraftYear({ year, breadcrumbs }: DraftYearDesignProps) {
  return (
    <div className="ds-page" data-ds-page="draft-year">
      <Breadcrumbs items={breadcrumbs} />
      <h1>{`${year} AFL Draft & Trade Period`}</h1>
    </div>
  );
}
