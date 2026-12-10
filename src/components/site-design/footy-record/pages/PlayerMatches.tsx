// components | Footy Record player match log presentation: sortable programme table
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { PlayerMatchesDesignProps } from '@/components/site-design/pages/types';
import { Pagination } from '@/components/Pagination';
import { RouteSortHeader } from '@/components/RouteSortHeader';
import { DsBodyCell } from '@/components/site-design/primitives/DsStatTable';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { PlayerMatchRow } from '@/db/queries/players';
import { clubPath, formatDate, formatNumber, formatRoundShort, formatStat, matchPath } from '@/lib/format';

import { FR_GLYPH, FrTableFrame } from './fr-parts';

/** A column and the `sort` key the route understands for it (none for Result). */
type LogColumn = { column: DsColumn<PlayerMatchRow>; sortKey?: string };

const stat = (
  key: string,
  abbr: string,
  label: string,
  value: (m: PlayerMatchRow) => number | null,
  sortKey: string,
): LogColumn => ({ column: { key, label, abbr, kind: 'stat', value }, sortKey });

const LOG_COLUMNS: LogColumn[] = [
  {
    column: {
      key: 'date',
      label: 'Date',
      kind: 'text',
      render: (m) => <Link href={matchPath(m.matchId)}>{formatDate(m.matchDate)}</Link>,
    },
    sortKey: 'date',
  },
  { column: { key: 'careerGameNo', label: 'Career game number', abbr: '#', kind: 'stat', value: (m) => m.careerGameNo }, sortKey: 'no' },
  {
    column: {
      key: 'round',
      label: 'Round',
      abbr: 'Rd',
      kind: 'text',
      render: (m) => `${m.season} ${formatRoundShort(m.roundType, m.roundNumber)}`,
    },
    sortKey: 'rd',
  },
  // The match log has no club slug or id: it prints the row's own club name, as Classic does.
  { column: { key: 'club', label: 'Club', kind: 'text', render: (m) => m.clubName }, sortKey: 'club' },
  {
    column: {
      key: 'opponent',
      label: 'Opponent',
      kind: 'text',
      render: (m) => <Link href={clubPath(m.opponentSlug)}>{m.opponentName}</Link>,
    },
    sortKey: 'opponent',
  },
  {
    column: {
      key: 'outcome',
      label: 'Result',
      abbr: 'Res',
      kind: 'text',
      align: 'center',
      render: (m) => <span className="ds-fr-result" data-outcome={m.outcome}>{m.outcome}</span>,
    },
  },
  {
    column: { key: 'score', label: 'Score', kind: 'text', align: 'end', render: (m) => `${m.pointsFor}–${m.pointsAgainst}` },
    sortKey: 'score',
  },
  stat('goals', 'G', 'Goals', (m) => m.goals, 'g'),
  stat('behinds', 'B', 'Behinds', (m) => m.behinds, 'b'),
  stat('kicks', 'K', 'Kicks', (m) => m.kicks, 'k'),
  stat('handballs', 'HB', 'Handballs', (m) => m.handballs, 'hb'),
  stat('disposals', 'D', 'Disposals', (m) => m.disposals, 'd'),
  stat('marks', 'M', 'Marks', (m) => m.marks, 'm'),
  stat('tackles', 'T', 'Tackles', (m) => m.tackles, 't'),
  stat('hitouts', 'HO', 'Hitouts', (m) => m.hitouts, 'ho'),
  {
    column: {
      key: 'brownlowVotes',
      label: 'Brownlow votes',
      abbr: 'BV',
      kind: 'brownlow',
      align: 'end',
      render: (m) => formatStat(m.brownlowVotes),
    },
    sortKey: 'bv',
  },
];

/**
 * The Footy Record player match log page (AFLDB-ISSUE-388 P2): the Classic columns and sort keys in a
 * focusable scroll region with the date column pinned. Headings sort through Classic's
 * `RouteSortHeader` (it reads the URL itself), paging through Classic's `Pagination`.
 */
export function FootyRecordPlayerMatches({
  player,
  matches,
  page,
  pageSize,
  season,
  profilePath,
  breadcrumbs,
}: PlayerMatchesDesignProps) {
  return (
    <div className="ds-page ds-fr-matches" data-ds-page="player-matches">
      <Breadcrumbs items={breadcrumbs} />

      <header className="ds-fr-masthead ds-fr-masthead-compact">
        <p className="ds-fr-kicker">Every match</p>
        <h1>{`${player.displayName} — Match Log`}</h1>
        <p className="ds-fr-lede">
          {formatNumber(matches.total)} matches{season ? ` in ${season}` : ''}
        </p>
      </header>

      {matches.total === 0 ? (
        <div className="ds-fr-empty">
          <h2>No matches found</h2>
          <p><Link href={profilePath}>Back to {player.displayName}</Link></p>
        </div>
      ) : (
        <section className="ds-fr-section" aria-labelledby="ds-fr-log-title">
          <h2 id="ds-fr-log-title">Match log</h2>
          <FrTableFrame
            ariaLabel={`${player.displayName} match log`}
            dataTable="matches"
            caption="“n/r” means the statistic was not recorded in that era."
            pinFirstColumn
          >
            <thead>
              <tr>
                {LOG_COLUMNS.map(({ column, sortKey }, index) => {
                  const end = column.align === 'end' || column.kind === 'stat';
                  const className = [end ? 'ds-th-end' : '', index === 0 ? 'ds-th-pin' : ''].filter(Boolean).join(' ') || undefined;
                  const label = column.abbr ? <abbr title={column.label}>{column.abbr}</abbr> : column.label;
                  return sortKey ? (
                    <RouteSortHeader
                      key={column.key}
                      sortKey={sortKey}
                      defaultSort="no"
                      defaultDir="asc"
                      className={className}
                    >
                      {label}
                    </RouteSortHeader>
                  ) : (
                    <th key={column.key} scope="col" className={className} data-ds-head={column.key}>{label}</th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {matches.rows.map((m) => (
                <tr key={m.matchId} data-ds-row={m.matchId}>
                  {LOG_COLUMNS.map(({ column }, index) => (
                    <DsBodyCell
                      key={column.key}
                      column={column}
                      row={m}
                      glyph={FR_GLYPH}
                      rowHeader={index === 0}
                      pin={index === 0}
                    />
                  ))}
                </tr>
              ))}
            </tbody>
          </FrTableFrame>

          <Pagination
            basePath={`${profilePath}/matches`}
            params={{ season: season ? String(season) : undefined }}
            page={page}
            pageSize={pageSize}
            total={matches.total}
          />
        </section>
      )}
    </div>
  );
}
