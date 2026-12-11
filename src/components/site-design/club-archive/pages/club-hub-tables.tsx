// components | Club Archive club hub tables: the lineage-wide record (premierships, records, leaders, honours)
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { UnmatchedPlayer } from '@/components/UnmatchedPlayer';
import { PlainTable } from '@/components/site-design/club-archive/pages/parts';
import { ClubLink } from '@/components/site-design/club-archive/pages/club-link';
import { HookedTable, openingOrder, Score } from '@/components/site-design/club-archive/pages/p3-parts';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { ClubHubDesignProps } from '@/components/site-design/pages/types';
import type {
  ClubMatchRecordKind,
  ClubMatchRecordRow,
  ClubPlayerRow,
  ClubPremiershipPlayerRow,
  ClubPremiershipRow,
} from '@/db/queries/clubs';
import type { ClubCoachRecordRow } from '@/db/queries/coaches';
import {
  coachProfilePath,
  formatDate,
  formatNumber,
  formatPercentage,
  formatSpan,
  isLinked,
  playerPath,
  seasonPath,
  venuePath,
} from '@/lib/format';
import { coachSlug } from '@/lib/slugs';

const venueCell = (name: string, slug: string | null) => (slug ? <Link href={venuePath(slug)}>{name}</Link> : name);

const premiershipColumns: DsColumn<ClubPremiershipRow>[] = [
  { key: 'year', label: 'Year', kind: 'text', rowHeader: true, render: (p) => p.year },
  { key: 'opponent', label: 'Opponent', kind: 'text', render: (p) => <ClubLink slug={p.opponentSlug} name={p.opponentName} /> },
  { key: 'score', label: 'Score', kind: 'text', align: 'end', render: (p) => <Score a={p.clubScore} b={p.opponentScore} /> },
  { key: 'venue', label: 'Venue', kind: 'text', render: (p) => venueCell(p.venueName, p.venueSlug) },
  { key: 'date', label: 'Date', kind: 'text', render: (p) => formatDate(p.matchDate) },
  { key: 'crowd', label: 'Crowd', kind: 'stat', value: (p) => p.crowd },
];

/** One row per Grand Final won, newest first (Classic's opening sort). The score is from the club's side. */
export function PremiershipsTable({ rows, clubRecordName }: { rows: ClubPremiershipRow[]; clubRecordName: string }) {
  return (
    <HookedTable
      id="premierships"
      columns={premiershipColumns}
      rows={openingOrder(rows, (p) => p.year, 'number', 'desc')}
      rowKey={(p) => p.year}
      ariaLabel="Premierships"
      caption={`${clubRecordName} premierships, from the canonical Grand Final record`}
    />
  );
}

const RECORD_LABEL: Record<ClubMatchRecordKind, string> = {
  biggest_win: 'Biggest win',
  biggest_loss: 'Biggest loss',
  highest_score: 'Highest score',
  lowest_score: 'Lowest score',
  highest_scoring_match: 'Highest-scoring match',
  lowest_scoring_match: 'Lowest-scoring match',
};

function annotation(row: ClubMatchRecordRow): string {
  switch (row.kind) {
    case 'biggest_win': return `${formatNumber(row.value)}-point win`;
    case 'biggest_loss': return `${formatNumber(row.value)}-point loss`;
    case 'highest_score':
    case 'lowest_score': return `${formatNumber(row.clubScore)} points`;
    case 'highest_scoring_match':
    case 'lowest_scoring_match': return `${formatNumber(row.value)} points combined`;
  }
}

