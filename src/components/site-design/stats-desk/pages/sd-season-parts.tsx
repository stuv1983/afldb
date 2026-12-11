// components | Stats Desk season page parts: ladder, rounds, leaders, Brownlow and award tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactNode } from 'react';

import { UnmatchedPlayer } from '@/components/UnmatchedPlayer';
import type { SeasonMatchRow, SeasonYearDesignProps } from '@/components/site-design/pages/types';
import {
  SdGroupedTable,
  SdSection,
  SdTable,
  sdBrownlow,
  sdFormatted,
  sdStat,
  sdText,
  sortedBy,
  type SdColumn,
} from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { SdPlainTable } from '@/components/site-design/stats-desk/pages/sd-parts';
import type { RoundLadderRow, RoundVoteRow } from '@/db/queries/rounds';
import type { LadderRow } from '@/db/queries/seasons';
import {
  aflwPlayerPath,
  clubPath,
  formatDate,
  formatNumber,
  isLinked,
  matchPath,
  playerPath,
  shouldShowUnmatched,
} from '@/lib/format';

type LadderLike = Omit<LadderRow, 'clubId' | 'isPremier'> & { isPremier?: boolean };

const GROUP_LABELS = { Record: 'Record', Scoring: 'Scoring' } as const;

/** The ladder (Classic: Pos, Club, P, W, L, D, For, Agst, %, Pts). Pos and Club never hide on a phone; the rest are two groups. */
const LADDER_COLUMNS: SdColumn<LadderLike>[] = [
  sdStat('ladderRank', 'Ladder position', 'Pos', (r: LadderLike) => r.ladderRank),
  sdText(
    'club',
    'Club',
    (r: LadderLike) => (
      <>
        <Link href={clubPath(r.clubSlug)}>{r.clubName}</Link>
        {r.isPremier && <span className="ds-tag">Premiers</span>}
      </>
    ),
    { rowHeader: true },
  ),
  sdStat('played', 'Matches played', 'P', (r: LadderLike) => r.played, 'Record'),
  sdStat('wins', 'Wins', 'W', (r: LadderLike) => r.wins, 'Record'),
  sdStat('losses', 'Losses', 'L', (r: LadderLike) => r.losses, 'Record'),
  sdStat('draws', 'Draws', 'D', (r: LadderLike) => r.draws, 'Record'),
  sdStat('pointsFor', 'Points for', 'For', (r: LadderLike) => r.pointsFor, 'Scoring'),
  sdStat('pointsAgainst', 'Points against', 'Agst', (r: LadderLike) => r.pointsAgainst, 'Scoring'),
  sdFormatted('percentage', 'Percentage: points for as a percentage of points against', '%', (r: LadderLike) => r.percentage, 'Scoring'),
  sdStat('premiershipPoints', 'Premiership points', 'Pts', (r: LadderLike) => r.premiershipPoints, 'Scoring'),
];

/** The final ladder, in Classic's default order (position ascending, no position last). */
export function SeasonLadder({ ladder, year }: { ladder: LadderRow[]; year: number }) {
  return (
    <SdGroupedTable
      tableName="ladder"
      id="ladder"
      columns={LADDER_COLUMNS}
      rows={sortedBy(ladder, (r) => r.ladderRank, 'number', 'asc')}
      rowKey={(r) => r.clubSlug}
      ariaLabel={`${year} final ladder`}
      glyph="nr"
      groupLabels={GROUP_LABELS}
    />
  );
}

const MATCH_COLUMNS: SdColumn<SeasonMatchRow>[] = [
  sdText('date', 'Date', (m: SeasonMatchRow) => <Link href={matchPath(m.id)}>{formatDate(m.matchDate)}</Link>),
  sdText('home', 'Home', (m: SeasonMatchRow) => <Link href={clubPath(m.homeSlug)}>{m.homeName}</Link>),
  sdText('score', 'Score', (m: SeasonMatchRow) => `${m.homeScore}–${m.awayScore}`, { align: 'end' }),
  sdText('away', 'Away', (m: SeasonMatchRow) => <Link href={clubPath(m.awaySlug)}>{m.awayName}</Link>),
  sdText('venue', 'Venue', (m: SeasonMatchRow) => m.venueName),
  sdStat('attendance', 'Crowd', undefined, (m: SeasonMatchRow) => m.attendance),
];

const VOTE_COLUMNS: SdColumn<RoundVoteRow>[] = [
  sdText('player', 'Player', (v: RoundVoteRow) => <Link href={playerPath(v.slug, v.id)}>{v.displayName}</Link>, { rowHeader: true }),
  sdText('club', 'Club', (v: RoundVoteRow) => (v.clubSlug ? <Link href={clubPath(v.clubSlug)}>{v.clubName}</Link> : <span className="ds-muted">—</span>)),
  // Round votes print raw, exactly as Classic does (season votes go through `formatNumber`).
  sdBrownlow('Votes', (v: RoundVoteRow) => v.votes),
];

