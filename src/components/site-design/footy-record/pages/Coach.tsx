// components | Footy Record coach presentation: a coaching record as a programme page
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { CoachBiggestWinLossTable, CoachOpponentRecordBody } from '@/components/CoachCareerRecord';
import { CoachOpponentSelector } from '@/components/CoachOpponentSelector';
import { JsonLd } from '@/components/JsonLd';
import type { CoachDesignProps } from '@/components/site-design/pages/types';
import { FormattedStatValue, StatValue } from '@/components/site-design/primitives/StatValue';
import { coachComparePath } from '@/lib/coach-comparison-url';
import { formatPercentage, formatSpan } from '@/lib/format';

import { FrFigures, FrFold } from './fr-p3-parts';
import { FR_GLYPH, FrClub } from './fr-parts';
import { FrCoachClubs, FrCoachVenues } from './CoachTables';

/**
 * `/coaches/[slug]` in Footy Record (AFLDB-ISSUE-388 P3). The page's already-parsed `?opponent=` state arrives as props:
 * the selector and the opponent-scoped record are Classic's own components, reused unchanged (their cells, and the dash
 * they print, are Classic's and are declared outside the not-recorded key). The figures, the club table and the venue
 * table are re-presented. A coach with no coaching games shows Classic's one sentence and no tables of invented zeros.
 */
export function FootyRecordCoach({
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
  const showCoachedClub = career.clubs.length > 1;
  return (
    <div className="ds-page ds-fr-coach" data-ds-page="coach">
      <Breadcrumbs items={breadcrumbs} />
      <JsonLd data={coachSchema} />

      <header className="ds-fr-masthead">
        <p className="ds-fr-kicker">
          {career.clubs.map((c, i) => (
            <span key={c.clubId}>
              {i > 0 && ' · '}
              <FrClub slug={c.clubSlug} fallback={c.clubName} />
            </span>
          ))}
          {career.clubs.length > 0 && ' · '}
          {formatSpan(career.clubs[0]?.firstSeason ?? null, career.clubs.at(-1)?.lastSeason ?? null)}
        </p>
        <h1>{coach.displayName}</h1>
        <p className="ds-fr-lede">{description}</p>
        <p className="ds-fr-links">
          <Link href={coachComparePath({ a: coach.id })}>Compare with another coach →</Link>
          {playingCareerPath && (
            <>
              {' · '}
              <Link href={playingCareerPath}>View playing career →</Link>
            </>
          )}
        </p>
      </header>

      <FrFigures
        table="coach-totals"
        row="career"
        ariaLabel="Coaching career totals"
        items={[
          { label: 'Games', col: 'games', node: <StatValue value={totals.games} glyph={FR_GLYPH} /> },
          { label: 'W–L–D', node: `${totals.wins}–${totals.losses}–${totals.draws}` },
          {
            label: 'Win %',
            col: 'winPct',
            node: <FormattedStatValue source={totals.winPct} format={formatPercentage} glyph={FR_GLYPH} />,
          },
          { label: 'Finals', col: 'finals', node: <StatValue value={totals.finals} glyph={FR_GLYPH} /> },
          { label: 'Grand Finals', col: 'grandFinals', node: <StatValue value={totals.grandFinals} glyph={FR_GLYPH} /> },
          { label: 'Premierships', col: 'premierships', node: <StatValue value={totals.premierships} glyph={FR_GLYPH} /> },
        ]}
      />

      <div className="ds-fr-section">
        <FrFold title="Coaching record">
          {totals.games === 0 ? (
            <p className="ds-fr-muted">No canonical coaching match is currently recorded for this coach.</p>
          ) : (
            <>
              {career.clubs.length > 0 && <FrCoachClubs clubs={career.clubs} />}
              <h3>Biggest win and loss</h3>
              <div className="ds-fr-embed">
                <CoachBiggestWinLossTable
                  biggestWin={career.biggestWin}
                  biggestLoss={career.biggestLoss}
                  showCoachedClub={showCoachedClub}
                />
              </div>
              <h3>Venue history</h3>
              {career.venues.length > 0 ? (
                <FrCoachVenues venues={career.venues} />
              ) : (
                <p className="ds-fr-muted">No canonical venue history on record.</p>
              )}
            </>
          )}
        </FrFold>
      </div>

      {totals.games > 0 && (
        <div className="ds-fr-section">
          <FrFold title="History against club">
            <div className="ds-fr-embed">
              <CoachOpponentSelector organizations={organizations} selected={opponent} basePath={path} />

              {selection.kind === 'invalid' && (
                <p className="ds-fr-muted">{selection.requested} is not a club on record.</p>
              )}
              {selection.kind === 'resolved' && (
                <CoachOpponentRecordBody record={selection.record} showCoachedClub={showCoachedClub} />
              )}
            </div>
          </FrFold>
        </div>
      )}
    </div>
  );
}
