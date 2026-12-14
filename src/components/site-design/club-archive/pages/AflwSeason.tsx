// components | club-archive AflwSeason presentation stub for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { AflwSeasonDesignProps } from '@/components/site-design/pages/types-p6';

/**
 * `/aflw/seasons/[key]` in Club Archive (AFLDB-ISSUE-388 P6, S1a stub): Classic's trail (with its `BreadcrumbList`
 * JSON-LD, emitted by the same component) and one `h1`, in Classic's order. Classic renders `Breadcrumbs` here, so
 * the root carries no `data-ds-shell-trail`. The ladders and results are written at S2.
 */
export function ClubArchiveAflwSeason({ season, breadcrumbs }: AflwSeasonDesignProps) {
  return (
    <div className="ds-page" data-ds-page="aflw-season">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <h1>{season.displayLabel} AFLW season</h1>
    </div>
  );
}
