// components | Club Archive after the siren, coach, family and father son boards
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { openingOrder } from '@/components/site-design/club-archive/pages/p3-parts';
import { P4Table, PlayerLink, Rank } from '@/components/site-design/club-archive/pages/p4-parts';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { AfterSirenOccurrence, AfterSirenRecordRow } from '@/db/queries/after-siren';
import type { CoachRecordRow } from '@/db/queries/coaches';
import type { FamilyRecordRow, FatherSonRecordRow } from '@/db/queries/family-records';
import {
  coachProfilePath,
  formatDate,
  formatNumber,
  formatPercentage,
  formatSpan,
  matchPath,
  playerPath,
  seasonPath,
} from '@/lib/format';
import { coachSlug } from '@/lib/slugs';

// ---- After the siren (no AFLDB Round aside anywhere on this page: E4) ---------------------------------------------

const EFFECT_LABEL: Record<AfterSirenOccurrence['kickEffect'], string | null> = {
  won: 'won the match',
  drew: 'drew the match',
  none: null,
};

/** One recorded kick: the source's round (linked to the match when it resolved), the season, opponent, date and effect. */
function Occurrence({ occurrence }: { occurrence: AfterSirenOccurrence }) {
  const effect = EFFECT_LABEL[occurrence.kickEffect];
  return (
    <div className="ds-ca-occurrence">
      {occurrence.matchId !== null
        ? <Link href={matchPath(occurrence.matchId)}>{occurrence.roundRaw}</Link>
        : occurrence.roundRaw}
      {' '}
      <Link href={seasonPath(occurrence.season)}>{occurrence.season}</Link>
      {occurrence.opponentName && <> vs {occurrence.opponentName}</>}
      {occurrence.matchDate && <> · {formatDate(occurrence.matchDate)}</>}
      {effect && <> · {effect}</>}
    </div>
  );
}

const playerColumn: DsColumn<AfterSirenRecordRow> = {
  key: 'player',
  label: 'Player',
  kind: 'text',
  rowHeader: true,
  render: (r) => <PlayerLink slug={r.slug} id={r.playerId} name={r.displayName} />,
};

const attemptColumns: DsColumn<AfterSirenRecordRow>[] = [
  playerColumn,
  {
    key: 'occurrences',
    label: 'First and latest attempt',
    kind: 'text',
    render: (r) => (
      <>
        <Occurrence occurrence={r.firstAttempt} />
        {r.lastAttempt.matchId !== r.firstAttempt.matchId && <Occurrence occurrence={r.lastAttempt} />}
      </>
    ),
  },
  { key: 'attempts', label: 'Attempts', kind: 'stat', value: (r) => r.attempts },
  { key: 'goals', label: 'Goals', kind: 'stat', value: (r) => r.goals },
  { key: 'behinds', label: 'Behinds', kind: 'stat', value: (r) => r.behinds },
  { key: 'misses', label: 'Misses', kind: 'stat', value: (r) => r.misses },
];

const goalColumns: DsColumn<AfterSirenRecordRow>[] = [
  playerColumn,
  {
    key: 'occurrences',
    label: 'First and latest goal',
    kind: 'text',
    render: (r) => (
      <>
        {r.firstGoal && <Occurrence occurrence={r.firstGoal} />}
        {r.lastGoal && r.lastGoal.matchId !== r.firstGoal?.matchId && <Occurrence occurrence={r.lastGoal} />}
      </>
    ),
  },
  { key: 'goals', label: 'Goals', kind: 'stat', value: (r) => r.goals },
  { key: 'goalsToWin', label: 'To win', kind: 'stat', value: (r) => r.goalsToWin },
  { key: 'goalsToDraw', label: 'To draw', kind: 'stat', value: (r) => r.goalsToDraw },
];

/** Most attempts: Classic's top 50 by attempts, a copy opened in the table's own order. */
export function SirenAttemptsTable({ rows }: { rows: AfterSirenRecordRow[] }) {
  return (
    <P4Table
      id="most-attempts"
      columns={attemptColumns}
      rows={openingOrder(rows, (r) => r.attempts, 'number', 'desc')}
      rowKey={(r) => String(r.playerId)}
      ariaLabel="Most after-the-siren attempts"
    />
  );
}

/** Most goals: rows with a goal only, as the page passes them. */
export function SirenGoalsTable({ rows }: { rows: AfterSirenRecordRow[] }) {
  return (
    <P4Table
      id="most-goals"
      columns={goalColumns}
      rows={openingOrder(rows, (r) => r.goals, 'number', 'desc')}
      rowKey={(r) => String(r.playerId)}
      ariaLabel="Most after-the-siren goals"
    />
  );
}

// ---- Coach records ------------------------------------------------------------------------------------------------

/** Every name links to the COACH page, player-linked or not (AFLDB-ISSUE-170 Stage 1E), as Classic's `coachCell` does. */
const coachColumn: DsColumn<CoachRecordRow> = {
  key: 'coach',
  label: 'Coach',
  kind: 'text',
  rowHeader: true,
  render: (r) => <Link href={coachProfilePath({ slug: coachSlug(r.displayName), coachId: r.coachId })}>{r.displayName}</Link>,
};
const rankColumn: DsColumn<CoachRecordRow> = { key: 'rank', label: '#', kind: 'text', render: (r) => <Rank value={r.rank} /> };
const spanColumn: DsColumn<CoachRecordRow> = {
  key: 'span',
  label: 'Seasons',
  kind: 'text',
  render: (r) => formatSpan(r.firstSeason, r.lastSeason),
};
const gamesColumn: DsColumn<CoachRecordRow> = { key: 'games', label: 'Games', kind: 'stat', value: (r) => r.games };
// `winPct` is a string from `round(...)::numeric`: tested for null on the source, then Classic's formatter, so `'0.0'` is a value.
const winPctColumn: DsColumn<CoachRecordRow> = {
  key: 'winPct',
  label: 'Win percentage',
  abbr: 'Win %',
  kind: 'stat',
  source: (r) => r.winPct,
  format: formatPercentage,
};
const premiershipsColumn: DsColumn<CoachRecordRow> = {
  key: 'premierships',
  label: 'Premierships',
  abbr: 'Prem',
  kind: 'stat',
  value: (r) => r.premierships,
};

