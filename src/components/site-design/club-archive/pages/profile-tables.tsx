// components | Club Archive player profile tables: season record, match log, draft, clubs, Brownlow
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { PlainTable } from '@/components/site-design/club-archive/pages/parts';
import { ClubIdentity } from '@/components/site-design/primitives/ClubIdentity';
import { DsStatTable } from '@/components/site-design/primitives/DsStatTable';
import { SeasonCards } from '@/components/site-design/primitives/SeasonCards';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { PlayerBrownlowRow } from '@/components/site-design/pages/types';
import type { PlayerDraftHistoryRow } from '@/db/queries/draft';
import type { PlayerClubStint, PlayerMatchRow, PlayerSeasonRow } from '@/db/queries/players';
import {
  draftCategoryRank,
  draftEventLabel,
  draftYearViewPath,
} from '@/lib/draft-categories';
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

const seasonColumns: DsColumn<PlayerSeasonRow>[] = [
  {
    key: 'season',
    label: 'Season',
    kind: 'text',
    rowHeader: true,
    render: (s) => (
      <>
        <Link href={seasonPath(s.season)}>{s.season}</Link>
        {s.isPremier && <span className="ds-ca-badge" title="Premiers">P</span>}
        {s.seasonStatus === 'in_progress' && <span className="ds-ca-badge">In progress</span>}
      </>
    ),
  },
  {
    key: 'club',
    label: 'Club, as named then',
    abbr: 'Club',
    kind: 'text',
    render: (s) => (
      <>
        {s.clubSlug
          ? (
            <Link href={clubPath(s.clubSlug)}>
              <ClubIdentity clubSlug={s.clubSlug} fallback={s.clubName} />
            </Link>
          )
          : NOT_RECORDED}
        {s.clubCount > 1 && <span className="ds-ca-muted"> +{s.clubCount - 1}</span>}
      </>
    ),
  },
  { key: 'games', label: 'Games', abbr: 'GM', kind: 'text', align: 'end', render: (s) => s.games },
  {
    key: 'wld',
    label: 'Won–lost–drawn',
    abbr: 'W–L–D',
    kind: 'text',
    align: 'end',
    render: (s) => `${s.wins}–${s.losses}–${s.draws}`,
  },
  { key: 'goals', label: 'Goals', abbr: 'G', kind: 'stat', value: (s) => s.goals },
  { key: 'behinds', label: 'Behinds', abbr: 'B', kind: 'stat', value: (s) => s.behinds },
  { key: 'disposals', label: 'Disposals', abbr: 'D', kind: 'stat', value: (s) => s.disposals },
  { key: 'marks', label: 'Marks', abbr: 'M', kind: 'stat', value: (s) => s.marks },
  { key: 'tackles', label: 'Tackles', abbr: 'T', kind: 'stat', value: (s) => s.tackles },
  { key: 'hitouts', label: 'Hit-outs', abbr: 'HO', kind: 'stat', value: (s) => s.hitouts },
  {
    key: 'brownlowVotes',
    label: 'Brownlow votes',
    abbr: 'BV',
    kind: 'brownlow',
    align: 'end',
    // Classic's text, status by status; never StatValue (plan 12.1).
    render: (s) => (
      <span title={brownlowStatusNote(s.brownlowStatus, s.seasonStatus) ?? undefined}>
        {formatBrownlow(s.brownlowVotes, s.brownlowStatus, s.seasonStatus)}
      </span>
    ),
  },
];

/**
 * "Season by season": the table above 900px and one card per season below it (both in the
 * markup, `SeasonCards`; design CSS shows one). Newest season first, as Classic opens.
 */
export function SeasonRecord({ seasons }: { seasons: PlayerSeasonRow[] }) {
  const rows = seasons.slice().sort((a, b) => b.season - a.season);
  return (
    <div data-ds-table="seasons">
      <SeasonCards
        id="ca-seasons"
        columns={seasonColumns}
        rows={rows}
        rowKey={(s) => s.season}
        ariaLabel="Season by season"
        glyph="not-rec"
      />
    </div>
  );
}

