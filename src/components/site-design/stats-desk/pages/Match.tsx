// components | stats-desk Match presentation for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import type { MatchDesignProps } from '@/components/site-design/pages/types-p5';
import { PeriodsSection, Scoreboard, SquadSection } from '@/components/site-design/stats-desk/pages/sd-p5-match';
import { formatDateLong, venuePath } from '@/lib/format';

/**
 * `/matches/[id]` in Stats Desk (AFLDB-ISSUE-388 P5): Classic's trail, `SportsEvent` JSON-LD and one `h1`, in Classic's
 * order, then the scoreboard, the quarter by quarter table and one squad table per club that lists players, in Classic's
 * default section order (no reordering is offered). Squad rows are Classic's default order, on a copy.
 */
export function StatsDeskMatch({
  match, periods, players, round, sides, hasBrownlow, lastPeriod, periodNumbers, periodLabels, schema, breadcrumbs,
}: MatchDesignProps) {
  return (
    <div className="ds-page" data-ds-page="match">
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <JsonLd data={schema} />

      <header className="ds-page-head">
        <div className="ds-page-title">
          <p className="ds-p5-eyebrow">{round} · {match.season}</p>
          <h1>{match.homeName} v {match.awayName}</h1>
          <p className="ds-subline">
            {formatDateLong(match.matchDate)} ·{' '}
            {match.venueSlug ? <Link href={venuePath(match.venueSlug)}>{match.venueName}</Link> : match.venueName}
            {match.matchEvent && <> · {match.matchEvent}</>}
          </p>
        </div>
      </header>

      <Scoreboard match={match} />

      <div className="ds-board">
        <PeriodsSection
          periods={periods}
          sides={sides}
          lastPeriod={lastPeriod}
          periodNumbers={periodNumbers}
          periodLabels={periodLabels}
        />
        {sides.map((side) => (
          <SquadSection key={side.clubId} side={side} players={players} hasBrownlow={hasBrownlow} />
        ))}
      </div>
    </div>
  );
}
