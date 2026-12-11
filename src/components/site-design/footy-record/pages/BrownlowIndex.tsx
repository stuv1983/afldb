// components | footy-record BrownlowIndex presentation stub awaiting its S2 body
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { BrownlowIndexDesignProps } from '@/components/site-design/pages/types-p4';

/** `/brownlow` in Footy Record (AFLDB-ISSUE-388 P4 S1a stub): Classic's `h1` and intro only; the S2 body replaces it. */
export function FootyRecordBrownlowIndex({ intro }: BrownlowIndexDesignProps) {
  return (
    <div className="ds-page" data-ds-page="brownlow-index">
      <h1>Brownlow Medal</h1>
      {intro && <p>{intro}</p>}
    </div>
  );
}