const matchColumns: DsColumn<PlayerMatchRow>[] = [
  {
    key: 'date',
    label: 'Date',
    kind: 'text',
    rowHeader: true,
    render: (m) => <Link href={matchPath(m.matchId)}>{formatDate(m.matchDate)}</Link>,
  },
  {
    key: 'rd',
    label: 'Round',
    abbr: 'Rd',
    kind: 'text',
    render: (m) => `${m.season} ${formatRoundShort(m.roundType, m.roundNumber)}`,
  },
  {
    key: 'opponent',
    label: 'Opponent',
    kind: 'text',
    render: (m) => (
      <Link href={clubPath(m.opponentSlug)}>
        <ClubIdentity clubSlug={m.opponentSlug} fallback={m.opponentName} />
      </Link>
    ),
  },
  { key: 'res', label: 'Result', abbr: 'Res', kind: 'text', render: (m) => m.outcome },
  {
    key: 'score',
    label: 'Score',
    kind: 'text',
    align: 'end',
    render: (m) => `${m.pointsFor}–${m.pointsAgainst}`,
  },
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

/** The most recent matches: a statistic table in a focusable scroll region (it has 13 columns). */
export function ProfileMatchLog({ rows, total, pageSize }: { rows: PlayerMatchRow[]; total: number; pageSize: number }) {
  return (
    <div data-ds-table="matches">
      <DsStatTable
        columns={matchColumns}
        rows={rows}
        rowKey={(m) => m.matchId}
        ariaLabel="Match log"
        glyph="not-rec"
        caption={
          total > pageSize
            ? `Most recent ${pageSize} of ${formatNumber(total)} matches`
            : `${formatNumber(total)} matches`
        }
      />
    </div>
  );
}

/** Draft history rows, newest year first and, within a year, category then pick (as Classic sorts). */
export function DraftHistoryTable({
  rows,
  notes,
}: {
  rows: PlayerDraftHistoryRow[];
  notes: Record<number, string>;
}) {
  const rank = (d: PlayerDraftHistoryRow) => draftCategoryRank(d.draftKind) * 10000 + (d.pickNumber ?? 9999);
  const sorted = rows.slice().sort((a, b) => b.draftYear - a.draftYear || rank(a) - rank(b));
  return (
    <PlainTable
      ariaLabel="Draft and recruitment"
      head={(
        <tr>
          <th scope="col">Year</th>
          <th scope="col">Selection</th>
          <th scope="col">Drafted to</th>
          <th scope="col">Recruited from</th>
          <th scope="col">Draft age</th>
          <th scope="col">Notes / Details</th>
        </tr>
      )}
    >
      {sorted.map((d) => (
        <tr key={d.id}>
          <td>{d.draftYear}</td>
          <td>
            <Link href={draftYearViewPath(d.draftYear, d.draftKind)}>{draftEventLabel(d)}</Link>
          </td>
          <td>
            {d.clubSlug ? (
              <Link href={clubPath(d.clubSlug)}>
                <ClubIdentity clubSlug={d.clubSlug} fallback={d.clubName} />
              </Link>
            ) : (
              d.clubName ?? '—'
            )}
          </td>
          <td className="ds-ca-muted">{d.originClub ?? '—'}</td>
          <td>{d.draftAge ?? '—'}</td>
          <td className="ds-ca-muted">{notes[d.id] || '—'}</td>
        </tr>
      ))}
    </PlainTable>
  );
}

/** Clubs the player appeared for, newest start first (Classic's default order). */
export function ClubStintsTable({ clubs }: { clubs: PlayerClubStint[] }) {
  const sorted = clubs.slice().sort((a, b) => b.firstSeason - a.firstSeason);
  return (
    <PlainTable
      ariaLabel="Clubs"
      head={(
        <tr>
          <th scope="col">Club</th>
          <th scope="col">Seasons</th>
          <th scope="col">Games</th>
          <th scope="col">Goals</th>
        </tr>
      )}
    >
      {sorted.map((c) => (
        <tr key={c.clubId}>
          <td>
            <Link href={clubPath(c.clubSlug)}>
              <ClubIdentity clubSlug={c.clubSlug} fallback={c.clubName} />
            </Link>
          </td>
          <td>{formatSpan(c.firstSeason, c.lastSeason)}</td>
          <td>{formatNumber(c.games)}</td>
          <td>{formatNumber(c.goals)}</td>
        </tr>
      ))}
    </PlainTable>
  );
}

/** Season vote totals from the official count, newest first. Plain text only: no statistic hooks. */
export function BrownlowTable({ rows }: { rows: PlayerBrownlowRow[] }) {
  const sorted = rows.slice().sort((a, b) => b.season - a.season);
  return (
    <PlainTable
      ariaLabel="Brownlow Medal"
      head={(
        <tr>
          <th scope="col">Season</th>
          <th scope="col">Votes</th>
          <th scope="col">Rank</th>
          <th scope="col">Result</th>
        </tr>
      )}
    >
      {sorted.map((b) => (
        <tr key={b.season}>
          <td><Link href={`/brownlow/${b.season}`}>{b.season}</Link></td>
          <td>{b.votes}</td>
          <td>{b.voteRank ?? '—'}</td>
          <td>
            {b.isWinner && <strong>Winner</strong>}
            {b.isIneligible && <span className="ds-ca-badge">Ineligible</span>}
          </td>
        </tr>
      ))}
    </PlainTable>
  );
}
