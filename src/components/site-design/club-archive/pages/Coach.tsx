// components | Club Archive coach profile presentation: a coaching record filed club by club
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { CoachBiggestWinLossTable, CoachOpponentRecordBody } from '@/components/CoachCareerRecord';
import { CoachOpponentSelector } from '@/components/CoachOpponentSelector';
import { JsonLd } from '@/components/JsonLd';
import { CoachClubsTable, CoachVenuesTable } from '@/components/site-design/club-archive/pages/coach-tables';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { ClubLink } from '@/components/site-design/club-archive/pages/club-link';
import { CaPageHead, Figure } from '@/components/site-design/club-archive/pages/p3-parts';
import { NotRecordedKey } from '@/components/site-design/primitives/NotRecordedKey';
import { FormattedStatValue, StatValue } from '@/components/site-design/primitives/StatValue';
import type { CoachDesignProps } from '@/components/site-design/pages/types';
import { coachComparePath } from '@/lib/coach-comparison-url';
import { formatPercentage, formatSpan } from '@/lib/format';

/**
 * `/coaches/[slug]` in the Club Archive design (AFLDB-ISSUE-388 P3): the Classic trail, `Person` JSON-LD and `h1`,
 * the clubs coached and the span, Classic's description sentence (the `description` prop, as the page computed
 * it), the compare and playing-career links, a figures strip, then "Coaching record" and (with at least one game)
 * "History against club", in Classic's order.
 *
 * The club-by-club and venue tables are re-presented (`StatValue` / `FormattedStatValue` cells, a nullable win
 * percentage tested on its source). The biggest win and loss table, the opponent selector and the opponent record
 * are Classic's own components, reused unchanged (plan 10.1); their cells are outside the glyph key and a missing
 * venue there keeps Classic's dash. A zero-game coach shows Classic's sentence and no tables.
 * Dropped (declared): the collapsible headers and the table-expand frames.
 */
export function ClubArchiveCoach({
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
  const span = formatSpan(career.clubs[0]?.firstSeason ?? null, career.clubs.at(-1)?.lastSeason ?? null);

  return (
    <div className="ds-page" data-ds-page="coach">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <JsonLd data={coachSchema} />

      <CaPageHead kicker={`Person · Coach · ${span}`} title={coach.displayName}>
        <p className="ds-ca-clubline">
          {career.clubs.map((c, i) => (
            <span key={c.clubId}>
              {i > 0 && ' · '}
              <ClubLink slug={c.clubSlug} name={c.clubName} />
            </span>
          ))}
          {career.clubs.length > 0 && ' · '}
          {span}
        </p>
        <p className="ds-ca-lede">{description}</p>
        <p className="ds-ca-links">
          <Link href={coachComparePath({ a: coach.id })}>Compare with another coach →</Link>
          {playingCareerPath && (
            <>
              {' · '}
              <Link href={playingCareerPath}>View playing career →</Link>
            </>
          )}
        </p>
      </CaPageHead>

      <div data-ds-table="coach-totals">
        <dl data-ds-row="career" className="ds-ca-figures" aria-label="Career coaching totals">
          <Figure label="Games" col="games"><StatValue value={totals.games} glyph="not-rec" /></Figure>
          <Figure label="W–L–D" wide>{totals.wins}–{totals.losses}–{totals.draws}</Figure>
          <Figure label="Win %" col="winPct">
            <FormattedStatValue source={totals.winPct} format={formatPercentage} glyph="not-rec" />
          </Figure>
          <Figure label="Finals" col="finals"><StatValue value={totals.finals} glyph="not-rec" /></Figure>
          <Figure label="Grand Finals" col="grandFinals"><StatValue value={totals.grandFinals} glyph="not-rec" /></Figure>
          <Figure label="Premierships" col="premierships"><StatValue value={totals.premierships} glyph="not-rec" /></Figure>
        </dl>
        <NotRecordedKey glyph="not-rec" />
      </div>

      <CaSection id="ca-coaching-record" title="Coaching record">
        {totals.games === 0 ? (
          <p className="ds-ca-muted">No canonical coaching match is currently recorded for this coach.</p>
        ) : (
          <>
            <CoachClubsTable clubs={career.clubs} />
            <h3 className="ds-ca-subhead">Biggest win and loss</h3>
            <div className="ds-ca-classic-table">
              <CoachBiggestWinLossTable
                biggestWin={career.biggestWin}
                biggestLoss={career.biggestLoss}
                showCoachedClub={career.clubs.length > 1}
              />
            </div>
            <h3 className="ds-ca-subhead">Venue history</h3>
            <CoachVenuesTable venues={career.venues} />
          </>
        )}
      </CaSection>

      {totals.games > 0 && (
        <CaSection id="ca-opponent-history" title="History against club">
          <CoachOpponentSelector organizations={organizations} selected={opponent} basePath={path} />

          {selection.kind === 'invalid' && (
            <p className="ds-ca-muted">{selection.requested} is not a club on record.</p>
          )}
          {selection.kind === 'resolved' && (
            <div className="ds-ca-classic-table">
              <CoachOpponentRecordBody record={selection.record} showCoachedClub={career.clubs.length > 1} />
            </div>
          )}
        </CaSection>
      )}
    </div>
  );
}
