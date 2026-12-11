// components | Stats Desk P4 Brownlow tables and filter forms
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import {
  SdTable,
  sdStat,
  sdText,
  sortedBy,
  type SdColumn,
} from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { SdDash } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import type {
  BrownlowLeaderRow,
  BrownlowSeasonCountRow,
  BrownlowWinnerRow,
  MultipleBrownlowWinnerRow,
} from '@/db/queries/brownlow';
import { clubPath, formatNumber, playerPath } from '@/lib/format';

/**
 * A Brownlow figure column: the text Classic prints, in a `brownlow` cell. It never goes through `StatValue` and never
 * carries a not-recorded hook, because a Brownlow absence has several meanings (no medal, not verified, not collected).
 */
const brownlowColumn = <Row,>(key: string, label: string, render: (row: Row) => React.ReactNode): SdColumn<Row> => ({
  key,
  label,
  kind: 'brownlow',
  align: 'end',
  render,
});

const playerHead = <Row extends { slug: string; playerId: number; displayName: string }>(): SdColumn<Row> =>
  sdText('player', 'Player', (r: Row) => <Link href={playerPath(r.slug, r.playerId)}>{r.displayName}</Link>, {
    rowHeader: true,
    hook: false,
  });

/** `/brownlow` career vote leaders by rank (a copy). Votes and medals are Brownlow text; games is a statistic (P4-I-9). */
export function LeadersTable({ rows }: { rows: BrownlowLeaderRow[] }) {
  const columns: SdColumn<BrownlowLeaderRow>[] = [
    sdText('rank', '#', (r: BrownlowLeaderRow) => r.rank, { align: 'end' }),
    playerHead<BrownlowLeaderRow>(),
    brownlowColumn('votes', 'Votes', (r: BrownlowLeaderRow) => <strong>{formatNumber(r.votes)}</strong>),
    brownlowColumn('medals', 'Medals', (r: BrownlowLeaderRow) => (r.medals > 0 ? r.medals : '—')),
    sdStat('games', 'Games', undefined, (r: BrownlowLeaderRow) => r.games),
  ];
  return (
    <SdTable
      tableName="leaders"
      columns={columns}
      rows={sortedBy(rows, (r) => r.rank, 'number', 'asc')}
      rowKey={(r) => String(r.playerId)}
      ariaLabel="Career Brownlow vote leaders"
      caption="Most career Brownlow votes"
    />
  );
}

/** `/brownlow` winners by season, newest first (a copy). The key is `<season>-<player id>`, as Classic's rows. */
export function WinnersTable({ rows, seasonCount }: { rows: BrownlowWinnerRow[]; seasonCount: number }) {
  const columns: SdColumn<BrownlowWinnerRow>[] = [
    sdText('season', 'Season', (r: BrownlowWinnerRow) => <Link href={`/brownlow/${r.season}`}>{r.season}</Link>),
    sdText('winner', 'Winner', (r: BrownlowWinnerRow) => <Link href={playerPath(r.slug, r.playerId)}>{r.displayName}</Link>, {
      rowHeader: true,
      hook: false,
    }),
    sdText('club', 'Club', (r: BrownlowWinnerRow) => (r.clubSlug ? <Link href={clubPath(r.clubSlug)}>{r.clubName}</Link> : <SdDash />)),
    brownlowColumn('votes', 'Votes', (r: BrownlowWinnerRow) => r.votes),
  ];
  return (
    <SdTable
      tableName="winners"
      columns={columns}
      rows={sortedBy(rows, (r) => r.season, 'number', 'desc')}
      rowKey={(r) => `${r.season}-${r.playerId}`}
      ariaLabel="Brownlow winners by season"
      caption={`${rows.length} winners across ${seasonCount} seasons`}
    />
  );
}

/** `/brownlow` players with more than one medal, most medals first (a copy); each season links to its count. */
export function MultipleTable({ rows }: { rows: MultipleBrownlowWinnerRow[] }) {
  const columns: SdColumn<MultipleBrownlowWinnerRow>[] = [
    playerHead<MultipleBrownlowWinnerRow>(),
    sdStat('medals', 'Medals', undefined, (r: MultipleBrownlowWinnerRow) => r.medals),
    sdText('seasons', 'Seasons', (r: MultipleBrownlowWinnerRow) => (
      <>
        {r.seasons.map((season, i) => (
          <span key={season}>
            <Link href={`/brownlow/${season}`}>{season}</Link>
            {i < r.seasons.length - 1 ? ', ' : ''}
          </span>
        ))}
      </>
    )),
  ];
  return (
    <SdTable
      tableName="multiple"
      columns={columns}
      rows={sortedBy(rows, (r) => r.medals, 'number', 'desc')}
      rowKey={(r) => String(r.playerId)}
      ariaLabel="Players with more than one Brownlow Medal"
      caption="Players with more than one Brownlow Medal"
    />
  );
}

/**
 * `/brownlow/[year]` full vote count in vote-rank order (null rank last, a copy). The rank and votes are Brownlow text,
 * Classic's own (a missing rank prints Classic's dash, never a not-recorded hook); games is a statistic: null is not
 * recorded and 0 is a real zero (P4-I-9). The status says Winner or Recorded ineligible.
 */
export function VoteCountTable({ rows }: { rows: BrownlowSeasonCountRow[] }) {
  const columns: SdColumn<BrownlowSeasonCountRow>[] = [
    brownlowColumn('voteRank', 'Vote rank', (r: BrownlowSeasonCountRow) => r.voteRank ?? '—'),
    playerHead<BrownlowSeasonCountRow>(),
    brownlowColumn('votes', 'Votes', (r: BrownlowSeasonCountRow) => <strong>{r.votes}</strong>),
    sdStat('games', 'Games', undefined, (r: BrownlowSeasonCountRow) => r.games),
    sdText('status', 'Status', (r: BrownlowSeasonCountRow) => (
      <>
        {r.isWinner && <strong>Winner</strong>}
        {r.isIneligible && <span className="ds-tag ds-tag-warn">Recorded ineligible</span>}
      </>
    )),
  ];
  return (
    <SdTable
      tableName="vote-count"
      columns={columns}
      rows={sortedBy(rows, (r) => r.voteRank ?? 9999, 'number', 'asc')}
      rowKey={(r) => String(r.playerId)}
      ariaLabel="Full vote count"
      caption={`${rows.length} players polled votes`}
    />
  );
}
