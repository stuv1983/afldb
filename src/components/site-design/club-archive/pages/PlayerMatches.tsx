// components | Club Archive player match log presentation: sortable catalogue table with paging
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { Pagination } from '@/components/Pagination';
import { RouteSortHeader } from '@/components/RouteSortHeader';
import { CaSection, CaStatTable, Kicker } from '@/components/site-design/club-archive/pages/parts';
import { ClubIdentity } from '@/components/site-design/primitives/ClubIdentity';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { PlayerMatchesDesignProps } from '@/components/site-design/pages/types';
import type { PlayerMatchRow } from '@/db/queries/players';
import {
  clubPath,
  formatDate,
  formatNumber,
  formatRoundShort,
  formatStat,
  matchPath,
} from '@/lib/format';

const columns: DsColumn<PlayerMatchRow>[] = [
  { key: 'careerGameNo', label: 'Career game number', abbr: '#', kind: 'stat', value: (m) => m.careerGameNo },
  {
    key: 'date',
    label: 'Date',
    kind: 'text',
    render: (m) => <Link href={matchPath(m.matchId)}>{formatDate(m.matchDate)}</Link>,
  },
  {
    key: 'rd',
    label: 'Round',
    kind: 'text',
    render: (m) => `${m.season} ${formatRoundShort(m.roundType, m.roundNumber)}`,
  },
  // The log carries the club's name as the row words it, and no slug or id: printed as Classic does.
  { key: 'club', label: 'Club', kind: 'text', render: (m) => m.clubName },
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
  { key: 'res', label: 'Result', kind: 'text', render: (m) => m.outcome },
  { key: 'score', label: 'Score', kind: 'text', align: 'end', render: (m) => `${m.pointsFor}–${m.pointsAgainst}` },
  { key: 'goals', label: 'Goals', kind: 'stat', value: (m) => m.goals },
  { key: 'behinds', label: 'Behinds', kind: 'stat', value: (m) => m.behinds },
  { key: 'kicks', label: 'Kicks', kind: 'stat', value: (m) => m.kicks },
  { key: 'handballs', label: 'Handballs', kind: 'stat', value: (m) => m.handballs },
  { key: 'disposals', label: 'Disposals', kind: 'stat', value: (m) => m.disposals },
  { key: 'marks', label: 'Marks', kind: 'stat', value: (m) => m.marks },
  { key: 'tackles', label: 'Tackles', kind: 'stat', value: (m) => m.tackles },
  { key: 'hitouts', label: 'Hit-outs', kind: 'stat', value: (m) => m.hitouts },
  {
    key: 'brownlowVotes',
    label: 'Brownlow votes',
    kind: 'brownlow',
    align: 'end',
    render: (m) => formatStat(m.brownlowVotes),
  },
];

/** Header cells: the Classic sort keys, one link per column, `ds-ca-num` for right-aligned figures. */
function MatchLogHead() {
  const h = { defaultSort: 'no', defaultDir: 'asc' } as const;
  return (
    <tr>
      <RouteSortHeader sortKey="no" {...h} className="ds-ca-num">#</RouteSortHeader>
      <RouteSortHeader sortKey="date" {...h}>Date</RouteSortHeader>
      <RouteSortHeader sortKey="rd" {...h}>Rd</RouteSortHeader>
      <RouteSortHeader sortKey="club" {...h}>Club</RouteSortHeader>
      <RouteSortHeader sortKey="opponent" {...h}>Opponent</RouteSortHeader>
      <th scope="col">Res</th>
      <RouteSortHeader sortKey="score" {...h} className="ds-ca-num">Score</RouteSortHeader>
      <RouteSortHeader sortKey="g" {...h} className="ds-ca-num">G</RouteSortHeader>
      <RouteSortHeader sortKey="b" {...h} className="ds-ca-num">B</RouteSortHeader>
      <RouteSortHeader sortKey="k" {...h} className="ds-ca-num">K</RouteSortHeader>
      <RouteSortHeader sortKey="hb" {...h} className="ds-ca-num">HB</RouteSortHeader>
      <RouteSortHeader sortKey="d" {...h} className="ds-ca-num">D</RouteSortHeader>
      <RouteSortHeader sortKey="m" {...h} className="ds-ca-num">M</RouteSortHeader>
      <RouteSortHeader sortKey="t" {...h} className="ds-ca-num">T</RouteSortHeader>
      <RouteSortHeader sortKey="ho" {...h} className="ds-ca-num">HO</RouteSortHeader>
      <RouteSortHeader sortKey="bv" {...h} className="ds-ca-num">BV</RouteSortHeader>
    </tr>
  );
}

/**
 * `/players/[slug]/matches` in the Club Archive design (AFLDB-ISSUE-388 P2). The Classic `h1`,
 * the match-count line, the "No matches found" empty state and the "Match log" section; the
 * sortable table (`RouteSortHeader`, the page's own sort links), the Classic `Pagination`.
 * The 16-column table sits in a focusable named scroll region, so the page never scrolls
 * sideways. Rounds stay `formatRoundShort` as Classic prints them (R6-388-08); the club cell
 * prints the row's own name (the log has no club id or slug).
 */
export function ClubArchivePlayerMatches({
  player,
  matches,
  page,
  pageSize,
  season,
  profilePath,
  breadcrumbs,
}: PlayerMatchesDesignProps) {
  return (
    <div className="ds-page" data-ds-page="player-matches">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>

      <header className="ds-ca-head">
        <Kicker>Person · Player · Match log</Kicker>
        <h1>{`${player.displayName} — Match Log`}</h1>
        <p className="ds-ca-lede">
          {formatNumber(matches.total)} matches
          {season ? ` in ${season}` : ''}
        </p>
      </header>

      {matches.total === 0 ? (
        <div className="ds-ca-empty">
          <h2>No matches found</h2>
          <p><Link href={profilePath}>Back to {player.displayName}</Link></p>
        </div>
      ) : (
        <CaSection id="ca-matches" title="Match log">
          <div data-ds-table="matches">
            <CaStatTable
              columns={columns}
              rows={matches.rows}
              rowKey={(m) => m.matchId}
              ariaLabel="Match log"
              head={<MatchLogHead />}
            />
          </div>
          <div className="ds-ca-pager">
            <Pagination
              basePath={`${profilePath}/matches`}
              params={{ season: season ? String(season) : undefined }}
              page={page}
              pageSize={pageSize}
              total={matches.total}
            />
          </div>
        </CaSection>
      )}
    </div>
  );
}
