// components | Footy Record season year presentation stub carrying the Classic heading
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { SeasonYearDesignProps } from '@/components/site-design/pages/types';

/**
 * `/seasons/[year]`: the Classic trail, then the Classic `h1`.
 * S1 stub (AFLDB-ISSUE-388 P3): S2 replaces the body with the FootyRecord design and keeps the `h1` text,
 * the JSON-LD blocks and their order.
 */
export function FootyRecordSeasonYear({ season, breadcrumbs }: SeasonYearDesignProps) {
  return (
    <div className="ds-page" data-ds-page="season-year">
      <Breadcrumbs items={breadcrumbs} />
      <h1>{season.year} {season.league} Season</h1>
    </div>
  );
}
