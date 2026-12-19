// components | Club Archive P6 match result columns team sheet and scoring tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { P6Fact, P6Strip, P6Table, routeKey } from '@/components/site-design/club-archive/pages/p6-parts';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { Disclosure } from '@/components/site-design/club-archive/pages/p3-parts';
import { formattedStatCol, statCol, textCol } from '@/components/site-design/club-archive/pages/p5-parts';
import type { AflwMatchDesignProps, AflwMatchSearchDesignProps } from '@/components/site-design/pages/types-p6';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import { aflwClubLabel, aflwEventClubLabel } from '@/lib/aflw-club-label';
import {
  aflwClubPath,
  aflwMatchPath,
  aflwPlayerPath,
  aflwSeasonPath,
  formatDate,
  formatNumber,
  formatRoundShort,
  formatScore,
} from '@/lib/format';

type MatchRow = AflwMatchSearchDesignProps['rows'][number];
type SheetRow = AflwMatchDesignProps['players'][number];
type EventRow = AflwMatchDesignProps['scoring'][number];

/**
 * The columns of an AFLW match list (match search and a season's results), as Classic prints them: every cell is Classic's
 * own text, so the table is all text cells. A null club name prints as empty link text, exactly as Classic's JSX does.
 * `withSeason` adds the season column match search carries.
 */
export function matchColumns(withSeason: boolean): DsColumn<MatchRow>[] {
  return [
    textCol('date', 'Date', (m) => <Link href={aflwMatchPath(m.matchKey)}>{formatDate(m.matchDate)}</Link>, { rowHeader: true }),
    ...(withSeason
      ? [textCol('season', 'Season', (m: MatchRow) => <Link href={aflwSeasonPath(m.seasonKey)}>{m.seasonLabel}</Link>)]
      : []),
    textCol('round', 'Round', (m) => formatRoundShort(m.roundType, m.roundNumber, m.roundCode)),
    textCol('home', 'Home', (m) => <Link href={aflwClubPath(m.homeTeamCode)}>{m.homeClubName}</Link>),
    textCol('score', 'Score', (m) => (
      <span className="ds-ca-score">
        {formatScore(m.homeGoals, m.homeBehinds, m.homeScore)}–{formatScore(m.awayGoals, m.awayBehinds, m.awayScore)}
      </span>
    ), { align: 'end' }),
    textCol('away', 'Away', (m) => <Link href={aflwClubPath(m.awayTeamCode)}>{m.awayClubName}</Link>),
    textCol('margin', 'Margin', (m) => (m.result === 'draw' ? 'Draw' : `${m.margin} pts`), { align: 'end' }),
    textCol('venue', 'Venue', (m) => m.venueName),
  ];
}

export const matchKeyOf = (m: MatchRow): string => routeKey(m.matchKey);

/**
 * The result strip: both scores and the margin, each under its label. The two club names are links, so they and the
 * scores are Classic's own text (`text` cells, the labels in their own columns); a drawn match says `Draw` and `Result`.
 */
export function Scoreboard({ match }: { match: AflwMatchDesignProps['match'] }) {
  const draw = match.result === 'draw';
  return (
    <P6Strip id="scoreboard" label="Result" className="ds-p6-scoreboard">
      <P6Fact
        label={<Link href={aflwClubPath(match.homeTeamCode)}>{aflwClubLabel(match.homeClubName, 'home')}</Link>}
        labelCol="homeLabel"
        col="home"
      >
        {formatScore(match.homeGoals, match.homeBehinds, match.homeScore)}
      </P6Fact>
      <P6Fact
        label={<Link href={aflwClubPath(match.awayTeamCode)}>{aflwClubLabel(match.awayClubName, 'away')}</Link>}
        labelCol="awayLabel"
        col="away"
      >
        {formatScore(match.awayGoals, match.awayBehinds, match.awayScore)}
      </P6Fact>
      <P6Fact label={draw ? 'Result' : 'Margin (points)'} labelCol="marginLabel" col="margin">
        {draw ? 'Draw' : `${match.margin}`}
      </P6Fact>
    </P6Strip>
  );
}

/**
 * A team sheet's columns. The player leads (and is the pinned row identity on a phone); the jumper number follows it. Goals
 * to hitouts are typed counts (`stat`: a zero is a recorded zero); metres gained and fantasy points are signed, so they are
 * Classic's text with the minus kept.
 */
