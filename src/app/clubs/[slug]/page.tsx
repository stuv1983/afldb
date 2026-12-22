import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { ClubCoachRecords } from '@/components/ClubCoachRecords';
import { ClubCrowdRecords } from '@/components/ClubCrowdRecords';
import { ClubHonours } from '@/components/ClubHonours';
import { ClubLeadership } from '@/components/ClubLeadership';
import { ClubMatchRecords } from '@/components/ClubMatchRecords';
import { ClubPlayers } from '@/components/ClubPlayers';
import { ClubPremierships } from '@/components/ClubPremierships';
import { ClubUpcomingFixtures } from '@/components/ClubUpcomingFixtures';
import { ClubPremiershipPlayers } from '@/components/ClubPremiershipPlayers';
import { CollapsibleTable } from '@/components/CollapsibleTable';
import { JsonLd } from '@/components/JsonLd';
import { ReorderableSections } from '@/components/ReorderableSections';
import { ClubHubDesign } from '@/components/site-design/pages/ClubHubDesign';
import { SortableTable } from '@/components/SortableTable';
import { UnmatchedPlayer } from '@/components/UnmatchedPlayer';
import {
  getClubBestAndFairest,
  getClubBrownlowMedallists,
  getClubCaptains,
  getClubHonours,
} from '@/db/queries/awards';
import { getClubCurrentLeadership } from '@/db/queries/club-leadership';
import {
  getClub,
  getClubCrowdRecords,
  getClubEraTotals,
  getClubGoalkickers,
  getClubLeaders,
  getClubLineage,
  getClubMatchRecords,
  getClubPlayers,
  getClubPremierships,
  getClubPremiershipPlayers,
  getClubRelations,
  getClubSeasons,
  getClubTotals,
  listClubs,
} from '@/db/queries/clubs';
import { getClubCoachRecords } from '@/db/queries/coaches';
import { getClubFixtures } from '@/db/queries/fixtures';
import { clubUpcomingPanel } from '@/lib/fixtures/public';
import {
  awardPath,
  clubPath,
  formatDate,
  formatNumber,
  formatPercentage,
  formatSpan,
  isLinked,
  playerPath,
  seasonPath,
} from '@/lib/format';
import { parseSlug } from '@/lib/params';
import { notFoundMetadata, pageMetadata } from '@/lib/seo';
import { getEffectiveSiteDesign } from '@/lib/site-design';
import { clubSchema } from '@/lib/structured-data';

export const revalidate = 86400;

/** Only 24 clubs: prerender them all. */
export async function generateStaticParams() {
  const clubs = await listClubs();
  return clubs.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const parsed = parseSlug(slug);
  const club = parsed ? await getClub(parsed) : null;
  if (!club) return notFoundMetadata('Club');

  // A historical identity is described in its own terms — "Footscray, 1925 to
  // 1996" — rather than as the modern club under an old name. Collapsing the
  // two would be the keyword-consistency mistake §20 of the brief warns about,
  // and would also make two pages compete for one query.
  const era = club.firstSeason === null
    ? ''
    : ` (${formatSpan(club.firstSeason, club.lastSeason)})`;
  return pageMetadata({
    title: `${club.name} — Players, Seasons, Records & History`,
    description:
      `${club.name} in the VFL/AFL${era}: season-by-season results and ladder `
      + 'positions, premierships, games and goalkicking leaders, best-and-fairest '
      + 'winners and captains.',
    path: clubPath(club.slug),
  });
}

