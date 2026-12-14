// components | club-archive AflwHome presentation stub for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { AflwHomeDesignProps } from '@/components/site-design/pages/types-p6';

/**
 * `/aflw` in Club Archive (AFLDB-ISSUE-388 P6, S1a stub): the frame and Classic's one `h1`. Classic renders no
 * `Breadcrumbs` here, so the root carries `data-ds-shell-trail` (R7-388-11). The sections are written at S2.
 */
export function ClubArchiveAflwHome({ firstYear }: AflwHomeDesignProps) {
  return (
    <div className="ds-page" data-ds-page="aflw-home" data-ds-shell-trail="">
      <h1>Every player. Every game. Since {firstYear}.</h1>
    </div>
  );
}
