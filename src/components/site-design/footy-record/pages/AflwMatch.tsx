// components | footy-record AflwMatch presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { AflwMatchDesignProps } from '@/components/site-design/pages/types-p6';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { aflwClubLabel, aflwEventClubLabel } from '@/lib/aflw-club-label';
import {
  aflwClubPath,
  aflwPlayerPath,
  formatDateLong,
  formatNumber,
  formatRound,
  formatScore,
} from '@/lib/format';

import { FrFold } from './fr-p3-parts';
import { FrP6Masthead, FrP6Strip, FrP6Table, type FrP6Column } from './fr-p6-parts';

type Player = AflwMatchDesignProps['players'][number];
type Event = AflwMatchDesignProps['scoring'][number];

/**
 * The team sheet: the jumper and the player pinned side by side, the counts as statistic cells, and metres gained and fantasy
 * points as text so a negative figure keeps its minus (signed). Every count is typed `number`, so a zero prints `0`.
 */
const SHEET_COLUMNS: FrP6Column<Player>[] = [
  { key: 'jumper', label: '#', kind: 'text', align: 'end', render: (p) => p.jumperNumber },
  { key: 'player', label: 'Player', kind: 'text', render: (p) => <Link href={aflwPlayerPath(p.playerSlug)}>{p.playerName}</Link> },
  { key: 'pos', label: 'Pos', kind: 'text', render: (p) => <span className="ds-fr-muted">{p.position}</span> },
  { key: 'goals', label: 'Goals', abbr: 'G', kind: 'stat', render: (p) => p.goals },
  { key: 'behinds', label: 'Behinds', abbr: 'B', kind: 'stat', render: (p) => p.behinds },
  { key: 'kicks', label: 'Kicks', abbr: 'K', kind: 'stat', render: (p) => p.kicks },
  { key: 'handballs', label: 'Handballs', abbr: 'H', kind: 'stat', render: (p) => p.handballs },
  { key: 'disposals', label: 'Disposals', abbr: 'D', kind: 'stat', render: (p) => p.disposals },
  { key: 'contested', label: 'Contested possessions', abbr: 'CP', kind: 'stat', render: (p) => p.contested },
  { key: 'marks', label: 'Marks', abbr: 'M', kind: 'stat', render: (p) => p.marks },
  { key: 'tackles', label: 'Tackles', abbr: 'T', kind: 'stat', render: (p) => p.tackles },
  { key: 'hitouts', label: 'Hitouts', abbr: 'HO', kind: 'stat', render: (p) => p.hitouts },
  { key: 'metres', label: 'Metres gained', abbr: 'Metres', kind: 'text', align: 'end', render: (p) => formatNumber(p.metresGained) },
  { key: 'fantasy', label: 'Fantasy points', abbr: 'FP', kind: 'text', align: 'end', render: (p) => p.fantasyPoints },
];

/**
 * `/aflw/matches/[key]` in Footy Record (AFLDB-ISSUE-388 P6): the scoreboard, the notice that attendance and umpires are not
 * published (absent, never zero), the two team sheets and the scoring progression, in Classic's default order with the ids
 * kept as anchors (no reader reordering, P6-I-7). The scoring panel is closed by default, as Classic's is. From Season Six the
 * source names no scorer, so the scorer column is OMITTED and the caption says why; in 2017 to 2021 a blank scorer is the one
 * not-recorded statistic on these pages.
 */
