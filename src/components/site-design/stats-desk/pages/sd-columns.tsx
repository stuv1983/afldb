// components | Stats Desk column models for the season, match log and draft tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { UnmatchedPlayer } from '@/components/UnmatchedPlayer';
import { SdClubLink } from '@/components/site-design/stats-desk/pages/sd-parts';
import { ClubIdentity } from '@/components/site-design/primitives/ClubIdentity';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { DraftPickRow } from '@/db/queries/draft';
import type { PlayerMatchRow, PlayerSeasonRow } from '@/db/queries/players';
import {
  NOT_RECORDED,
  brownlowStatusNote,
  clubPath,
  formatBrownlow,
  formatDate,
  formatRoundShort,
  formatStat,
  isLinked,
  matchPath,
  playerPath,
  seasonPath,
} from '@/lib/format';

type Stat<Row> = Extract<DsColumn<Row>, { kind: 'stat' }>;

const stat = <Row,>(
  key: string,
  label: string,
  abbr: string,
  value: (row: Row) => number | null | undefined,
  group?: string,
): Stat<Row> => ({ key, label, abbr, group, kind: 'stat', value });

/**
 * The phone stat groups of the season table. The names are used verbatim in `stats-desk.css`
 * (`input[value="<group>"]:checked`), so a change here is a change there. Season and Club carry no group.
 */
export const SEASON_GROUPS = ['Games', 'Scoring', 'Ball use', 'Ruck and votes'] as const;

/**
 * The season-by-season table (Classic: `Season`, `Club`, `GM`, `W–L–D`, `G`, `B`, `D`, `M`, `T`, `HO`, `BV`). Every
 * statistic column is a `stat` column in one group; games and the record are always recorded, so they are plain
 * text columns in the first group; Brownlow keeps Classic's `formatBrownlow` and never goes through `StatValue`.
 */
export const SEASON_COLUMNS: DsColumn<PlayerSeasonRow>[] = [
  {
    key: 'season',
    kind: 'text',
    label: 'Season',
    rowHeader: true,
    render: (s) => (
      <>
        <Link href={seasonPath(s.season)}>{s.season}</Link>
        {s.isPremier && <span className="ds-tag" title="Premiers">P</span>}
        {s.seasonStatus === 'in_progress' && <span className="ds-tag ds-tag-warn">In progress</span>}
      </>
    ),
  },
  {
    key: 'club',
    kind: 'text',
    label: 'Club',
    render: (s) => (
      <>
        {s.clubSlug ? <SdClubLink slug={s.clubSlug} name={s.clubName} /> : NOT_RECORDED}
        {s.clubCount > 1 && <span className="ds-muted"> +{s.clubCount - 1}</span>}
      </>
    ),
  },
  { key: 'games', kind: 'text', label: 'Games played', abbr: 'GM', group: 'Games', align: 'end', render: (s) => s.games },
  {
    key: 'wld',
    kind: 'text',
    label: 'Wins, losses and draws',
    abbr: 'W–L–D',
    group: 'Games',
    align: 'end',
    render: (s) => `${s.wins}–${s.losses}–${s.draws}`,
  },
  stat('goals', 'Goals', 'G', (s: PlayerSeasonRow) => s.goals, 'Scoring'),
  stat('behinds', 'Behinds', 'B', (s: PlayerSeasonRow) => s.behinds, 'Scoring'),
  stat('disposals', 'Disposals: kicks plus handballs', 'D', (s: PlayerSeasonRow) => s.disposals, 'Ball use'),
  stat('marks', 'Marks', 'M', (s: PlayerSeasonRow) => s.marks, 'Ball use'),
  stat('tackles', 'Tackles', 'T', (s: PlayerSeasonRow) => s.tackles, 'Ball use'),
  stat('hitouts', 'Hit-outs', 'HO', (s: PlayerSeasonRow) => s.hitouts, 'Ruck and votes'),
  {
    key: 'brownlowVotes',
    kind: 'brownlow',
    label: 'Brownlow Medal votes',
    abbr: 'BV',
    group: 'Ruck and votes',
    align: 'end',
    render: (s) => (
      <span title={brownlowStatusNote(s.brownlowStatus, s.seasonStatus) ?? undefined}>
        {formatBrownlow(s.brownlowVotes, s.brownlowStatus, s.seasonStatus)}
      </span>
    ),
  },
];

const dateCell = (m: PlayerMatchRow) => <Link href={matchPath(m.matchId)}>{formatDate(m.matchDate)}</Link>;
const roundCell = (m: PlayerMatchRow) => `${m.season} ${formatRoundShort(m.roundType, m.roundNumber)}`;
const opponentCell = (m: PlayerMatchRow) => <Link href={clubPath(m.opponentSlug)}>{m.opponentName}</Link>;
/** The letter is the result; the colour only reinforces it. */
const resultCell = (m: PlayerMatchRow) => <span data-ds-result={m.outcome}>{m.outcome}</span>;
const scoreCell = (m: PlayerMatchRow) => `${m.pointsFor}–${m.pointsAgainst}`;
/** Per-match Brownlow votes carry no status: Classic's exact text, as plain text. */
const matchBrownlow = (m: PlayerMatchRow) => formatStat(m.brownlowVotes);

const matchBase: DsColumn<PlayerMatchRow>[] = [
  { key: 'date', kind: 'text', label: 'Date', render: dateCell },
  { key: 'round', kind: 'text', label: 'Round', abbr: 'Rd', render: roundCell },
];

