// components | Stats Desk P4 records boards table column models
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import {
  SdTable,
  sdFormatted,
  sdStat,
  sdText,
  sortedBy,
  type SdColumn,
} from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { HStat, SdDash } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import type { AfterSirenOccurrence, AfterSirenRecordRow } from '@/db/queries/after-siren';
import type { CoachRecordRow } from '@/db/queries/coaches';
import type { FamilyRecordRow, FatherSonRecordRow } from '@/db/queries/family-records';
import type { CareerRecordRow, MatchRecordRow, RecordCategory, SeasonRecordRow } from '@/db/queries/records';
import {
  clubPath,
  coachProfilePath,
  formatDate,
  formatNumber,
  formatRoundShort,
  formatSpan,
  matchPath,
  playerPath,
  seasonPath,
} from '@/lib/format';
import { coachSlug } from '@/lib/slugs';

const rankCell = <Row extends { rank: number }>() => sdText('rank', '#', (r: Row) => r.rank, { align: 'end' });
const playerHead = <Row,>(render: (row: Row) => React.ReactNode) =>
  sdText('player', 'Player', render, { rowHeader: true, hook: false });
const clubMuted = (slug: string | null, name: string | null) =>
  slug && name ? <Link href={clubPath(slug)}>{name}</Link> : <SdDash />;

/**
 * The figure a board ranks on, with the bar that draws it to scale (against the largest value on screen, as Classic
 * does). On `most-brownlow-votes` it is a Brownlow figure in Classic's own text, never a statistic.
 */
function ValueCell({ value, scaleTo, brownlow }: { value: number; scaleTo: number; brownlow: boolean }) {
  const width = scaleTo > 0 ? `${Math.max(0, (value / scaleTo) * 100)}%` : '0%';
  return (
    <>
      {brownlow ? (
        <span data-ds-col="value" data-ds-kind="brownlow">{formatNumber(value)}</span>
      ) : (
        <HStat col="value" value={value} />
      )}
      <span className="ds-p4-bar" aria-hidden="true"><span style={{ width }} /></span>
    </>
  );
}

const valueColumn = <Row extends { value: number }>(unit: string, scaleTo: number, brownlow: boolean): SdColumn<Row> =>
  sdText('value', unit, (r: Row) => <ValueCell value={r.value} scaleTo={scaleTo} brownlow={brownlow} />, {
    align: 'end',
    hook: false,
  });

/** `/records/[category]` career board: Classic's `#`, Player, Clubs, Span, value, Games, by rank. */
export function CareerBoard({ rows, category, scaleTo }: { rows: CareerRecordRow[]; category: RecordCategory; scaleTo: number }) {
  const columns: SdColumn<CareerRecordRow>[] = [
    rankCell<CareerRecordRow>(),
    playerHead((r: CareerRecordRow) => <Link href={playerPath(r.slug, r.playerId)}>{r.displayName}</Link>),
    sdText('clubs', 'Clubs', (r: CareerRecordRow) => r.clubNames ?? <SdDash />),
    sdText('span', 'Span', (r: CareerRecordRow) => formatSpan(r.debutSeason, r.finalSeason)),
    valueColumn<CareerRecordRow>(category.unit, scaleTo, category.slug === 'most-brownlow-votes'),
    sdStat('games', 'Games', undefined, (r: CareerRecordRow) => r.games),
  ];
  return (
    <SdTable
      tableName="career"
      columns={columns}
      rows={sortedBy(rows, (r) => r.rank, 'number', 'asc')}
      rowKey={(r) => String(r.playerId)}
      ariaLabel={`${category.title}: career leaders`}
      caption={`Top ${rows.length} by career total`}
    />
  );
}

