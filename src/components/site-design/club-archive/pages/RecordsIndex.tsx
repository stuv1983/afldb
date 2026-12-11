// components | club-archive RecordsIndex presentation stub awaiting its S2 body
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { RecordsIndexDesignProps } from '@/components/site-design/pages/types-p4';

/**
 * `/records` in Club Archive (AFLDB-ISSUE-388 P4 S1a stub): Classic's `h1` and intro only; the S2 body replaces it.
 * Classic emits no trail here, so the frame keeps the shell trail (`data-ds-shell-trail`).
 */
export function ClubArchiveRecordsIndex({ intro }: RecordsIndexDesignProps) {
  return (
    <div className="ds-page" data-ds-page="records-index" data-ds-shell-trail="">
      <h1>Records</h1>
      {intro && <p>{intro}</p>}
    </div>
  );
}