const recordColumns: DsColumn<ClubMatchRecordRow>[] = [
  {
    key: 'record',
    label: 'Record',
    kind: 'text',
    rowHeader: true,
    render: (r) => (<>{RECORD_LABEL[r.kind]}<span className="ds-ca-muted"> — {annotation(r)}</span></>),
  },
  { key: 'score', label: 'Score', kind: 'text', align: 'end', render: (r) => <Score a={r.clubScore} b={r.opponentScore} /> },
  { key: 'opponent', label: 'Opponent', kind: 'text', render: (r) => <ClubLink slug={r.opponentSlug} name={r.opponentName} /> },
  { key: 'season', label: 'Season', kind: 'text', align: 'end', render: (r) => <Link href={seasonPath(r.season)}>{r.season}</Link> },
  { key: 'date', label: 'Date', kind: 'text', render: (r) => formatDate(r.matchDate) },
  { key: 'venue', label: 'Venue', kind: 'text', render: (r) => venueCell(r.venueName, r.venueSlug) },
  { key: 'crowd', label: 'Crowd', kind: 'stat', value: (r) => r.crowd },
];

/** The headline match records in the query's fixed kind order. */
export function ClubRecordsTable({ rows, clubRecordName }: { rows: ClubMatchRecordRow[]; clubRecordName: string }) {
  return (
    <HookedTable
      id="club-records"
      columns={recordColumns}
      rows={rows}
      rowKey={(r) => RECORD_LABEL[r.kind]}
      ariaLabel="Club records"
      caption={`${clubRecordName} match records, from the canonical match record`}
    />
  );
}

type Leader = ClubHubDesignProps['leaders'][number];

function leaderColumns(first: 'games' | 'goals'): DsColumn<{ row: Leader; rank: number }>[] {
  const second = first === 'games' ? 'goals' : 'games';
  const label = (k: string) => (k === 'games' ? 'Games' : 'Goals');
  return [
    { key: 'rank', label: 'Rank', abbr: '#', kind: 'text', align: 'end', render: (r) => r.rank },
    {
      key: 'player',
      label: 'Player',
      kind: 'text',
      rowHeader: true,
      render: (r) => <Link href={playerPath(r.row.slug, r.row.id)}>{r.row.displayName}</Link>,
    },
    { key: 'seasons', label: 'Seasons', kind: 'text', render: (r) => formatSpan(r.row.firstSeason, r.row.lastSeason) },
    { key: first, label: label(first), kind: 'stat', value: (r) => r.row[first] },
    { key: second, label: label(second), kind: 'stat', value: (r) => r.row[second] },
  ];
}

/** Games leaders or goalkicking leaders: rank is the row's place in the query's order. */
export function LeadersTable({ id, by, rows, caption }: { id: 'games-leaders' | 'goalkicking-leaders'; by: 'games' | 'goals'; rows: Leader[]; caption: string }) {
  return (
    <HookedTable
      id={id}
      columns={leaderColumns(by)}
      rows={rows.map((row, i) => ({ row, rank: i + 1 }))}
      rowKey={(r) => r.row.id}
      ariaLabel={id === 'games-leaders' ? 'Games leaders' : 'Goalkicking leaders'}
      caption={caption}
    />
  );
}

const playerColumns: DsColumn<ClubPlayerRow>[] = [
  { key: 'player', label: 'Player', kind: 'text', rowHeader: true, render: (p) => <Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link> },
  { key: 'years', label: 'Years', kind: 'text', render: (p) => formatSpan(p.firstSeason, p.lastSeason) },
  { key: 'games', label: 'Games', kind: 'stat', value: (p) => p.games },
  { key: 'goals', label: 'Goals', kind: 'stat', value: (p) => p.goals },
];

/** Every player who has represented the club, most games first (Classic's opening sort). */
export function PlayersTable({ rows, caption }: { rows: ClubPlayerRow[]; caption: string }) {
  return (
    <HookedTable
      id="players"
      columns={playerColumns}
      rows={openingOrder(rows, (p) => p.games, 'number', 'desc')}
      rowKey={(p) => p.id}
      ariaLabel="Players"
      caption={caption}
    />
  );
}

