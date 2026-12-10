// components | Footy Record club hub statistic tables with hooks
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import type { ClubHubDesignProps } from '@/components/site-design/pages/types';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { ClubMatchRecordKind, ClubMatchRecordRow, ClubPremiershipRow } from '@/db/queries/clubs';
import type { ClubCoachRecordRow } from '@/db/queries/coaches';
import {
  clubPath,
  coachProfilePath,
  formatDate,
  formatNumber,
  formatPercentage,
  formatSpan,
  playerPath,
  seasonPath,
  venuePath,
} from '@/lib/format';
import { coachSlug } from '@/lib/slugs';

import { FrTable, sortedBy } from './fr-p3-parts';
import { FrClub } from './fr-parts';

type Season = ClubHubDesignProps['seasons'][number];
type Leader = ClubHubDesignProps['leaders'][number];
type ClubPlayer = ClubHubDesignProps['clubPlayers'][number];
type PremiershipPlayer = ClubHubDesignProps['premiershipPlayers'][number];
type Medallist = ClubHubDesignProps['brownlowMedallists'][number];

const venueCell = (row: { venueSlug: string | null; venueName: string }) =>
  row.venueSlug ? <Link href={venuePath(row.venueSlug)}>{row.venueName}</Link> : row.venueName;

const PREMIERSHIP_COLUMNS: DsColumn<ClubPremiershipRow>[] = [
  { key: 'year', label: 'Year', kind: 'text', render: (p) => p.year },
  { key: 'opponent', label: 'Opponent', kind: 'text', render: (p) => <FrClub slug={p.opponentSlug} fallback={p.opponentName} /> },
  { key: 'score', label: 'Score', kind: 'text', align: 'center', render: (p) => `${p.clubScore}–${p.opponentScore}` },
  { key: 'venue', label: 'Venue', kind: 'text', render: venueCell },
  { key: 'date', label: 'Date', kind: 'text', render: (p) => formatDate(p.matchDate) },
  { key: 'crowd', label: 'Crowd', kind: 'stat', value: (p) => p.crowd },
];

/** One row per Grand Final won, newest first (Classic's default sort). */
export function FrPremierships({ rows, caption }: { rows: ClubPremiershipRow[]; caption: string }) {
  return (
    <FrTable
      id="premierships"
      columns={PREMIERSHIP_COLUMNS}
      rows={sortedBy(rows, (p) => p.year, 'number', 'desc')}
      rowKey={(p) => p.year}
      ariaLabel="Premierships"
      caption={caption}
    />
  );
}

const RECORD_LABEL: Record<ClubMatchRecordKind, string> = {
  biggest_win: 'Biggest win',
  biggest_loss: 'Biggest loss',
  highest_score: 'Highest score',
  lowest_score: 'Lowest score',
  highest_scoring_match: 'Highest-scoring match',
  lowest_scoring_match: 'Lowest-scoring match',
};

function annotation(row: ClubMatchRecordRow): string {
  switch (row.kind) {
    case 'biggest_win':
      return `${formatNumber(row.value)}-point win`;
    case 'biggest_loss':
      return `${formatNumber(row.value)}-point loss`;
    case 'highest_score':
    case 'lowest_score':
      return `${formatNumber(row.clubScore)} points`;
    case 'highest_scoring_match':
    case 'lowest_scoring_match':
      return `${formatNumber(row.value)} points combined`;
  }
}

const RECORD_COLUMNS: DsColumn<ClubMatchRecordRow>[] = [
  {
    key: 'record',
    label: 'Record',
    kind: 'text',
    render: (r) => (
      <>
        {RECORD_LABEL[r.kind]}
        <span className="ds-fr-fact-note">{annotation(r)}</span>
      </>
    ),
  },
  { key: 'score', label: 'Score', kind: 'text', align: 'center', render: (r) => `${r.clubScore}–${r.opponentScore}` },
  { key: 'opponent', label: 'Opponent', kind: 'text', render: (r) => <FrClub slug={r.opponentSlug} fallback={r.opponentName} /> },
  { key: 'season', label: 'Season', kind: 'text', render: (r) => <Link href={seasonPath(r.season)}>{r.season}</Link> },
  { key: 'date', label: 'Date', kind: 'text', render: (r) => formatDate(r.matchDate) },
  { key: 'venue', label: 'Venue', kind: 'text', render: venueCell },
  { key: 'crowd', label: 'Crowd', kind: 'stat', value: (r) => r.crowd },
];

/** The headline match records in the query's fixed kind order; the row key is the record's label. */
export function FrClubRecords({ rows, caption }: { rows: ClubMatchRecordRow[]; caption: string }) {
  return (
    <FrTable
      id="club-records"
      columns={RECORD_COLUMNS}
      rows={rows}
      rowKey={(r) => RECORD_LABEL[r.kind]}
      ariaLabel="Club records"
      caption={caption}
    />
  );
}

