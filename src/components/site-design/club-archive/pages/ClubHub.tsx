// components | Club Archive club hub presentation: a club entered through its eras, then its whole record
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { ClubCrowdRecords } from '@/components/ClubCrowdRecords';
import { ClubLeadership } from '@/components/ClubLeadership';
import { JsonLd } from '@/components/JsonLd';
import { ClubArchiveClubFixtures } from '@/components/site-design/club-archive/pages/ClubFixtures';
import { buildEras, EraBlock } from '@/components/site-design/club-archive/pages/club-eras';
import {
  BestAndFairestList,
  CaptainsList,
  ClubRecordsTable,
  CoachRecordsTable,
  HonoursList,
  LeadersTable,
  MedallistsTable,
  PlayersTable,
  PremiershipPlayersTable,
  PremiershipsTable,
} from '@/components/site-design/club-archive/pages/club-hub-tables';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, Figure, Notice } from '@/components/site-design/club-archive/pages/p3-parts';
import { LineageStrip } from '@/components/site-design/primitives/LineageStrip';
import { NotRecordedKey } from '@/components/site-design/primitives/NotRecordedKey';
import { FormattedStatValue, StatValue } from '@/components/site-design/primitives/StatValue';
import type { ClubHubDesignProps } from '@/components/site-design/pages/types';
import { getAllClubsCached } from '@/db/queries/clubs';
import { buildClubLineage } from '@/lib/club-lineage';
import { awardPath, clubPath, formatNumber, formatSpan } from '@/lib/format';

/**
 * `/clubs/[slug]` in the Club Archive design (AFLDB-ISSUE-388 P3): the club (era) hub. A club is entered through
 * its eras. The page says what its own rows say: the three Classic notices (the era sentence, each merger or
 * folded sentence, the club note) in Classic's words, a `LineageStrip` built from the clubs table by stable id,
 * then ONE "Season history" section holding one block per era.
 *
 * Eras (P3-I-6, plan 10.2): a block per identity, holding exactly the season rows whose own `identitySlug` is that
 * identity, never a year range (Kangaroos 1999-2007 is not filed under North Melbourne). An era with no loaded rows
 * shows its name, years and a link, and no figure. Only seasons sit in an era block.
 *
 * Every lineage-wide figure (totals, premierships, records, crowds, leaders, goalkickers, players, premiership
 * players, honours, coaches, best and fairest, captains) stays in ONE block headed `clubRecordName` ("<club> whole
 * club record" in Classic's words when the club has more than one name). Section order: the eras first, then the
 * whole club record in Classic's order (a DECLARED difference: Classic opens with the totals and ends with Season
 * history; here the eras lead and "the totals below" of the Classic notice are below).
 *
 * Reused (plan 10.1): `ClubCrowdRecords` (every crowd is recorded by construction) and `ClubLeadership`.
 * Dropped (declared): the reader's section order and the client sort headers; the "Played as" column (the era block
 * names the identity); the collapsible headers.
 */
