// components | Club Archive award page tables and award season tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Dash, openingOrder } from '@/components/site-design/club-archive/pages/p3-parts';
import { P4Table } from '@/components/site-design/club-archive/pages/p4-parts';
import type { AwardDesignProps, AwardSeasonDesignProps } from '@/components/site-design/pages/types-p4';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import { UnmatchedPlayer } from '@/components/UnmatchedPlayer';
import type { AwardWinnerRow } from '@/db/queries/awards';
import {
  awardPath,
  awardSeasonPath,
  clubPath,
  isLinked,
  playerPath,
  seasonPath,
  shouldShowUnmatched,
} from '@/lib/format';

/** A season, linked to its award-season page. */
const seasonLink = (award: string, season: number) => <Link href={awardSeasonPath(award, season)}>{season}</Link>;

// ---- /awards/[slug] -------------------------------------------------------------------------------------------------

type NominationSeason = AwardDesignProps['nominationSeasons'][number];

const nominationSeasonColumns = (award: string): DsColumn<NominationSeason>[] => [
  { key: 'season', label: 'Season', kind: 'text', rowHeader: true, render: (s) => seasonLink(award, s.season) },
  { key: 'nominations', label: 'Nominations', kind: 'stat', value: (s) => s.nominations },
  { key: 'winner', label: 'Winner', kind: 'text', render: (s) => s.winner ?? <Dash /> },
];

/** Rising Star nominations by season, newest first (Classic's opening sort). */
export function NominationSeasonsTable({ award, rows }: { award: string; rows: AwardDesignProps['nominationSeasons'] }) {
  return (
    <P4Table
      id="nominations-by-season"
      columns={nominationSeasonColumns(award)}
      rows={openingOrder(rows, (s) => s.season, 'number', 'desc')}
      rowKey={(s) => String(s.season)}
      ariaLabel="Nominations by season"
    />
  );
}

type TeamSeason = { season: number; selected: number; captain: AwardWinnerRow | undefined };

const teamSeasonColumns = (award: string): DsColumn<TeamSeason>[] => [
  { key: 'season', label: 'Season', kind: 'text', rowHeader: true, render: (t) => seasonLink(award, t.season) },
  { key: 'selected', label: 'Selected', kind: 'stat', value: (t) => t.selected },
  {
    key: 'captain',
    label: 'Captain',
    kind: 'text',
    render: ({ captain }) => {
      if (!captain) return <Dash />;
      return captain.playerId && isLinked(captain.linkStatus)
        ? <Link href={playerPath(captain.playerSlug!, captain.playerId)}>{captain.playerName}</Link>
        : captain.playerName;
    },
  },
];

/** A representative team, one row per season it was picked (newest first), with its captain. */
export function TeamSeasonsTable({ award, winners, seasons }: { award: string; winners: AwardWinnerRow[]; seasons: number[] }) {
  const rows: TeamSeason[] = seasons.map((season) => {
    const members = winners.filter((w) => w.season === season);
    return { season, selected: members.length, captain: members.find((m) => m.isCaptain) };
  });
  return (
    <P4Table
      id="teams-by-season"
      columns={teamSeasonColumns(award)}
      rows={openingOrder(rows, (t) => t.season, 'number', 'desc')}
      rowKey={(t) => String(t.season)}
      ariaLabel="Teams by season"
    />
  );
}

type Leader = AwardDesignProps['leaders'][number];

const leaderColumns: DsColumn<Leader>[] = [
  {
    key: 'player',
    label: 'Player',
    kind: 'text',
    rowHeader: true,
    render: (l) => (l.playerId !== null && l.slug !== null
      ? <Link href={playerPath(l.slug, l.playerId)}>{l.displayName}</Link>
      : <span title="Not linked to an AFLDB player">{l.displayName}</span>),
  },
  { key: 'wins', label: 'Wins', kind: 'stat', value: (l) => l.wins },
  { key: 'seasons', label: 'Seasons', kind: 'text', render: (l) => l.seasons },
];

/** Players with more than one win, most wins first; an unlinked name is plain text keyed by the name. */
export function MultipleWinnersTable({ rows }: { rows: AwardDesignProps['leaders'] }) {
  return (
    <P4Table
      id="multiple-winners"
      columns={leaderColumns}
      rows={openingOrder(rows, (l) => l.wins, 'number', 'desc')}
      rowKey={(l) => (l.playerId ? String(l.playerId) : l.displayName)}
      ariaLabel="Multiple winners"
    />
  );
}

type NominationClub = AwardDesignProps['nominationClubs'][number];