/** The players of each premiership side, newest season first; `goals` may be not recorded. */
export function PremiershipPlayersTable({
  rows,
  clubRecordName,
  hasLineage,
}: {
  rows: ClubPremiershipPlayerRow[];
  clubRecordName: string;
  hasLineage: boolean;
}) {
  const columns: DsColumn<ClubPremiershipPlayerRow>[] = [
    { key: 'season', label: 'Season', kind: 'text', rowHeader: true, render: (p) => p.season },
    {
      key: 'player',
      label: 'Player',
      kind: 'text',
      render: (p) => (
        <>
          <Link href={playerPath(p.playerSlug, p.playerId)}>{p.playerName}</Link>
          {hasLineage && p.identityName !== clubRecordName && <span className="ds-ca-era"> · {p.identityName}</span>}
        </>
      ),
    },
    { key: 'games', label: 'Games', kind: 'stat', value: (p) => p.games },
    { key: 'finals', label: 'Finals', kind: 'stat', value: (p) => p.finals },
    { key: 'goals', label: 'Goals', kind: 'stat', value: (p) => p.goals },
  ];
  return (
    <HookedTable
      id="premiership-players"
      columns={columns}
      rows={openingOrder(rows, (p) => p.season, 'number', 'desc')}
      rowKey={(p) => `${p.season}-${p.playerId}`}
      ariaLabel="Premiership players"
      caption={`${clubRecordName} premiership players, grouped by season`}
    />
  );
}

type MedallistRow = ClubHubDesignProps['brownlowMedallists'][number];

/**
 * The club's Brownlow medallists in the query's order. The votes cell is a Brownlow column (R7-388-04): Classic's
 * `formatNumber(votes)` as plain text, never `StatValue`, never `data-not-recorded`. The table has no statistic
 * cell, so it carries no not-recorded key.
 */
export function MedallistsTable({ rows, clubRecordName, hasLineage }: { rows: MedallistRow[]; clubRecordName: string; hasLineage: boolean }) {
  return (
    <div data-ds-table="brownlow-medallists">
      <PlainTable
        ariaLabel="Brownlow Medallists"
        caption={`${clubRecordName} Brownlow Medallists`}
        head={<tr><th scope="col">Year</th><th scope="col">Player</th><th scope="col">Award</th><th scope="col">Votes</th></tr>}
      >
        {rows.map((b) => (
          <tr key={`${b.season}-${b.playerId}`} data-ds-row={`${b.season}-${b.playerId}`}>
            <td>{b.season}</td>
            <td>
              <Link href={playerPath(b.playerSlug, b.playerId)}>{b.playerName}</Link>
              {hasLineage && b.identityName !== clubRecordName && <span className="ds-ca-era"> · {b.identityName}</span>}
            </td>
            <td>Brownlow Medal</td>
            <td data-ds-col="brownlowVotes" data-ds-kind="brownlow">{formatNumber(b.votes)}</td>
          </tr>
        ))}
      </PlainTable>
    </div>
  );
}

/** National honours won while at the club, year newest first (Classic's opening sort). A text list: no hooks. */
export function HonoursList({ rows, clubRecordName, hasLineage }: { rows: ClubHubDesignProps['honours']; clubRecordName: string; hasLineage: boolean }) {
  return (
    <PlainTable
      ariaLabel="National honours"
      caption={`${clubRecordName} national honours, from award_winners`}
      head={<tr><th scope="col">Year</th><th scope="col">Player</th><th scope="col">Honour</th></tr>}
    >
      {openingOrder(rows, (h) => h.season ?? 0, 'number', 'desc').map((h) => (
        <tr key={h.id}>
          <td>{h.season ?? '—'}</td>
          <td>
            {h.playerId && h.playerSlug && isLinked(h.linkStatus)
              ? <Link href={playerPath(h.playerSlug, h.playerId)}>{h.playerName}</Link>
              : h.playerName}
            {hasLineage && h.identityName && h.identityName !== clubRecordName && <span className="ds-ca-era"> · {h.identityName}</span>}
          </td>
          <td>{h.awardName}</td>
        </tr>
      ))}
    </PlainTable>
  );
}

