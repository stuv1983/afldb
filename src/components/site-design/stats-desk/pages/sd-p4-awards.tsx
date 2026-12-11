// components | Stats Desk P4 awards and honours table column models
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactNode } from 'react';

import { UnmatchedPlayer } from '@/components/UnmatchedPlayer';
import {
  SdTable,
  sdStat,
  sdText,
  sortedBy,
  type SdColumn,
} from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { HText, SdDash } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import type {
  AwardSummary,
  AwardWinnerRow,
  HallOfFameRow,
  HonourTeamMemberRow,
  NominationRow,
} from '@/db/queries/awards';
import {
  aflwPlayerPath,
  awardSeasonPath,
  clubPath,
  formatHallOfFameClub,
  isLinked,
  isNonPlayerHallOfFameCategory,
  playerPath,
  seasonPath,
  shouldShowUnmatched,
} from '@/lib/format';

type Leader = { playerId: number | null; slug: string | null; displayName: string; wins: number; seasons: string };

/** A person's name as the board links it: the player page when the id and slug are known, else the source's spelling. */
const linkedOrPlain = (slug: string | null, id: number | null, name: string): ReactNode => (
  slug !== null && id !== null ? <Link href={playerPath(slug, id)}>{name}</Link> : <span title="Not linked to an AFLDB player">{name}</span>
);

const clubOrRaw = (slug: string | null, name: string | null, raw: string | null): ReactNode => (
  slug ? <Link href={clubPath(slug)}>{name}</Link> : <span className="ds-muted">{raw ?? '—'}</span>
);

const roleTags = (captain: boolean, vice: boolean): string => `${captain ? '(c)' : ''}${vice ? ' (vc)' : ''}`.trim();

/** A player cell holding the name and, in its own hooked span, the role tags (the roles span is always present). */
function PlayerRoles({ name, captain, vice, extra }: { name: ReactNode; captain: boolean; vice: boolean; extra?: ReactNode }) {
  return (
    <>
      <HText col="player">{name}</HText>
      {extra}
      {' '}
      <HText col="roles">
        <span className="ds-muted">{roleTags(captain, vice)}</span>
      </HText>
    </>
  );
}

// ---- /awards ---------------------------------------------------------------------------------------------------

/** The 22 Under 22 "most selections" board: the top twenty by selections, a copy. */
export function Under22LeadersTable({ rows }: { rows: Leader[] }) {
  const columns: SdColumn<Leader>[] = [
    sdText('player', 'Player', (l: Leader) => (
      l.slug && l.playerId ? <Link href={playerPath(l.slug, l.playerId)}>{l.displayName}</Link> : l.displayName
    ), { rowHeader: true, hook: false }),
    sdStat('selections', 'Selections', undefined, (l: Leader) => l.wins),
    sdText('seasons', 'Seasons', (l: Leader) => <span className="ds-muted">{l.seasons}</span>),
  ];
  return (
    <SdTable
      tableName="under22-leaders"
      columns={columns}
      rows={sortedBy(rows.slice(0, 20), (l) => l.wins, 'number', 'desc')}
      rowKey={(l) => (l.playerId ? String(l.playerId) : l.displayName)}
      ariaLabel="22 Under 22: most selections"
    />
  );
}

const nameSlug = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/**
 * Every 22 Under 22 selection, newest season first (a copy, ties in the query's order). The row key is
 * `<season>-<name slug>`, the positional id the parity fixture assigns these rows.
 */