const nominationClubColumns: DsColumn<NominationClub>[] = [
  { key: 'club', label: 'Club', kind: 'text', rowHeader: true, render: (c) => <Link href={clubPath(c.slug)}>{c.name}</Link> },
  { key: 'nominations', label: 'Nominations', kind: 'stat', value: (c) => c.nominations },
  { key: 'winners', label: 'Winners', kind: 'stat', value: (c) => c.winners },
];

/** Nominations by club (a continuing entity), most nominations first, keyed by club slug. */
export function NominationClubsTable({ rows }: { rows: AwardDesignProps['nominationClubs'] }) {
  return (
    <P4Table
      id="nominations-by-club"
      columns={nominationClubColumns}
      rows={openingOrder(rows, (c) => c.nominations, 'number', 'desc')}
      rowKey={(c) => c.slug}
      ariaLabel="Nominations by club"
    />
  );
}

/** A winner's name: linked when AFLDB matched the player, else the source's spelling, with the unmatched control where Classic shows it. */
function WinnerName({ w }: { w: AwardWinnerRow }) {
  return (
    <>
      {w.playerId && isLinked(w.linkStatus)
        ? <Link href={playerPath(w.playerSlug!, w.playerId)}>{w.playerName}</Link>
        : <span title="Not linked to an AFLDB player">{w.playerName}</span>}
      {shouldShowUnmatched({ linkStatus: w.linkStatus, clubName: w.clubNameRaw ?? w.clubName, clubId: w.clubId })
        && <UnmatchedPlayer targetTable="award_winners" targetId={w.id} />}
    </>
  );
}

/** Winner's club: linked when it resolved, else the source's raw club in muted type, else the muted dash. */
function WinnerClub({ w }: { w: AwardWinnerRow }) {
  return w.clubSlug
    ? <Link href={clubPath(w.clubSlug)}>{w.clubName}</Link>
    : <span className="ds-ca-muted">{w.clubNameRaw ?? '—'}</span>;
}

const winnerColumns = (showVotes: boolean): DsColumn<AwardWinnerRow>[] => [
  {
    key: 'season',
    label: 'Season',
    kind: 'text',
    render: (w) => (w.season ? <Link href={seasonPath(w.season)}>{w.season}</Link> : <Dash />),
  },
  { key: 'player', label: 'Player', kind: 'text', rowHeader: true, render: (w) => <WinnerName w={w} /> },
  { key: 'club', label: 'Club', kind: 'text', render: (w) => <WinnerClub w={w} /> },
  // The vote count is the source's own text under `showVotes`: a "0" is a recorded value, an absent count Classic's dash.
  ...(showVotes
    ? [{ key: 'votes', label: 'Votes', kind: 'text', align: 'end', render: (w: AwardWinnerRow) => w.votes ?? <Dash /> } satisfies DsColumn<AwardWinnerRow>]
    : []),
];

/** Every winner, newest season first, a winner with no season last; keyed by the winner row's id. */
export function WinnersTable({ rows, showVotes }: { rows: AwardWinnerRow[]; showVotes: boolean }) {
  return (
    <P4Table
      id="winners"
      columns={winnerColumns(showVotes)}
      rows={openingOrder(rows, (w) => w.season, 'number', 'desc')}
      rowKey={(w) => String(w.id)}
      ariaLabel="Every winner"
    />
  );
}

// ---- /awards/[slug]/[season] ----------------------------------------------------------------------------------------

type Member = AwardSeasonDesignProps['members'][number];

function MemberName({ m }: { m: Member }) {
  return (
    <>
      {m.playerId && isLinked(m.linkStatus)
        ? <Link href={playerPath(m.playerSlug!, m.playerId)}>{m.playerName}</Link>
        : <span title="Not linked to an AFLDB player">{m.playerName}</span>}
      {shouldShowUnmatched({ linkStatus: m.linkStatus, clubName: m.clubNameRaw ?? m.clubName, clubId: m.clubId })
        && <UnmatchedPlayer targetTable="award_winners" targetId={m.id} />}
    </>
  );
}

/** The winner or the team of one season, in the query's order (a plain table, as Classic's). */
export function MembersTable({ members }: { members: AwardSeasonDesignProps['members'] }) {
  const columns: DsColumn<Member>[] = [
    ...(members.some((m) => m.position)
      ? [{ key: 'position', label: 'Position', kind: 'text', render: (m: Member) => m.position ?? <Dash /> } satisfies DsColumn<Member>]
      : []),
    { key: 'player', label: 'Player', kind: 'text', rowHeader: true, render: (m) => <MemberName m={m} /> },
    {
      key: 'roles',
      label: 'Role',
      kind: 'text',
      render: (m) => (
        <>
          {m.isCaptain && <strong title="Captain">(c)</strong>}
          {m.isViceCaptain && <span title="Vice-captain">(vc)</span>}
        </>
      ),
    },
    {
      key: 'club',
      label: 'Club',
      kind: 'text',
      render: (m) => (m.clubSlug ? <Link href={clubPath(m.clubSlug)}>{m.clubName}</Link> : <span className="ds-ca-muted">{m.clubNameRaw ?? '—'}</span>),
    },
    ...(members.some((m) => m.note)
      ? [{ key: 'note', label: 'Note', kind: 'text', render: (m: Member) => m.note ?? '' } satisfies DsColumn<Member>]
      : []),
  ];
  return (
    <P4Table
      id="members"
      columns={columns}
      rows={members}
      rowKey={(m) => String(m.id)}
      ariaLabel="Selection for the season"
    />
  );
}

