// components | Footy Record club hub presentation: the club's whole record as one programme page
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactNode } from 'react';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { ClubCrowdRecords } from '@/components/ClubCrowdRecords';
import { ClubLeadership } from '@/components/ClubLeadership';
import { JsonLd } from '@/components/JsonLd';
import type { ClubHubDesignProps } from '@/components/site-design/pages/types';
import { LineageStrip } from '@/components/site-design/primitives/LineageStrip';
import { FormattedStatValue, StatValue } from '@/components/site-design/primitives/StatValue';
import { getAllClubsCached } from '@/db/queries/clubs';
import { buildClubLineage } from '@/lib/club-lineage';
import { awardPath, clubPath, formatNumber, formatSpan } from '@/lib/format';

import { FootyRecordClubFixtures } from './ClubFixtures';
import { FrFold, FrFigures } from './fr-p3-parts';
import { FR_GLYPH } from './fr-parts';
import {
  FrBestAndFairestList,
  FrCaptainsList,
  FrClubNotices,
  FrHonoursList,
} from './ClubLists';
import {
  FrBrownlowMedallists,
  FrClubPlayers,
  FrClubRecords,
  FrCoachRecords,
  FrLeaders,
  FrPremiershipPlayers,
  FrPremierships,
  FrSeasonHistory,
} from './ClubTables';

const winRateText = (value: number | string): string => `${Number(value).toFixed(1)}%`;

/**
 * `/clubs/[slug]` in Footy Record (AFLDB-ISSUE-388 P3). Classic's three lineage and merger notices and the
 * "<club> whole club record" heading are kept in Classic's words, from the page's own `lineage` and `relations` rows;
 * `LineageStrip` is an addition over them, built from the same club list `ClubIdentity` reads. Every figure here is the
 * whole club's (totals, leaders, players, honours, coaches); only Season history is scoped to the era the page is for.
 * Section order is Classic's: Premierships, Club records, Record crowds, Games leaders, Goalkicking leaders, Players,
 * Premiership players, Best and fairest, Captains, Awards & honours, Coaches, Season history. Players is shut by
 * default (it can run to hundreds of rows) and is never truncated.
 */