/**
 * One round: Classic's anchor id (`round-5`, `qualifying-final`, `grand-final`), the ladder after the round when it is a
 * numbered round, the matches, and that round's Brownlow votes. All three stay collapsed, as in Classic.
 */
export function RoundBlock({
  roundName,
  matches,
  ladder,
  votes,
}: {
  roundName: string;
  matches: SeasonMatchRow[];
  ladder: RoundLadderRow[] | undefined;
  votes: RoundVoteRow[] | undefined;
}) {
  const anchor = roundName.toLowerCase().replace(/\s+/g, '-');
  return (
    <div id={anchor} className="ds-round">
      {ladder && ladder.length > 0 && (
        <SdSection title={`Ladder after ${roundName}`} defaultOpen={false}>
          <SdGroupedTable
            tableName={`ladder-after-${anchor}`}
            id={`ladder-after-${anchor}`}
            columns={LADDER_COLUMNS}
            rows={ladder}
            rowKey={(r) => r.clubSlug}
            ariaLabel={`Ladder after ${roundName}`}
            glyph="nr"
            groupLabels={GROUP_LABELS}
          />
        </SdSection>
      )}
      <SdSection title={roundName} defaultOpen={false}>
        <SdTable
          tableName={`matches-${anchor}`}
          columns={MATCH_COLUMNS}
          rows={matches}
          rowKey={(m) => m.id}
          ariaLabel={`${roundName} matches`}
        />
      </SdSection>
      {votes && votes.length > 0 && (
        <SdSection title="Brownlow votes" defaultOpen={false}>
          <SdTable
            tableName={`votes-${anchor}`}
            columns={VOTE_COLUMNS}
            rows={votes}
            rowKey={(v) => v.id}
            ariaLabel={`${roundName} Brownlow votes`}
          />
        </SdSection>
      )}
    </div>
  );
}

type Goalkicker = SeasonYearDesignProps['goalkickers'][number];
type TopRow = SeasonYearDesignProps['topMarks'][number];
type BrownlowRow = SeasonYearDesignProps['brownlow'][number];

const clubCell = (clubSlug: string | null, clubName: string | null): ReactNode => (
  clubSlug ? <Link href={clubPath(clubSlug)}>{clubName}</Link> : <span className="ds-muted">—</span>
);

const GOALKICKER_COLUMNS: SdColumn<Goalkicker>[] = [
  sdText('player', 'Player', (p: Goalkicker) => <Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link>, { rowHeader: true }),
  sdText('club', 'Club', (p: Goalkicker) => clubCell(p.clubSlug, p.clubName)),
  sdStat('goals', 'Goals', undefined, (p: Goalkicker) => p.goals),
];

export function SeasonGoalkickers({ rows }: { rows: Goalkicker[] }) {
  return (
    <SdSection title="Leading goalkickers">
      <SdTable
        tableName="goalkickers"
        columns={GOALKICKER_COLUMNS}
        rows={sortedBy(rows, (p) => p.goals, 'number', 'desc')}
        rowKey={(p) => p.id}
        ariaLabel="Leading goalkickers"
      />
    </SdSection>
  );
}

const BROWNLOW_COLUMNS: SdColumn<BrownlowRow>[] = [
  sdText('player', 'Player', (p: BrownlowRow) => <Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link>, { rowHeader: true }),
  sdBrownlow('Votes', (p: BrownlowRow) => formatNumber(p.votes)),
  sdText('status', 'Status', (p: BrownlowRow) => (
    <>
      {p.isWinner && <strong>Winner</strong>}
      {p.isIneligible && <span className="ds-tag ds-tag-warn">Ineligible</span>}
    </>
  )),
];

/** The season Brownlow table (votes descending), or Classic's empty block in Classic's words. */
export function SeasonBrownlow({ rows, year }: { rows: BrownlowRow[]; year: number }) {
  if (rows.length === 0) {
    return (
      <section className="ds-section">
        <h2>Brownlow Medal</h2>
        <div className="ds-empty">
          <h3>No votes recorded for {year}</h3>
          <p>
            {year < 1924
              ? 'The medal was first awarded in 1924.'
              : 'The season count for this year is not in AFLDB.'}
          </p>
        </div>
      </section>
    );
  }
  return (
    <SdSection title="Brownlow Medal">
      <SdTable
        tableName="brownlow"
        columns={BROWNLOW_COLUMNS}
        rows={sortedBy(rows, (p) => p.votes, 'number', 'desc')}
        rowKey={(p) => p.id}
        ariaLabel="Brownlow Medal votes"
      />
    </SdSection>
  );
}

