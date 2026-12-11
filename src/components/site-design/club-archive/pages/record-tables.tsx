// components | Club Archive record board tables for career, match and season leaders
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Dash, openingOrder } from '@/components/site-design/club-archive/pages/p3-parts';
import { P4Table, PlayerLink, Rank, ScaleBar } from '@/components/site-design/club-archive/pages/p4-parts';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { CareerRecordRow, MatchRecordRow, RecordCategory, SeasonRecordRow } from '@/db/queries/records';
import {
  clubPath,
  formatDate,
  formatNumber,
  formatRoundShort,
  formatSpan,
  matchPath,
  seasonPath,
} from '@/lib/format';

/** The board whose ranked value is a Brownlow vote total: printed as Classic's `formatNumber` text, never a statistic cell. */
const BROWNLOW_BOARD = 'most-brownlow-votes';

function careerColumns(category: RecordCategory, scaleTo: number): DsColumn<CareerRecordRow>[] {
  const value: DsColumn<CareerRecordRow> = category.slug === BROWNLOW_BOARD
    ? { key: 'value', label: category.unit, kind: 'brownlow', align: 'end', render: (r) => formatNumber(r.value) }
    : { key: 'value', label: category.unit, kind: 'stat', value: (r) => r.value };
  return [
    { key: 'rank', label: '#', kind: 'text', render: (r) => <Rank value={r.rank} /> },
    { key: 'player', label: 'Player', kind: 'text', rowHeader: true, render: (r) => <PlayerLink slug={r.slug} id={r.playerId} name={r.displayName} /> },
    { key: 'clubs', label: 'Clubs', kind: 'text', render: (r) => r.clubNames ?? <Dash /> },
    { key: 'span', label: 'Span', kind: 'text', render: (r) => formatSpan(r.debutSeason, r.finalSeason) },
    value,
    { key: 'bar', label: 'Scale', kind: 'text', render: (r) => <ScaleBar value={r.value} scaleTo={scaleTo} /> },
    { key: 'games', label: 'Games', kind: 'stat', value: (r) => r.games },
  ];
}

/** Career leaders in Classic's order (`rank` ascending, a copy: P2PR-02), rows keyed by player id. */
export function CareerBoard({ category, rows, scaleTo }: { category: RecordCategory; rows: CareerRecordRow[]; scaleTo: number }) {
  return (
    <P4Table
      id="career"
      columns={careerColumns(category, scaleTo)}
      rows={openingOrder(rows, (r) => r.rank, 'number', 'asc')}
      rowKey={(r) => String(r.playerId)}
      ariaLabel="Career leaders"
      caption={`Top ${rows.length} by career total`}
    />
  );
}

function matchColumns(category: RecordCategory, scaleTo: number): DsColumn<MatchRecordRow>[] {
  return [
    { key: 'rank', label: '#', kind: 'text', render: (r) => <Rank value={r.rank} /> },
    { key: 'player', label: 'Player', kind: 'text', rowHeader: true, render: (r) => <PlayerLink slug={r.slug} id={r.playerId} name={r.displayName} /> },
    { key: 'value', label: category.unit, kind: 'stat', value: (r) => r.value },
    { key: 'bar', label: 'Scale', kind: 'text', render: (r) => <ScaleBar value={r.value} scaleTo={scaleTo} /> },
    { key: 'club', label: 'Club', kind: 'text', render: (r) => r.clubName },
    { key: 'opponent', label: 'Opponent', kind: 'text', render: (r) => r.opponentName },
    // Classic's link text is the season and the short round; a null home-and-away round prints Classic's own fallback.
    {
      key: 'round',
      label: 'Match',
      kind: 'text',
      render: (r) => <Link href={matchPath(r.matchId)}>{`${r.season} ${formatRoundShort(r.roundType, r.roundNumber)}`}</Link>,
    },
    { key: 'date', label: 'Date', kind: 'text', render: (r) => <span className="ds-ca-muted">{formatDate(r.matchDate)}</span> },
  ];
}

/** Single-match performances in Classic's order (`rank` ascending), rows keyed `<playerId>-<matchId>`. No AFLDB Round aside. */
export function MatchBoard({ category, rows, scaleTo }: { category: RecordCategory; rows: MatchRecordRow[]; scaleTo: number }) {
  return (
    <P4Table
      id="match"
      columns={matchColumns(category, scaleTo)}
      rows={openingOrder(rows, (r) => r.rank, 'number', 'asc')}
      rowKey={(r) => `${r.playerId}-${r.matchId}`}
      ariaLabel="Match performances"
      caption={`Top ${rows.length} single-match performances`}
    />
  );
}

function seasonColumns(category: RecordCategory, scaleTo: number): DsColumn<SeasonRecordRow>[] {
  return [
    { key: 'rank', label: '#', kind: 'text', render: (r) => <Rank value={r.rank} /> },
    { key: 'player', label: 'Player', kind: 'text', rowHeader: true, render: (r) => <PlayerLink slug={r.slug} id={r.playerId} name={r.displayName} /> },
    { key: 'value', label: category.unit, kind: 'stat', value: (r) => r.value },
    { key: 'bar', label: 'Scale', kind: 'text', render: (r) => <ScaleBar value={r.value} scaleTo={scaleTo} /> },
    {
      key: 'club',
      label: 'Club',
      kind: 'text',
      render: (r) => (r.clubSlug ? <Link href={clubPath(r.clubSlug)}>{r.clubName}</Link> : <Dash />),
    },
    { key: 'season', label: 'Season', kind: 'text', align: 'end', render: (r) => <Link href={seasonPath(r.season)}>{r.season}</Link> },
    { key: 'games', label: 'Games', kind: 'stat', value: (r) => r.games },
  ];
}

/** Single-season leaders in Classic's order, rows keyed `<playerId>-<season>-<clubSlug or none>`. */
export function SeasonBoard({ category, rows, scaleTo }: { category: RecordCategory; rows: SeasonRecordRow[]; scaleTo: number }) {
  return (
    <P4Table
      id="season"
      columns={seasonColumns(category, scaleTo)}
      rows={openingOrder(rows, (r) => r.rank, 'number', 'asc')}
      rowKey={(r) => `${r.playerId}-${r.season}-${r.clubSlug ?? 'none'}`}
      ariaLabel="Season leaders"
      caption={`Top ${rows.length} single seasons`}
    />
  );
}
