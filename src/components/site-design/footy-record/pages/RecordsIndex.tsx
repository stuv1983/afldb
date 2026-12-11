// components | footy-record RecordsIndex presentation stub awaiting its S2 body
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { RecordsIndexDesignProps } from '@/components/site-design/pages/types-p4';

/** `/records` in Footy Record (AFLDB-ISSUE-388 P4 S1a stub): Classic's `h1` and intro only; the S2 body replaces it. */
export function FootyRecordRecordsIndex({ intro }: RecordsIndexDesignProps) {
  return (
    <div className="ds-page" data-ds-page="records-index">
      <h1>Records</h1>
      {intro && <p>{intro}</p>}
    </div>
  );
}
