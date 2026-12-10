// components | Club Archive season page tables: ladders, round matches, votes, leaders and award lists
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { UnmatchedPlayer } from '@/components/UnmatchedPlayer';
import { PlainTable } from '@/components/site-design/club-archive/pages/parts';
import { ClubLink } from '@/components/site-design/club-archive/pages/club-link';
import {
  Dash,
  HookedTable,
  openingOrder,
  Score,
} from '@/components/site-design/club-archive/pages/p3-parts';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { SeasonMatchRow, SeasonYearDesignProps } from '@/components/site-design/pages/types';
import type { RoundLadderRow, RoundVoteRow } from '@/db/queries/rounds';
import type { LadderRow } from '@/db/queries/seasons';
import {
  aflwPlayerPath,
  formatDate,
  formatNumber,
  formatPercentage,
  isLinked,
  matchPath,
  playerPath,
  shouldShowUnmatched,
} from '@/lib/format';

type LadderLike = Pick<LadderRow, 'clubSlug' | 'clubName' | 'played' | 'wins' | 'losses' | 'draws' | 'pointsFor' | 'pointsAgainst' | 'percentage'>
  & { premiershipPoints: number | null; ladderRank: number | null; isPremier?: boolean };

/** The ladder's ten columns. `percentage` is a string or null: tested on the source, `'0.0'` is a recorded value. */
function ladderColumns(): DsColumn<LadderLike>[] {
  return [
    { key: 'ladderRank', label: 'Position', abbr: 'Pos', kind: 'stat', value: (r) => r.ladderRank },
    {
      key: 'club',
      label: 'Club',
      kind: 'text',
      rowHeader: true,
      render: (r) => (
        <>
          <ClubLink slug={r.clubSlug} name={r.clubName} />
          {r.isPremier === true && <span className="ds-ca-badge">Premiers</span>}
        </>
      ),
    },
    { key: 'played', label: 'Played', abbr: 'P', kind: 'stat', value: (r) => r.played },
    { key: 'wins', label: 'Won', abbr: 'W', kind: 'stat', value: (r) => r.wins },
    { key: 'losses', label: 'Lost', abbr: 'L', kind: 'stat', value: (r) => r.losses },
    { key: 'draws', label: 'Drawn', abbr: 'D', kind: 'stat', value: (r) => r.draws },
    { key: 'pointsFor', label: 'Points for', abbr: 'For', kind: 'stat', value: (r) => r.pointsFor },
    { key: 'pointsAgainst', label: 'Points against', abbr: 'Agst', kind: 'stat', value: (r) => r.pointsAgainst },
    {
      key: 'percentage',
      label: 'Percentage',
      abbr: '%',
      kind: 'stat',
      source: (r) => r.percentage,
      format: formatPercentage,
    },
    { key: 'premiershipPoints', label: 'Premiership points', abbr: 'Pts', kind: 'stat', value: (r) => r.premiershipPoints },
  ];
}

/** The season ladder, rank order with an unranked club last (Classic's opening sort over a copy). */
export function SeasonLadder({ rows }: { rows: LadderRow[] }) {
  return (
    <HookedTable
      id="ladder"
      columns={ladderColumns()}
      rows={openingOrder(rows, (r) => r.ladderRank, 'number', 'asc')}
      rowKey={(r) => r.clubSlug}
      ariaLabel="Ladder"
    />
  );
}

/** The cumulative ladder after one home-and-away round, in the query's order. */
export function RoundLadder({ anchor, title, rows }: { anchor: string; title: string; rows: RoundLadderRow[] }) {
  return (
    <HookedTable
      id={`ladder-after-${anchor}`}
      columns={ladderColumns()}
      rows={rows}
      rowKey={(r) => r.clubSlug}
      ariaLabel={title}
    />
  );
}

const matchColumns: DsColumn<SeasonMatchRow>[] = [
  {
    key: 'date',
    label: 'Date',
    kind: 'text',
    rowHeader: true,
    render: (m) => <Link href={matchPath(m.id)}>{formatDate(m.matchDate)}</Link>,
  },
  { key: 'home', label: 'Home', kind: 'text', render: (m) => <ClubLink slug={m.homeSlug} name={m.homeName} /> },
  { key: 'score', label: 'Score', kind: 'text', align: 'end', render: (m) => <Score a={m.homeScore} b={m.awayScore} /> },
  { key: 'away', label: 'Away', kind: 'text', render: (m) => <ClubLink slug={m.awaySlug} name={m.awayName} /> },
  { key: 'venue', label: 'Venue', kind: 'text', render: (m) => m.venueName },
  { key: 'attendance', label: 'Crowd', kind: 'stat', value: (m) => m.attendance },
];

