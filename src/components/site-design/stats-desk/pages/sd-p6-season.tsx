// components | Stats Desk P6 AFLW season page columns for the ladder and the leading goalkickers
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import {
  p6n, type P6Column, type P6LadderRow, type P6PlayerListRow,
} from '@/components/site-design/stats-desk/pages/sd-p6-parts';
import { aflwClubPath, aflwPlayerPath, formatPercentage } from '@/lib/format';

/**
 * A ladder table. The club is the row identity (the whole cell, with Classic's ` · Premier` mark, is one text figure), then
 * the rank and the record. Every figure is a recorded number; the percentage is Classic's text (a dash when it has none).
 */
export const ladderColumns = (premierCode: string | null): P6Column<P6LadderRow>[] => [
  {
    key: 'club', label: 'Club', kind: 'text', head: true,
    render: (r) => (
      <>
        <Link href={aflwClubPath(r.teamCode)}>{r.clubName}</Link>
        {premierCode === r.teamCode && <strong> · Premier</strong>}
      </>
    ),
  },
  { key: 'rank', label: '#', title: 'Ladder position', kind: 'stat', render: (r) => p6n(r.ladderRank) },
  { key: 'played', label: 'P', title: 'Played', kind: 'stat', render: (r) => p6n(r.played) },
  { key: 'wins', label: 'W', title: 'Wins', kind: 'stat', render: (r) => p6n(r.wins) },
  { key: 'draws', label: 'D', title: 'Draws', kind: 'stat', render: (r) => p6n(r.draws) },
  { key: 'losses', label: 'L', title: 'Losses', kind: 'stat', render: (r) => p6n(r.losses) },
  { key: 'for', label: 'For', kind: 'stat', render: (r) => p6n(r.pointsFor) },
  { key: 'against', label: 'Against', kind: 'stat', render: (r) => p6n(r.pointsAgainst) },
  { key: 'pct', label: '%', kind: 'text', end: true, render: (r) => formatPercentage(r.percentage) },
  { key: 'pts', label: 'Pts', title: 'Premiership points', kind: 'stat', render: (r) => <strong>{p6n(r.premiershipPoints)}</strong> },
];

export const leaderColumns: P6Column<P6PlayerListRow>[] = [
  {
    key: 'player', label: 'Player', kind: 'text', head: true,
    render: (p) => <Link href={aflwPlayerPath(p.slug)}>{p.displayName}</Link>,
  },
  { key: 'clubs', label: 'Clubs', kind: 'text', render: (p) => p.clubNames ?? '—' },
  { key: 'games', label: 'Career games', kind: 'stat', render: (p) => p6n(p.games) },
  { key: 'goals', label: 'Career goals', kind: 'stat', render: (p) => p6n(p.goals) },
];
