// components | Club Archive first kick goal tiles, summary strip and tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactNode } from 'react';

import { Dash, openingOrder } from '@/components/site-design/club-archive/pages/p3-parts';
import { P4Table } from '@/components/site-design/club-archive/pages/p4-parts';
import type { FirstKickGoalDesignProps } from '@/components/site-design/pages/types-p4';
import { NotRecordedKey } from '@/components/site-design/primitives/NotRecordedKey';
import { RoundLabel } from '@/components/site-design/primitives/RoundLabel';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import { UnmatchedPlayer } from '@/components/UnmatchedPlayer';
import type { FirstKickGoalHighlight } from '@/db/queries/player-achievements';
import { clubPath, formatNumber, isLinked, matchPath, playerPath, seasonPath } from '@/lib/format';

type Summary = FirstKickGoalDesignProps['summary'];
type Highlights = FirstKickGoalDesignProps['highlights'];

/** A figure whose hooked statistic is the inner span, so a note beside it never changes the cell's text. */
function Counted({ label, col, value, href, note }: { label: string; col: string; value: number; href?: string; note?: ReactNode }) {
  const figure = <StatValue value={value} glyph="not-rec" />;
  return (
    <div className="ds-ca-figure">
      <dt>{label}</dt>
      <dd>
        <span data-ds-col={col} data-ds-kind="stat">{href ? <Link href={href}>{figure}</Link> : figure}</span>
        {note === undefined ? null : <span className="ds-ca-figure-note">{note}</span>}
      </dd>
    </div>
  );
}

/** One highlight tile (earliest or most recent): the season, then the player and the source's round, with its aside. */
function Tile({ row, label, highlight, fallback }: { row: 'earliest' | 'latest'; label: string; highlight: FirstKickGoalHighlight | null; fallback: number | null }) {
  return (
    <div className="ds-ca-figure ds-ca-fkg-tile" data-ds-row={row}>
      <dt>{label}</dt>
      <dd>
        <span data-ds-col="season" data-ds-kind="text">
          {highlight ? <Link href={seasonPath(highlight.season)}>{highlight.season}</Link> : fallback ?? '—'}
        </span>
        {highlight && (
          <span className="ds-ca-figure-note">
            {highlight.playerId !== null && highlight.playerSlug
              ? <Link href={playerPath(highlight.playerSlug, highlight.playerId)}>{highlight.playerName}</Link>
              : highlight.playerName}
            {' · '}
            <span data-ds-col="round" data-ds-kind="text">
              <RoundLabel
                roundRaw={highlight.roundRaw}
                matchRoundNumber={highlight.matchRoundNumber}
                href={highlight.matchId !== null ? matchPath(highlight.matchId) : null}
              />
            </span>
          </span>
        )}
      </dd>
    </div>
  );
}

/**
 * The summary strip and both highlight tiles. Classic keeps them in ONE `.stat-strip`, so the parity row `summary`
 * holds every link in it (the tiles' season, player and match links, and the two filter links): the tiles sit inside
 * that row, each its own `highlights` row with the season and the round (E4: label plus aside, as Classic's note).
 */
export function FkgOverview({ summary, highlights }: { summary: Summary; highlights: Highlights }) {
  return (
    <div data-ds-table="summary">
      <div data-ds-row="summary" className="ds-ca-fkg-board">
        <dl className="ds-ca-figures" aria-label="First-kick-goal totals">
          <Counted
            label="Recognised players"
            col="total"
            value={summary.total}
            note={summary.unlinked > 0 ? `${formatNumber(summary.linked)} matched to a player` : undefined}
          />
          <Counted
            label="Multiple kicks"
            col="multiKick"
            value={summary.multiKick}
            href="/records/first-kick-goal?feature=multi-kick#players"
            note="a goal with each of their first 2+ kicks"
          />
          <Counted
            label="Only career goal"
            col="onlyCareerGoal"
            value={summary.onlyCareerGoal}
            href="/records/first-kick-goal?feature=only-career-goal#players"
          />
        </dl>
        <dl className="ds-ca-figures ds-ca-fkg-tiles" data-ds-table="highlights" aria-label="Earliest and most recent first-kick goals">
          <Tile row="earliest" label="Earliest" highlight={highlights.earliest} fallback={summary.earliestSeason} />
          <Tile row="latest" label="Most recent" highlight={highlights.latest} fallback={summary.latestSeason} />
        </dl>
      </div>
      <NotRecordedKey glyph="not-rec" />
    </div>
  );
}

type Row = FirstKickGoalDesignProps['rows'][number];

