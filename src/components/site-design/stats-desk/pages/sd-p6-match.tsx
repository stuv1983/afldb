// components | Stats Desk P6 AFLW match page columns for the team sheets and the scoring progression
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { StatValue } from '@/components/site-design/primitives/StatValue';
import {
  p6n, type P6Column, type P6MatchPlayerRow, type P6ScoringRow,
} from '@/components/site-design/stats-desk/pages/sd-p6-parts';
import { aflwEventClubLabel } from '@/lib/aflw-club-label';
import { aflwClubPath, aflwPlayerPath, formatNumber } from '@/lib/format';

/** Classic's team sheet columns, in its order. Metres gained and fantasy points are text figures (a minus must survive). */
export const teamSheetColumns: P6Column<P6MatchPlayerRow>[] = [
  { key: 'jumper', label: '#', title: 'Jumper number', kind: 'text', end: true, render: (p) => p.jumperNumber },
  {
    key: 'player', label: 'Player', kind: 'text', head: true,
    render: (p) => <Link href={aflwPlayerPath(p.playerSlug)}>{p.playerName}</Link>,
  },
  { key: 'pos', label: 'Pos', title: 'Position', kind: 'text', render: (p) => <span className="ds-muted">{p.position}</span> },
  { key: 'goals', label: 'G', title: 'Goals', kind: 'stat', render: (p) => p6n(p.goals) },
  { key: 'behinds', label: 'B', title: 'Behinds', kind: 'stat', render: (p) => p6n(p.behinds) },
  { key: 'kicks', label: 'K', title: 'Kicks', kind: 'stat', render: (p) => p6n(p.kicks) },
  { key: 'handballs', label: 'H', title: 'Handballs', kind: 'stat', render: (p) => p6n(p.handballs) },
  { key: 'disposals', label: 'D', title: 'Disposals', kind: 'stat', render: (p) => p6n(p.disposals) },
  { key: 'contested', label: 'CP', title: 'Contested possessions', kind: 'stat', render: (p) => p6n(p.contested) },
  { key: 'marks', label: 'M', title: 'Marks', kind: 'stat', render: (p) => p6n(p.marks) },
  { key: 'tackles', label: 'T', title: 'Tackles', kind: 'stat', render: (p) => p6n(p.tackles) },
  { key: 'hitouts', label: 'HO', title: 'Hitouts', kind: 'stat', render: (p) => p6n(p.hitouts) },
  { key: 'metres', label: 'Metres', kind: 'text', end: true, render: (p) => formatNumber(p.metresGained) },
  { key: 'fantasy', label: 'FP', title: 'Fantasy points', kind: 'text', end: true, render: (p) => p.fantasyPoints },
];

/**
 * The scoring progression columns. The source names a scorer only up to 2021, so the column is present only when the match
 * names scorers; a blank scorer there is "not recorded" (the glyph and its key), never an empty cell and never zero.
 */
export const scoringColumns = (
  namesScorers: boolean,
  periodLabels: readonly string[],
  sides: { homeTeamCode: string; awayTeamCode: string } = { homeTeamCode: '', awayTeamCode: '' },
): P6Column<P6ScoringRow>[] => [
  {
    key: 'quarter', label: 'Qtr', title: 'Quarter', kind: 'text',
    render: (e) => periodLabels[e.period - 1] ?? `Period ${e.period}`,
  },
  { key: 'clock', label: 'Clock', kind: 'text', end: true, render: (e) => e.clock },
  {
    // ISSUE-400: a null club name reads as the side it belongs to (by team code), never an empty link.
    key: 'club', label: 'Club', kind: 'text',
    render: (e) => (
      <Link href={aflwClubPath(e.teamCode)}>
        {aflwEventClubLabel(e.clubName, e.teamCode, sides.homeTeamCode, sides.awayTeamCode)}
      </Link>
    ),
  },
  { key: 'event', label: 'Score', kind: 'text', render: (e) => e.eventType },
  ...(namesScorers
    ? [{
      key: 'scorer', label: 'Scorer', kind: 'stat' as const,
      render: (e: P6ScoringRow) => (e.playerName !== '' ? e.playerName : <StatValue value={null} glyph="nr" />),
    }]
    : []),
  {
    key: 'progressive', label: 'Progressive', kind: 'text', end: true,
    render: (e) => `${e.homeGoals}.${e.homeBehinds} – ${e.awayGoals}.${e.awayBehinds}`,
  },
];
