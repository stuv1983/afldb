// components | Club Archive Brownlow leaders, winners, multiple winners and vote count tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Dash, openingOrder } from '@/components/site-design/club-archive/pages/p3-parts';
import { P4Table, PlayerLink, Rank } from '@/components/site-design/club-archive/pages/p4-parts';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type {
  BrownlowLeaderRow,
  BrownlowSeasonCountRow,
  BrownlowWinnerRow,
  MultipleBrownlowWinnerRow,
} from '@/db/queries/brownlow';
import { clubPath, formatNumber } from '@/lib/format';

/*
 * Brownlow figures are Classic's own text through Classic's own formatter, as `brownlow` cells: never `StatValue`, never
 * a not-recorded hook. An absent vote rank is Classic's dash; a medal count of 0 is Classic's dash (no medal); the
 * vote totals print raw or through `formatNumber` exactly as each Classic table does. Only the games counts are
 * statistics (P4-I-9): null is "not rec.", 0 is 0.
 */

const brownlowSeason = (season: number) => <Link href={`/brownlow/${season}`}>{season}</Link>;

const leaderColumns: DsColumn<BrownlowLeaderRow>[] = [
  { key: 'rank', label: '#', kind: 'text', render: (r) => <Rank value={r.rank} /> },
  { key: 'player', label: 'Player', kind: 'text', rowHeader: true, render: (r) => <PlayerLink slug={r.slug} id={r.playerId} name={r.displayName} /> },
  { key: 'votes', label: 'Votes', kind: 'brownlow', align: 'end', render: (r) => <strong>{formatNumber(r.votes)}</strong> },
  { key: 'medals', label: 'Medals', kind: 'brownlow', align: 'end', render: (r) => (r.medals > 0 ? String(r.medals) : '—') },
  { key: 'games', label: 'Games', kind: 'stat', value: (r) => r.games },
];

/** Career vote leaders, `rank` ascending (a copy), rows keyed by player id. */
export function LeadersTable({ rows }: { rows: BrownlowLeaderRow[] }) {
  return (
    <P4Table
      id="leaders"
      columns={leaderColumns}
      rows={openingOrder(rows, (r) => r.rank, 'number', 'asc')}
      rowKey={(r) => String(r.playerId)}
      ariaLabel="Most career Brownlow votes"
      caption="Most career Brownlow votes"
    />
  );
}

const winnerColumns: DsColumn<BrownlowWinnerRow>[] = [
  { key: 'season', label: 'Season', kind: 'text', render: (r) => brownlowSeason(r.season) },
  { key: 'winner', label: 'Winner', kind: 'text', rowHeader: true, render: (r) => <PlayerLink slug={r.slug} id={r.playerId} name={r.displayName} /> },
  { key: 'club', label: 'Club', kind: 'text', render: (r) => (r.clubSlug ? <Link href={clubPath(r.clubSlug)}>{r.clubName}</Link> : <Dash />) },
  { key: 'votes', label: 'Votes', kind: 'brownlow', align: 'end', render: (r) => String(r.votes) },
];

/** Winners by season, newest first, rows keyed `<season>-<playerId>`. A table of text and Brownlow cells: no glyph key. */
export function WinnersBySeasonTable({ rows, seasonCount }: { rows: BrownlowWinnerRow[]; seasonCount: number }) {
  return (
    <P4Table
      id="winners"
      columns={winnerColumns}
      rows={openingOrder(rows, (r) => r.season, 'number', 'desc')}
      rowKey={(r) => `${r.season}-${r.playerId}`}
      ariaLabel="Winners by season"
      caption={`${rows.length} winners across ${seasonCount} seasons`}
    />
  );
}

const multipleColumns: DsColumn<MultipleBrownlowWinnerRow>[] = [
  { key: 'player', label: 'Player', kind: 'text', rowHeader: true, render: (r) => <PlayerLink slug={r.slug} id={r.playerId} name={r.displayName} /> },
  { key: 'medals', label: 'Medals', kind: 'stat', value: (r) => r.medals },
  {
    key: 'seasons',
    label: 'Seasons',
    kind: 'text',
    render: (r) => r.seasons.map((season, i) => (
      <span key={season}>
        {brownlowSeason(season)}
        {i < r.seasons.length - 1 ? ', ' : ''}
      </span>
    )),
  },
];

/** Players with more than one medal, most medals first (Classic's opening sort over the query's order). */
export function MultipleWinnersTable({ rows }: { rows: MultipleBrownlowWinnerRow[] }) {
  return (
    <P4Table
      id="multiple"
      columns={multipleColumns}
      rows={openingOrder(rows, (r) => r.medals, 'number', 'desc')}
      rowKey={(r) => String(r.playerId)}
      ariaLabel="Players with more than one Brownlow Medal"
      caption="Players with more than one Brownlow Medal"
    />
  );
}

const voteCountColumns: DsColumn<BrownlowSeasonCountRow>[] = [
  { key: 'voteRank', label: 'Vote rank', abbr: 'Rank', kind: 'brownlow', align: 'end', render: (r) => r.voteRank ?? '—' },
  { key: 'player', label: 'Player', kind: 'text', rowHeader: true, render: (r) => <PlayerLink slug={r.slug} id={r.playerId} name={r.displayName} /> },
  { key: 'votes', label: 'Votes', kind: 'brownlow', align: 'end', render: (r) => <strong>{String(r.votes)}</strong> },
  { key: 'games', label: 'Games', kind: 'stat', value: (r) => r.games },
  {
    key: 'status',
    label: 'Status',
    kind: 'text',
    render: (r) => (
      <>
        {r.isWinner && <strong className="ds-ca-winner">Winner</strong>}
        {r.isIneligible && <span className="ds-ca-badge">Recorded ineligible</span>}
      </>
    ),
  },
];

/** The full vote count of a season, by vote rank (a missing rank last), rows keyed by player id. */
export function VoteCountTable({ rows }: { rows: BrownlowSeasonCountRow[] }) {
  return (
    <P4Table
      id="vote-count"
      columns={voteCountColumns}
      rows={openingOrder(rows, (r) => r.voteRank ?? 9999, 'number', 'asc')}
      rowKey={(r) => String(r.playerId)}
      ariaLabel="Full vote count"
      caption={`${rows.length} players polled votes`}
    />
  );
}
