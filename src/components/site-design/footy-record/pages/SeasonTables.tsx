// components | Footy Record season page ladder, match, votes and award tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { UnmatchedPlayer } from '@/components/UnmatchedPlayer';
import type { SeasonMatchRow, SeasonYearDesignProps } from '@/components/site-design/pages/types';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { RoundVoteRow } from '@/db/queries/rounds';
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

import { FrBlank, FrPlain, FrTable } from './fr-p3-parts';
import { FrClub } from './fr-parts';

/** The ladder fields both the season ladder and the ladder after a round share. */
type LadderLike = {
  clubSlug: string;
  clubName: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  pointsFor: number;
  pointsAgainst: number;
  percentage: string | null;
  premiershipPoints: number | null;
  ladderRank: number | null;
  isPremier?: boolean;
};

const RECORD = 'Record';
const SCORING = 'Scoring';

const LADDER_COLUMNS: DsColumn<LadderLike>[] = [
  {
    key: 'club',
    label: 'Club',
    kind: 'text',
    render: (r) => (
      <>
        <FrClub slug={r.clubSlug} fallback={r.clubName} />
        {r.isPremier && <span className="ds-fr-flag">Premiers</span>}
      </>
    ),
  },
  { key: 'ladderRank', label: 'Position', abbr: 'Pos', kind: 'stat', value: (r) => r.ladderRank },
  { key: 'played', label: 'Played', abbr: 'P', group: RECORD, kind: 'stat', value: (r) => r.played },
  { key: 'wins', label: 'Wins', abbr: 'W', group: RECORD, kind: 'stat', value: (r) => r.wins },
  { key: 'losses', label: 'Losses', abbr: 'L', group: RECORD, kind: 'stat', value: (r) => r.losses },
  { key: 'draws', label: 'Draws', abbr: 'D', group: RECORD, kind: 'stat', value: (r) => r.draws },
  { key: 'pointsFor', label: 'Points for', abbr: 'For', group: SCORING, kind: 'stat', value: (r) => r.pointsFor },
  { key: 'pointsAgainst', label: 'Points against', abbr: 'Agst', group: SCORING, kind: 'stat', value: (r) => r.pointsAgainst },
  {
    key: 'percentage',
    label: 'Percentage',
    abbr: '%',
    group: SCORING,
    kind: 'stat',
    source: (r) => r.percentage,
    format: formatPercentage,
  },
  { key: 'premiershipPoints', label: 'Premiership points', abbr: 'Pts', kind: 'stat', value: (r) => r.premiershipPoints },
];

/** A ladder, in the order the page gave it (the page's own sort is rank, blank ranks last). `id` is `ladder` or `ladder-after-<round anchor>`. */
export function FrLadder({ id, rows, ariaLabel }: { id: string; rows: LadderLike[]; ariaLabel: string }) {
  return (
    <FrTable
      id={id}
      columns={LADDER_COLUMNS}
      rows={rows}
      rowKey={(r) => r.clubSlug}
      ariaLabel={ariaLabel}
    />
  );
}

const MATCH_COLUMNS: DsColumn<SeasonMatchRow>[] = [
  {
    key: 'date',
    label: 'Date',
    kind: 'text',
    render: (m) => <Link href={matchPath(m.id)}>{formatDate(m.matchDate)}</Link>,
  },
  { key: 'home', label: 'Home', kind: 'text', render: (m) => <FrClub slug={m.homeSlug} fallback={m.homeName} /> },
  {
    key: 'score',
    label: 'Score',
    kind: 'text',
    align: 'center',
    render: (m) => `${m.homeScore}–${m.awayScore}`,
  },
  { key: 'away', label: 'Away', kind: 'text', render: (m) => <FrClub slug={m.awaySlug} fallback={m.awayName} /> },
  { key: 'venue', label: 'Venue', kind: 'text', render: (m) => m.venueName },
  { key: 'attendance', label: 'Crowd', kind: 'stat', value: (m) => m.attendance },
];