/** The linked name, or the source's own spelling; `UnmatchedPlayer` (null on SSR for non-admins) where Classic shows it. */
function PlayerCell({ r }: { r: Row }) {
  return (
    <>
      {r.playerId !== null && r.playerSlug ? <Link href={playerPath(r.playerSlug, r.playerId)}>{r.playerName}</Link> : r.playerName}
      {!isLinked(r.linkStatus) && <UnmatchedPlayer targetTable="player_achievements" targetId={r.id} />}
    </>
  );
}

/** Classic's note: each fact that applies, joined by ` · `, else its dash. */
function noteOf(r: Row): ReactNode {
  const text = [
    r.consecutiveGoalKicks > 1 ? `Goal with each of first ${r.consecutiveGoalKicks} kicks` : null,
    r.noFurtherCareerKicks ? 'Only career kick' : null,
    r.noFurtherCareerGoals && !r.noFurtherCareerKicks ? 'Only career goal' : null,
    r.kicklessMatchesBeforeFirstKick > 0
      ? `No kick in first ${r.kicklessMatchesBeforeFirstKick === 1 ? 'match' : `${r.kicklessMatchesBeforeFirstKick} matches`}`
      : null,
  ].filter(Boolean).join(' · ');
  return text === '' ? <Dash /> : text;
}

const playerColumns: DsColumn<Row>[] = [
  { key: 'player', label: 'Player', kind: 'text', rowHeader: true, render: (r) => <PlayerCell r={r} /> },
  {
    key: 'club',
    label: 'Club',
    kind: 'text',
    render: (r) => (r.clubSlug && r.clubName ? <Link href={clubPath(r.clubSlug)}>{r.clubName}</Link> : <Dash />),
  },
  { key: 'season', label: 'Season', kind: 'text', align: 'end', render: (r) => <Link href={seasonPath(r.season)}>{r.season}</Link> },
  {
    key: 'round',
    label: 'Round',
    kind: 'text',
    render: (r) => (
      <RoundLabel roundRaw={r.roundRaw} matchRoundNumber={r.matchRoundNumber} href={r.matchId !== null ? matchPath(r.matchId) : null} />
    ),
  },
  {
    key: 'opponent',
    label: 'Opponent',
    kind: 'text',
    render: (r) => (r.opponentSlug && r.opponentName ? <Link href={clubPath(r.opponentSlug)}>{r.opponentName}</Link> : <Dash />),
  },
  { key: 'note', label: 'Note', kind: 'text', render: noteOf },
];

/** Every recognised player, newest season first; ties keep the raw order (a stable sort of a copy). Rows keyed by achievement id. */
export function FkgPlayersTable({ rows }: { rows: FirstKickGoalDesignProps['rows'] }) {
  return (
    <P4Table
      id="players"
      columns={playerColumns}
      rows={openingOrder(rows, (r) => r.season, 'number', 'desc')}
      rowKey={(r) => String(r.id)}
      ariaLabel="Every recognised player"
    />
  );
}

type ClubRow = FirstKickGoalDesignProps['byClub'][number];

const clubColumns: DsColumn<ClubRow>[] = [
  { key: 'club', label: 'Club', kind: 'text', rowHeader: true, render: (c) => <Link href={clubPath(c.slug)}>{c.name}</Link> },
  { key: 'players', label: 'Players', kind: 'stat', value: (c) => c.players },
  { key: 'first', label: 'First', kind: 'text', align: 'end', render: (c) => c.earliest },
  { key: 'last', label: 'Most recent', kind: 'text', align: 'end', render: (c) => c.latest },
];

/** By club, A to Z (Classic's opening sort over the club name), rows keyed by club slug. */
export function FkgClubTable({ rows }: { rows: FirstKickGoalDesignProps['byClub'] }) {
  return (
    <P4Table
      id="by-club"
      columns={clubColumns}
      rows={openingOrder(rows, (c) => c.name, 'text', 'asc')}
      rowKey={(c) => c.slug}
      ariaLabel="First-kick goals by club"
    />
  );
}

type DecadeRow = FirstKickGoalDesignProps['byDecade'][number];

const decadeColumns: DsColumn<DecadeRow>[] = [
  { key: 'decade', label: 'Decade', kind: 'text', rowHeader: true, render: (d) => `${d.decade}s` },
  { key: 'players', label: 'Players', kind: 'stat', value: (d) => d.players },
];

/** By decade, newest first, rows keyed by the decade's first year. */
export function FkgDecadeTable({ rows }: { rows: FirstKickGoalDesignProps['byDecade'] }) {
  return (
    <P4Table
      id="by-decade"
      columns={decadeColumns}
      rows={openingOrder(rows, (d) => d.decade, 'number', 'desc')}
      rowKey={(d) => String(d.decade)}
      ariaLabel="First-kick goals by decade"
    />
  );
}