const gamesBoardColumns: DsColumn<CoachRecordRow>[] = [
  rankColumn,
  coachColumn,
  spanColumn,
  gamesColumn,
  { key: 'record', label: 'Won, lost, drawn', abbr: 'W–L–D', kind: 'text', align: 'end', render: (r) => `${r.wins}–${r.losses}–${r.draws}` },
  winPctColumn,
  { key: 'finals', label: 'Finals', kind: 'stat', value: (r) => r.finals },
  { key: 'grandFinals', label: 'Grand Finals', abbr: 'GF', kind: 'stat', value: (r) => r.grandFinals },
  premiershipsColumn,
];

const winPctBoardColumns: DsColumn<CoachRecordRow>[] = [rankColumn, coachColumn, spanColumn, gamesColumn, winPctColumn, premiershipsColumn];

/** Most games coached, `rank` ascending (Classic's opening sort, on a copy). */
export function CoachGamesTable({ rows }: { rows: CoachRecordRow[] }) {
  return (
    <P4Table
      id="most-games"
      columns={gamesBoardColumns}
      rows={openingOrder(rows, (r) => r.rank, 'number', 'asc')}
      rowKey={(r) => String(r.coachId)}
      ariaLabel="Most games coached"
    />
  );
}

/** Best win percentage (the page's minimum applies upstream), `rank` ascending. */
export function CoachWinPctTable({ rows }: { rows: CoachRecordRow[] }) {
  return (
    <P4Table
      id="best-win-pct"
      columns={winPctBoardColumns}
      rows={openingOrder(rows, (r) => r.rank, 'number', 'asc')}
      rowKey={(r) => String(r.coachId)}
      ariaLabel="Best win percentage"
    />
  );
}

// ---- Family and father-son (no ClubIdentity, no database-reading module: R9-388-14) ---------------------------------

const familyColumns: DsColumn<FamilyRecordRow>[] = [
  { key: 'rank', label: '#', kind: 'text', render: (r) => <Rank value={r.rank} /> },
  { key: 'family', label: 'Family', kind: 'text', rowHeader: true, render: (r) => r.familyName },
  {
    key: 'members',
    label: 'Linked members and career games',
    kind: 'text',
    render: (r) => (
      <span className="ds-ca-members">
        {r.members.map((m, i) => (
          <span key={m.playerId}>
            {i > 0 && ', '}
            <Link href={playerPath(m.slug, m.playerId)}>{m.name}</Link>
            {' '}
            ({formatNumber(m.games)})
          </span>
        ))}
      </span>
    ),
  },
  { key: 'linkedMembers', label: 'Linked members', abbr: 'Members', kind: 'stat', value: (r) => r.linkedMembers },
  { key: 'combinedGames', label: 'Combined games', kind: 'stat', value: (r) => r.combinedGames },
];

/** The family leaderboard, `rank` ascending; rows keyed by family key (fixture ids are the keys). */
export function FamilyTable({ rows }: { rows: FamilyRecordRow[] }) {
  return (
    <P4Table
      id="families"
      columns={familyColumns}
      rows={openingOrder(rows, (r) => r.rank, 'number', 'asc')}
      rowKey={(r) => r.familyKey}
      ariaLabel="Family leaderboard"
    />
  );
}

/** A player side of a selection: a link when AFLDB matched the player, else the name as recorded (never an invented link). */
function side(playerId: number | null, slug: string | null, name: string) {
  return playerId !== null && slug ? <Link href={playerPath(slug, playerId)}>{name}</Link> : name;
}

/**
 * A games count where NULL means the side is not linked to an AFLDB player, not a statistic that was not recorded
 * (ruling P4-O-01): Classic's own text, `formatNumber` or its dash, and never a statistic cell.
 */
const sideGames = (games: number | null): string => (games !== null ? formatNumber(games) : '—');

const fatherSonColumns: DsColumn<FatherSonRecordRow>[] = [
  { key: 'father', label: 'Father', kind: 'text', rowHeader: true, render: (r) => side(r.fatherPlayerId, r.fatherSlug, r.fatherName) },
  { key: 'fatherGames', label: 'Father games', kind: 'text', align: 'end', render: (r) => sideGames(r.fatherGames) },
  { key: 'son', label: 'Son', kind: 'text', render: (r) => side(r.sonPlayerId, r.sonSlug, r.sonName) },
  { key: 'sonGames', label: 'Son games', kind: 'text', align: 'end', render: (r) => sideGames(r.sonGames) },
  { key: 'combinedGames', label: 'Combined games', kind: 'text', align: 'end', render: (r) => sideGames(r.combinedGames) },
];

/** Father-son selections by combined games, descending; an unlinked side has no combined total (`-1` sorts last, as Classic's). */
export function FatherSonTable({ rows }: { rows: FatherSonRecordRow[] }) {
  return (
    <P4Table
      id="father-son"
      columns={fatherSonColumns}
      rows={openingOrder(rows, (r) => r.combinedGames ?? -1, 'number', 'desc')}
      rowKey={(r) => String(r.id)}
      ariaLabel="Father–son selections"
    />
  );
}
