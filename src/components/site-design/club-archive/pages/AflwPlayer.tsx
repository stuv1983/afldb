// components | club-archive AflwPlayer presentation stub for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { AflwPlayerDesignProps } from '@/components/site-design/pages/types-p6';

/**
 * `/aflw/players/[slug]` in Club Archive (AFLDB-ISSUE-388 P6, S1a stub): Classic's trail (with its `BreadcrumbList`
 * JSON-LD, emitted by the same component) and one `h1`, in Classic's order. Classic renders `Breadcrumbs` here, so
 * the root carries no `data-ds-shell-trail`. The career record and match log are written at S2.
 */
export function ClubArchiveAflwPlayer({ player, breadcrumbs }: AflwPlayerDesignProps) {
  return (
    <div className="ds-page" data-ds-page="aflw-player">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <h1>{player.displayName}</h1>
    </div>
  );
}