type Nomination = AwardSeasonDesignProps['nominations'][number];

const STAT_NAMES: Record<string, string> = {
  disposals: 'Disposals',
  kicks: 'Kicks',
  handballs: 'Handballs',
  marks: 'Marks',
  tackles: 'Tackles',
  goals: 'Goals',
  behinds: 'Behinds',
  hitouts: 'Hitouts',
};

/**
 * The round-by-round nominations: round, player, result, club, opponent, then one statistic column per page-chosen
 * stat. A null stat line makes every shown statistic "not rec."; a recorded 0 is a 0. The round and the result are
 * text (Classic prints the round number or its dash, and "winner" / "Ineligible"): no "AFLDB Round" anywhere.
 */
export function NominationsTable({ nominations, shownStats }: { nominations: AwardSeasonDesignProps['nominations']; shownStats: AwardSeasonDesignProps['shownStats'] }) {
  const columns: DsColumn<Nomination>[] = [
    { key: 'round', label: 'Round', abbr: 'Rd', kind: 'text', align: 'end', render: (n) => n.roundNumber ?? '—' },
    {
      key: 'player',
      label: 'Player',
      kind: 'text',
      rowHeader: true,
      render: (n) => (
        <>
          {n.playerId && isLinked(n.linkStatus) ? <Link href={playerPath(n.playerSlug!, n.playerId)}>{n.playerName}</Link> : n.playerName}
          {shouldShowUnmatched({ linkStatus: n.linkStatus, clubName: n.clubName })
            && <UnmatchedPlayer targetTable="award_nominations" targetId={n.id} />}
        </>
      ),
    },
    {
      key: 'status',
      label: 'Result',
      kind: 'text',
      render: (n) => (
        <>
          {n.isWinner && <strong className="ds-ca-winner">Winner</strong>}
          {n.isIneligible && <span className="ds-ca-badge" title={n.ineligibleReason ?? undefined}>Ineligible</span>}
        </>
      ),
    },
    { key: 'club', label: 'Club', kind: 'text', render: (n) => (n.clubSlug ? <Link href={clubPath(n.clubSlug)}>{n.clubName}</Link> : <Dash />) },
    { key: 'opponent', label: 'Opponent', kind: 'text', render: (n) => (n.opponentSlug ? <Link href={clubPath(n.opponentSlug)}>{n.opponentName}</Link> : <Dash />) },
    ...shownStats.map((stat) => ({
      key: stat.key,
      label: STAT_NAMES[stat.key] ?? stat.label,
      abbr: stat.label,
      kind: 'stat' as const,
      value: (n: Nomination) => n.statLine?.[stat.key] ?? null,
    })),
  ];
  return (
    <P4Table
      id="nominations"
      columns={columns}
      rows={openingOrder(nominations, (n) => n.roundNumber ?? 999, 'number', 'asc')}
      rowKey={(n) => String(n.id)}
      ariaLabel="Round-by-round nominations"
    />
  );
}

/** The older season, the award's index and the newer season: each absent at the end of the range. */
export function SeasonPager({ award, older, newer }: { award: string; older: number | null; newer: number | null }) {
  return (
    <div data-ds-table="pager">
      <nav className="ds-ca-year-nav" aria-label="Seasons" data-ds-row="seasons">
        {older
          ? <Link className="ds-ca-button ds-ca-button-quiet" href={awardSeasonPath(award, older)} rel="prev">← {older}</Link>
          : <span className="ds-ca-button ds-ca-button-quiet" aria-disabled="true">←</span>}
        <Link className="ds-ca-button ds-ca-button-quiet" href={awardPath(award)}>All seasons</Link>
        {newer
          ? <Link className="ds-ca-button ds-ca-button-quiet" href={awardSeasonPath(award, newer)} rel="next">{newer} →</Link>
          : <span className="ds-ca-button ds-ca-button-quiet" aria-disabled="true">→</span>}
      </nav>
    </div>
  );
}
