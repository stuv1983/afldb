import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { CollapsibleTable } from '@/components/CollapsibleTable';
import { ReorderableSections } from '@/components/ReorderableSections';
import { AflwMatchDesign } from '@/components/site-design/pages/AflwMatchDesign';
import {
  getAflwMatch,
  getAflwMatchPlayers,
  getAflwMatchScoring,
} from '@/db/queries/aflw';
import {
  aflwClubPath,
  aflwMatchPath,
  aflwPlayerPath,
  aflwSeasonPath,
  formatDateLong,
  formatNumber,
  formatRound,
  formatScore,
} from '@/lib/format';
import { aflwClubLabel, aflwEventClubLabel, aflwMatchTitle } from '@/lib/aflw-club-label';
import { aflwKeyFromMetadataParam, aflwKeyFromPageParam } from '@/lib/params';
import { notFoundMetadata, pageMetadata } from '@/lib/seo';
import { getEffectiveSiteDesign } from '@/lib/site-design';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ key: string }>;
}): Promise<Metadata> {
  const { key } = await params;
  const match = await getAflwMatch(aflwKeyFromMetadataParam(key));
  if (!match) return notFoundMetadata('AFLW match');
  return pageMetadata({
    // ISSUE-400: a null club name falls back to "Home team" / "Away team", never "null".
    title: `${aflwMatchTitle(match)} — ${match.seasonLabel} AFLW Match`,
    description:
      `AFLW: ${aflwClubLabel(match.homeClubName, 'home')} ${match.homeScore} v `
      + `${aflwClubLabel(match.awayClubName, 'away')} `
      + `${match.awayScore} at ${match.venueName}.`,
    path: aflwMatchPath(match.matchKey),
    ogType: 'article',
  });
}

const PERIOD_LABELS = ['First quarter', 'Second quarter', 'Third quarter', 'Fourth quarter'];

