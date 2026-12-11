// components | club-archive Match presentation stub for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import type { MatchDesignProps } from '@/components/site-design/pages/types-p5';

/**
 * `/matches/[id]` in Club Archive (AFLDB-ISSUE-388 P5, S1a stub): Classic's trail, `SportsEvent` JSON-LD and one
 * `h1`, in Classic's order. Classic renders `Breadcrumbs` here, so the root carries no `data-ds-shell-trail`. The
 * scoreboard, periods and squads are written at S2.
 */
export function ClubArchiveMatch({ match, schema, breadcrumbs }: MatchDesignProps) {
  return (
    <div className="ds-page" data-ds-page="match">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <JsonLd data={schema} />
      <h1>{match.homeName} v {match.awayName}</h1>
    </div>
  );
}