/** One round's matches, chronological as given. */
export function RoundMatches({ anchor, title, rows }: { anchor: string; title: string; rows: SeasonMatchRow[] }) {
  return <HookedTable id={`matches-${anchor}`} columns={matchColumns} rows={rows} rowKey={(m) => m.id} ariaLabel={title} />;
}

const voteColumns: DsColumn<RoundVoteRow>[] = [
  {
    key: 'player',
    label: 'Player',
    kind: 'text',
    rowHeader: true,
    render: (v) => <Link href={playerPath(v.slug, v.id)}>{v.displayName}</Link>,
  },
  { key: 'club', label: 'Club', kind: 'text', render: (v) => (v.clubSlug ? <ClubLink slug={v.clubSlug} name={v.clubName} /> : <Dash />) },
  // Classic's text, never StatValue: the raw round vote count (R7-388-04).
  { key: 'brownlowVotes', label: 'Votes', kind: 'brownlow', align: 'end', render: (v) => v.votes },
];

/** One round's Brownlow votes: Classic's raw `votes`, in the query's order. */
export function RoundVotes({ anchor, rows }: { anchor: string; rows: RoundVoteRow[] }) {
  return <HookedTable id={`votes-${anchor}`} columns={voteColumns} rows={rows} rowKey={(v) => v.id} ariaLabel="Brownlow votes" />;
}

type BrownlowRow = SeasonYearDesignProps['brownlow'][number];

const brownlowColumns: DsColumn<BrownlowRow>[] = [
  {
    key: 'player',
    label: 'Player',
    kind: 'text',
    rowHeader: true,
    render: (p) => <Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link>,
  },
  // Classic's `formatNumber(votes)`, never StatValue: a Brownlow figure has its own absences (R7-388-04).
  { key: 'brownlowVotes', label: 'Votes', kind: 'brownlow', align: 'end', render: (p) => formatNumber(p.votes) },
  {
    key: 'status',
    label: 'Result',
    kind: 'text',
    render: (p) => (
      <>
        {p.isWinner && <strong>Winner</strong>}
        {p.isIneligible && <span className="ds-ca-badge">Ineligible</span>}
      </>
    ),
  },
];

/** The season's Brownlow Medal count, votes high to low (Classic's opening sort). */
export function SeasonBrownlow({ rows }: { rows: BrownlowRow[] }) {
  return (
    <HookedTable
      id="brownlow"
      columns={brownlowColumns}
      rows={openingOrder(rows, (p) => p.votes, 'number', 'desc')}
      rowKey={(p) => p.id}
      ariaLabel="Brownlow Medal"
    />
  );
}

type GoalkickerRow = SeasonYearDesignProps['goalkickers'][number];
type TopRow = SeasonYearDesignProps['topMarks'][number];

const clubOrDash = (slug: string | null, name: string | null) => (slug ? <ClubLink slug={slug} name={name} /> : <Dash />);

const goalkickerColumns: DsColumn<GoalkickerRow>[] = [
  {
    key: 'player',
    label: 'Player',
    kind: 'text',
    rowHeader: true,
    render: (p) => <Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link>,
  },
  { key: 'club', label: 'Club', kind: 'text', render: (p) => clubOrDash(p.clubSlug, p.clubName) },
  { key: 'goals', label: 'Goals', kind: 'stat', value: (p) => p.goals },
];

/** Leading goalkickers, goals high to low (Classic's opening sort). */
export function SeasonGoalkickers({ rows }: { rows: GoalkickerRow[] }) {
  return (
    <HookedTable
      id="goalkickers"
      columns={goalkickerColumns}
      rows={openingOrder(rows, (p) => p.goals, 'number', 'desc')}
      rowKey={(p) => p.id}
      ariaLabel="Leading goalkickers"
    />
  );
}

/** A Top 5 board (marks, kicks, handballs, disposals, tackles), in the query's order. */
export function TopBoard({ stat, label, rows }: { stat: string; label: string; rows: TopRow[] }) {
  const columns: DsColumn<TopRow>[] = [
    {
      key: 'player',
      label: 'Player',
      kind: 'text',
      rowHeader: true,
      render: (p) => <Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link>,
    },
    { key: 'club', label: 'Club', kind: 'text', render: (p) => clubOrDash(p.clubSlug, p.clubName) },
    { key: 'value', label: label, kind: 'stat', value: (p) => p.value },
  ];
  return <HookedTable id={`top-${stat}`} columns={columns} rows={rows} rowKey={(p) => p.id} ariaLabel={`Top 5 ${label}`} />;
}

