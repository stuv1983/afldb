// components | Footy Record player profile tables: seasons, match log, draft, clubs, Brownlow
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactNode } from 'react';

import { PinnedColumnTable } from '@/components/site-design/primitives/PinnedColumnTable';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { PlayerBrownlowRow } from '@/components/site-design/pages/types';
import type { PlayerDraftHistoryRow } from '@/db/queries/draft';
import type { PlayerClubStint, PlayerMatchRow, PlayerSeasonRow } from '@/db/queries/players';
import { draftEventLabel, draftYearViewPath } from '@/lib/draft-categories';
import {
  NOT_RECORDED,
  brownlowStatusNote,
  clubPath,
  formatBrownlow,
  formatDate,
  formatNumber,
  formatRoundShort,
  formatSpan,
  formatStat,
  matchPath,
  seasonPath,
} from '@/lib/format';

import { FR_GLYPH, FrClub } from './fr-parts';

/** A scroll region round a plain (non-statistic) table, so a wide table never widens the page. */
function PlainTable({ ariaLabel, children }: { ariaLabel: string; children: ReactNode }) {
  return (
    <div className="ds-table-block">
      <div className="ds-table-scroll" role="region" tabIndex={0} aria-label={ariaLabel} data-ds-scroll="">
        <table className="ds-table ds-fr-plain">{children}</table>
      </div>
    </div>
  );
}

const SCORING = 'Scoring';
const BALL_USE = 'Ball use';
const RUCK_VOTES = 'Ruck & votes';

const SEASON_COLUMNS: DsColumn<PlayerSeasonRow>[] = [
  {
    key: 'season',
    label: 'Season',
    kind: 'text',
    render: (s) => (
      <>
        <Link href={seasonPath(s.season)}>{s.season}</Link>
        {s.isPremier && <abbr className="ds-fr-flag" title="Premiership season">P</abbr>}
        {s.seasonStatus === 'in_progress' && <span className="ds-fr-flag ds-fr-flag-warn">In progress</span>}
      </>
    ),
  },
  {
    key: 'club',
    label: 'Club',
    kind: 'text',
    render: (s) => (
      <>
        {s.clubSlug ? <FrClub slug={s.clubSlug} fallback={s.clubName} /> : NOT_RECORDED}
        {s.clubCount > 1 && (
          <span className="ds-fr-muted">
            {' '}+{s.clubCount - 1}
            <span className="visually-hidden"> other {s.clubCount - 1 === 1 ? 'club' : 'clubs'} that season</span>
          </span>
        )}
      </>
    ),
  },
  { key: 'games', label: 'Games', abbr: 'GM', group: SCORING, kind: 'text', align: 'end', render: (s) => s.games },
  {
    key: 'wld',
    label: 'Wins, losses, draws',
    abbr: 'W–L–D',
    group: SCORING,
    kind: 'text',
    align: 'end',
    render: (s) => `${s.wins}–${s.losses}–${s.draws}`,
  },
  { key: 'goals', label: 'Goals', abbr: 'G', group: SCORING, kind: 'stat', value: (s) => s.goals },
  { key: 'behinds', label: 'Behinds', abbr: 'B', group: SCORING, kind: 'stat', value: (s) => s.behinds },
  { key: 'disposals', label: 'Disposals', abbr: 'D', group: BALL_USE, kind: 'stat', value: (s) => s.disposals },
  { key: 'marks', label: 'Marks', abbr: 'M', group: BALL_USE, kind: 'stat', value: (s) => s.marks },
  { key: 'tackles', label: 'Tackles', abbr: 'T', group: BALL_USE, kind: 'stat', value: (s) => s.tackles },
  { key: 'hitouts', label: 'Hitouts', abbr: 'HO', group: RUCK_VOTES, kind: 'stat', value: (s) => s.hitouts },
  {
    key: 'brownlowVotes',
    label: 'Brownlow votes',
    abbr: 'BV',
    group: RUCK_VOTES,
    kind: 'brownlow',
    align: 'end',
    render: (s) => (
      <span title={brownlowStatusNote(s.brownlowStatus, s.seasonStatus) ?? undefined}>
        {formatBrownlow(s.brownlowVotes, s.brownlowStatus, s.seasonStatus)}
      </span>
    ),
  },
];

/** Season by season: Season pinned, grouped headings (Scoring, Ball use, Ruck & votes), newest season first as Classic. */
export function FrSeasonTable({ seasons }: { seasons: PlayerSeasonRow[] }) {
  const rows = [...seasons].sort((a, b) => b.season - a.season);
  return (
    <div data-ds-table="seasons">
      <PinnedColumnTable
        columns={SEASON_COLUMNS}
        rows={rows}
        rowKey={(s) => s.season}
        ariaLabel="Season by season statistics"
        glyph={FR_GLYPH}
      />
    </div>
  );
}