export function Under22WinnersTable({ rows }: { rows: AwardWinnerRow[] }) {
  const columns: SdColumn<AwardWinnerRow>[] = [
    sdText('season', 'Season', (w: AwardWinnerRow) => w.season),
    sdText('who', 'Player', (w: AwardWinnerRow) => (
      <PlayerRoles
        name={w.playerSlug && w.playerId ? <Link href={playerPath(w.playerSlug, w.playerId)}>{w.playerName}</Link> : w.playerName}
        captain={w.isCaptain}
        vice={w.isViceCaptain}
      />
    ), { rowHeader: true, hook: false }),
    sdText('position', 'Position', (w: AwardWinnerRow) => w.position),
  ];
  return (
    <SdTable
      tableName="under22-winners"
      columns={columns}
      rows={sortedBy(rows, (w) => w.season, 'number', 'desc')}
      rowKey={(w) => `${w.season}-${nameSlug(w.playerName)}`}
      ariaLabel="22 Under 22: every selection, latest first"
    />
  );
}

// ---- /awards/[slug] ----------------------------------------------------------------------------------------------

type NominationSeason = { season: number; nominations: number; winner: string | null };

export function NominationSeasonsTable({ award, rows }: { award: AwardSummary; rows: NominationSeason[] }) {
  const columns: SdColumn<NominationSeason>[] = [
    sdText('season', 'Season', (s: NominationSeason) => <Link href={awardSeasonPath(award.slug, s.season)}>{s.season}</Link>, { rowHeader: true, hook: false }),
    sdStat('nominations', 'Nominations', undefined, (s: NominationSeason) => s.nominations),
    sdText('winner', 'Winner', (s: NominationSeason) => s.winner ?? <SdDash />),
  ];
  return (
    <SdTable
      tableName="nominations-by-season"
      columns={columns}
      rows={sortedBy(rows, (s) => s.season, 'number', 'desc')}
      rowKey={(s) => String(s.season)}
      ariaLabel="Nominations by season"
    />
  );
}

type TeamSeason = { season: number; selected: number; captain: AwardWinnerRow | undefined };

export function TeamSeasonsTable({ award, seasons, winners }: { award: AwardSummary; seasons: number[]; winners: AwardWinnerRow[] }) {
  const rows: TeamSeason[] = seasons.map((season) => {
    const members = winners.filter((w) => w.season === season);
    return { season, selected: members.length, captain: members.find((m) => m.isCaptain) };
  });
  const columns: SdColumn<TeamSeason>[] = [
    sdText('season', 'Season', (t: TeamSeason) => <Link href={awardSeasonPath(award.slug, t.season)}>{t.season}</Link>, { rowHeader: true, hook: false }),
    sdStat('selected', 'Selected', undefined, (t: TeamSeason) => t.selected),
    sdText('captain', 'Captain', (t: TeamSeason) => {
      const c = t.captain;
      if (!c) return <SdDash />;
      return c.playerId && isLinked(c.linkStatus) ? <Link href={playerPath(c.playerSlug!, c.playerId)}>{c.playerName}</Link> : c.playerName;
    }),
  ];
  return (
    <SdTable
      tableName="teams-by-season"
      columns={columns}
      rows={sortedBy(rows, (t) => t.season, 'number', 'desc')}
      rowKey={(t) => String(t.season)}
      ariaLabel="Teams by season"
    />
  );
}

export function MultipleWinnersTable({ rows }: { rows: Leader[] }) {
  const columns: SdColumn<Leader>[] = [
    sdText('player', 'Player', (l: Leader) => linkedOrPlain(l.slug, l.playerId, l.displayName), { rowHeader: true, hook: false }),
    sdStat('wins', 'Wins', undefined, (l: Leader) => l.wins),
    sdText('seasons', 'Seasons', (l: Leader) => <span className="ds-muted">{l.seasons}</span>),
  ];
  return (
    <SdTable
      tableName="multiple-winners"
      columns={columns}
      rows={sortedBy(rows, (l) => l.wins, 'number', 'desc')}
      rowKey={(l) => (l.playerId ? String(l.playerId) : l.displayName)}
      ariaLabel="Multiple winners"
    />
  );
}

type NominationClub = { clubId: number; name: string; slug: string; nominations: number; winners: number };