type AllAustralianRow = SeasonYearDesignProps['allAustralianTeam'][number];
type BestAndFairestRow = SeasonYearDesignProps['bestAndFairest'][number];
type NonNullRising = NonNullable<SeasonYearDesignProps['risingStarWinner']>;
type HallRow = SeasonYearDesignProps['hallOfFame'][number];

/** The All-Australian team: Classic's order (no hooks, no statistic cells). */
export function AllAustralianList({ rows }: { rows: AllAustralianRow[] }) {
  return (
    <PlainTable
      ariaLabel="All-Australian team"
      head={<tr><th scope="col">Position</th><th scope="col">Player</th><th scope="col">Club</th></tr>}
    >
      {rows.map((m) => (
        <tr key={m.id}>
          <td>{m.position ?? <Dash />}</td>
          <td>
            {m.playerId && isLinked(m.linkStatus) ? <Link href={playerPath(m.playerSlug!, m.playerId)}>{m.playerName}</Link> : m.playerName}
            {m.isCaptain && <strong> (c)</strong>}
            {m.isViceCaptain && <span> (vc)</span>}
            {!isLinked(m.linkStatus) && <UnmatchedPlayer targetTable="award_winners" targetId={m.id} />}
          </td>
          <td>
            {m.clubSlug ? <ClubLink slug={m.clubSlug} name={m.clubName} /> : <span className="ds-ca-muted">{m.clubNameRaw ?? '—'}</span>}
          </td>
        </tr>
      ))}
    </PlainTable>
  );
}

/** Club best and fairest winners of the season, in the query's order. */
export function SeasonBestAndFairest({ rows }: { rows: BestAndFairestRow[] }) {
  return (
    <PlainTable
      ariaLabel="Club best and fairest"
      head={<tr><th scope="col">Club</th><th scope="col">Award</th><th scope="col">Player</th></tr>}
    >
      {rows.map((w, i) => (
        <tr key={`${w.awardSlug}-${i}`}>
          <td>{w.clubSlug ? <ClubLink slug={w.clubSlug} name={w.clubName} /> : <Dash />}</td>
          <td>{w.awardName}</td>
          <td>
            {w.playerId && isLinked(w.linkStatus) ? <Link href={playerPath(w.playerSlug!, w.playerId)}>{w.playerName}</Link> : w.playerName}
            {!isLinked(w.linkStatus) && <UnmatchedPlayer targetTable="award_winners" targetId={w.id} />}
          </td>
        </tr>
      ))}
    </PlainTable>
  );
}

/** The Rising Star winner of the season (one row). */
export function RisingStarWinner({ winner }: { winner: NonNullRising }) {
  return (
    <PlainTable ariaLabel="Rising Star" head={<tr><th scope="col">Player</th><th scope="col">Club</th></tr>}>
      <tr>
        <td>
          {winner.playerId && isLinked(winner.linkStatus)
            ? <Link href={playerPath(winner.playerSlug!, winner.playerId)}>{winner.playerName}</Link>
            : winner.playerName}
          {!isLinked(winner.linkStatus) && shouldShowUnmatched({ linkStatus: winner.linkStatus, clubName: winner.clubName })
            && <UnmatchedPlayer targetTable="award_nominations" targetId={winner.id} />}
        </td>
        <td>{winner.clubSlug ? <ClubLink slug={winner.clubSlug} name={winner.clubName} /> : <Dash />}</td>
      </tr>
    </PlainTable>
  );
}

/** Hall of Fame inductees of the season, in the query's order. */
export function HallOfFameList({ rows }: { rows: HallRow[] }) {
  return (
    <PlainTable ariaLabel="Hall of Fame inductees" head={<tr><th scope="col">Name</th><th scope="col">Category</th></tr>}>
      {rows.map((h) => (
        <tr key={h.id}>
          <td>
            {h.playerId && isLinked(h.linkStatus) ? (
              <Link href={playerPath(h.playerSlug!, h.playerId)}>{h.name}</Link>
            ) : h.aflwPlayerSlug ? (
              <Link href={aflwPlayerPath(h.aflwPlayerSlug)}>{h.name}</Link>
            ) : (
              h.name
            )}
            {h.isLegend && <strong> (Legend)</strong>}
            {shouldShowUnmatched({
              linkStatus: h.linkStatus,
              clubName: h.clubNameRaw,
              category: h.category,
              aflwPlayerSlug: h.aflwPlayerSlug,
            }) && <UnmatchedPlayer targetTable="hall_of_fame" targetId={h.id} />}
          </td>
          <td>{h.category ?? <Dash />}</td>
        </tr>
      ))}
    </PlainTable>
  );
}