export async function ClubArchiveClubHub({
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
  lineage,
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
  const allClubs = await getAllClubsCached();
  const steps = buildClubLineage(allClubs, club.id);
  const eras = buildEras(lineage, seasons);
  const wide = hasLineage ? ', across every era of the club' : '';
  const showCrowds = crowdRecords.records.length > 0 || crowdRecords.top.length > 0;

  return (
    <div className="ds-page" data-ds-page="club-hub">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <JsonLd data={clubSchema} />

      <CaPageHead
        kicker={`Club · ${club.isCurrent ? 'Current identity' : 'Former identity'} · ${formatSpan(club.firstSeason, club.lastSeason, club.isCurrent)}`}
        title={club.name}
      >
        <p className="ds-ca-clubline">
          {formatSpan(club.firstSeason, club.lastSeason, club.isCurrent)}
          {club.homeState ? ` · ${club.homeState}` : ''}
          {!club.isCurrent && ` · ${club.succession}`}
        </p>
        <p className="ds-ca-links">
          <Link href={`/clubs/compare?club1=${club.currentIdentitySlug}`}>
            {club.slug === club.currentIdentitySlug
              ? 'Compare with another club →'
              : `Compare ${club.currentIdentityName} with another club →`}
          </Link>
        </p>
      </CaPageHead>

      {club.notes && <Notice>{club.notes}</Notice>}

      {hasLineage && (
        <Notice>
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
        </Notice>
      )}

      {relations.map((r) => (
        <Notice key={`${r.relation}-${r.direction}-${r.slug ?? 'none'}`}>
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
        </Notice>
      ))}

      <LineageStrip steps={steps} />

      <CaSection id="ca-season-history" title="Season history">
        {hasLineage && (
          <p className="ds-ca-lede-small">
            {isContinuing ? (
              <>
                All {formatNumber(seasons.length)} seasons of the club, under every
                name it has played as.
              </>
            ) : (
              <>
                The {club.name} era only, {formatSpan(club.firstSeason, club.lastSeason, false)}.
                {' '}
                <Link href={clubPath(club.currentIdentitySlug)}>
                  All {formatNumber(totals.seasons)} seasons of the club →
                </Link>
              </>
            )}
          </p>
        )}
        <div className="ds-ca-eras">
          {eras.map((era) => <EraBlock key={era.slug} era={era} />)}
        </div>
      </CaSection>

      <div className="ds-ca-whole" data-ds-whole-club="">
        {hasLineage ? (
          <h2 className="ds-ca-whole-heading">{clubRecordName} — whole club record</h2>
        ) : (
          <p className="ds-ca-kicker">{clubRecordName} · club record</p>
        )}

        <div data-ds-table="club-totals">
          <dl data-ds-row="totals" className="ds-ca-figures" aria-label={`${clubRecordName} club totals`}>
            <Figure label="Seasons" col="seasons"><StatValue value={totals.seasons} glyph="not-rec" /></Figure>
            <Figure label="Matches" col="played"><StatValue value={totals.played} glyph="not-rec" /></Figure>
            <Figure label="Wins" col="wins"><StatValue value={totals.wins} glyph="not-rec" /></Figure>
            <Figure label="Win rate" col="winRate">
              <FormattedStatValue source={winRate} format={(v) => `${Number(v).toFixed(1)}%`} glyph="not-rec" />
            </Figure>
            <Figure label="Premierships" col="premierships"><StatValue value={totals.premierships} glyph="not-rec" /></Figure>
            <Figure label="Wooden spoons" col="woodenSpoons"><StatValue value={totals.woodenSpoons} glyph="not-rec" /></Figure>
          </dl>
          <NotRecordedKey glyph="not-rec" />
        </div>

        {currentLeadership && (
          <div className="ds-ca-classic">
            <ClubLeadership leadership={currentLeadership} />
          </div>
        )}

        {upcomingFixtures && <ClubArchiveClubFixtures panel={upcomingFixtures} clubName={club.name} />}

        {premierships.length > 0 && (
          <CaSection id="ca-premierships" title="Premierships">
            <p className="ds-ca-lede-small">
              Every VFL/AFL premiership won by {clubRecordName}{wide}, one row per Grand Final won, newest first.
              The score is shown from {clubRecordName}’s side.
            </p>
            <PremiershipsTable rows={premierships} clubRecordName={clubRecordName} />
          </CaSection>
        )}

        {matchRecords.length > 0 && (
          <CaSection id="ca-club-records" title="Club records">
            <p className="ds-ca-lede-small">
              {clubRecordName}’s headline match records{wide}. Where a record is shared, the most recent match is shown.
            </p>
            <ClubRecordsTable rows={matchRecords} clubRecordName={clubRecordName} />
          </CaSection>
        )}

        {showCrowds && (
          <div className="ds-ca-classic">
            <ClubCrowdRecords
              records={crowdRecords.records}
              top={crowdRecords.top}
              clubRecordName={clubRecordName}
              hasLineage={hasLineage}
            />
          </div>
        )}

        <CaSection id="ca-games-leaders" title="Games leaders">
          <LeadersTable
            id="games-leaders"
            by="games"
            rows={leaders}
            caption={`Most games for ${clubRecordName}${hasLineage ? ', counting every era of the club' : ''}`}
          />
        </CaSection>

        <CaSection id="ca-goalkicking-leaders" title="Goalkicking leaders">
          <LeadersTable
            id="goalkicking-leaders"
            by="goals"
            rows={goalkickers}
            caption={`Most goals for ${clubRecordName}${hasLineage ? ', counting every era of the club' : ''}`}
          />
        </CaSection>

        {clubPlayers.length > 0 && (
          <CaSection id="ca-players" title="Players">
            <PlayersTable
              rows={clubPlayers}
              caption={`All ${formatNumber(clubPlayers.length)} ${clubRecordName} players, from the canonical player_clubs record`}
            />
          </CaSection>
        )}

        {premiershipPlayers.length > 0 && (
          <CaSection id="ca-premiership-players" title="Premiership players">
            <PremiershipPlayersTable rows={premiershipPlayers} clubRecordName={clubRecordName} hasLineage={hasLineage} />
          </CaSection>
        )}

        {bestAndFairest.length > 0 && (
          <CaSection id="ca-best-and-fairest" title="Best and fairest">
            <p className="ds-ca-lede-small">
              {bestAndFairest[0].awardName}{hasLineage && ', across every era of the club'}. The source record begins in 1980.{' '}
              <Link href={awardPath(bestAndFairest[0].awardSlug)}>Full history →</Link>
            </p>
            <BestAndFairestList rows={bestAndFairest} />
          </CaSection>
        )}

        {captains.length > 0 && (
          <CaSection id="ca-captains" title="Captains">
            <p className="ds-ca-lede-small">
              {formatNumber(new Set(captains.map((c) => c.season)).size)} recorded captaincy seasons{wide}.
            </p>
            <CaptainsList rows={captains} hasLineage={hasLineage} />
          </CaSection>
        )}

        {(brownlowMedallists.length > 0 || honours.length > 0) && (
          <CaSection id="ca-honours" title="Awards & honours">
            <p className="ds-ca-lede-small">
              Major individual honours won by a player while at {clubRecordName}{wide}. Each is attributed to the club
              the player represented that season.
            </p>
            {brownlowMedallists.length > 0 && (
              <MedallistsTable rows={brownlowMedallists} clubRecordName={clubRecordName} hasLineage={hasLineage} />
            )}
            {honours.length > 0 && <HonoursList rows={honours} clubRecordName={clubRecordName} hasLineage={hasLineage} />}
          </CaSection>
        )}

        {coachRecords.length > 0 && (
          <CaSection id="ca-coaches" title="Coaches">
            <p className="ds-ca-lede-small">
              Each coach’s record for {clubRecordName}{wide}. A coach in charge for more than one separate period is shown
              once, with the periods combined. Win percentage counts a draw as half a win.
            </p>
            <CoachRecordsTable rows={coachRecords} clubRecordName={clubRecordName} />
          </CaSection>
        )}
      </div>
    </div>
  );
}