type Ranked = Leader & { rank: number };

/** The most games or goals for the whole club, in the query's rank order (the rank is the row's place in it). */
export function FrLeaders({
  id,
  rows,
  order,
  caption,
}: {
  id: 'games-leaders' | 'goalkicking-leaders';
  rows: Leader[];
  order: 'games' | 'goals';
  caption: string;
}) {
  const games: DsColumn<Ranked> = { key: 'games', label: 'Games', kind: 'stat', value: (p) => p.games };
  const goals: DsColumn<Ranked> = { key: 'goals', label: 'Goals', kind: 'stat', value: (p) => p.goals };
  const columns: DsColumn<Ranked>[] = [
    {
      key: 'player',
      label: 'Player',
      kind: 'text',
      render: (p) => (
        <>
          <span className="ds-fr-rank">{p.rank}</span>
          <Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link>
        </>
      ),
    },
    { key: 'seasons', label: 'Seasons', kind: 'text', render: (p) => formatSpan(p.firstSeason, p.lastSeason) },
    ...(order === 'games' ? [games, goals] : [goals, games]),
  ];
  return (
    <FrTable
      id={id}
      columns={columns}
      rows={rows.map((p, i) => ({ ...p, rank: i + 1 }))}
      rowKey={(p) => p.id}
      ariaLabel={order === 'games' ? 'Games leaders' : 'Goalkicking leaders'}
      caption={caption}
    />
  );
}

const PLAYER_COLUMNS: DsColumn<ClubPlayer>[] = [
  { key: 'player', label: 'Player', kind: 'text', render: (p) => <Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link> },
  { key: 'years', label: 'Years', kind: 'text', render: (p) => formatSpan(p.firstSeason, p.lastSeason) },
  { key: 'games', label: 'Games', kind: 'stat', value: (p) => p.games },
  { key: 'goals', label: 'Goals', kind: 'stat', value: (p) => p.goals },
];

/** Every player the club has had, games descending (Classic's default sort), never truncated. */
export function FrClubPlayers({ rows, caption }: { rows: ClubPlayer[]; caption: string }) {
  return (
    <FrTable
      id="players"
      columns={PLAYER_COLUMNS}
      rows={sortedBy(rows, (p) => p.games, 'number', 'desc')}
      rowKey={(p) => p.id}
      ariaLabel="Players"
      caption={caption}
    />
  );
}

/** The players of each premiership side, newest season first; `goals` may be unrecorded. */
export function FrPremiershipPlayers({
  rows,
  hasLineage,
  clubRecordName,
  caption,
}: {
  rows: PremiershipPlayer[];
  hasLineage: boolean;
  clubRecordName: string;
  caption: string;
}) {
  const columns: DsColumn<PremiershipPlayer>[] = [
    { key: 'season', label: 'Season', kind: 'text', render: (p) => p.season },
    {
      key: 'player',
      label: 'Player',
      kind: 'text',
      render: (p) => (
        <>
          <Link href={playerPath(p.playerSlug, p.playerId)}>{p.playerName}</Link>
          {hasLineage && p.identityName !== clubRecordName && <span className="ds-fr-muted"> · {p.identityName}</span>}
        </>
      ),
    },
    { key: 'games', label: 'Games', kind: 'stat', value: (p) => p.games },
    { key: 'finals', label: 'Finals', kind: 'stat', value: (p) => p.finals },
    { key: 'goals', label: 'Goals', kind: 'stat', value: (p) => p.goals },
  ];
  return (
    <FrTable
      id="premiership-players"
      columns={columns}
      rows={sortedBy(rows, (p) => p.season, 'number', 'desc')}
      rowKey={(p) => `${p.season}-${p.playerId}`}
      ariaLabel="Premiership players"
      caption={caption}
    />
  );
}

/** Brownlow Medallists: the votes are Classic's own text (a Brownlow figure, never a statistic cell). */
export function FrBrownlowMedallists({
  rows,
  hasLineage,
  clubRecordName,
  caption,
}: {
  rows: Medallist[];
  hasLineage: boolean;
  clubRecordName: string;
  caption: string;
}) {
  const columns: DsColumn<Medallist>[] = [
    { key: 'year', label: 'Year', kind: 'text', render: (b) => b.season },
    {
      key: 'player',
      label: 'Player',
      kind: 'text',
      render: (b) => (
        <>
          <Link href={playerPath(b.playerSlug, b.playerId)}>{b.playerName}</Link>
          {hasLineage && b.identityName !== clubRecordName && <span className="ds-fr-muted"> · {b.identityName}</span>}
        </>
      ),
    },
    { key: 'award', label: 'Award', kind: 'text', render: () => 'Brownlow Medal' },
    { key: 'brownlowVotes', label: 'Votes', kind: 'brownlow', align: 'end', render: (b) => formatNumber(b.votes) },
  ];
  return (
    <FrTable
      id="brownlow-medallists"
      columns={columns}
      rows={rows}
      rowKey={(b) => `${b.season}-${b.playerId}`}
      ariaLabel="Brownlow Medallists"
      caption={caption}
    />
  );
}