const SHEET_COLUMNS: DsColumn<SheetRow>[] = [
  textCol('player', 'Player', (p) => <Link href={aflwPlayerPath(p.playerSlug)}>{p.playerName}</Link>, { rowHeader: true }),
  textCol('jumper', 'Jumper number', (p) => p.jumperNumber, { abbr: '#', align: 'end' }),
  textCol('pos', 'Position', (p) => p.position, { abbr: 'Pos' }),
  statCol('goals', 'Goals', (p) => p.goals, { abbr: 'G' }),
  statCol('behinds', 'Behinds', (p) => p.behinds, { abbr: 'B' }),
  statCol('kicks', 'Kicks', (p) => p.kicks, { abbr: 'K' }),
  statCol('handballs', 'Handballs', (p) => p.handballs, { abbr: 'H' }),
  statCol('disposals', 'Disposals', (p) => p.disposals, { abbr: 'D' }),
  statCol('contested', 'Contested possessions', (p) => p.contested, { abbr: 'CP' }),
  statCol('marks', 'Marks', (p) => p.marks, { abbr: 'M' }),
  statCol('tackles', 'Tackles', (p) => p.tackles, { abbr: 'T' }),
  statCol('hitouts', 'Hitouts', (p) => p.hitouts, { abbr: 'HO' }),
  textCol('metres', 'Metres gained', (p) => formatNumber(p.metresGained), { abbr: 'Metres', align: 'end' }),
  textCol('fantasy', 'Fantasy points', (p) => p.fantasyPoints, { abbr: 'FP', align: 'end' }),
];

/** One section per team, home then away, each titled and anchored as Classic's section is (`team-sheet-<code>`). */
export function TeamSheets({ teams, players }: Pick<AflwMatchDesignProps, 'teams' | 'players'>) {
  return (
    <>
      {teams.map((team, index) => {
        const rows = players.filter((player) => player.teamCode === team.code);
        const id = `team-sheet-${team.code}`;
        const teamName = aflwClubLabel(team.name, index === 0 ? 'home' : 'away');
        return (
          <CaSection key={id} id={id} title={`${teamName} — team sheet`} note={`${rows.length} players`}>
            <P6Table
              id={id}
              ariaLabel={`${teamName} team sheet`}
              columns={SHEET_COLUMNS}
              rows={rows}
              rowKey={(p) => routeKey(p.playerSlug)}
            />
          </CaSection>
        );
      })}
    </>
  );
}

/**
 * The scoring progression, closed by default as Classic's is. The scorer column exists only while the source names scorers
 * (it stops after 2021): then a blank name is the one not-recorded statistic of the page (a `stat` cell with the hook), and
 * the key under the table is shown. Otherwise the column is omitted and the caption says why. Rows are numbered by position.
 */
export function ScoringSection({
  scoring,
  namesScorers,
  periodLabels,
  homeTeamCode,
  awayTeamCode,
}: Pick<AflwMatchDesignProps, 'scoring' | 'namesScorers' | 'periodLabels'> & {
  homeTeamCode: string;
  awayTeamCode: string;
}) {
  const columns: DsColumn<EventRow>[] = [
    textCol('quarter', 'Quarter', (e) => periodLabels[e.period - 1] ?? `Period ${e.period}`, { rowHeader: true }),
    textCol('clock', 'Clock', (e) => e.clock, { align: 'end' }),
    textCol('club', 'Club', (e) => (
      <Link href={aflwClubPath(e.teamCode)}>{aflwEventClubLabel(e.clubName, e.teamCode, homeTeamCode, awayTeamCode)}</Link>
    )),
    textCol('event', 'Score', (e) => e.eventType),
    ...(namesScorers
      ? [formattedStatCol('scorer', 'Scorer', (e: EventRow) => (e.playerName === '' ? null : e.playerName), (value) => String(value), { align: 'start' })]
      : []),
    textCol('progressive', 'Progressive', (e) => `${e.homeGoals}.${e.homeBehinds} – ${e.awayGoals}.${e.awayBehinds}`, { align: 'end' }),
  ];
  return (
    <section className="ds-ca-section" id="scoring-progression">
      <Disclosure title="Scoring progression" note={`${scoring.length} scores`}>
        <P6Table
          id="scoring-progression"
          ariaLabel="Scoring progression"
          columns={columns}
          rows={scoring}
          rowKey={(_event, index) => index + 1}
          glyphKey={namesScorers && scoring.some((event) => event.playerName === '')}
          caption={
            namesScorers
              ? 'Every score in order, as published.'
              : 'Every score in order. This source stops naming its scorers after '
                + '2021 and names only the club, so the scorer column is empty by '
                + 'omission rather than unrecorded.'
          }
        />
      </Disclosure>
    </section>
  );
}
