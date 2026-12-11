// components | Club Archive hall of fame, honour team and awards index tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Dash, openingOrder } from '@/components/site-design/club-archive/pages/p3-parts';
import { CardGroup, CatalogueCard, P4Table } from '@/components/site-design/club-archive/pages/p4-parts';
import type { AwardsIndexDesignProps, HonourTeamDesignProps } from '@/components/site-design/pages/types-p4';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import { UnmatchedPlayer } from '@/components/UnmatchedPlayer';
import type { AwardSummary, HallOfFameRow, HonourTeamMemberRow } from '@/db/queries/awards';
import {
  aflwPlayerPath,
  awardPath,
  formatHallOfFameClub,
  formatNumber,
  formatSpan,
  honourTeamPath,
  isLinked,
  isNonPlayerHallOfFameCategory,
  playerPath,
  shouldShowUnmatched,
} from '@/lib/format';
import { honourTeamSlug } from '@/lib/slugs';

// ---- /awards ---------------------------------------------------------------------------------------------------------

/** The catalogue label an award card is filed under (its category). */
const AWARD_KIND: Record<string, string> = {
  honour_team: 'Representative team',
  award: 'Competition award',
  club_best_and_fairest: 'Club best-and-fairest',
  draft_pick: 'Draft',
};

/** Classic's meta line of an award card: club, competition, span, then the winner or selection count. */
function awardMeta(award: AwardSummary, category: string): string {
  return `${award.clubSlug ? `${award.clubName} · ` : ''}${award.competition ? `${award.competition} · ` : ''}`
    + `${formatSpan(award.firstSeason, award.lastSeason)} · ${formatNumber(award.winnerCount)} ${category === 'honour_team' ? 'selections' : 'winners'}`;
}

/** The award cards of one category in Classic's order: the representative-team list puts All-Australian before 22 Under 22 (a stable sort of a copy). */
export function AwardCards({ category, awards }: { category: string; awards: AwardSummary[] }) {
  const list = [...awards];
  if (category === 'honour_team') {
    list.sort((a, b) => {
      if (a.name === 'All-Australian Team' && b.name === '22 Under 22 Team') return -1;
      if (a.name === '22 Under 22 Team' && b.name === 'All-Australian Team') return 1;
      return 0;
    });
  }
  return (
    <CardGroup id={`awards-${category}`}>
      {list.map((award) => (
        <CatalogueCard
          key={award.id}
          rowKey={award.slug}
          href={awardPath(award.slug)}
          label={AWARD_KIND[category] ?? 'Award'}
          title={award.name}
          meta={awardMeta(award, category)}
        />
      ))}
    </CardGroup>
  );
}

/** The teams of the century: one card per team, keyed by its slug. */
export function TeamCards({ teams }: { teams: AwardsIndexDesignProps['honourTeams'] }) {
  return (
    <CardGroup id="honour-teams">
      {teams.map((team) => {
        const slug = honourTeamSlug(team.teamName);
        return (
          <CatalogueCard
            key={team.teamName}
            rowKey={slug}
            href={honourTeamPath(slug)}
            label="Team of the century"
            title={team.teamName}
            meta={`${team.members} selected · ${team.linked} with an AFLDB record`}
          />
        );
      })}
    </CardGroup>
  );
}

type Under22Leader = AwardsIndexDesignProps['under22Leaders'][number];

const under22LeaderColumns: DsColumn<Under22Leader>[] = [
  {
    key: 'player',
    label: 'Player',
    kind: 'text',
    rowHeader: true,
    render: (l) => (l.slug && l.playerId ? <Link href={playerPath(l.slug, l.playerId)}>{l.displayName}</Link> : l.displayName),
  },
  { key: 'selections', label: 'Selections', kind: 'stat', value: (l) => l.wins },
  { key: 'seasons', label: 'Seasons', kind: 'text', render: (l) => l.seasons },
];

