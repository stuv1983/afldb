// components | Stats Desk coach presentation: career strip, club and venue records, opponent history
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { CoachBiggestWinLossTable, CoachOpponentRecordBody } from '@/components/CoachCareerRecord';
import { CoachOpponentSelector } from '@/components/CoachOpponentSelector';
import { JsonLd } from '@/components/JsonLd';
import type { CoachDesignProps } from '@/components/site-design/pages/types';
import { FormattedStatValue, StatValue } from '@/components/site-design/primitives/StatValue';
import { SdSection, SdStrip } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { SdCrumbs } from '@/components/site-design/stats-desk/pages/sd-parts';
import { CoachClubTable, CoachVenueTable } from '@/components/site-design/stats-desk/pages/sd-venue-coach-parts';
import { coachComparePath } from '@/lib/coach-comparison-url';
import { clubPath, formatPercentage, formatSpan } from '@/lib/format';

/**
 * `/coaches/[slug]` in Stats Desk (AFLDB-ISSUE-388 P3). The six career figures sit in a strip (games, wins-losses-draws,
 * win percentage, finals, Grand Finals, premierships; a null win percentage is `n/r`, never 0.0), then Classic's two
 * sections in Classic's order. The biggest win and loss table, the opponent selector and the opponent record are
 * Classic's own components under a `ds-` wrapper; a venue they print as a dash stays Classic's word. A coach with no
 * games gets Classic's sentence, never a table of zeros.
 */
export function StatsDeskCoach({
  coach,
  career,
  opponent,
  organizations,
  selection,
  path,
  playingCareerPath,
  description,
  coachSchema,
  breadcrumbs,
}: CoachDesignProps) {
  const { totals } = career;
  return (
    <div className="ds-page" data-ds-page="coach">
      <SdCrumbs items={breadcrumbs} />
      <JsonLd data={coachSchema} />

      <header className="ds-page-head">
        <div className="ds-page-title">
          <h1>{coach.displayName}</h1>
          <p className="ds-subline">
            {career.clubs.map((c, i) => (
              <span key={c.clubId}>
                {i > 0 && ' · '}
                <Link href={clubPath(c.clubSlug)}>{c.clubName}</Link>
              </span>
            ))}
            {career.clubs.length > 0 && ' · '}
            {formatSpan(career.clubs[0]?.firstSeason ?? null, career.clubs.at(-1)?.lastSeason ?? null)}
          </p>
        </div>
      </header>

      <p className="ds-lede">{description}</p>
      <p className="ds-links">
        <Link href={coachComparePath({ a: coach.id })}>Compare with another coach →</Link>
        {playingCareerPath && (
          <>
            {' · '}
            <Link href={playingCareerPath}>View playing career →</Link>
          </>
        )}
      </p>

      <SdStrip
        table="coach-totals"
        row="career"
        items={[
          { label: 'Games', col: 'games', content: <StatValue value={totals.games} glyph="nr" /> },
          { label: 'W–L–D', content: `${totals.wins}–${totals.losses}–${totals.draws}` },
          {
            label: 'Win %',
            col: 'winPct',
            content: <FormattedStatValue source={totals.winPct} format={formatPercentage} glyph="nr" />,
          },
          { label: 'Finals', col: 'finals', content: <StatValue value={totals.finals} glyph="nr" /> },
          { label: 'Grand Finals', col: 'grandFinals', content: <StatValue value={totals.grandFinals} glyph="nr" /> },
          { label: 'Premierships', col: 'premierships', content: <StatValue value={totals.premierships} glyph="nr" /> },
        ]}
      />

      <div className="ds-board">
        <SdSection title="Coaching record">
          {totals.games === 0 ? (
            <p className="ds-muted">No canonical coaching match is currently recorded for this coach.</p>
          ) : (
            <>
              {career.clubs.length > 0 && <CoachClubTable clubs={career.clubs} />}
              <h3>Biggest win and loss</h3>
              <div className="ds-reused">
                <CoachBiggestWinLossTable
                  biggestWin={career.biggestWin}
                  biggestLoss={career.biggestLoss}
                  showCoachedClub={career.clubs.length > 1}
                />
              </div>
              <h3>Venue history</h3>
              {career.venues.length === 0 ? (
                <p className="ds-muted">No canonical venue history on record.</p>
              ) : (
                <CoachVenueTable venues={career.venues} />
              )}
            </>
          )}
        </SdSection>

        {totals.games > 0 && (
          <SdSection title="History against club">
            <div className="ds-reused">
              <CoachOpponentSelector organizations={organizations} selected={opponent} basePath={path} />
              {selection.kind === 'invalid' && (
                <p className="ds-muted">{selection.requested} is not a club on record.</p>
              )}
              {selection.kind === 'resolved' && (
                <CoachOpponentRecordBody record={selection.record} showCoachedClub={career.clubs.length > 1} />
              )}
            </div>
          </SdSection>
        )}
      </div>
    </div>
  );
}