export function FootyRecordAflwMatch({
  match,
  players,
  scoring,
  teams,
  namesScorers,
  periodLabels,
  breadcrumbs,
}: AflwMatchDesignProps) {
  // ISSUE-400: a null club name reads "Home team" / "Away team" (codes and links unchanged).
  const homeLabel = aflwClubLabel(match.homeClubName, 'home');
  const awayLabel = aflwClubLabel(match.awayClubName, 'away');
  const eventColumns: FrP6Column<Event>[] = [
    {
      key: 'quarter',
      label: 'Qtr',
      kind: 'text',
      render: (e) => periodLabels[e.period - 1] ?? `Period ${e.period}`,
    },
    { key: 'clock', label: 'Clock', kind: 'text', align: 'end', render: (e) => e.clock },
    {
      key: 'club',
      label: 'Club',
      kind: 'text',
      render: (e) => (
        <Link href={aflwClubPath(e.teamCode)}>
          {aflwEventClubLabel(e.clubName, e.teamCode, match.homeTeamCode, match.awayTeamCode)}
        </Link>
      ),
    },
    { key: 'event', label: 'Score', kind: 'text', render: (e) => e.eventType },
    ...(namesScorers
      ? [{
          key: 'scorer',
          label: 'Scorer',
          kind: 'stat' as const,
          align: 'start' as const,
          render: (e: Event) => e.playerName || <StatValue value={null} glyph="nr" />,
        }]
      : []),
    {
      key: 'progressive',
      label: 'Progressive',
      kind: 'text',
      align: 'end',
      render: (e) => `${e.homeGoals}.${e.homeBehinds} – ${e.awayGoals}.${e.awayBehinds}`,
    },
  ];
  const hasMissingScorer = namesScorers && scoring.some((event) => event.playerName === '');

  return (
    <div className="ds-page ds-fr-p5-page ds-p6-page" data-ds-page="aflw-match">
      <Breadcrumbs items={breadcrumbs} />

      <FrP6Masthead kicker="AFLW match" title={<>{homeLabel} v {awayLabel}</>}>
        <p className="ds-fr-lede">
          {formatDateLong(match.matchDate)}
          {match.matchTime ? ` · ${match.matchTime}` : ''}
          {' · '}
          {formatRound(match.roundType, match.roundNumber, match.roundCode)}
          {' · '}
          {match.venueName}
          {match.weatherRaw ? ` · ${match.weatherRaw}` : ''}
        </p>
      </FrP6Masthead>

      <FrP6Strip
        table="scoreboard"
        row="summary"
        ariaLabel="Scoreboard"
        className="ds-p6-scoreboard"
        items={[
          {
            label: <Link href={aflwClubPath(match.homeTeamCode)}>{homeLabel}</Link>,
            labelCol: 'homeLabel',
            col: 'home',
            kind: 'text',
            node: formatScore(match.homeGoals, match.homeBehinds, match.homeScore),
          },
          {
            label: <Link href={aflwClubPath(match.awayTeamCode)}>{awayLabel}</Link>,
            labelCol: 'awayLabel',
            col: 'away',
            kind: 'text',
            node: formatScore(match.awayGoals, match.awayBehinds, match.awayScore),
          },
          {
            label: match.result === 'draw' ? 'Result' : 'Margin (points)',
            labelCol: 'marginLabel',
            col: 'margin',
            kind: 'text',
            node: match.result === 'draw' ? 'Draw' : `${match.margin}`,
          },
        ]}
      />

      <p className="ds-fr-notice">
        Attendance and umpires are not published by this source, so they are absent rather than recorded as zero.
      </p>

      {teams.map((team, index) => {
        const sheet = players.filter((player) => player.teamCode === team.code);
        const teamName = aflwClubLabel(team.name, index === 0 ? 'home' : 'away');
        return (
          <FrFold
            key={team.code}
            id={`team-sheet-${team.code}`}
            title={`${teamName} — team sheet`}
            count={`${sheet.length} players`}
          >
            <FrP6Table
              id={`team-sheet-${team.code}`}
              columns={SHEET_COLUMNS}
              rows={sheet}
              rowKey={(p) => encodeURIComponent(p.playerSlug)}
              ariaLabel={`${teamName} — team sheet`}
              pin={2}
            />
          </FrFold>
        );
      })}

      <FrFold id="scoring-progression" title="Scoring progression" count={`${scoring.length} scores`} defaultOpen={false}>
        <FrP6Table
          id="scoring-progression"
          columns={eventColumns}
          rows={scoring}
          rowKey={(_, index) => index + 1}
          ariaLabel="Scoring progression"
          showKey={hasMissingScorer}
          caption={
            namesScorers
              ? 'Every score in order, as published.'
              : 'Every score in order. This source stops naming its scorers after 2021 and names only the club, so the scorer column is empty by omission rather than unrecorded.'
          }
        />
      </FrFold>
    </div>
  );
}