/** The twenty players with most selections, most first (Classic slices, then opens sorted by selections descending). */
export function Under22Leaders({ rows }: { rows: AwardsIndexDesignProps['under22Leaders'] }) {
  return (
    <P4Table
      id="under22-leaders"
      columns={under22LeaderColumns}
      rows={openingOrder(rows.slice(0, 20), (l) => l.wins, 'number', 'desc')}
      rowKey={(l) => (l.slug && l.playerId ? String(l.playerId) : l.displayName)}
      ariaLabel="22 Under 22 most selections"
    />
  );
}

type Under22Winner = AwardsIndexDesignProps['under22Winners'][number];

/** A selection has no row id here, so the fixture's key is the season and the slugged name (a season holds a player once). */
const under22Key = (w: Under22Winner): string => `${w.season}-${w.playerName.toLowerCase().replace(/ /g, '-')}`;

const under22WinnerColumns: DsColumn<Under22Winner>[] = [
  { key: 'season', label: 'Season', kind: 'text', render: (w) => w.season },
  {
    key: 'player',
    label: 'Player',
    kind: 'text',
    rowHeader: true,
    render: (w) => (w.playerSlug && w.playerId ? <Link href={playerPath(w.playerSlug, w.playerId)}>{w.playerName}</Link> : w.playerName),
  },
  {
    key: 'roles',
    label: 'Role',
    kind: 'text',
    render: (w) => [w.isCaptain ? '(c)' : null, w.isViceCaptain ? '(vc)' : null].filter(Boolean).join(' '),
  },
  { key: 'position', label: 'Position', kind: 'text', render: (w) => w.position },
];

/** Every selection, newest season first (a copy, ties in the page's order). */
export function Under22Winners({ rows }: { rows: AwardsIndexDesignProps['under22Winners'] }) {
  return (
    <P4Table
      id="under22-winners"
      columns={under22WinnerColumns}
      rows={openingOrder(rows, (w) => w.season, 'number', 'desc')}
      rowKey={under22Key}
      ariaLabel="22 Under 22 all selections, latest first"
    />
  );
}

// ---- /hall-of-fame ---------------------------------------------------------------------------------------------------

/** The name: a player link when matched, an AFLW player link when it is an AFLW inductee, else plain text. */
function legendName(i: HallOfFameRow) {
  if (i.playerId && isLinked(i.linkStatus)) return <Link href={playerPath(i.playerSlug!, i.playerId)}>{i.name}</Link>;
  if (i.aflwPlayerSlug) return <Link href={aflwPlayerPath(i.aflwPlayerSlug)}>{i.name}</Link>;
  return i.name;
}

const clubOf = (i: HallOfFameRow) => formatHallOfFameClub(i.clubNameRaw, i.category, i.aflwPlayerSlug) ?? <Dash />;

const legendColumns: DsColumn<HallOfFameRow>[] = [
  { key: 'name', label: 'Name', kind: 'text', rowHeader: true, render: legendName },
  { key: 'elevated', label: 'Elevated', kind: 'text', align: 'end', render: (i) => i.legendYear ?? i.inductedYear ?? '—' },
  { key: 'club', label: 'Club', kind: 'text', render: clubOf },
  { key: 'career', label: 'Career', kind: 'text', render: (i) => i.playingCareer ?? <Dash /> },
];

/**
 * Legends: Classic orders them in place by legend year (nulls as 0), then its table opens sorted by the year of
 * elevation (the legend year, else the induction year). Both are done here on copies (P2PR-02).
 */
export function LegendsTable({ rows }: { rows: HallOfFameRow[] }) {
  const byLegendYear = [...rows].sort((a, b) => (a.legendYear ?? 0) - (b.legendYear ?? 0));
  return (
    <P4Table
      id="legends"
      columns={legendColumns}
      rows={openingOrder(byLegendYear, (i) => i.legendYear ?? i.inductedYear ?? 9999, 'number', 'asc')}
      rowKey={(i) => String(i.id)}
      ariaLabel="Legends"
    />
  );
}