/** `/records/[category]` single-match board; the round cell is the match link, the date its own cell. */
export function MatchBoard({ rows, category, scaleTo }: { rows: MatchRecordRow[]; category: RecordCategory; scaleTo: number }) {
  const columns: SdColumn<MatchRecordRow>[] = [
    rankCell<MatchRecordRow>(),
    playerHead((r: MatchRecordRow) => <Link href={playerPath(r.slug, r.playerId)}>{r.displayName}</Link>),
    valueColumn<MatchRecordRow>(category.unit, scaleTo, false),
    sdText('club', 'Club', (r: MatchRecordRow) => r.clubName),
    sdText('opponent', 'Opponent', (r: MatchRecordRow) => r.opponentName),
    sdText('round', 'Round', (r: MatchRecordRow) => (
      <Link href={matchPath(r.matchId)}>{r.season} {formatRoundShort(r.roundType, r.roundNumber)}</Link>
    )),
    sdText('date', 'Date', (r: MatchRecordRow) => formatDate(r.matchDate)),
  ];
  return (
    <SdTable
      tableName="match"
      columns={columns}
      rows={sortedBy(rows, (r) => r.rank, 'number', 'asc')}
      rowKey={(r) => `${r.playerId}-${r.matchId}`}
      ariaLabel={`${category.title}: match performances`}
      caption={`Top ${rows.length} single-match performances`}
    />
  );
}

/** `/records/[category]` single-season board. */
export function SeasonBoard({ rows, category, scaleTo }: { rows: SeasonRecordRow[]; category: RecordCategory; scaleTo: number }) {
  const columns: SdColumn<SeasonRecordRow>[] = [
    rankCell<SeasonRecordRow>(),
    playerHead((r: SeasonRecordRow) => <Link href={playerPath(r.slug, r.playerId)}>{r.displayName}</Link>),
    valueColumn<SeasonRecordRow>(category.unit, scaleTo, false),
    sdText('club', 'Club', (r: SeasonRecordRow) => clubMuted(r.clubSlug, r.clubName)),
    sdText('season', 'Season', (r: SeasonRecordRow) => <Link href={seasonPath(r.season)}>{r.season}</Link>),
    sdStat('games', 'Games', undefined, (r: SeasonRecordRow) => r.games),
  ];
  return (
    <SdTable
      tableName="season"
      columns={columns}
      rows={sortedBy(rows, (r) => r.rank, 'number', 'asc')}
      rowKey={(r) => `${r.playerId}-${r.season}-${r.clubSlug ?? 'none'}`}
      ariaLabel={`${category.title}: season leaders`}
      caption={`Top ${rows.length} single seasons`}
    />
  );
}

// ---- after the siren ---------------------------------------------------------------------------------------------

const EFFECT_LABEL: Record<AfterSirenOccurrence['kickEffect'], string | null> = {
  won: 'won the match',
  drew: 'drew the match',
  none: null,
};

/** One occurrence: the round (linked to the match when it resolved), the season, the opponent, the date and the effect. */
function OccurrenceNote({ occurrence }: { occurrence: AfterSirenOccurrence }) {
  const effect = EFFECT_LABEL[occurrence.kickEffect];
  return (
    <span className="ds-p4-note">
      {occurrence.matchId !== null ? <Link href={matchPath(occurrence.matchId)}>{occurrence.roundRaw}</Link> : occurrence.roundRaw}
      {' '}
      <Link href={seasonPath(occurrence.season)}>{occurrence.season}</Link>
      {occurrence.opponentName && <> vs {occurrence.opponentName}</>}
      {occurrence.matchDate && <> · {formatDate(occurrence.matchDate)}</>}
      {effect && <> · {effect}</>}
    </span>
  );
}

function Occurrences({ children }: { children: React.ReactNode }) {
  return (
    <span className="ds-p4-notes" data-ds-col="occurrences" data-ds-kind="text">
      {children}
    </span>
  );
}

const sirenPlayer = (r: AfterSirenRecordRow, notes: React.ReactNode) => (
  <>
    <Link href={playerPath(r.slug, r.playerId)}>{r.displayName}</Link>
    <Occurrences>{notes}</Occurrences>
  </>
);

