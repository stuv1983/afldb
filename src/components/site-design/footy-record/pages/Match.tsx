// components | footy-record Match presentation stub for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import type { MatchDesignProps } from '@/components/site-design/pages/types-p5';

/**
 * `/matches/[id]` in Footy Record (AFLDB-ISSUE-388 P5, S1a stub): Classic's trail, `SportsEvent` JSON-LD and one
 * `h1`, in Classic's order. The scoreboard, periods and squads are written at S2.
 */
export function FootyRecordMatch({ match, schema, breadcrumbs }: MatchDesignProps) {
  return (
    <div className="ds-page" data-ds-page="match">
      <Breadcrumbs items={breadcrumbs} />
      <JsonLd data={schema} />
      <h1>{match.homeName} v {match.awayName}</h1>
    </div>
  );
}