export async function FootyRecordClubHub({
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
  const steps = buildClubLineage(await getAllClubsCached(), club.id);
  const eraSuffix = hasLineage ? ', across every era of the club' : '';
  const sections: { id: string; title: string; node: ReactNode }[] = [];

  if (premierships.length > 0) {
    sections.push({
      id: 'premierships',
      title: 'Premierships',
      node: (
        <FrFold id="fr-premierships" title="Premierships" count={`${formatNumber(premierships.length)} won`}>
          <p className="ds-fr-section-note">
            Every VFL/AFL premiership won by {clubRecordName}{eraSuffix}: one row per Grand Final won, newest
            first. The score is shown from {clubRecordName}&rsquo;s perspective.
          </p>
          <FrPremierships rows={premierships} caption={`${clubRecordName} premierships, from the Grand Final record`} />
        </FrFold>
      ),
    });
  }

  if (matchRecords.length > 0) {
    sections.push({
      id: 'club-records',
      title: 'Club records',
      node: (
        <FrFold id="fr-club-records" title="Club records">
          <p className="ds-fr-section-note">
            {clubRecordName}&rsquo;s headline match records{eraSuffix}. The score is shown from{' '}
            {clubRecordName}&rsquo;s perspective. Where a record is shared, the most recent match is shown.
          </p>
          <FrClubRecords rows={matchRecords} caption={`${clubRecordName} match records`} />
        </FrFold>
      ),
    });
  }

  if (crowdRecords.records.length > 0 || crowdRecords.top.length > 0) {
    sections.push({
      id: 'record-crowds',
      title: 'Record crowds',
      node: (
        <div className="ds-fr-embed" id="fr-record-crowds">
          <ClubCrowdRecords
            records={crowdRecords.records}
            top={crowdRecords.top}
            clubRecordName={clubRecordName}
            hasLineage={hasLineage}
          />
        </div>
      ),
    });
  }

  sections.push({
    id: 'games-leaders',
    title: 'Games leaders',
    node: (
      <FrFold id="fr-games-leaders" title="Games leaders">
        <FrLeaders
          id="games-leaders"
          order="games"
          rows={leaders}
          caption={`Most games for ${clubRecordName}${hasLineage ? ', counting every era of the club' : ''}`}
        />
      </FrFold>
    ),
  });

  sections.push({
    id: 'goalkicking-leaders',
    title: 'Goalkicking leaders',
    node: (
      <FrFold id="fr-goalkicking-leaders" title="Goalkicking leaders">
        <FrLeaders
          id="goalkicking-leaders"
          order="goals"
          rows={goalkickers}
          caption={`Most goals for ${clubRecordName}${hasLineage ? ', counting every era of the club' : ''}`}
        />
      </FrFold>
    ),
  });

  if (clubPlayers.length > 0) {
    sections.push({
      id: 'players',
      title: 'Players',
      node: (
        <FrFold id="fr-players" title="Players" count={`${formatNumber(clubPlayers.length)} players`} defaultOpen={false}>
          <p className="ds-fr-section-note">
            Every one of the {formatNumber(clubPlayers.length)} players to represent {clubRecordName}{eraSuffix}.
            Games and goals are for {clubRecordName} only.
          </p>
          <FrClubPlayers
            rows={clubPlayers}
            caption={`All ${formatNumber(clubPlayers.length)} ${clubRecordName} players`}
          />
        </FrFold>
      ),
    });
  }

  if (premiershipPlayers.length > 0) {
    const sides = new Set(premiershipPlayers.map((p) => p.season)).size;
    sections.push({
      id: 'premiership-players',
      title: 'Premiership players',
      node: (
        <FrFold id="fr-premiership-players" title="Premiership players">
          <p className="ds-fr-section-note">
            The players in each of {clubRecordName}&rsquo;s {formatNumber(sides)}{' '}
            premiership {sides === 1 ? 'side' : 'sides'}{eraSuffix}, grouped by season, newest first.
            Games, finals and goals are that premiership season&rsquo;s.
          </p>
          <FrPremiershipPlayers
            rows={premiershipPlayers}
            hasLineage={hasLineage}
            clubRecordName={clubRecordName}
            caption={`${clubRecordName} premiership players`}
          />
        </FrFold>
      ),
    });
  }

  if (bestAndFairest.length > 0) {
    sections.push({
      id: 'best-and-fairest',
      title: 'Best and fairest',
      node: (
        <FrFold id="fr-best-and-fairest" title="Best and fairest">
          <p className="ds-fr-section-note">
            {bestAndFairest[0].awardName}{eraSuffix}. The source record begins in 1980.{' '}
            <Link href={awardPath(bestAndFairest[0].awardSlug)}>Full history →</Link>
          </p>
          <FrBestAndFairestList rows={bestAndFairest} />
        </FrFold>
      ),
    });
  }

  if (captains.length > 0) {
    sections.push({
      id: 'captains',
      title: 'Captains',
      node: (
        <FrFold id="fr-captains" title="Captains">
          <p className="ds-fr-section-note">
            {formatNumber(new Set(captains.map((c) => c.season)).size)} recorded captaincy seasons{eraSuffix}.
          </p>
          <FrCaptainsList rows={captains} hasLineage={hasLineage} />
        </FrFold>
      ),
    });
  }

  if (brownlowMedallists.length > 0 || honours.length > 0) {
    sections.push({
      id: 'honours',
      title: 'Awards & honours',
      node: (
        <FrFold id="fr-honours" title="Awards & honours">
          <p className="ds-fr-section-note">
            Major individual honours won by a player while at {clubRecordName}{eraSuffix}. Each is attributed to the
            club the player represented that season, so an honour earned elsewhere is not listed.
          </p>
          {brownlowMedallists.length > 0 && (
            <FrBrownlowMedallists
              rows={brownlowMedallists}
              hasLineage={hasLineage}
              clubRecordName={clubRecordName}
              caption={`${clubRecordName} Brownlow Medallists`}
            />
          )}
          {honours.length > 0 && (
            <FrHonoursList
              rows={honours}
              hasLineage={hasLineage}
              clubRecordName={clubRecordName}
              caption={`${clubRecordName} national honours`}
            />
          )}
        </FrFold>
      ),
    });
  }

  if (coachRecords.length > 0) {
    sections.push({
      id: 'coaches',
      title: 'Coaches',
      node: (
        <FrFold id="fr-coaches" title="Coaches">
          <p className="ds-fr-section-note">
            Each coach&rsquo;s record for {clubRecordName}{eraSuffix}, counted from the per-match coaching record. A
            coach who was in charge for more than one separate period is shown once, with the periods combined. Win
            percentage counts a draw as half a win.
          </p>
          <FrCoachRecords rows={coachRecords} caption={`Every coach of ${clubRecordName}, with their record for the club`} />
        </FrFold>
      ),
    });
  }

  sections.push({
    id: 'season-history',
    title: 'Season history',
    node: (
      <FrFold id="fr-season-history" title="Season history" count={`${formatNumber(seasons.length)} seasons`}>
        {hasLineage && (
          <p className="ds-fr-section-note">
            {isContinuing ? (
              <>
                All {formatNumber(seasons.length)} seasons of the club, under every name it has played as.
              </>
            ) : (
              <>
                The {club.name} era only, {formatSpan(club.firstSeason, club.lastSeason, false)}.{' '}
                <Link href={clubPath(club.currentIdentitySlug)}>
                  All {formatNumber(totals.seasons)} seasons of the club →
                </Link>
              </>
            )}
          </p>
        )}
        <FrSeasonHistory
          rows={seasons}
          showPlayedAs={hasLineage && isContinuing}
          clubSlug={club.slug}
          caption={`${clubRecordName} season by season`}
        />
      </FrFold>
    ),
  });

  return (
    <div className="ds-page ds-fr-club" data-ds-page="club-hub">
      <Breadcrumbs items={breadcrumbs} />
      <JsonLd data={clubSchema} />

      <header className="ds-fr-masthead">
        <p className="ds-fr-kicker">
          {formatSpan(club.firstSeason, club.lastSeason, club.isCurrent)}
          {club.homeState ? ` · ${club.homeState}` : ''}
          {!club.isCurrent && ` · ${club.succession}`}
        </p>
        <h1>{club.name}</h1>
        <p className="ds-fr-links">
          <Link href={`/clubs/compare?club1=${club.currentIdentitySlug}`}>
            {club.slug === club.currentIdentitySlug
              ? 'Compare with another club →'
              : `Compare ${club.currentIdentityName} with another club →`}
          </Link>
        </p>
      </header>

      <LineageStrip steps={steps} />

      <FrClubNotices
        club={club}
        hasLineage={hasLineage}
        otherEras={otherEras}
        isContinuing={isContinuing}
        clubRecordName={clubRecordName}
        eraTotals={eraTotals}
        relations={relations}
      />

      {hasLineage && <h2 className="ds-fr-strip-heading">{clubRecordName} — whole club record</h2>}

      <FrFigures
        table="club-totals"
        row="totals"
        ariaLabel="Club totals"
        items={[
          { label: 'Seasons', col: 'seasons', node: <StatValue value={totals.seasons} glyph={FR_GLYPH} /> },
          { label: 'Matches', col: 'played', node: <StatValue value={totals.played} glyph={FR_GLYPH} /> },
          { label: 'Wins', col: 'wins', node: <StatValue value={totals.wins} glyph={FR_GLYPH} /> },
          {
            label: 'Win rate',
            col: 'winRate',
            node: <FormattedStatValue source={winRate} format={winRateText} glyph={FR_GLYPH} />,
          },
          { label: 'Premierships', col: 'premierships', node: <StatValue value={totals.premierships} glyph={FR_GLYPH} /> },
          { label: 'Wooden spoons', col: 'woodenSpoons', node: <StatValue value={totals.woodenSpoons} glyph={FR_GLYPH} /> },
        ]}
      />

      {currentLeadership && (
        <div className="ds-fr-embed">
          <ClubLeadership leadership={currentLeadership} />
        </div>
      )}

      {upcomingFixtures && <FootyRecordClubFixtures panel={upcomingFixtures} clubName={club.name} />}

      <nav className="ds-fr-jump" aria-label="On this page">
        <span className="ds-fr-jump-label">On this page</span>
        <ul>
          {sections.map((s) => (
            <li key={s.id}><a href={`#fr-${s.id}`}>{s.title}</a></li>
          ))}
        </ul>
      </nav>

      {sections.map((s) => (
        <div className="ds-fr-section" key={s.id}>{s.node}</div>
      ))}
    </div>
  );
}
