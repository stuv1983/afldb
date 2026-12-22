// components | Stats Desk club hub presentation: whole-club strip, lineage, sections, season history
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { ClubCrowdRecords } from '@/components/ClubCrowdRecords';
import { ClubLeadership } from '@/components/ClubLeadership';
import { JsonLd } from '@/components/JsonLd';
import type { ClubHubDesignProps } from '@/components/site-design/pages/types';
import { LineageStrip } from '@/components/site-design/primitives/LineageStrip';
import { FormattedStatValue, StatValue } from '@/components/site-design/primitives/StatValue';
import {
  ClubBestAndFairest,
  ClubCaptains,
  ClubCoaches,
  ClubHonours,
  ClubLeaders,
  ClubPlayers,
  ClubPremiershipPlayers,
  ClubPremierships,
  ClubRecords,
  type ClubContext,
} from '@/components/site-design/stats-desk/pages/sd-club-parts';
import { StatsDeskClubFixtures } from '@/components/site-design/stats-desk/pages/ClubFixtures';
import { SdStrip } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { SdCrumbs } from '@/components/site-design/stats-desk/pages/sd-parts';
import { SeasonHistory } from '@/components/site-design/stats-desk/pages/sd-club-history';
import { getAllClubsCached } from '@/db/queries/clubs';
import { buildClubLineage } from '@/lib/club-lineage';
import { clubPath, formatNumber, formatSpan } from '@/lib/format';

const winRateText = (value: number | string): string => `${Number(value).toFixed(1)}%`;

/**
 * `/clubs/[slug]` in Stats Desk (AFLDB-ISSUE-388 P3). Classic's section order is kept. The lineage-wide record
 * (totals, leaders, players, honours, coaches, club records, crowds) is one record under the whole-club heading:
 * nothing is filed under an era. The season history is the only era-scoped table, and on a continuing identity it
 * names the identity each season was played as. `LineageStrip` is an addition above the notices; the three Classic
 * notices and the "whole club record" heading keep Classic's words, and the strip and the notices both read the page's
 * own `lineage` and `relations` rows. Win rate is `n/r` for a club with no matches, never 0.
 */