export default async function AflwMatchPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key: rawKey } = await params;
  const matchKey = aflwKeyFromPageParam(rawKey);
  if (matchKey === null) notFound();

  // The team sheet and the scoring events are keyed by the match key, not
  // by anything on the match row, so all three run together.
  const [match, players, scoring] = await Promise.all([
    getAflwMatch(matchKey),
    getAflwMatchPlayers(matchKey),
    getAflwMatchScoring(matchKey),
  ]);
  if (!match) notFound();

  // ISSUE-400: the label (never the raw nullable name) feeds every string and text node below.
  const homeLabel = aflwClubLabel(match.homeClubName, 'home');
  const awayLabel = aflwClubLabel(match.awayClubName, 'away');
  const matchTitle = `${homeLabel} v ${awayLabel}`;
  const teams = [
    { code: match.homeTeamCode, name: homeLabel, score: match.homeScore },
    { code: match.awayTeamCode, name: awayLabel, score: match.awayScore },
  ];
  const periods = [...new Set(scoring.map((event) => event.period))].sort();
  // The source names its scorers only up to 2021; from Season Six it
  // names the club alone. Saying which of the two this match is beats
  // rendering a column of blanks.
  const namesScorers = scoring.some((event) => event.playerName !== '');

  const design = await getEffectiveSiteDesign();
  if (design !== 'classic') return (
    <AflwMatchDesign
      design={design}
      match={match}
      players={players}
      scoring={scoring}
      teams={teams}
      periods={periods}
      namesScorers={namesScorers}
      periodLabels={PERIOD_LABELS}
      breadcrumbs={[
        { label: 'AFLW', href: '/aflw' },
        { label: match.seasonLabel, href: aflwSeasonPath(match.seasonKey) },
        { label: matchTitle },
      ]}
    />
  );

  const sections: { id: string; label: string; node: React.ReactNode }[] = [];

  for (const team of teams) {
    sections.push({
      id: `team-sheet-${team.code}`,
      label: `${team.name} — team sheet`,
      node: (
        <section className="section">
          <CollapsibleTable
            title={`${team.name} — team sheet`}
            note={`${players.filter((p) => p.teamCode === team.code).length} players`}
          >
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col" className="num">#</th>
                    <th scope="col">Player</th>
                    <th scope="col">Pos</th>
                    <th scope="col" className="num">G</th>
                    <th scope="col" className="num">B</th>
                    <th scope="col" className="num">K</th>
                    <th scope="col" className="num">H</th>
                    <th scope="col" className="num">D</th>
                    <th scope="col" className="num">CP</th>
                    <th scope="col" className="num">M</th>
                    <th scope="col" className="num">T</th>
                    <th scope="col" className="num">HO</th>
                    <th scope="col" className="num">Metres</th>
                    <th scope="col" className="num">FP</th>
                  </tr>
                </thead>
                <tbody>
                  {players
                    .filter((player) => player.teamCode === team.code)
                    .map((player) => (
                      <tr key={player.playerSlug}>
                        <td className="num">{player.jumperNumber}</td>
                        <td className="wide">
                          <Link href={aflwPlayerPath(player.playerSlug)}>
                            {player.playerName}
                          </Link>
                        </td>
                        <td className="muted">{player.position}</td>
                        <td className="num">{player.goals}</td>
                        <td className="num">{player.behinds}</td>
                        <td className="num">{player.kicks}</td>
                        <td className="num">{player.handballs}</td>
                        <td className="num">{player.disposals}</td>
                        <td className="num">{player.contested}</td>
                        <td className="num">{player.marks}</td>
                        <td className="num">{player.tackles}</td>
                        <td className="num">{player.hitouts}</td>
                        <td className="num">{formatNumber(player.metresGained)}</td>
                        <td className="num">{player.fantasyPoints}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </CollapsibleTable>
        </section>
      ),
    });
  }

  sections.push({
    id: 'scoring-progression',
    label: 'Scoring progression',
    node: (
      <section className="section">
        <CollapsibleTable
          title="Scoring progression"
          note={`${scoring.length} scores`}
          defaultOpen={false}
        >
          <div className="table-wrap">
            <table>
              <caption>
                {namesScorers
                  ? 'Every score in order, as published.'
                  : 'Every score in order. This source stops naming its scorers after '
                    + '2021 and names only the club, so the scorer column is empty by '
                    + 'omission rather than unrecorded.'}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Qtr</th>
                  <th scope="col" className="num">Clock</th>
                  <th scope="col">Club</th>
                  <th scope="col">Score</th>
                  {namesScorers && <th scope="col">Scorer</th>}
                  <th scope="col" className="num">Progressive</th>
                </tr>
              </thead>
              <tbody>
                {scoring.map((event) => (
                  <tr key={event.eventSeq}>
                    <td className="nowrap">
                      {PERIOD_LABELS[event.period - 1] ?? `Period ${event.period}`}
                    </td>
                    <td className="num nowrap">{event.clock}</td>
                    <td className="wide">
                      <Link href={aflwClubPath(event.teamCode)}>
                        {aflwEventClubLabel(
                          event.clubName,
                          event.teamCode,
                          match.homeTeamCode,
                          match.awayTeamCode,
                        )}
                      </Link>
                    </td>
                    <td className="nowrap">{event.eventType}</td>
                    {namesScorers && (
                      <td className="wide">
                        {event.playerName || <span className="not-recorded">—</span>}
                      </td>
                    )}
                    <td className="num nowrap">
                      {event.homeGoals}.{event.homeBehinds} –{' '}
                      {event.awayGoals}.{event.awayBehinds}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CollapsibleTable>
      </section>
    ),
  });

  return (
    <>
      <Breadcrumbs items={[
        { label: 'AFLW', href: '/aflw' },
        { label: match.seasonLabel, href: aflwSeasonPath(match.seasonKey) },
        { label: matchTitle },
      ]} />

      <div className="page-header">
        <h1>{homeLabel} v {awayLabel}</h1>
        <p className="subtitle">
          {formatDateLong(match.matchDate)}
          {match.matchTime ? ` · ${match.matchTime}` : ''}
          {' · '}
          {formatRound(match.roundType, match.roundNumber, match.roundCode)}
          {' · '}{match.venueName}
          {match.weatherRaw ? ` · ${match.weatherRaw}` : ''}
        </p>
      </div>

      <div className="stat-strip">
        <div className="stat">
          <div className="value">
            {formatScore(match.homeGoals, match.homeBehinds, match.homeScore)}
          </div>
          <div className="label">
            <Link href={aflwClubPath(match.homeTeamCode)}>{homeLabel}</Link>
          </div>
        </div>
        <div className="stat">
          <div className="value">
            {formatScore(match.awayGoals, match.awayBehinds, match.awayScore)}
          </div>
          <div className="label">
            <Link href={aflwClubPath(match.awayTeamCode)}>{awayLabel}</Link>
          </div>
        </div>
        <div className="stat">
          <div className="value">
            {match.result === 'draw' ? 'Draw' : `${match.margin}`}
          </div>
          <div className="label">
            {match.result === 'draw' ? 'Result' : 'Margin (points)'}
          </div>
        </div>
      </div>

      <p className="notice">
        Attendance and umpires are not published by this source, so they are absent
        rather than recorded as zero.
      </p>

      <ReorderableSections storageKey={aflwMatchPath(match.matchKey)} sections={sections} />
    </>
  );
}
