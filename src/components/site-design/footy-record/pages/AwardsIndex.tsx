// components | footy-record AwardsIndex presentation stub awaiting its S2 body
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { AwardsIndexDesignProps } from '@/components/site-design/pages/types-p4';
import { formatNumber } from '@/lib/format';

/** `/awards` in Footy Record (AFLDB-ISSUE-388 P4 S1a stub): Classic's `h1` and count line only. */
export function FootyRecordAwardsIndex({ awards, totalWinners }: AwardsIndexDesignProps) {
  return (
    <div className="ds-page" data-ds-page="awards-index">
      <h1>Awards and Honours</h1>
      <p>{awards.length} awards and {formatNumber(totalWinners)} recorded honours.</p>
    </div>
  );
}