/** The profile's most-recent-matches log (Classic: Date, Rd, Opponent, Res, Score, G, B, K, HB, D, M, T, BV). */
export const PROFILE_MATCH_COLUMNS: DsColumn<PlayerMatchRow>[] = [
  ...matchBase,
  { key: 'opponent', kind: 'text', label: 'Opponent', render: opponentCell },
  { key: 'result', kind: 'text', label: 'Result', abbr: 'Res', align: 'center', render: resultCell },
  { key: 'score', kind: 'text', label: 'Score: player club then opponent', abbr: 'Score', align: 'end', render: scoreCell },
  stat('goals', 'Goals', 'G', (m: PlayerMatchRow) => m.goals),
  stat('behinds', 'Behinds', 'B', (m: PlayerMatchRow) => m.behinds),
  stat('kicks', 'Kicks', 'K', (m: PlayerMatchRow) => m.kicks),
  stat('handballs', 'Handballs', 'HB', (m: PlayerMatchRow) => m.handballs),
  stat('disposals', 'Disposals', 'D', (m: PlayerMatchRow) => m.disposals),
  stat('marks', 'Marks', 'M', (m: PlayerMatchRow) => m.marks),
  stat('tackles', 'Tackles', 'T', (m: PlayerMatchRow) => m.tackles),
  { key: 'brownlowVotes', kind: 'brownlow', label: 'Brownlow Medal votes', abbr: 'BV', align: 'end', render: matchBrownlow },
];

/** The full match log page (Classic adds #, Club and HO; the club column prints the row's own `clubName`). */
export const MATCH_LOG_COLUMNS: DsColumn<PlayerMatchRow>[] = [
  stat('careerGameNo', 'Career game number', '#', (m: PlayerMatchRow) => m.careerGameNo),
  ...matchBase,
  { key: 'club', kind: 'text', label: 'Club', render: (m) => m.clubName },
  { key: 'opponent', kind: 'text', label: 'Opponent', render: opponentCell },
  { key: 'result', kind: 'text', label: 'Result', abbr: 'Res', align: 'center', render: resultCell },
  { key: 'score', kind: 'text', label: 'Score: player club then opponent', abbr: 'Score', align: 'end', render: scoreCell },
  stat('goals', 'Goals', 'G', (m: PlayerMatchRow) => m.goals),
  stat('behinds', 'Behinds', 'B', (m: PlayerMatchRow) => m.behinds),
  stat('kicks', 'Kicks', 'K', (m: PlayerMatchRow) => m.kicks),
  stat('handballs', 'Handballs', 'HB', (m: PlayerMatchRow) => m.handballs),
  stat('disposals', 'Disposals', 'D', (m: PlayerMatchRow) => m.disposals),
  stat('marks', 'Marks', 'M', (m: PlayerMatchRow) => m.marks),
  stat('tackles', 'Tackles', 'T', (m: PlayerMatchRow) => m.tackles),
  stat('hitouts', 'Hit-outs', 'HO', (m: PlayerMatchRow) => m.hitouts),
  { key: 'brownlowVotes', kind: 'brownlow', label: 'Brownlow Medal votes', abbr: 'BV', align: 'end', render: matchBrownlow },
];

/** The draft table's club cell: by slug through `ClubIdentity`; a pick with no club slug prints `clubNameRaw`, else Classic's dash. */
function draftClubCell(pick: DraftPickRow) {
  if (pick.clubSlug) return <SdClubLink slug={pick.clubSlug} name={pick.clubName} />;
  if (pick.clubNameRaw === null) return <span className="ds-muted">—</span>;
  return <ClubIdentity clubSlug={null} fallback={pick.clubNameRaw} />;
}

/**
 * The draft table (Classic: Selection, Player, Club, Drafted from, Signing, Age, Games). `selectionTexts` is the
 * page's own Selection cell text per pick id. Age and career games are the statistic columns; every other absence
 * keeps Classic's words (the dash).
 */
export function draftColumns(selectionTexts: Record<number, string>): DsColumn<DraftPickRow>[] {
  return [
    {
      key: 'selection',
      kind: 'text',
      label: 'Selection',
      render: (pick) => <span data-category={pick.draftKind ?? undefined}>{selectionTexts[pick.id] ?? ''}</span>,
    },
    {
      key: 'player',
      kind: 'text',
      label: 'Player',
      render: (pick) => (
        <>
          {pick.playerId && isLinked(pick.linkStatus) ? (
            <Link href={playerPath(pick.playerSlug!, pick.playerId)}>{pick.playerDisplayName}</Link>
          ) : (
            pick.playerNameRaw
          )}
          {!isLinked(pick.linkStatus) && <UnmatchedPlayer targetTable="draft_picks" targetId={pick.id} />}
        </>
      ),
    },
    { key: 'club', kind: 'text', label: 'Club', render: draftClubCell },
    { key: 'origin', kind: 'text', label: 'Drafted from', render: (pick) => pick.originClub ?? <span className="ds-muted">—</span> },
    { key: 'signing', kind: 'text', label: 'Signing', render: (pick) => pick.signing ?? <span className="ds-muted">—</span> },
    stat('draftAge', 'Age at the draft', 'Age', (pick: DraftPickRow) => pick.draftAge),
    stat('careerGames', 'Career games', 'Games', (pick: DraftPickRow) => pick.careerGames),
  ];
}