/** One round's matches in the order the page grouped them (chronological). `id` is `matches-<round anchor>`. */
export function FrRoundMatches({ id, matches, ariaLabel }: { id: string; matches: SeasonMatchRow[]; ariaLabel: string }) {
  return (
    <FrTable id={id} columns={MATCH_COLUMNS} rows={matches} rowKey={(m) => m.id} ariaLabel={ariaLabel} />
  );
}

const ROUND_VOTE_COLUMNS: DsColumn<RoundVoteRow>[] = [
  {
    key: 'player',
    label: 'Player',
    kind: 'text',
    render: (v) => <Link href={playerPath(v.slug, v.id)}>{v.displayName}</Link>,
  },
  {
    key: 'club',
    label: 'Club',
    kind: 'text',
    render: (v) => (v.clubSlug ? <FrClub slug={v.clubSlug} fallback={v.clubName} /> : <FrBlank />),
  },
  { key: 'brownlowVotes', label: 'Votes', kind: 'brownlow', align: 'end', render: (v) => String(v.votes) },
];

/** The votes of one round, Classic's raw vote text (a Brownlow figure, never a statistic cell). */
export function FrRoundVotes({ id, votes }: { id: string; votes: RoundVoteRow[] }) {
  return (
    <FrTable id={id} columns={ROUND_VOTE_COLUMNS} rows={votes} rowKey={(v) => v.id} ariaLabel="Brownlow votes for the round" />
  );
}

type Goalkicker = SeasonYearDesignProps['goalkickers'][number];
type Brownlow = SeasonYearDesignProps['brownlow'][number];
type TopRow = SeasonYearDesignProps['topMarks'][number];

const clubCell = (p: { clubSlug: string | null; clubName: string | null }) =>
  p.clubSlug ? <FrClub slug={p.clubSlug} fallback={p.clubName} /> : <FrBlank />;

const GOALKICKER_COLUMNS: DsColumn<Goalkicker>[] = [
  {
    key: 'player',
    label: 'Player',
    kind: 'text',
    render: (p) => <Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link>,
  },
  { key: 'club', label: 'Club', kind: 'text', render: clubCell },
  { key: 'goals', label: 'Goals', kind: 'stat', value: (p) => p.goals },
];

/** The leading goalkickers, goals descending as Classic's default sort. */
export function FrGoalkickers({ rows }: { rows: Goalkicker[] }) {
  return (
    <FrTable id="goalkickers" columns={GOALKICKER_COLUMNS} rows={rows} rowKey={(p) => p.id} ariaLabel="Leading goalkickers" />
  );
}

const BROWNLOW_COLUMNS: DsColumn<Brownlow>[] = [
  {
    key: 'player',
    label: 'Player',
    kind: 'text',
    render: (p) => <Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link>,
  },
  { key: 'brownlowVotes', label: 'Votes', kind: 'brownlow', align: 'end', render: (p) => formatNumber(p.votes) },
  {
    key: 'result',
    label: 'Result',
    kind: 'text',
    render: (p) => (
      <>
        {p.isWinner && <strong>Winner</strong>}
        {p.isIneligible && <span className="ds-fr-flag ds-fr-flag-warn">Ineligible</span>}
      </>
    ),
  },
];

/** The season's Brownlow leaders, votes descending as Classic's default sort. */
export function FrSeasonBrownlow({ rows }: { rows: Brownlow[] }) {
  return (
    <FrTable id="brownlow" columns={BROWNLOW_COLUMNS} rows={rows} rowKey={(p) => p.id} ariaLabel="Brownlow Medal leaders" />
  );
}

/** A top-five board (marks, kicks, handballs, disposals or tackles); `stat` is the column label. */
export function FrTopFive({ id, stat, rows }: { id: string; stat: string; rows: TopRow[] }) {
  const columns: DsColumn<TopRow>[] = [
    {
      key: 'player',
      label: 'Player',
      kind: 'text',
      render: (p) => <Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link>,
    },
    { key: 'club', label: 'Club', kind: 'text', render: clubCell },
    { key: 'value', label: stat, kind: 'stat', value: (p) => p.value },
  ];
  return <FrTable id={id} columns={columns} rows={rows} rowKey={(p) => p.id} ariaLabel={`Top five for ${stat.toLowerCase()}`} />;
}

