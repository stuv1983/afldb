// components | Footy Record coach profile presentation stub carrying the Classic heading
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import type { CoachDesignProps } from '@/components/site-design/pages/types';

/**
 * `/coaches/[slug]`: the Classic trail, the `Person` JSON-LD, then the Classic `h1`.
 * S1 stub (AFLDB-ISSUE-388 P3): S2 replaces the body with the FootyRecord design and keeps the `h1` text,
 * the JSON-LD blocks and their order.
 */
export function FootyRecordCoach({ coach, breadcrumbs, coachSchema }: CoachDesignProps) {
  return (
    <div className="ds-page" data-ds-page="coach">
      <Breadcrumbs items={breadcrumbs} />
      <JsonLd data={coachSchema} />
      <h1>{coach.displayName}</h1>
    </div>
  );
}