export function NominationClubsTable({ rows }: { rows: NominationClub[] }) {
  const columns: SdColumn<NominationClub>[] = [
    sdText('club', 'Club', (c: NominationClub) => <Link href={clubPath(c.slug)}>{c.name}</Link>, { rowHeader: true, hook: false }),
    sdStat('nominations', 'Nominations', undefined, (c: NominationClub) => c.nominations),
    sdStat('winners', 'Winners', undefined, (c: NominationClub) => c.winners),
  ];
  return (
    <SdTable
      tableName="nominations-by-club"
      columns={columns}
      rows={sortedBy(rows, (c) => c.nominations, 'number', 'desc')}
      rowKey={(c) => c.slug}
      ariaLabel="Nominations by club"
    />
  );
}

/** Every winner, newest season first, a winner with no season last. `votes` is Classic's text, shown only when some winner has a count. */
export function WinnersTable({ rows, showVotes }: { rows: AwardWinnerRow[]; showVotes: boolean }) {
  const columns: SdColumn<AwardWinnerRow>[] = [
    sdText('season', 'Season', (w: AwardWinnerRow) => (w.season ? <Link href={seasonPath(w.season)}>{w.season}</Link> : <SdDash />)),
    sdText('player', 'Player', (w: AwardWinnerRow) => (
      <>
        {w.playerId && isLinked(w.linkStatus)
          ? <Link href={playerPath(w.playerSlug!, w.playerId)}>{w.playerName}</Link>
          : <span title="Not linked to an AFLDB player">{w.playerName}</span>}
        {shouldShowUnmatched({ linkStatus: w.linkStatus, clubName: w.clubNameRaw ?? w.clubName, clubId: w.clubId })
          && <UnmatchedPlayer targetTable="award_winners" targetId={w.id} />}
      </>
    ), { rowHeader: true }),
    sdText('club', 'Club', (w: AwardWinnerRow) => clubOrRaw(w.clubSlug, w.clubName, w.clubNameRaw)),
    ...(showVotes
      ? [sdText('votes', 'Votes', (w: AwardWinnerRow) => w.votes ?? <SdDash />, { align: 'end' as const })]
      : []),
  ];
  return (
    <SdTable
      tableName="winners"
      columns={columns}
      rows={sortedBy(rows, (w) => w.season, 'number', 'desc')}
      rowKey={(w) => String(w.id)}
      ariaLabel="Every winner"
    />
  );
}

// ---- /awards/[slug]/[season] -------------------------------------------------------------------------------------

/** The winner or the team of one season, in the query's order; Position and Note columns only where some row has one. */
export function MembersTable({ rows }: { rows: AwardWinnerRow[] }) {
  const hasPosition = rows.some((m) => m.position);
  const hasNote = rows.some((m) => m.note);
  const columns: SdColumn<AwardWinnerRow>[] = [
    ...(hasPosition ? [sdText('position', 'Position', (m: AwardWinnerRow) => m.position ?? <SdDash />)] : []),
    sdText('who', 'Player', (m: AwardWinnerRow) => (
      <PlayerRoles
        name={m.playerId && isLinked(m.linkStatus)
          ? <Link href={playerPath(m.playerSlug!, m.playerId)}>{m.playerName}</Link>
          : <span title="Not linked to an AFLDB player">{m.playerName}</span>}
        captain={m.isCaptain}
        vice={m.isViceCaptain}
        extra={shouldShowUnmatched({ linkStatus: m.linkStatus, clubName: m.clubNameRaw ?? m.clubName, clubId: m.clubId })
          ? <UnmatchedPlayer targetTable="award_winners" targetId={m.id} /> : null}
      />
    ), { rowHeader: true, hook: false }),
    sdText('club', 'Club', (m: AwardWinnerRow) => clubOrRaw(m.clubSlug, m.clubName, m.clubNameRaw)),
    ...(hasNote ? [sdText('note', 'Note', (m: AwardWinnerRow) => <span className="ds-muted">{m.note ?? ''}</span>)] : []),
  ];
  return (
    <SdTable
      tableName="members"
      columns={columns}
      rows={rows}
      rowKey={(m) => String(m.id)}
      ariaLabel="The selection of the season"
    />
  );
}