/** An inductee's name: linked when matched (AFLDB player, else AFLW), else plain with Classic's hint and the unmatched control. */
function InducteeName({ i }: { i: HallOfFameRow }) {
  const nonPlayer = isNonPlayerHallOfFameCategory(i.category);
  return (
    <>
      {i.playerId && isLinked(i.linkStatus)
        ? <Link href={playerPath(i.playerSlug!, i.playerId)}>{i.name}</Link>
        : i.aflwPlayerSlug
          ? <Link href={aflwPlayerPath(i.aflwPlayerSlug)}>{i.name}</Link>
          : <span title={nonPlayer ? undefined : 'No VFL/AFL playing record in AFLDB'}>{i.name}</span>}
      {shouldShowUnmatched({
        linkStatus: i.linkStatus,
        clubName: i.clubNameRaw,
        category: i.category,
        aflwPlayerSlug: i.aflwPlayerSlug,
      }) && <UnmatchedPlayer targetTable="hall_of_fame" targetId={i.id} />}
    </>
  );
}

/** Every inductee, earliest induction first (an inductee with no year last), rows keyed by inductee id. */
export function InducteesTable({ rows, categoryLabels }: { rows: HallOfFameRow[]; categoryLabels: Record<string, string> }) {
  const columns: DsColumn<HallOfFameRow>[] = [
    { key: 'inducted', label: 'Inducted', kind: 'text', align: 'end', render: (i) => i.inductedYear ?? '—' },
    { key: 'name', label: 'Name', kind: 'text', rowHeader: true, render: (i) => <InducteeName i={i} /> },
    {
      key: 'status',
      label: 'Status',
      kind: 'text',
      render: (i) => (
        <>
          {i.isLegend && <strong className="ds-ca-winner">Legend</strong>}
          {i.removedYear && <span className="ds-ca-badge" title={`Removed in ${i.removedYear}`}>Removed</span>}
        </>
      ),
    },
    { key: 'category', label: 'Category', kind: 'text', render: (i) => categoryLabels[i.category ?? ''] ?? i.category ?? '—' },
    { key: 'club', label: 'Club', kind: 'text', render: clubOf },
    { key: 'career', label: 'Career', kind: 'text', render: (i) => i.playingCareer ?? <Dash /> },
  ];
  return (
    <P4Table
      id="all-inductees"
      columns={columns}
      rows={openingOrder(rows, (i) => i.inductedYear ?? 9999, 'number', 'asc')}
      rowKey={(i) => String(i.id)}
      ariaLabel="All inductees"
    />
  );
}

// ---- /honour-teams/[slug] --------------------------------------------------------------------------------------------

/** One side's selections, in the query's order (a plain table, as Classic's); position and role show only when someone has one. */
export function SelectionsTable({ members }: { members: HonourTeamDesignProps['members'] }) {
  const columns: DsColumn<HonourTeamMemberRow>[] = [
    ...(members.some((m) => m.position)
      ? [{ key: 'position', label: 'Position', kind: 'text', render: (m: HonourTeamMemberRow) => m.position ?? <Dash /> } satisfies DsColumn<HonourTeamMemberRow>]
      : []),
    {
      key: 'player',
      label: 'Player',
      kind: 'text',
      rowHeader: true,
      render: (m) => (
        <>
          {m.playerId && isLinked(m.linkStatus)
            ? <Link href={playerPath(m.playerSlug!, m.playerId)}>{m.playerName}</Link>
            : <span title="No VFL/AFL record in AFLDB">{m.playerName}</span>}
          {shouldShowUnmatched({ linkStatus: m.linkStatus, clubName: m.clubNameRaw })
            && <UnmatchedPlayer targetTable="honour_team_members" targetId={m.id} />}
        </>
      ),
    },
    { key: 'club', label: 'Club', kind: 'text', render: (m) => m.clubNameRaw ?? <Dash /> },
    ...(members.some((m) => m.role)
      ? [{ key: 'role', label: 'Role', kind: 'text', render: (m: HonourTeamMemberRow) => m.role ?? <Dash /> } satisfies DsColumn<HonourTeamMemberRow>]
      : []),
  ];
  return (
    <P4Table
      id="selections"
      columns={columns}
      rows={members}
      rowKey={(m) => String(m.id)}
      ariaLabel="Selections"
    />
  );
}