function coachCell(row: ClubCoachRecordRow) {
  return <Link href={coachProfilePath({ slug: coachSlug(row.displayName), coachId: row.coachId })}>{row.displayName}</Link>;
}

const coachColumns: DsColumn<ClubCoachRecordRow>[] = [
  { key: 'coach', label: 'Coach', kind: 'text', rowHeader: true, render: coachCell },
  { key: 'span', label: 'Span', kind: 'text', render: (r) => formatSpan(r.firstSeason, r.lastSeason) },
  { key: 'games', label: 'Games', kind: 'stat', value: (r) => r.games },
  { key: 'wins', label: 'Won', abbr: 'W', kind: 'stat', value: (r) => r.wins },
  { key: 'draws', label: 'Drawn', abbr: 'D', kind: 'stat', value: (r) => r.draws },
  { key: 'losses', label: 'Lost', abbr: 'L', kind: 'stat', value: (r) => r.losses },
  // `winPct` is a numeric string: tested for null on the source, printed through Classic's formatter.
  { key: 'winPct', label: 'Win percentage', abbr: 'Win %', kind: 'stat', source: (r) => r.winPct, format: formatPercentage },
];

/** Every coach's record for the club, most recent span first (Classic's opening sort). */
export function CoachRecordsTable({ rows, clubRecordName }: { rows: ClubCoachRecordRow[]; clubRecordName: string }) {
  return (
    <HookedTable
      id="coach-records"
      columns={coachColumns}
      rows={openingOrder(rows, (r) => r.lastSeason, 'number', 'desc')}
      rowKey={(r) => r.coachId}
      ariaLabel="Coaches"
      caption={`Every coach of ${clubRecordName}, with their record for the club`}
    />
  );
}

/** Best and fairest winners, season newest first (a text list: no hooks). */
export function BestAndFairestList({ rows }: { rows: ClubHubDesignProps['bestAndFairest'] }) {
  return (
    <PlainTable ariaLabel="Best and fairest" head={<tr><th scope="col">Season</th><th scope="col">Player</th></tr>}>
      {openingOrder(rows, (b) => b.season ?? 0, 'number', 'desc').map((b) => (
        <tr key={`${b.season}-${b.playerName}`}>
          <td>{b.season ?? '—'}</td>
          <td>
            {b.playerId && isLinked(b.linkStatus) ? <Link href={playerPath(b.playerSlug!, b.playerId)}>{b.playerName}</Link> : b.playerName}
            {!isLinked(b.linkStatus) && <UnmatchedPlayer targetTable="award_winners" targetId={b.id} />}
          </td>
        </tr>
      ))}
    </PlainTable>
  );
}

/** Captains, season newest first, with the identity played as when the club has several names (a text list). */
export function CaptainsList({ rows, hasLineage }: { rows: ClubHubDesignProps['captains']; hasLineage: boolean }) {
  return (
    <PlainTable
      ariaLabel="Captains"
      head={(
        <tr>
          <th scope="col">Season</th>
          <th scope="col">Captain</th>
          {hasLineage && <th scope="col">Played as</th>}
        </tr>
      )}
    >
      {openingOrder(rows, (c) => c.season, 'number', 'desc').map((c) => (
        <tr key={c.id}>
          <td>{c.season}</td>
          <td>
            {c.playerId && isLinked(c.linkStatus) ? <Link href={playerPath(c.playerSlug!, c.playerId)}>{c.playerName}</Link> : c.playerName}
            {!isLinked(c.linkStatus) && <UnmatchedPlayer targetTable="captaincies" targetId={c.id} />}
          </td>
          {hasLineage && <td className="ds-ca-muted">{c.identityName}</td>}
        </tr>
      ))}
    </PlainTable>
  );
}