const STAT_TITLE: Record<string, string> = {
  disposals: 'Disposals',
  kicks: 'Kicks',
  handballs: 'Handballs',
  marks: 'Marks',
  tackles: 'Tackles',
  goals: 'Goals',
  behinds: 'Behinds',
  hitouts: 'Hit-outs',
};

/**
 * Round-by-round nominations in round order (null round last), a copy. The statistic columns are only those the page
 * chose to show; a nomination with no figure for a shown column prints not recorded, never zero.
 */
export function NominationsTable({ rows, shownStats }: { rows: NominationRow[]; shownStats: { key: string; label: string }[] }) {
  const columns: SdColumn<NominationRow>[] = [
    sdText('round', 'Round', (n: NominationRow) => n.roundNumber ?? <SdDash />, { abbr: 'Rd', align: 'end' }),
    sdText('who', 'Player', (n: NominationRow) => (
      <>
        <HText col="player">
          {n.playerId && isLinked(n.linkStatus) ? <Link href={playerPath(n.playerSlug!, n.playerId)}>{n.playerName}</Link> : n.playerName}
        </HText>
        {shouldShowUnmatched({ linkStatus: n.linkStatus, clubName: n.clubName })
          && <UnmatchedPlayer targetTable="award_nominations" targetId={n.id} />}
        {' '}
        <HText col="status">
          {n.isWinner ? <strong>Winner</strong> : null}
          {n.isIneligible ? <span className="ds-tag ds-tag-warn" title={n.ineligibleReason ?? undefined}>Ineligible</span> : null}
        </HText>
      </>
    ), { rowHeader: true, hook: false }),
    sdText('club', 'Club', (n: NominationRow) => (n.clubSlug ? <Link href={clubPath(n.clubSlug)}>{n.clubName}</Link> : <SdDash />)),
    sdText('opponent', 'Opponent', (n: NominationRow) => (n.opponentSlug ? <Link href={clubPath(n.opponentSlug)}>{n.opponentName}</Link> : <SdDash />)),
    ...shownStats.map((s) => sdStat(s.key, STAT_TITLE[s.key] ?? s.label, s.label, (n: NominationRow) => n.statLine?.[s.key] ?? null)),
  ];
  return (
    <SdTable
      tableName="nominations"
      columns={columns}
      rows={sortedBy(rows, (n) => n.roundNumber ?? 999, 'number', 'asc')}
      rowKey={(n) => String(n.id)}
      ariaLabel="Round-by-round nominations"
    />
  );
}

// ---- /hall-of-fame ---------------------------------------------------------------------------------------------------

const inducteeLink = (i: HallOfFameRow, plain: ReactNode): ReactNode => {
  if (i.playerId && isLinked(i.linkStatus)) return <Link href={playerPath(i.playerSlug!, i.playerId)}>{i.name}</Link>;
  if (i.aflwPlayerSlug) return <Link href={aflwPlayerPath(i.aflwPlayerSlug)}>{i.name}</Link>;
  return plain;
};

const careerCell = (i: HallOfFameRow) => <span className="ds-muted">{i.playingCareer ?? '—'}</span>;
const hofClub = (i: HallOfFameRow) => formatHallOfFameClub(i.clubNameRaw, i.category, i.aflwPlayerSlug) ?? <SdDash />;

/**
 * The legends, in Classic's order: first by legend year ascending (a copy, as the page orders it before the table),
 * then by the year elevated (legend year, else induction year, else last).
 */
