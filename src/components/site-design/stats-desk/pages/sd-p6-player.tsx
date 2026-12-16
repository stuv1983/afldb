// components | Stats Desk P6 AFLW player page columns and rows for the career and match tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import {
  p6n, type P6Column, type P6PlayerMatchRow, type P6PlayerProfile, type P6PlayerSeasonRow,
} from '@/components/site-design/stats-desk/pages/sd-p6-parts';
import {
  aflwClubPath, aflwMatchPath, aflwSeasonPath, formatAverage, formatDate, formatNumber, formatRoundShort,
} from '@/lib/format';

/** One line of the career table: a label, the career total and the per-game figure (both text, so a negative keeps its sign). */
export type CareerLine = { label: string; value: number };

/** Classic's twelve career lines, in its order. Every AFLW statistic is a recorded number, so none is "not recorded". */
export const careerLines = (player: P6PlayerProfile): CareerLine[] => [
  { label: 'Kicks', value: player.kicks },
  { label: 'Handballs', value: player.handballs },
  { label: 'Disposals', value: player.disposals },
  { label: 'Contested possessions', value: player.contested },
  { label: 'Metres gained', value: player.metresGained },
  { label: 'Marks', value: player.marks },
  { label: 'Tackles', value: player.tackles },
  { label: 'Hitouts', value: player.hitouts },
  { label: 'Goals', value: player.goals },
  { label: 'Behinds', value: player.behinds },
  { label: 'Score points', value: player.scorePoints },
  { label: 'Fantasy points', value: player.fantasyPoints },
];

export const careerColumns = (games: number): P6Column<CareerLine>[] => [
  { key: 'label', label: 'Statistic', kind: 'group', head: true, render: (line) => line.label },
  { key: 'total', label: 'Total', kind: 'text', end: true, render: (line) => formatNumber(line.value) },
  { key: 'perGame', label: 'Per game', kind: 'text', end: true, render: (line) => formatAverage(line.value, games) },
];

/** One line of the playing record. */
export type RecordLine = { label: string; value: string };

export const recordLines = (player: P6PlayerProfile): RecordLine[] => [
  { label: 'Debut', value: formatDate(player.debutDate) },
  { label: 'Most recent match', value: formatDate(player.lastMatchDate) },
  { label: 'Win–draw–loss', value: `${player.wins}–${player.draws}–${player.losses}` },
  { label: 'Finals', value: formatNumber(player.finals) },
  { label: 'Premierships', value: formatNumber(player.premierships) },
  { label: 'Most goals in a match', value: formatNumber(player.bestGoalsGame) },
  { label: 'Most disposals in a match', value: formatNumber(player.bestDisposalsGame) },
];

export const recordColumns: P6Column<RecordLine>[] = [
  { key: 'label', label: 'Record', kind: 'group', head: true, render: (line) => line.label },
  { key: 'value', label: 'Value', kind: 'text', end: true, render: (line) => line.value },
];

export const seasonColumns: P6Column<P6PlayerSeasonRow>[] = [
  {
    key: 'season', label: 'Season', kind: 'text', head: true,
    render: (s) => <Link href={aflwSeasonPath(s.seasonKey)}>{s.seasonLabel}</Link>,
  },
  { key: 'club', label: 'Club', kind: 'text', render: (s) => <Link href={aflwClubPath(s.teamCode)}>{s.clubName}</Link> },
  { key: 'games', label: 'Games', title: 'Games played', kind: 'stat', render: (s) => p6n(s.games) },
  { key: 'wdl', label: 'W–D–L', kind: 'text', end: true, render: (s) => `${s.wins}–${s.draws}–${s.losses}` },
  { key: 'goals', label: 'Goals', kind: 'stat', render: (s) => p6n(s.goals) },
  { key: 'disposals', label: 'Disposals', kind: 'stat', render: (s) => p6n(s.disposals) },
  { key: 'marks', label: 'Marks', kind: 'stat', render: (s) => p6n(s.marks) },
  { key: 'tackles', label: 'Tackles', kind: 'stat', render: (s) => p6n(s.tackles) },
  { key: 'finals', label: 'Finals', kind: 'stat', render: (s) => p6n(s.finals) },
];

export const matchColumns: P6Column<P6PlayerMatchRow>[] = [
  {
    key: 'date', label: 'Date', kind: 'text', head: true,
    render: (m) => <Link href={aflwMatchPath(m.matchKey)}>{formatDate(m.matchDate)}</Link>,
  },
  { key: 'season', label: 'Season', kind: 'text', render: (m) => m.seasonLabel },
  { key: 'round', label: 'Round', kind: 'text', render: (m) => formatRoundShort(m.roundType, m.roundNumber, m.roundCode) },
  { key: 'opponent', label: 'Opponent', kind: 'text', render: (m) => <Link href={aflwClubPath(m.opponentCode)}>{m.opponentName}</Link> },
  {
    key: 'result', label: 'Result', kind: 'text',
    render: (m) => (
      <>
        <span className="ds-p6-outcome" data-outcome={m.outcome}>{m.outcome}</span>
        {' '}
        <span className="ds-muted">{m.pointsFor}–{m.pointsAgainst}</span>
      </>
    ),
  },
  { key: 'goals', label: 'G', title: 'Goals', kind: 'stat', render: (m) => p6n(m.goals) },
  { key: 'behinds', label: 'B', title: 'Behinds', kind: 'stat', render: (m) => p6n(m.behinds) },
  { key: 'kicks', label: 'K', title: 'Kicks', kind: 'stat', render: (m) => p6n(m.kicks) },
  { key: 'handballs', label: 'H', title: 'Handballs', kind: 'stat', render: (m) => p6n(m.handballs) },
  { key: 'disposals', label: 'D', title: 'Disposals', kind: 'stat', render: (m) => p6n(m.disposals) },
  { key: 'marks', label: 'M', title: 'Marks', kind: 'stat', render: (m) => p6n(m.marks) },
  { key: 'tackles', label: 'T', title: 'Tackles', kind: 'stat', render: (m) => p6n(m.tackles) },
  { key: 'metres', label: 'Metres', kind: 'text', end: true, render: (m) => formatNumber(m.metresGained) },
];
