// components | footy-record AflwHome presentation stub for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { AflwHomeDesignProps } from '@/components/site-design/pages/types-p6';

/** `/aflw` in Footy Record (AFLDB-ISSUE-388 P6, S1a stub): the frame and Classic's one `h1`. The sections are written at S2. */
export function FootyRecordAflwHome({ firstYear }: AflwHomeDesignProps) {
  return (
    <div className="ds-page" data-ds-page="aflw-home">
      <h1>Every player. Every game. Since {firstYear}.</h1>
    </div>
  );
}
