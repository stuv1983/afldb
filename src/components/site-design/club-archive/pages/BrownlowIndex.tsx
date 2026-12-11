// components | club-archive BrownlowIndex presentation stub awaiting its S2 body
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { BrownlowIndexDesignProps } from '@/components/site-design/pages/types-p4';

/**
 * `/brownlow` in Club Archive (AFLDB-ISSUE-388 P4 S1a stub): Classic's `h1` and intro only. Classic emits no trail
 * here, so the frame keeps the shell trail (`data-ds-shell-trail`).
 */
export function ClubArchiveBrownlowIndex({ intro }: BrownlowIndexDesignProps) {
  return (
    <div className="ds-page" data-ds-page="brownlow-index" data-ds-shell-trail="">
      <h1>Brownlow Medal</h1>
      {intro && <p>{intro}</p>}
    </div>
  );
}