type AllAustralian = SeasonYearDesignProps['allAustralianTeam'][number];
type BestAndFairest = SeasonYearDesignProps['bestAndFairest'][number];
type RisingStar = NonNullable<SeasonYearDesignProps['risingStarWinner']>;
type HallOfFame = SeasonYearDesignProps['hallOfFame'][number];

/** The All-Australian team as Classic lists it: position, player with captaincy marks, club. */
export function FrAllAustralian({ rows }: { rows: AllAustralian[] }) {
  return (
    <FrPlain ariaLabel="All-Australian team">
      <thead>
        <tr>
          <th scope="col">Position</th>
          <th scope="col">Player</th>
          <th scope="col">Club</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((m) => (
          <tr key={m.id}>
            <td>{m.position ?? <FrBlank />}</td>
            <td>
              {m.playerId && isLinked(m.linkStatus) ? (
                <Link href={playerPath(m.playerSlug!, m.playerId)}>{m.playerName}</Link>
              ) : (
                m.playerName
              )}
              {m.isCaptain && <strong> (c)</strong>}
              {m.isViceCaptain && <span> (vc)</span>}
              {!isLinked(m.linkStatus) && <UnmatchedPlayer targetTable="award_winners" targetId={m.id} />}
            </td>
            <td>
              {m.clubSlug ? <FrClub slug={m.clubSlug} fallback={m.clubName} /> : <span className="ds-fr-muted">{m.clubNameRaw ?? '—'}</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </FrPlain>
  );
}

/** Each club's best and fairest for the season: club, award, player. */
export function FrSeasonBestAndFairest({ rows }: { rows: BestAndFairest[] }) {
  return (
    <FrPlain ariaLabel="Club best and fairest">
      <thead>
        <tr>
          <th scope="col">Club</th>
          <th scope="col">Award</th>
          <th scope="col">Player</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((w, i) => (
          <tr key={`${w.awardSlug}-${i}`}>
            <td>{w.clubSlug ? <FrClub slug={w.clubSlug} fallback={w.clubName} /> : <FrBlank />}</td>
            <td>{w.awardName}</td>
            <td>
              {w.playerId && isLinked(w.linkStatus) ? (
                <Link href={playerPath(w.playerSlug!, w.playerId)}>{w.playerName}</Link>
              ) : (
                w.playerName
              )}
              {!isLinked(w.linkStatus) && <UnmatchedPlayer targetTable="award_winners" targetId={w.id} />}
            </td>
          </tr>
        ))}
      </tbody>
    </FrPlain>
  );
}

/** The Rising Star winner: one row, player and club. */
export function FrRisingStar({ winner }: { winner: RisingStar }) {
  return (
    <FrPlain ariaLabel="Rising Star winner">
      <thead>
        <tr>
          <th scope="col">Player</th>
          <th scope="col">Club</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>
            {winner.playerId && isLinked(winner.linkStatus) ? (
              <Link href={playerPath(winner.playerSlug!, winner.playerId)}>{winner.playerName}</Link>
            ) : (
              winner.playerName
            )}
            {!isLinked(winner.linkStatus)
              && shouldShowUnmatched({ linkStatus: winner.linkStatus, clubName: winner.clubName })
              && <UnmatchedPlayer targetTable="award_nominations" targetId={winner.id} />}
          </td>
          <td>{winner.clubSlug ? <FrClub slug={winner.clubSlug} fallback={winner.clubName} /> : <FrBlank />}</td>
        </tr>
      </tbody>
    </FrPlain>
  );
}

/** The season's Hall of Fame inductees: name (with Legend mark) and category. */
export function FrHallOfFame({ rows }: { rows: HallOfFame[] }) {
  return (
    <FrPlain ariaLabel="Hall of Fame inductees">
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Category</th>
        </tr>
      </thead>
      <tbody>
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
            <td>{h.category ?? <FrBlank />}</td>
          </tr>
        ))}
      </tbody>
    </FrPlain>
  );
}