export default async function ClubPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const parsed = parseSlug(slug);
  if (!parsed) notFound();

  const club = await getClub(parsed);
  if (!club) notFound();

  // `parseSlug` lower-cases, so /clubs/Carlton found the club and then
  // rendered it at an address that is not the canonical one — a second live
  // URL for the same page, saved only by the canonical tag. One URL per
  // club instead, the same way a stale player slug is corrected.
  if (slug !== club.slug) permanentRedirect(clubPath(club.slug));

  // The club's record spans every name it has traded under; the season
  // table is scoped to the era on a historical identity's page, because
  // a page headed "Footscray" must not list 2016.
  const isContinuing = club.currentIdentityId === club.id;

  // AFLDB-ISSUE-163 §20.1 (D-12): the current-leadership block belongs only
  // to the continuing identity's page — an era page keeps its Captains
  // history table but never carries a "current" statement.
  const showsCurrentLeadership = isContinuing && club.isCurrent;

  // AFLDB-ISSUE-411: "upcoming" is judged against the UTC calendar date, which is never ahead of any Australian
  // venue's own date (see selectClubUpcoming), so a fixture is not dropped before its day has ended.
  const todayUtc = new Date().toISOString().slice(0, 10);

  const [
    totals, eraTotals, seasons, leaders, goalkickers, lineage, relations,
    bestAndFairest, captains, coachRecords, premierships,
    matchRecords, crowdRecords, clubPlayers, premiershipPlayers,
    brownlowMedallists, honours, currentLeadership, clubFixtures,
  ] = await Promise.all([
    getClubTotals(club.id),
    getClubEraTotals(club.id),
    getClubSeasons(club.id, isContinuing ? 'lineage' : 'era'),
    getClubLeaders(club.id),
    getClubGoalkickers(club.id),
    getClubLineage(club.id),
    getClubRelations(club.id),
    getClubBestAndFairest(club.id, 25),
    getClubCaptains(club.id),
    getClubCoachRecords(club.id),
    getClubPremierships(club.id),
    getClubMatchRecords(club.id),
    getClubCrowdRecords(club.id),
    getClubPlayers(club.id),
    getClubPremiershipPlayers(club.id),
    getClubBrownlowMedallists(club.id),
    getClubHonours(club.id),
    showsCurrentLeadership ? getClubCurrentLeadership(club.id) : Promise.resolve(null),
    // AFLDB-ISSUE-411: only the continuing, current identity carries an upcoming-fixtures panel. It is as fresh as this
  // page's 24 h ISR window: only the season fan-out (an AFL Tables results settle, or an admin fixture edit, with
  // AFLDB_REVALIDATE_* configured) expires it sooner. A result or schedule change from an AFL API settle (D-232-3:
  // they post nothing) can leave a played or moved fixture in the panel for up to 24 h.
    showsCurrentLeadership ? getClubFixtures(club.id, Number(todayUtc.slice(0, 4))) : Promise.resolve([]),
  ]);

  const fixturePanel = clubUpcomingPanel(clubFixtures, club.id, todayUtc);
  const upcomingFixtures = fixturePanel.total > 0 ? fixturePanel : null;

  const winRate = totals.played > 0
    ? ((totals.wins + totals.draws * 0.5) / totals.played) * 100
    : null;

  const otherEras = lineage.filter((l) => !l.isSelf);
  const hasLineage = otherEras.length > 0;
  // The whole club is named for its present identity, whichever era the
  // reader arrived at.
  const clubRecordName = club.currentIdentityName;

  const design = await getEffectiveSiteDesign();
  if (design !== 'classic') return (
    <ClubHubDesign
      design={design}
      club={club}
      isContinuing={isContinuing}
      showsCurrentLeadership={showsCurrentLeadership}
      winRate={winRate}
      otherEras={otherEras}
      hasLineage={hasLineage}
      clubRecordName={clubRecordName}
      totals={totals}
      eraTotals={eraTotals}
      seasons={seasons}
      leaders={leaders}
      goalkickers={goalkickers}
      lineage={lineage}
      relations={relations}
      bestAndFairest={bestAndFairest}
      captains={captains}
      coachRecords={coachRecords}
      premierships={premierships}
      matchRecords={matchRecords}
      crowdRecords={crowdRecords}
      clubPlayers={clubPlayers}
      premiershipPlayers={premiershipPlayers}
      brownlowMedallists={brownlowMedallists}
      honours={honours}
      currentLeadership={currentLeadership}
      upcomingFixtures={upcomingFixtures}
      clubSchema={clubSchema({
        name: club.name,
        path: clubPath(club.slug),
        description:
          `${club.name} VFL/AFL record: seasons, premierships, games and `
          + 'goalkicking leaders.',
        foundedSeason: club.firstSeason,
        dissolvedSeason: club.isCurrent ? null : club.lastSeason,
        alternateNames: otherEras.map((era) => era.name),
      })}
      breadcrumbs={[
        { label: 'Clubs', href: '/clubs' },
        { label: club.name },
      ]}
    />
  );

  const sections: { id: string; label: string; node: React.ReactNode }[] = [];

  if (premierships.length > 0) {
    sections.push({
      id: 'premierships',
      label: 'Premierships',
      node: (
        <ClubPremierships
          premierships={premierships}
          clubRecordName={clubRecordName}
          hasLineage={hasLineage}
        />
      ),
    });
  }

  if (matchRecords.length > 0) {
    sections.push({
      id: 'club-records',
      label: 'Club records',
      node: (
        <ClubMatchRecords
          records={matchRecords}
          clubRecordName={clubRecordName}
          hasLineage={hasLineage}
        />
      ),
    });
  }

  if (crowdRecords.records.length > 0 || crowdRecords.top.length > 0) {
    sections.push({
      id: 'record-crowds',
      label: 'Record crowds',
      node: (
        <ClubCrowdRecords
          records={crowdRecords.records}
          top={crowdRecords.top}
          clubRecordName={clubRecordName}
          hasLineage={hasLineage}
        />
      ),
    });
  }

  sections.push({
    id: 'games-leaders',
    label: 'Games leaders',
    node: (
      <section className="section">
        <CollapsibleTable title="Games leaders">
        <div className="table-wrap">
          <SortableTable
            defaultSort="rank"
            defaultDir="asc"
            caption={`Most games for ${clubRecordName}${hasLineage ? ', counting every era of the club' : ''}`}
            columns={[
              { key: 'rank', label: '#', sortType: 'number', className: 'num' },
              { key: 'player', label: 'Player', sortType: 'text' },
              { key: 'seasons', label: 'Seasons', sortType: 'text', className: 'num nowrap' },
              { key: 'games', label: 'Games', sortType: 'number', className: 'num' },
              { key: 'goals', label: 'Goals', sortType: 'number', className: 'num' },
            ]}
            items={leaders.map((p, i) => ({
              id: String(p.id),
              values: {
                rank: i + 1,
                player: p.displayName,
                seasons: p.firstSeason ?? 0,
                games: p.games,
                goals: p.goals,
              },
              element: (
                <tr key={p.id}>
                  <td className="num">{i + 1}</td>
                  <td className="wide"><Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link></td>
                  <td className="num nowrap">{formatSpan(p.firstSeason, p.lastSeason)}</td>
                  <td className="num">{formatNumber(p.games)}</td>
                  <td className="num">{formatNumber(p.goals)}</td>
                </tr>
              ),
            }))}
          />
        </div>
        </CollapsibleTable>
      </section>
    ),
  });

  sections.push({
    id: 'goalkicking-leaders',
    label: 'Goalkicking leaders',
    node: (
      <section className="section">
        <CollapsibleTable title="Goalkicking leaders">
        <div className="table-wrap">
          <SortableTable
            defaultSort="rank"
            defaultDir="asc"
            caption={`Most goals for ${clubRecordName}${hasLineage ? ', counting every era of the club' : ''}`}
            columns={[
              { key: 'rank', label: '#', sortType: 'number', className: 'num' },
              { key: 'player', label: 'Player', sortType: 'text' },
              { key: 'seasons', label: 'Seasons', sortType: 'text', className: 'num nowrap' },
              { key: 'goals', label: 'Goals', sortType: 'number', className: 'num' },
              { key: 'games', label: 'Games', sortType: 'number', className: 'num' },
            ]}
            items={goalkickers.map((p, i) => ({
              id: String(p.id),
              values: {
                rank: i + 1,
                player: p.displayName,
                seasons: p.firstSeason ?? 0,
                goals: p.goals,
                games: p.games,
              },
              element: (
                <tr key={p.id}>
                  <td className="num">{i + 1}</td>
                  <td className="wide"><Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link></td>
                  <td className="num nowrap">{formatSpan(p.firstSeason, p.lastSeason)}</td>
                  <td className="num">{formatNumber(p.goals)}</td>
                  <td className="num">{formatNumber(p.games)}</td>
                </tr>
              ),
            }))}
          />
        </div>
        </CollapsibleTable>
      </section>
    ),
  });

  if (clubPlayers.length > 0) {
    sections.push({
      id: 'players',
      label: 'Players',
      node: (
        <ClubPlayers
          players={clubPlayers}
          clubRecordName={clubRecordName}
          hasLineage={hasLineage}
        />
      ),
    });
  }

  if (premiershipPlayers.length > 0) {
    sections.push({
      id: 'premiership-players',
      label: 'Premiership players',
      node: (
        <ClubPremiershipPlayers
          players={premiershipPlayers}
          clubRecordName={clubRecordName}
          hasLineage={hasLineage}
        />
      ),
    });
  }

  if (bestAndFairest.length > 0) {
    sections.push({
      id: 'best-and-fairest',
      label: 'Best and fairest',
      node: (
        <section className="section">
          <p className="section-note">
            {bestAndFairest[0].awardName}
            {hasLineage && ', across every era of the club'}. The source record begins in
            1980.{' '}
            <Link href={awardPath(bestAndFairest[0].awardSlug)}>Full history →</Link>
          </p>
          <CollapsibleTable title="Best and fairest">
          <div className="table-wrap">
            <SortableTable
              defaultSort="season"
              defaultDir="desc"
              columns={[
                { key: 'season', label: 'Season', sortType: 'number' },
                { key: 'player', label: 'Player', sortType: 'text' },
              ]}
              items={bestAndFairest.map((b) => ({
                id: `${b.season}-${b.playerName}`,
                values: {
                  season: b.season ?? 0,
                  player: b.playerName,
                },
                element: (
                  <tr key={`${b.season}-${b.playerName}`}>
                    <td>{b.season ?? '—'}</td>
                    <td className="wide">
                      {b.playerId && isLinked(b.linkStatus) ? (
                        <Link href={playerPath(b.playerSlug!, b.playerId)}>{b.playerName}</Link>
                      ) : (
                        b.playerName
                      )}
                      {!isLinked(b.linkStatus) && (
                        <UnmatchedPlayer targetTable="award_winners" targetId={b.id} />
                      )}
                    </td>
                  </tr>
                ),
              }))}
            />
          </div>
          </CollapsibleTable>
        </section>
      ),
    });
  }

  if (captains.length > 0) {
    sections.push({
      id: 'captains',
      label: 'Captains',
      node: (
        <section className="section">
          <p className="section-note">
            {/* One row per appointment: co-captains and a re-appointment share a season. */}
            {formatNumber(new Set(captains.map((c) => c.season)).size)} recorded captaincy seasons
            {hasLineage && ', across every era of the club'}.
          </p>
          <CollapsibleTable title="Captains">
          <div className="table-wrap">
            <SortableTable
              defaultSort="season"
              defaultDir="desc"
              columns={[
                { key: 'season', label: 'Season', sortType: 'number' },
                { key: 'captain', label: 'Captain', sortType: 'text' },
                ...(hasLineage ? [{ key: 'played_as', label: 'Played as', sortType: 'text' as const }] : []),
              ]}
              items={captains.map((c) => ({
                // AFLDB-ISSUE-163 §32.12 known limitation, fixed: keying on
                // `${season}-${playerName}` collided when the same player
                // held two appointments in one season (ended, re-appointed).
                // `c.id` is already unique -- legacy rows keep their
                // `captaincies.id`, canonical rows carry a negated
                // `club_leadership.id` (opaque UI identity; never rely on
                // the sign) -- so it can never collide.
                id: String(c.id),
                values: {
                  season: c.season,
                  captain: c.playerName,
                  ...(hasLineage ? { played_as: c.identityName } : {}),
                },
                element: (
                  <tr key={c.id}>
                    <td>{c.season}</td>
                    <td className="wide">
                      {c.playerId && isLinked(c.linkStatus) ? (
                        <Link href={playerPath(c.playerSlug!, c.playerId)}>{c.playerName}</Link>
                      ) : (
                        c.playerName
                      )}
                      {!isLinked(c.linkStatus) && (
                        <UnmatchedPlayer targetTable="captaincies" targetId={c.id} />
                      )}
                    </td>
                    {hasLineage && <td className="muted nowrap">{c.identityName}</td>}
                  </tr>
                ),
              }))}
            />
          </div>
          </CollapsibleTable>
        </section>
      ),
    });
  }

  if (brownlowMedallists.length > 0 || honours.length > 0) {
    sections.push({
      id: 'honours',
      label: 'Awards & honours',
      node: (
        <ClubHonours
          brownlow={brownlowMedallists}
          honours={honours}
          clubRecordName={clubRecordName}
          hasLineage={hasLineage}
        />
      ),
    });
  }

  if (coachRecords.length > 0) {
    sections.push({
      id: 'coaches',
      label: 'Coaches',
      node: (
        <ClubCoachRecords
          records={coachRecords}
          clubRecordName={clubRecordName}
          hasLineage={hasLineage}
        />
      ),
    });
  }

  sections.push({
    id: 'season-history',
    label: 'Season history',
    node: (
      <section className="section">
        {hasLineage && (
          <p className="section-note">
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
        <CollapsibleTable title="Season history">
        <div className="table-wrap">
          <SortableTable
            defaultSort="season"
            defaultDir="desc"
            columns={[
              { key: 'season', label: 'Season', sortType: 'number' },
              ...(hasLineage && isContinuing ? [{ key: 'played_as', label: 'Played as', sortType: 'text' as const }] : []),
              { key: 'played', label: 'P', sortType: 'number', className: 'num' },
              { key: 'wins', label: 'W', sortType: 'number', className: 'num' },
              { key: 'losses', label: 'L', sortType: 'number', className: 'num' },
              { key: 'draws', label: 'D', sortType: 'number', className: 'num' },
              { key: 'for', label: 'For', sortType: 'number', className: 'num' },
              { key: 'against', label: 'Agst', sortType: 'number', className: 'num' },
              { key: 'percentage', label: '%', sortType: 'number', className: 'num' },
              { key: 'rank', label: 'Pos', sortType: 'number', className: 'num' },
              { key: 'result', label: 'Result', sortType: 'text' },
            ]}
            items={seasons.map((s) => ({
              id: String(s.season),
              values: {
                season: s.season,
                ...(hasLineage && isContinuing ? { played_as: s.identityName } : {}),
                played: s.played,
                wins: s.wins,
                losses: s.losses,
                draws: s.draws,
                for: s.pointsFor,
                against: s.pointsAgainst,
                percentage: s.percentage,
                rank: s.ladderRank ?? 999,
                result: s.seasonStatus === 'in_progress' ? 'In progress' : (s.isPremier ? 'Premiers' : s.woodenSpoon ? 'Wooden spoon' : ''),
              },
              element: (
                <tr key={s.season}>
                  <td><Link href={seasonPath(s.season)}>{s.season}</Link></td>
                  {hasLineage && isContinuing && (
                    <td className="nowrap">
                      {s.identitySlug === club.slug ? (
                        <span className="muted">{s.identityName}</span>
                      ) : (
                        <Link href={clubPath(s.identitySlug)}>{s.identityName}</Link>
                      )}
                    </td>
                  )}
                  <td className="num">{s.played}</td>
                  <td className="num">{s.wins}</td>
                  <td className="num">{s.losses}</td>
                  <td className="num">{s.draws}</td>
                  <td className="num">{formatNumber(s.pointsFor)}</td>
                  <td className="num">{formatNumber(s.pointsAgainst)}</td>
                  <td className="num">{formatPercentage(s.percentage)}</td>
                  <td className="num">{s.ladderRank ?? '—'}</td>
                  <td>
                    {s.seasonStatus === 'in_progress' ? (
                      <span className="badge badge-warn" title={
                        s.dataThroughDate
                          ? `Provisional, as at ${formatDate(s.dataThroughDate)}`
                          : undefined
                      }>
                        In progress
                      </span>
                    ) : (
                      <>
                        {s.isPremier && <strong>Premiers</strong>}
                        {s.woodenSpoon && <span className="badge badge-warn">Wooden spoon</span>}
                      </>
                    )}
                  </td>
                </tr>
              ),
            }))}
          />
        </div>
        </CollapsibleTable>
      </section>
    ),
  });

  return (
    <>
      <Breadcrumbs items={[
        { label: 'Clubs', href: '/clubs' },
        { label: club.name },
      ]} />

      {/* The lineage becomes `alternateName`, which is the one point where
          AFLDB's identity model and Schema.org line up exactly: one team,
          several names, none of them rewritten into the others. */}
      <JsonLd data={clubSchema({
        name: club.name,
        path: clubPath(club.slug),
        description:
          `${club.name} VFL/AFL record: seasons, premierships, games and `
          + 'goalkicking leaders.',
        foundedSeason: club.firstSeason,
        dissolvedSeason: club.isCurrent ? null : club.lastSeason,
        alternateNames: otherEras.map((era) => era.name),
      })} />

      <div className="page-header">
        <h1>{club.name}</h1>
        <p className="subtitle">
          {formatSpan(club.firstSeason, club.lastSeason, club.isCurrent)}
          {club.homeState ? ` · ${club.homeState}` : ''}
          {!club.isCurrent && ` · ${club.succession}`}
        </p>
        {/* /clubs/compare resolves ORGANISATION slugs only, so a historical
            era seeds the identity its organisation continues under rather
            than its own slug — current_identity IS that mapping, so no
            special table is needed. AFLDB-ISSUE-144. */}
        <p className="section-note">
          <Link href={`/clubs/compare?club1=${club.currentIdentitySlug}`}>
            {club.slug === club.currentIdentitySlug
              ? 'Compare with another club →'
              : `Compare ${club.currentIdentityName} with another club →`}
          </Link>
        </p>
      </div>

      {club.notes && <p className="notice">{club.notes}</p>}

      {/* A rename does not start a new club, so the seasons either side of
          it are one continuous record and the totals below span all of
          them. Only the season table is scoped to a single era. */}
      {hasLineage && (
        <p className="notice">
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

      {/* Mergers link to a DIFFERENT club. Statistics are never combined
          across such a link: a merged club's record is its own. */}
      {relations.map((r) => (
        <p className="notice" key={`${r.relation}-${r.direction}-${r.slug ?? 'none'}`}>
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

      {hasLineage && (
        <h2 className="strip-heading">{clubRecordName} — whole club record</h2>
      )}

      <div className="stat-strip">
        <div className="stat">
          <div className="value">{formatNumber(totals.seasons)}</div>
          <div className="label">Seasons</div>
        </div>
        <div className="stat">
          <div className="value">{formatNumber(totals.played)}</div>
          <div className="label">Matches</div>
        </div>
        <div className="stat">
          <div className="value">{formatNumber(totals.wins)}</div>
          <div className="label">Wins</div>
        </div>
        <div className="stat">
          <div className="value">{winRate === null ? '—' : `${winRate.toFixed(1)}%`}</div>
          <div className="label">Win rate</div>
        </div>
        <div className="stat">
          <div className="value">{formatNumber(totals.premierships)}</div>
          <div className="label">Premierships</div>
        </div>
        <div className="stat">
          <div className="value">{formatNumber(totals.woodenSpoons)}</div>
          <div className="label">Wooden spoons</div>
        </div>
      </div>

      {currentLeadership && <ClubLeadership leadership={currentLeadership} />}

      {upcomingFixtures && <ClubUpcomingFixtures panel={upcomingFixtures} clubName={club.name} />}

      <ReorderableSections storageKey={`/clubs/${club.slug}`} sections={sections} />
    </>
  );
}