const PROFILE_MATCH_COLUMNS: DsColumn<PlayerMatchRow>[] = [
  {
    key: 'date',
    label: 'Date',
    kind: 'text',
    render: (m) => <Link href={matchPath(m.matchId)}>{formatDate(m.matchDate)}</Link>,
  },
  {
    key: 'round',
    label: 'Round',
    abbr: 'Rd',
    kind: 'text',
    render: (m) => `${m.season} ${formatRoundShort(m.roundType, m.roundNumber)}`,
  },
  {
    key: 'opponent',
    label: 'Opponent',
    kind: 'text',
    render: (m) => <Link href={clubPath(m.opponentSlug)}>{m.opponentName}</Link>,
  },
  {
    key: 'outcome',
    label: 'Result',
    abbr: 'Res',
    kind: 'text',
    align: 'center',
    render: (m) => <span className="ds-fr-result" data-outcome={m.outcome}>{m.outcome}</span>,
  },
  { key: 'score', label: 'Score', kind: 'text', align: 'end', render: (m) => `${m.pointsFor}–${m.pointsAgainst}` },
  { key: 'goals', label: 'Goals', abbr: 'G', kind: 'stat', value: (m) => m.goals },
  { key: 'behinds', label: 'Behinds', abbr: 'B', kind: 'stat', value: (m) => m.behinds },
  { key: 'kicks', label: 'Kicks', abbr: 'K', kind: 'stat', value: (m) => m.kicks },
  { key: 'handballs', label: 'Handballs', abbr: 'HB', kind: 'stat', value: (m) => m.handballs },
  { key: 'disposals', label: 'Disposals', abbr: 'D', kind: 'stat', value: (m) => m.disposals },
  { key: 'marks', label: 'Marks', abbr: 'M', kind: 'stat', value: (m) => m.marks },
  { key: 'tackles', label: 'Tackles', abbr: 'T', kind: 'stat', value: (m) => m.tackles },
  {
    key: 'brownlowVotes',
    label: 'Brownlow votes',
    abbr: 'BV',
    kind: 'brownlow',
    align: 'end',
    render: (m) => formatStat(m.brownlowVotes),
  },
];

/** The most recent matches, the date column pinned in its own scroll region. */
export function FrProfileMatchLog({
  rows,
  total,
  pageSize,
}: {
  rows: PlayerMatchRow[];
  total: number;
  pageSize: number;
}) {
  return (
    <div data-ds-table="matches">
      <PinnedColumnTable
        columns={PROFILE_MATCH_COLUMNS}
        rows={rows}
        rowKey={(m) => m.matchId}
        ariaLabel="Match log"
        glyph={FR_GLYPH}
        caption={
          total > pageSize
            ? `Most recent ${pageSize} of ${formatNumber(total)} matches`
            : `${formatNumber(total)} matches`
        }
      />
    </div>
  );
}

/** Draft & recruitment: the same six columns as Classic; a missing age or origin keeps Classic's dash. */
export function FrDraftHistory({
  draftHistory,
  draftNotes,
}: {
  draftHistory: PlayerDraftHistoryRow[];
  draftNotes: Record<number, string>;
}) {
  const rows = [...draftHistory].sort((a, b) => b.draftYear - a.draftYear);
  return (
    <PlainTable ariaLabel="Draft and recruitment">
      <thead>
        <tr>
          <th scope="col">Year</th>
          <th scope="col">Selection</th>
          <th scope="col">Drafted to</th>
          <th scope="col">Recruited from</th>
          <th scope="col" data-ds-align="end">Draft age</th>
          <th scope="col">Notes / details</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((d) => (
          <tr key={d.id}>
            <td>{d.draftYear}</td>
            <td>
              <Link href={draftYearViewPath(d.draftYear, d.draftKind)}>{draftEventLabel(d)}</Link>
            </td>
            <td>
              {d.clubSlug
                ? <FrClub slug={d.clubSlug} fallback={d.clubName} />
                : d.clubName ?? '—'}
            </td>
            <td className="ds-fr-muted">{d.originClub ?? '—'}</td>
            <td data-ds-align="end">{d.draftAge ?? '—'}</td>
            <td className="ds-fr-muted">{draftNotes[d.id] || '—'}</td>
          </tr>
        ))}
      </tbody>
    </PlainTable>
  );
}

/** Clubs, shown only when the player had more than one. */
export function FrClubsTable({ clubs }: { clubs: PlayerClubStint[] }) {
  const rows = [...clubs].sort((a, b) => b.firstSeason - a.firstSeason);
  return (
    <PlainTable ariaLabel="Clubs played for">
      <thead>
        <tr>
          <th scope="col">Club</th>
          <th scope="col" data-ds-align="end">Seasons</th>
          <th scope="col" data-ds-align="end">Games</th>
          <th scope="col" data-ds-align="end">Goals</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((c) => (
          <tr key={c.clubId}>
            <td><FrClub slug={c.clubSlug} fallback={c.clubName} /></td>
            <td data-ds-align="end">{formatSpan(c.firstSeason, c.lastSeason)}</td>
            <td data-ds-align="end">{formatNumber(c.games)}</td>
            <td data-ds-align="end">{formatNumber(c.goals)}</td>
          </tr>
        ))}
      </tbody>
    </PlainTable>
  );
}

/** Brownlow Medal vote totals by season, as Classic: votes, rank, and the Winner or Ineligible mark. */
export function FrBrownlowTable({ brownlow }: { brownlow: PlayerBrownlowRow[] }) {
  const rows = [...brownlow].sort((a, b) => b.season - a.season);
  return (
    <PlainTable ariaLabel="Brownlow Medal votes by season">
      <thead>
        <tr>
          <th scope="col">Season</th>
          <th scope="col" data-ds-align="end">Votes</th>
          <th scope="col" data-ds-align="end">Rank</th>
          <th scope="col">Result</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((b) => (
          <tr key={b.season}>
            <td><Link href={`/brownlow/${b.season}`}>{b.season}</Link></td>
            <td data-ds-align="end">{b.votes}</td>
            <td data-ds-align="end">{b.voteRank ?? '—'}</td>
            <td>
              {b.isWinner && <strong>Winner</strong>}
              {b.isIneligible && <span className="ds-fr-flag ds-fr-flag-warn">Ineligible</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </PlainTable>
  );
}