/** After the siren: most attempts, by attempts descending. */
export function SirenAttemptsTable({ rows }: { rows: AfterSirenRecordRow[] }) {
  const columns: SdColumn<AfterSirenRecordRow>[] = [
    playerHead((r: AfterSirenRecordRow) => sirenPlayer(r, (
      <>
        <OccurrenceNote occurrence={r.firstAttempt} />
        {r.lastAttempt.matchId !== r.firstAttempt.matchId && <OccurrenceNote occurrence={r.lastAttempt} />}
      </>
    ))),
    sdStat('attempts', 'Attempts', undefined, (r: AfterSirenRecordRow) => r.attempts),
    sdStat('goals', 'Goals', undefined, (r: AfterSirenRecordRow) => r.goals),
    sdStat('behinds', 'Behinds', undefined, (r: AfterSirenRecordRow) => r.behinds),
    sdStat('misses', 'Misses', undefined, (r: AfterSirenRecordRow) => r.misses),
  ];
  return (
    <SdTable
      tableName="most-attempts"
      columns={columns}
      rows={sortedBy(rows, (r) => r.attempts, 'number', 'desc')}
      rowKey={(r) => String(r.playerId)}
      ariaLabel="Most after-the-siren attempts"
    />
  );
}

/** After the siren: most goals, by goals descending. */
export function SirenGoalsTable({ rows }: { rows: AfterSirenRecordRow[] }) {
  const columns: SdColumn<AfterSirenRecordRow>[] = [
    playerHead((r: AfterSirenRecordRow) => sirenPlayer(r, (
      <>
        {r.firstGoal && <OccurrenceNote occurrence={r.firstGoal} />}
        {r.lastGoal && r.lastGoal.matchId !== r.firstGoal?.matchId && <OccurrenceNote occurrence={r.lastGoal} />}
      </>
    ))),
    sdStat('goals', 'Goals', undefined, (r: AfterSirenRecordRow) => r.goals),
    sdStat('goalsToWin', 'Goals to win', 'To win', (r: AfterSirenRecordRow) => r.goalsToWin),
    sdStat('goalsToDraw', 'Goals to draw', 'To draw', (r: AfterSirenRecordRow) => r.goalsToDraw),
  ];
  return (
    <SdTable
      tableName="most-goals"
      columns={columns}
      rows={sortedBy(rows, (r) => r.goals, 'number', 'desc')}
      rowKey={(r) => String(r.playerId)}
      ariaLabel="Most after-the-siren goals"
    />
  );
}

// ---- coaches -------------------------------------------------------------------------------------------------------

const coachHead = sdText('coach', 'Coach', (r: CoachRecordRow) => (
  <Link href={coachProfilePath({ slug: coachSlug(r.displayName), coachId: r.coachId })}>{r.displayName}</Link>
), { rowHeader: true, hook: false });

/** `/records/coaches` most games coached (Classic: #, Coach, Seasons, Games, W–L–D, Win %, Finals, GF, Prem). */
export function CoachGamesTable({ rows }: { rows: CoachRecordRow[] }) {
  const columns: SdColumn<CoachRecordRow>[] = [
    rankCell<CoachRecordRow>(),
    coachHead,
    sdText('span', 'Seasons', (r: CoachRecordRow) => formatSpan(r.firstSeason, r.lastSeason)),
    sdStat('games', 'Games coached', 'Games', (r: CoachRecordRow) => r.games),
    sdText('record', 'Wins, losses and draws', (r: CoachRecordRow) => `${r.wins}–${r.losses}–${r.draws}`, {
      abbr: 'W–L–D',
      align: 'end',
    }),
    sdFormatted('winPct', 'Win percentage', 'Win %', (r: CoachRecordRow) => r.winPct),
    sdStat('finals', 'Finals coached', 'Finals', (r: CoachRecordRow) => r.finals),
    sdStat('grandFinals', 'Grand finals coached', 'GF', (r: CoachRecordRow) => r.grandFinals),
    sdStat('premierships', 'Premierships', 'Prem', (r: CoachRecordRow) => r.premierships),
  ];
  return (
    <SdTable
      tableName="most-games"
      columns={columns}
      rows={sortedBy(rows, (r) => r.rank, 'number', 'asc')}
      rowKey={(r) => String(r.coachId)}
      ariaLabel="Most games coached"
    />
  );
}

