// components | Stats Desk P4 first kick goal table column models
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { UnmatchedPlayer } from '@/components/UnmatchedPlayer';
import { RoundLabel } from '@/components/site-design/primitives/RoundLabel';
import {
  SdTable,
  sdStat,
  sdText,
  sortedBy,
  type SdColumn,
} from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { SdDash, SdPlayerLink } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import type { FirstKickGoalRow } from '@/db/queries/player-achievements';
import { clubPath, isLinked, matchPath, seasonPath } from '@/lib/format';

const clubMuted = (slug: string | null, name: string | null) =>
  slug && name ? <Link href={clubPath(slug)}>{name}</Link> : <SdDash />;

// ---- first kick goal -------------------------------------------------------------------------------------------------

/** Classic's note cell: the features joined with ` · `, else the dash. */
function kickNote(r: FirstKickGoalRow): string {
  return [
    r.consecutiveGoalKicks > 1 ? `Goal with each of first ${r.consecutiveGoalKicks} kicks` : null,
    r.noFurtherCareerKicks ? 'Only career kick' : null,
    r.noFurtherCareerGoals && !r.noFurtherCareerKicks ? 'Only career goal' : null,
    r.kicklessMatchesBeforeFirstKick > 0
      ? `No kick in first ${r.kicklessMatchesBeforeFirstKick === 1 ? 'match' : `${r.kicklessMatchesBeforeFirstKick} matches`}`
      : null,
  ].filter(Boolean).join(' · ') || '—';
}

/** `/records/first-kick-goal` every recognised player, newest season first (a copy; ties keep the raw order). */
export function KickPlayersTable({ rows }: { rows: FirstKickGoalRow[] }) {
  const columns: SdColumn<FirstKickGoalRow>[] = [
    sdText('player', 'Player', (r: FirstKickGoalRow) => (
      <>
        <SdPlayerLink slug={r.playerSlug} id={r.playerId} name={r.playerName} />
        {!isLinked(r.linkStatus) && <UnmatchedPlayer targetTable="player_achievements" targetId={r.id} />}
      </>
    ), { rowHeader: true, hook: false }),
    sdText('club', 'Club', (r: FirstKickGoalRow) => clubMuted(r.clubSlug, r.clubName)),
    sdText('season', 'Season', (r: FirstKickGoalRow) => <Link href={seasonPath(r.season)}>{r.season}</Link>),
    sdText('round', 'Round', (r: FirstKickGoalRow) => (
      <RoundLabel
        roundRaw={r.roundRaw}
        matchRoundNumber={r.matchRoundNumber}
        href={r.matchId !== null ? matchPath(r.matchId) : null}
      />
    )),
    sdText('opponent', 'Opponent', (r: FirstKickGoalRow) => clubMuted(r.opponentSlug, r.opponentName)),
    sdText('note', 'Note', (r: FirstKickGoalRow) => <span className="ds-muted">{kickNote(r)}</span>),
  ];
  return (
    <SdTable
      tableName="players"
      columns={columns}
      rows={sortedBy(rows, (r) => r.season, 'number', 'desc')}
      rowKey={(r) => String(r.id)}
      ariaLabel="Every recognised player"
    />
  );
}

/** By club, A to Z. `first` and `last` are the years as Classic prints them. */
export function KickClubTable({ rows }: { rows: { name: string; slug: string; players: number; earliest: number; latest: number }[] }) {
  type Row = (typeof rows)[number];
  const columns: SdColumn<Row>[] = [
    sdText('club', 'Club', (c: Row) => <Link href={clubPath(c.slug)}>{c.name}</Link>, { rowHeader: true, hook: false }),
    sdStat('players', 'Players', undefined, (c: Row) => c.players),
    sdText('first', 'First', (c: Row) => c.earliest, { align: 'end' }),
    sdText('last', 'Most recent', (c: Row) => c.latest, { align: 'end' }),
  ];
  return (
    <SdTable
      tableName="by-club"
      columns={columns}
      rows={sortedBy(rows, (c) => c.name, 'text', 'asc')}
      rowKey={(c) => c.slug}
      ariaLabel="First-kick goals by club"
    />
  );
}

/** By decade, newest first. */
export function KickDecadeTable({ rows }: { rows: { decade: number; players: number }[] }) {
  type Row = (typeof rows)[number];
  const columns: SdColumn<Row>[] = [
    sdText('decade', 'Decade', (d: Row) => `${d.decade}s`, { rowHeader: true, hook: false }),
    sdStat('players', 'Players', undefined, (d: Row) => d.players),
  ];
  return (
    <SdTable
      tableName="by-decade"
      columns={columns}
      rows={sortedBy(rows, (d) => d.decade, 'number', 'desc')}
      rowKey={(d) => String(d.decade)}
      ariaLabel="First-kick goals by decade"
    />
  );
}