/** Each coach's record for the club, most recent span first; the win percentage is a string and is tested before it is converted. */
export function FrCoachRecords({ rows, caption }: { rows: ClubCoachRecordRow[]; caption: string }) {
  const columns: DsColumn<ClubCoachRecordRow>[] = [
    {
      key: 'coach',
      label: 'Coach',
      kind: 'text',
      render: (r) => (
        <Link href={coachProfilePath({ slug: coachSlug(r.displayName), coachId: r.coachId })}>{r.displayName}</Link>
      ),
    },
    { key: 'span', label: 'Span', kind: 'text', render: (r) => formatSpan(r.firstSeason, r.lastSeason) },
    { key: 'games', label: 'Games', kind: 'stat', value: (r) => r.games },
    { key: 'wins', label: 'Wins', abbr: 'W', kind: 'stat', value: (r) => r.wins },
    { key: 'draws', label: 'Draws', abbr: 'D', kind: 'stat', value: (r) => r.draws },
    { key: 'losses', label: 'Losses', abbr: 'L', kind: 'stat', value: (r) => r.losses },
    { key: 'winPct', label: 'Win percentage', abbr: 'Win %', kind: 'stat', source: (r) => r.winPct, format: formatPercentage },
  ];
  return (
    <FrTable
      id="coach-records"
      columns={columns}
      rows={sortedBy(rows, (r) => r.lastSeason, 'number', 'desc')}
      rowKey={(r) => r.coachId}
      ariaLabel="Coaches"
      caption={caption}
    />
  );
}

/**
 * Season by season, newest first (Classic's default sort). On the continuing identity of a club with a lineage a
 * Played-as column names the era each season was played under; `identitySlug` is the row's own, never inferred.
 */
export function FrSeasonHistory({
  rows,
  showPlayedAs,
  clubSlug,
  caption,
}: {
  rows: Season[];
  showPlayedAs: boolean;
  clubSlug: string;
  caption: string;
}) {
  const RECORD = 'Record';
  const SCORING = 'Scoring';
  const columns: DsColumn<Season>[] = [
    { key: 'season', label: 'Season', kind: 'text', render: (s) => <Link href={seasonPath(s.season)}>{s.season}</Link> },
    ...(showPlayedAs
      ? [{
          key: 'playedAs',
          label: 'Played as',
          kind: 'text' as const,
          render: (s: Season) => (s.identitySlug === clubSlug
            ? <span className="ds-fr-muted">{s.identityName}</span>
            : <Link href={clubPath(s.identitySlug)}>{s.identityName}</Link>),
        }]
      : []),
    { key: 'played', label: 'Played', abbr: 'P', group: RECORD, kind: 'stat', value: (s) => s.played },
    { key: 'wins', label: 'Wins', abbr: 'W', group: RECORD, kind: 'stat', value: (s) => s.wins },
    { key: 'losses', label: 'Losses', abbr: 'L', group: RECORD, kind: 'stat', value: (s) => s.losses },
    { key: 'draws', label: 'Draws', abbr: 'D', group: RECORD, kind: 'stat', value: (s) => s.draws },
    { key: 'pointsFor', label: 'Points for', abbr: 'For', group: SCORING, kind: 'stat', value: (s) => s.pointsFor },
    { key: 'pointsAgainst', label: 'Points against', abbr: 'Agst', group: SCORING, kind: 'stat', value: (s) => s.pointsAgainst },
    {
      key: 'percentage',
      label: 'Percentage',
      abbr: '%',
      group: SCORING,
      kind: 'stat',
      source: (s) => s.percentage,
      format: formatPercentage,
    },
    { key: 'ladderRank', label: 'Position', abbr: 'Pos', kind: 'stat', value: (s) => s.ladderRank },
    {
      key: 'result',
      label: 'Result',
      kind: 'text',
      render: (s) => (s.seasonStatus === 'in_progress' ? (
        <span
          className="ds-fr-flag ds-fr-flag-warn"
          title={s.dataThroughDate ? `Provisional, as at ${formatDate(s.dataThroughDate)}` : undefined}
        >
          In progress
        </span>
      ) : (
        <>
          {s.isPremier && <strong>Premiers</strong>}
          {s.woodenSpoon && <span className="ds-fr-flag ds-fr-flag-warn">Wooden spoon</span>}
        </>
      )),
    },
  ];
  return (
    <FrTable
      id="season-history"
      columns={columns}
      rows={sortedBy(rows, (s) => s.season, 'number', 'desc')}
      rowKey={(s) => s.season}
      ariaLabel="Season history"
      caption={caption}
    />
  );
}
