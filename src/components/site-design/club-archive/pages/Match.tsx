// components | club-archive Match presentation: the scoreboard plate, quarter table and two squads
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import { CaPageHead } from '@/components/site-design/club-archive/pages/p3-parts';
import { PeriodsSection, Scoreboard, SquadSection } from '@/components/site-design/club-archive/pages/p5-match-parts';
import type { MatchDesignProps } from '@/components/site-design/pages/types-p5';
import { formatDateLong, venuePath } from '@/lib/format';

/**
 * `/matches/[id]` in Club Archive (AFLDB-ISSUE-388 P5). Classic renders `Breadcrumbs` here, so the root carries no
 * `data-ds-shell-trail`. Order as Classic: the trail, the `SportsEvent` JSON-LD (one block), the head (round and season,
 * the `h1`, date, venue link and event), the scoreboard plate, Quarter by quarter, then one squad per club that has
 * players. Declared differences: the reader's own section order is not offered (P5-I-8), the squad tables are not
 * client-sortable (Classic's default order, disposals highest first, a missing figure last, on a copy), and the crowd
 * of a match with no recorded attendance keeps Classic's own mark with a hidden "not recorded" and a short note.
 */
export function ClubArchiveMatch({
  match,
  periods,
  players,
  round,
  sides,
  hasBrownlow,
  lastPeriod,
  periodNumbers,
  periodLabels,
  schema,
  breadcrumbs,
}: MatchDesignProps) {
  return (
    <div className="ds-page" data-ds-page="match">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <JsonLd data={schema} />

      <CaPageHead
        kicker={`${round} · ${match.season}`}
        title={`${match.homeName} v ${match.awayName}`}
        lede={(
          <>
            {formatDateLong(match.matchDate)} ·{' '}
            {match.venueSlug ? <Link href={venuePath(match.venueSlug)}>{match.venueName}</Link> : match.venueName}
            {match.matchEvent && <> · {match.matchEvent}</>}
          </>
        )}
      />

      <Scoreboard match={match} />

      <PeriodsSection
        sides={sides}
        periods={periods}
        periodNumbers={periodNumbers}
        periodLabels={periodLabels}
        lastPeriod={lastPeriod}
      />

      {sides.map((side) => (
        <SquadSection key={side.slug} side={side} players={players} hasBrownlow={hasBrownlow} />
      ))}
    </div>
  );
}