/** A top-5 board: the five best players for one statistic, in the query's order. */
export function TopBoard({ title, tableName, label, rows }: { title: string; tableName: string; label: string; rows: TopRow[] }) {
  if (rows.length === 0) return null;
  const columns: SdColumn<TopRow>[] = [
    sdText('player', 'Player', (p: TopRow) => <Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link>, { rowHeader: true }),
    sdText('club', 'Club', (p: TopRow) => clubCell(p.clubSlug, p.clubName)),
    sdStat('value', label, undefined, (p: TopRow) => p.value),
  ];
  return (
    <SdSection title={title}>
      <SdTable tableName={tableName} columns={columns} rows={rows} rowKey={(p) => p.id} ariaLabel={title} />
    </SdSection>
  );
}

type AllAustralian = SeasonYearDesignProps['allAustralianTeam'][number];
type BestAndFairest = SeasonYearDesignProps['bestAndFairest'][number];
type HallOfFame = SeasonYearDesignProps['hallOfFame'][number];
type RisingStar = NonNullable<SeasonYearDesignProps['risingStarWinner']>;

const th = (label: string) => <th scope="col">{label}</th>;
const dash = <span className="ds-muted">—</span>;

/** The four award lists: names only, no statistic cells, so they carry no hooks (Classic's words for every absence). */
export function SeasonAwards({
  allAustralianTeam,
  bestAndFairest,
  risingStarWinner,
  hallOfFame,
}: Pick<SeasonYearDesignProps, 'allAustralianTeam' | 'bestAndFairest' | 'risingStarWinner' | 'hallOfFame'>) {
  const linkedName = (id: number | null, slug: string | null, name: string, status: string): ReactNode => (
    id && slug && isLinked(status) ? <Link href={playerPath(slug, id)}>{name}</Link> : name
  );
  return (
    <div className="ds-panel-grid ds-award-grid">
      {allAustralianTeam.length > 0 && (
        <SdSection title="All-Australian team">
          <SdPlainTable ariaLabel="All-Australian team" head={<>{th('Position')}{th('Player')}{th('Club')}</>}>
            {allAustralianTeam.map((m: AllAustralian) => (
              <tr key={m.id}>
                <td>{m.position ?? dash}</td>
                <td>
                  {linkedName(m.playerId, m.playerSlug, m.playerName, m.linkStatus)}
                  {m.isCaptain && <strong> (c)</strong>}
                  {m.isViceCaptain && <span> (vc)</span>}
                  {!isLinked(m.linkStatus) && <UnmatchedPlayer targetTable="award_winners" targetId={m.id} />}
                </td>
                <td>
                  {m.clubSlug ? <Link href={clubPath(m.clubSlug)}>{m.clubName}</Link> : <span className="ds-muted">{m.clubNameRaw ?? '—'}</span>}
                </td>
              </tr>
            ))}
          </SdPlainTable>
        </SdSection>
      )}

      {bestAndFairest.length > 0 && (
        <SdSection title="Club best and fairest">
          <SdPlainTable ariaLabel="Club best and fairest" head={<>{th('Club')}{th('Award')}{th('Player')}</>}>
            {bestAndFairest.map((w: BestAndFairest, i: number) => (
              <tr key={`${w.awardSlug}-${i}`}>
                <td>{w.clubSlug ? <Link href={clubPath(w.clubSlug)}>{w.clubName}</Link> : dash}</td>
                <td>{w.awardName}</td>
                <td>
                  {linkedName(w.playerId, w.playerSlug, w.playerName, w.linkStatus)}
                  {!isLinked(w.linkStatus) && <UnmatchedPlayer targetTable="award_winners" targetId={w.id} />}
                </td>
              </tr>
            ))}
          </SdPlainTable>
        </SdSection>
      )}

      {risingStarWinner && <RisingStarSection winner={risingStarWinner} />}

      {hallOfFame.length > 0 && (
        <SdSection title="Hall of Fame inductees">
          <SdPlainTable ariaLabel="Hall of Fame inductees" head={<>{th('Name')}{th('Category')}</>}>
            {hallOfFame.map((h: HallOfFame) => (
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
                <td>{h.category ?? dash}</td>
              </tr>
            ))}
          </SdPlainTable>
        </SdSection>
      )}
    </div>
  );
}

function RisingStarSection({ winner }: { winner: RisingStar }) {
  return (
    <SdSection title="Rising Star">
      <SdPlainTable ariaLabel="Rising Star" head={<>{th('Player')}{th('Club')}</>}>
        <tr>
          <td>
            {winner.playerId && isLinked(winner.linkStatus) ? (
              <Link href={playerPath(winner.playerSlug!, winner.playerId)}>{winner.playerName}</Link>
            ) : (
              winner.playerName
            )}
            {!isLinked(winner.linkStatus) && shouldShowUnmatched({
              linkStatus: winner.linkStatus,
              clubName: winner.clubName,
            }) && <UnmatchedPlayer targetTable="award_nominations" targetId={winner.id} />}
          </td>
          <td>{winner.clubSlug ? <Link href={clubPath(winner.clubSlug)}>{winner.clubName}</Link> : dash}</td>
        </tr>
      </SdPlainTable>
    </SdSection>
  );
}