/** `/records/coaches` best win percentage (Classic: #, Coach, Seasons, Games, Win %, Prem). */
export function CoachWinPctTable({ rows }: { rows: CoachRecordRow[] }) {
  const columns: SdColumn<CoachRecordRow>[] = [
    rankCell<CoachRecordRow>(),
    coachHead,
    sdText('span', 'Seasons', (r: CoachRecordRow) => formatSpan(r.firstSeason, r.lastSeason)),
    sdStat('games', 'Games coached', 'Games', (r: CoachRecordRow) => r.games),
    sdFormatted('winPct', 'Win percentage', 'Win %', (r: CoachRecordRow) => r.winPct),
    sdStat('premierships', 'Premierships', 'Prem', (r: CoachRecordRow) => r.premierships),
  ];
  return (
    <SdTable
      tableName="best-win-pct"
      columns={columns}
      rows={sortedBy(rows, (r) => r.rank, 'number', 'asc')}
      rowKey={(r) => String(r.coachId)}
      ariaLabel="Best win percentage"
    />
  );
}

// ---- family and father-son -----------------------------------------------------------------------------------------

/** `/records/family` leaderboard; the family name sits over its linked members and their games. */
export function FamilyTable({ rows }: { rows: FamilyRecordRow[] }) {
  const columns: SdColumn<FamilyRecordRow>[] = [
    rankCell<FamilyRecordRow>(),
    sdText('family', 'Family', (r: FamilyRecordRow) => (
      <>
        {r.familyName}
        <span className="ds-p4-notes ds-p4-members ds-muted" data-ds-col="members" data-ds-kind="text">
          {r.members.map((m, i) => (
            <span key={m.playerId}>
              {i > 0 && ', '}
              <Link href={playerPath(m.slug, m.playerId)}>{m.name}</Link>
              {' '}
              ({formatNumber(m.games)})
            </span>
          ))}
        </span>
      </>
    ), { rowHeader: true, hook: false }),
    sdStat('linkedMembers', 'Linked members', 'Members', (r: FamilyRecordRow) => r.linkedMembers),
    sdStat('combinedGames', 'Combined games', 'Games', (r: FamilyRecordRow) => r.combinedGames),
  ];
  return (
    <SdTable
      tableName="families"
      columns={columns}
      rows={sortedBy(rows, (r) => r.rank, 'number', 'asc')}
      rowKey={(r) => r.familyKey}
      ariaLabel="Family leaderboard"
    />
  );
}

const sideName = (playerId: number | null, slug: string | null, name: string) =>
  playerId !== null && slug ? <Link href={playerPath(slug, playerId)}>{name}</Link> : name;
/** A games figure of the father-son board: Classic's text. A side with no linked player prints the dash. */
const sideGames = (games: number | null) => (games !== null ? formatNumber(games) : <SdDash />);

/**
 * `/records/father-son`: games are TEXT here. A null means the side is not linked to an AFLDB player, not that a
 * statistic was not recorded (orchestrator ruling P4-O-01), so no `StatValue` and no not-recorded hook.
 */
export function FatherSonTable({ rows }: { rows: FatherSonRecordRow[] }) {
  const columns: SdColumn<FatherSonRecordRow>[] = [
    sdText('father', 'Father', (r: FatherSonRecordRow) => sideName(r.fatherPlayerId, r.fatherSlug, r.fatherName), { rowHeader: true }),
    sdText('fatherGames', 'Father games', (r: FatherSonRecordRow) => sideGames(r.fatherGames), { align: 'end' }),
    sdText('son', 'Son', (r: FatherSonRecordRow) => sideName(r.sonPlayerId, r.sonSlug, r.sonName)),
    sdText('sonGames', 'Son games', (r: FatherSonRecordRow) => sideGames(r.sonGames), { align: 'end' }),
    sdText('combinedGames', 'Combined games', (r: FatherSonRecordRow) => sideGames(r.combinedGames), { align: 'end' }),
  ];
  return (
    <SdTable
      tableName="father-son"
      columns={columns}
      rows={sortedBy(rows, (r) => r.combinedGames ?? -1, 'number', 'desc')}
      rowKey={(r) => String(r.id)}
      ariaLabel="Father–son selections"
    />
  );
}