export async function StatsDeskClubHub({
  club,
  isContinuing,
  winRate,
  otherEras,
  hasLineage,
  clubRecordName,
  totals,
  eraTotals,
  seasons,
  leaders,
  goalkickers,
  relations,
  bestAndFairest,
  captains,
  coachRecords,
  premierships,
  matchRecords,
  crowdRecords,
  clubPlayers,
  premiershipPlayers,
  brownlowMedallists,
  honours,
  currentLeadership,
  upcomingFixtures,
  clubSchema,
  breadcrumbs,
}: ClubHubDesignProps) {
  const clubs = await getAllClubsCached();
  const steps = buildClubLineage(clubs, club.id);
  const ctx: ClubContext = { clubRecordName, hasLineage };

  return (
    <div className="ds-page" data-ds-page="club-hub">
      <SdCrumbs items={breadcrumbs} />
      <JsonLd data={clubSchema} />

      <header className="ds-page-head">
        <div className="ds-page-title">
          <h1>{club.name}</h1>
          <p className="ds-subline">
            {formatSpan(club.firstSeason, club.lastSeason, club.isCurrent)}
            {club.homeState ? ` · ${club.homeState}` : ''}
            {!club.isCurrent && ` · ${club.succession}`}
          </p>
          <p className="ds-links">
            <Link href={`/clubs/compare?club1=${club.currentIdentitySlug}`}>
              {club.slug === club.currentIdentitySlug
                ? 'Compare with another club →'
                : `Compare ${club.currentIdentityName} with another club →`}
            </Link>
          </p>
        </div>
      </header>

      <LineageStrip steps={steps} />

      {club.notes && <p className="ds-notice">{club.notes}</p>}

      {hasLineage && (
        <p className="ds-notice">
          {club.name} is one era of a club that has also played as{' '}
          {otherEras.map((l, i, arr) => (
            <span key={l.id}>
              <Link href={clubPath(l.slug)}>{l.name}</Link>
              {' '}({formatSpan(l.firstSeason, l.lastSeason, false)})
              {i < arr.length - 1 ? ', ' : ''}
            </span>
          ))}
          . A rename carries the club’s record forward, so the totals below are
          the whole {clubRecordName} record
          {isContinuing ? '' : (
            <>
              {' '}— of which the {club.name} era was{' '}
              {formatNumber(eraTotals.seasons)} seasons,{' '}
              {formatNumber(eraTotals.played)} matches and{' '}
              {formatNumber(eraTotals.premierships)}{' '}
              {eraTotals.premierships === 1 ? 'premiership' : 'premierships'}
            </>
          )}.
        </p>
      )}

      {relations.map((r) => (
        <p className="ds-notice" key={`${r.relation}-${r.direction}-${r.slug ?? 'none'}`}>
          {r.relation === 'folded' ? (
            <>
              {club.name} left the competition after {(r.effectiveSeason ?? 1) - 1}.
            </>
          ) : r.direction === 'from' ? (
            <>
              {club.name} combined with another club to form{' '}
              <Link href={clubPath(r.slug!)}>{r.name}</Link> in {r.effectiveSeason}.
              The two clubs&rsquo; records are kept separate: nothing on this page is
              counted towards {r.name}.
            </>
          ) : (
            <>
              <Link href={clubPath(r.slug!)}>{r.name}</Link> combined into {club.name}{' '}
              in {r.effectiveSeason}. Its earlier seasons are recorded against{' '}
              {r.name}, not here.
            </>
          )}
        </p>
      ))}

      {hasLineage && <h2 className="ds-strip-heading">{clubRecordName} — whole club record</h2>}

      <SdStrip
        table="club-totals"
        row="totals"
        items={[
          { label: 'Seasons', col: 'seasons', content: <StatValue value={totals.seasons} glyph="nr" /> },
          { label: 'Matches', col: 'played', content: <StatValue value={totals.played} glyph="nr" /> },
          { label: 'Wins', col: 'wins', content: <StatValue value={totals.wins} glyph="nr" /> },
          {
            label: 'Win rate',
            col: 'winRate',
            content: <FormattedStatValue source={winRate} format={winRateText} glyph="nr" />,
          },
          { label: 'Premierships', col: 'premierships', content: <StatValue value={totals.premierships} glyph="nr" /> },
          { label: 'Wooden spoons', col: 'woodenSpoons', content: <StatValue value={totals.woodenSpoons} glyph="nr" /> },
        ]}
      />

      {currentLeadership && (
        <div className="ds-reused">
          <ClubLeadership leadership={currentLeadership} />
        </div>
      )}

      {upcomingFixtures && (
        <div className="ds-board">
          <StatsDeskClubFixtures panel={upcomingFixtures} clubName={club.name} />
        </div>
      )}

      <div className="ds-board">
        {premierships.length > 0 && <ClubPremierships rows={premierships} ctx={ctx} />}
        {matchRecords.length > 0 && <ClubRecords rows={matchRecords} ctx={ctx} />}
        {(crowdRecords.records.length > 0 || crowdRecords.top.length > 0) && (
          <div className="ds-reused">
            <ClubCrowdRecords
              records={crowdRecords.records}
              top={crowdRecords.top}
              clubRecordName={clubRecordName}
              hasLineage={hasLineage}
            />
          </div>
        )}
        <ClubLeaders kind="games" rows={leaders} ctx={ctx} />
        <ClubLeaders kind="goals" rows={goalkickers} ctx={ctx} />
        {clubPlayers.length > 0 && <ClubPlayers rows={clubPlayers} ctx={ctx} />}
        {premiershipPlayers.length > 0 && <ClubPremiershipPlayers rows={premiershipPlayers} ctx={ctx} />}
        {bestAndFairest.length > 0 && <ClubBestAndFairest rows={bestAndFairest} ctx={ctx} />}
        {captains.length > 0 && <ClubCaptains rows={captains} ctx={ctx} />}
        {(brownlowMedallists.length > 0 || honours.length > 0) && (
          <ClubHonours brownlow={brownlowMedallists} honours={honours} ctx={ctx} />
        )}
        {coachRecords.length > 0 && <ClubCoaches rows={coachRecords} ctx={ctx} />}
        <SeasonHistory
          club={club}
          seasons={seasons}
          totals={totals}
          isContinuing={isContinuing}
          hasLineage={hasLineage}
        />
      </div>
    </div>
  );
}