export function LegendsTable({ rows }: { rows: HallOfFameRow[] }) {
  const byLegendYear = [...rows].sort((a, b) => (a.legendYear ?? 0) - (b.legendYear ?? 0));
  const columns: SdColumn<HallOfFameRow>[] = [
    sdText('name', 'Name', (i: HallOfFameRow) => inducteeLink(i, i.name), { rowHeader: true }),
    sdText('elevated', 'Elevated', (i: HallOfFameRow) => i.legendYear ?? i.inductedYear ?? <SdDash />, { align: 'end' }),
    sdText('club', 'Club', hofClub),
    sdText('career', 'Career', careerCell),
  ];
  return (
    <SdTable
      tableName="legends"
      columns={columns}
      rows={sortedBy(byLegendYear, (i) => i.legendYear ?? i.inductedYear ?? 9999, 'number', 'asc')}
      rowKey={(i) => String(i.id)}
      ariaLabel="Legends"
    />
  );
}

/** Every inductee, earliest induction first (a copy of the page's newest-first list). */
export function InducteesTable({ rows, categoryLabels }: { rows: HallOfFameRow[]; categoryLabels: Record<string, string> }) {
  const columns: SdColumn<HallOfFameRow>[] = [
    sdText('inducted', 'Inducted', (i: HallOfFameRow) => i.inductedYear ?? <SdDash />, { align: 'end' }),
    sdText('who', 'Name', (i: HallOfFameRow) => (
      <>
        <HText col="name">
          {inducteeLink(i, <span title={isNonPlayerHallOfFameCategory(i.category) ? undefined : 'No VFL/AFL playing record in AFLDB'}>{i.name}</span>)}
        </HText>
        {shouldShowUnmatched({ linkStatus: i.linkStatus, clubName: i.clubNameRaw, category: i.category, aflwPlayerSlug: i.aflwPlayerSlug })
          && <UnmatchedPlayer targetTable="hall_of_fame" targetId={i.id} />}
        {' '}
        <HText col="status">
          {i.isLegend ? <strong>Legend</strong> : null}
          {i.removedYear ? <span className="ds-tag ds-tag-warn" title={`Removed in ${i.removedYear}`}>Removed</span> : null}
        </HText>
      </>
    ), { rowHeader: true, hook: false }),
    sdText('category', 'Category', (i: HallOfFameRow) => categoryLabels[i.category ?? ''] ?? i.category ?? '—'),
    sdText('club', 'Club', hofClub),
    sdText('career', 'Career', careerCell),
  ];
  return (
    <SdTable
      tableName="all-inductees"
      columns={columns}
      rows={sortedBy(rows, (i) => i.inductedYear ?? 9999, 'number', 'asc')}
      rowKey={(i) => String(i.id)}
      ariaLabel="All inductees"
    />
  );
}

// ---- /honour-teams/[slug] -------------------------------------------------------------------------------------------

/** The team's selections in the query's order; Position and Role columns only where some member has one. */
export function SelectionsTable({ rows }: { rows: HonourTeamMemberRow[] }) {
  const hasPosition = rows.some((m) => m.position);
  const hasRole = rows.some((m) => m.role);
  const columns: SdColumn<HonourTeamMemberRow>[] = [
    ...(hasPosition ? [sdText('position', 'Position', (m: HonourTeamMemberRow) => m.position ?? <SdDash />)] : []),
    sdText('player', 'Player', (m: HonourTeamMemberRow) => (
      <>
        {m.playerId && isLinked(m.linkStatus)
          ? <Link href={playerPath(m.playerSlug!, m.playerId)}>{m.playerName}</Link>
          : <span title="No VFL/AFL record in AFLDB">{m.playerName}</span>}
        {shouldShowUnmatched({ linkStatus: m.linkStatus, clubName: m.clubNameRaw })
          && <UnmatchedPlayer targetTable="honour_team_members" targetId={m.id} />}
      </>
    ), { rowHeader: true }),
    sdText('club', 'Club', (m: HonourTeamMemberRow) => m.clubNameRaw ?? <SdDash />),
    ...(hasRole ? [sdText('role', 'Role', (m: HonourTeamMemberRow) => m.role ?? <SdDash />)] : []),
  ];
  return (
    <SdTable
      tableName="selections"
      columns={columns}
      rows={rows}
      rowKey={(m) => String(m.id)}
      ariaLabel="Selections"
    />
  );
}
