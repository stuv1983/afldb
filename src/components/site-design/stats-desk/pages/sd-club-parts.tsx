// components | Stats Desk club hub tables: premierships, records, leaders, players, honours, coaches
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactNode } from 'react';

import { UnmatchedPlayer } from '@/components/UnmatchedPlayer';
import type { ClubHubDesignProps } from '@/components/site-design/pages/types';
import {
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
import type {
  ClubMatchRecordKind,
  ClubMatchRecordRow,
  ClubPlayerRow,
  ClubPremiershipPlayerRow,
  ClubPremiershipRow,
} from '@/db/queries/clubs';
import type { ClubCoachRecordRow } from '@/db/queries/coaches';
import {
  awardPath,
  clubPath,
  coachProfilePath,
  formatAttendance,
  formatDate,
  formatNumber,
  formatSpan,
  isLinked,
  playerPath,
  seasonPath,
  venuePath,
} from '@/lib/format';
import { coachSlug } from '@/lib/slugs';

/** The page's own derived values every lineage-wide section words itself with. */
export type ClubContext = { clubRecordName: string; hasLineage: boolean };

const across = (ctx: ClubContext): string => (ctx.hasLineage ? ', across every era of the club' : '');
const venueCell = (slug: string | null, name: string): ReactNode => (slug ? <Link href={venuePath(slug)}>{name}</Link> : name);
const playerLink = (slug: string, id: number, name: string): ReactNode => <Link href={playerPath(slug, id)}>{name}</Link>;
const identityTag = (ctx: ClubContext, identityName: string | null): ReactNode => (
  ctx.hasLineage && identityName && identityName !== ctx.clubRecordName
    ? <span className="ds-muted"> · {identityName}</span>
    : null
);
const th = (label: string) => <th scope="col">{label}</th>;

// ---- premierships and records -------------------------------------------------------------------------------

const PREMIERSHIP_COLUMNS: SdColumn<ClubPremiershipRow>[] = [
  sdText('year', 'Year', (p: ClubPremiershipRow) => p.year, { rowHeader: true }),
  sdText('opponent', 'Opponent', (p: ClubPremiershipRow) => <Link href={clubPath(p.opponentSlug)}>{p.opponentName}</Link>),
  sdText('score', 'Score', (p: ClubPremiershipRow) => `${p.clubScore}-${p.opponentScore}`, { align: 'end' }),
  sdText('venue', 'Venue', (p: ClubPremiershipRow) => venueCell(p.venueSlug, p.venueName)),
  sdText('date', 'Date', (p: ClubPremiershipRow) => formatDate(p.matchDate)),
  sdStat('crowd', 'Crowd', undefined, (p: ClubPremiershipRow) => p.crowd),
];

export function ClubPremierships({ rows, ctx }: { rows: ClubPremiershipRow[]; ctx: ClubContext }) {
  return (
    <SdSection
      title="Premierships"
      intro={`Every VFL/AFL premiership won by ${ctx.clubRecordName}${across(ctx)}. One row per Grand Final won, newest first. The score is shown from ${ctx.clubRecordName}’s perspective.`}
    >
      <SdTable
        tableName="premierships"
        columns={PREMIERSHIP_COLUMNS}
        rows={sortedBy(rows, (p) => p.year, 'number', 'desc')}
        rowKey={(p) => p.year}
        ariaLabel={`${ctx.clubRecordName} premierships`}
        caption={`${ctx.clubRecordName} premierships, from the canonical Grand Final record`}
      />
    </SdSection>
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

function recordNote(row: ClubMatchRecordRow): string {
  switch (row.kind) {
    case 'biggest_win': return `${formatNumber(row.value)}-point win`;
    case 'biggest_loss': return `${formatNumber(row.value)}-point loss`;
    case 'highest_score':
    case 'lowest_score': return `${formatNumber(row.clubScore)} points`;
    case 'highest_scoring_match':
    case 'lowest_scoring_match': return `${formatNumber(row.value)} points combined`;
  }
}

const RECORD_COLUMNS: SdColumn<ClubMatchRecordRow>[] = [
  sdText('record', 'Record', (r: ClubMatchRecordRow) => (
    <>
      {RECORD_LABEL[r.kind]}
      <span className="ds-muted"> {recordNote(r)}</span>
    </>
  ), { rowHeader: true }),
  sdText('score', 'Score', (r: ClubMatchRecordRow) => `${r.clubScore}–${r.opponentScore}`, { align: 'end' }),
  sdText('opponent', 'Opponent', (r: ClubMatchRecordRow) => <Link href={clubPath(r.opponentSlug)}>{r.opponentName}</Link>),
  sdText('season', 'Season', (r: ClubMatchRecordRow) => <Link href={seasonPath(r.season)}>{r.season}</Link>),
  sdText('date', 'Date', (r: ClubMatchRecordRow) => formatDate(r.matchDate)),
  sdText('venue', 'Venue', (r: ClubMatchRecordRow) => venueCell(r.venueSlug, r.venueName)),
  sdStat('crowd', 'Crowd', undefined, (r: ClubMatchRecordRow) => r.crowd),
];

export function ClubRecords({ rows, ctx }: { rows: ClubMatchRecordRow[]; ctx: ClubContext }) {
  return (
    <SdSection
      title="Club records"
      intro={`${ctx.clubRecordName}’s headline match records${across(ctx)}. The score is shown from ${ctx.clubRecordName}’s perspective. Where a record is shared, the most recent match is shown.`}
    >
      <SdTable
        tableName="club-records"
        columns={RECORD_COLUMNS}
        rows={rows}
        rowKey={(r) => RECORD_LABEL[r.kind]}
        ariaLabel={`${ctx.clubRecordName} match records`}
        caption={`${ctx.clubRecordName} match records, from the canonical match record`}
      />
    </SdSection>
  );
}

// ---- leaders and players ------------------------------------------------------------------------------------

type Leader = ClubHubDesignProps['leaders'][number];
type Ranked = { rank: number; p: Leader };
const ranked = (rows: readonly Leader[]): Ranked[] => rows.map((p, i) => ({ rank: i + 1, p }));
const rankCell = (r: Ranked) => r.rank;
const leaderName = (r: Ranked) => playerLink(r.p.slug, r.p.id, r.p.displayName);
const leaderSpan = (r: Ranked) => formatSpan(r.p.firstSeason, r.p.lastSeason);

const GAMES_LEADER_COLUMNS: SdColumn<Ranked>[] = [
  sdText('rank', '#', rankCell, { align: 'end' }),
  sdText('player', 'Player', leaderName, { rowHeader: true }),
  sdText('seasons', 'Seasons', leaderSpan),
  sdStat('games', 'Games', undefined, (r: Ranked) => r.p.games),
  sdStat('goals', 'Goals', undefined, (r: Ranked) => r.p.goals),
];

const GOAL_LEADER_COLUMNS: SdColumn<Ranked>[] = [
  sdText('rank', '#', rankCell, { align: 'end' }),
  sdText('player', 'Player', leaderName, { rowHeader: true }),
  sdText('seasons', 'Seasons', leaderSpan),
  sdStat('goals', 'Goals', undefined, (r: Ranked) => r.p.goals),
  sdStat('games', 'Games', undefined, (r: Ranked) => r.p.games),
];

export function ClubLeaders({
  kind,
  rows,
  ctx,
}: {
  kind: 'games' | 'goals';
  rows: readonly Leader[];
  ctx: ClubContext;
}) {
  const games = kind === 'games';
  return (
    <SdSection title={games ? 'Games leaders' : 'Goalkicking leaders'}>
      <SdTable
        tableName={games ? 'games-leaders' : 'goalkicking-leaders'}
        columns={games ? GAMES_LEADER_COLUMNS : GOAL_LEADER_COLUMNS}
        rows={ranked(rows)}
        rowKey={(r) => r.p.id}
        ariaLabel={games ? 'Games leaders' : 'Goalkicking leaders'}
        caption={`Most ${kind} for ${ctx.clubRecordName}${ctx.hasLineage ? ', counting every era of the club' : ''}`}
      />
    </SdSection>
  );
}

const PLAYER_COLUMNS: SdColumn<ClubPlayerRow>[] = [
  sdText('player', 'Player', (p: ClubPlayerRow) => playerLink(p.slug, p.id, p.displayName), { rowHeader: true }),
  sdText('years', 'Years', (p: ClubPlayerRow) => formatSpan(p.firstSeason, p.lastSeason)),
  sdStat('games', 'Games', undefined, (p: ClubPlayerRow) => p.games),
  sdStat('goals', 'Goals', undefined, (p: ClubPlayerRow) => p.goals),
];

export function ClubPlayers({ rows, ctx }: { rows: ClubPlayerRow[]; ctx: ClubContext }) {
  return (
    <SdSection
      title="Players"
      defaultOpen={false}
      intro={`Every one of the ${formatNumber(rows.length)} players to represent ${ctx.clubRecordName}${across(ctx)}. Games and goals are for ${ctx.clubRecordName} only.`}
    >
      <SdTable
        tableName="players"
        columns={PLAYER_COLUMNS}
        rows={sortedBy(rows, (p) => p.games, 'number', 'desc')}
        rowKey={(p) => p.id}
        ariaLabel={`${ctx.clubRecordName} players`}
        caption={`All ${formatNumber(rows.length)} ${ctx.clubRecordName} players, from the canonical player_clubs record`}
      />
    </SdSection>
  );
}

export function ClubPremiershipPlayers({ ctx, rows }: { rows: ClubPremiershipPlayerRow[]; ctx: ClubContext }) {
  const sides = new Set(rows.map((p) => p.season)).size;
  const columns: SdColumn<ClubPremiershipPlayerRow>[] = [
    sdText('season', 'Season', (p: ClubPremiershipPlayerRow) => p.season, { rowHeader: true }),
    sdText('player', 'Player', (p: ClubPremiershipPlayerRow) => (
      <>
        {playerLink(p.playerSlug, p.playerId, p.playerName)}
        {identityTag(ctx, p.identityName)}
      </>
    )),
    sdStat('games', 'Games', undefined, (p: ClubPremiershipPlayerRow) => p.games),
    sdStat('finals', 'Finals', undefined, (p: ClubPremiershipPlayerRow) => p.finals),
    sdStat('goals', 'Goals', undefined, (p: ClubPremiershipPlayerRow) => p.goals),
  ];
  return (
    <SdSection
      title="Premiership players"
      intro={`The players in each of ${ctx.clubRecordName}’s ${formatNumber(sides)} premiership ${sides === 1 ? 'side' : 'sides'}${across(ctx)}, grouped by season, newest first. Games, finals and goals are that premiership season’s.`}
    >
      <SdTable
        tableName="premiership-players"
        columns={columns}
        rows={sortedBy(rows, (p) => p.season, 'number', 'desc')}
        rowKey={(p) => `${p.season}-${p.playerId}`}
        ariaLabel={`${ctx.clubRecordName} premiership players`}
        caption={`${ctx.clubRecordName} premiership players, from player_club_season_stats.is_premier`}
      />
    </SdSection>
  );
}

// ---- awards, captains, coaches --------------------------------------------------------------------------------

type Medallist = ClubHubDesignProps['brownlowMedallists'][number];
type Honour = ClubHubDesignProps['honours'][number];
type BestAndFairest = ClubHubDesignProps['bestAndFairest'][number];
type Captain = ClubHubDesignProps['captains'][number];

/** Brownlow medallists are a `brownlow` column (`formatNumber`, never `StatValue`); the honours table is a name list. */
export function ClubHonours({
  brownlow,
  honours,
  ctx,
}: {
  brownlow: Medallist[];
  honours: Honour[];
  ctx: ClubContext;
}) {
  const medallistColumns: SdColumn<Medallist>[] = [
    sdText('year', 'Year', (b: Medallist) => b.season, { rowHeader: true }),
    sdText('player', 'Player', (b: Medallist) => (
      <>
        {playerLink(b.playerSlug, b.playerId, b.playerName)}
        {identityTag(ctx, b.identityName)}
      </>
    )),
    sdText('award', 'Award', () => 'Brownlow Medal'),
    sdBrownlow('Votes', (b: Medallist) => formatNumber(b.votes)),
  ];
  return (
    <SdSection
      title="Awards & honours"
      intro={`Major individual honours won by a player while at ${ctx.clubRecordName}${across(ctx)}. Each is attributed to the club the player represented that season, so an honour earned elsewhere is not listed.`}
    >
      {brownlow.length > 0 && (
        <SdTable
          tableName="brownlow-medallists"
          columns={medallistColumns}
          rows={brownlow}
          rowKey={(b) => `${b.season}-${b.playerId}`}
          ariaLabel={`${ctx.clubRecordName} Brownlow Medallists`}
          caption={`${ctx.clubRecordName} Brownlow Medallists`}
        />
      )}
      {honours.length > 0 && (
        <SdPlainTable
          ariaLabel={`${ctx.clubRecordName} national honours`}
          head={<>{th('Year')}{th('Player')}{th('Honour')}</>}
        >
          {sortedBy(honours, (h) => h.season ?? 0, 'number', 'desc').map((h) => (
            <tr key={h.id}>
              <td>{h.season ?? '—'}</td>
              <td>
                {h.playerId && h.playerSlug && isLinked(h.linkStatus)
                  ? playerLink(h.playerSlug, h.playerId, h.playerName)
                  : h.playerName}
                {ctx.hasLineage && h.identityName && h.identityName !== ctx.clubRecordName && (
                  <span className="ds-muted"> · {h.identityName}</span>
                )}
              </td>
              <td>{h.awardName}</td>
            </tr>
          ))}
        </SdPlainTable>
      )}
    </SdSection>
  );
}

export function ClubBestAndFairest({ rows, ctx }: { rows: BestAndFairest[]; ctx: ClubContext }) {
  return (
    <SdSection
      title="Best and fairest"
      intro={
        <>
          {rows[0].awardName}
          {ctx.hasLineage && ', across every era of the club'}. The source record begins in 1980.{' '}
          <Link href={awardPath(rows[0].awardSlug)}>Full history →</Link>
        </>
      }
    >
      <SdPlainTable ariaLabel="Best and fairest winners" head={<>{th('Season')}{th('Player')}</>}>
        {sortedBy(rows, (b) => b.season ?? 0, 'number', 'desc').map((b) => (
          <tr key={`${b.season}-${b.playerName}`}>
            <td>{b.season ?? '—'}</td>
            <td>
              {b.playerId && isLinked(b.linkStatus) ? playerLink(b.playerSlug!, b.playerId, b.playerName) : b.playerName}
              {!isLinked(b.linkStatus) && <UnmatchedPlayer targetTable="award_winners" targetId={b.id} />}
            </td>
          </tr>
        ))}
      </SdPlainTable>
    </SdSection>
  );
}

export function ClubCaptains({ rows, ctx }: { rows: Captain[]; ctx: ClubContext }) {
  return (
    <SdSection
      title="Captains"
      intro={`${formatNumber(new Set(rows.map((c) => c.season)).size)} recorded captaincy seasons${across(ctx)}.`}
    >
      <SdPlainTable
        ariaLabel="Captains"
        head={<>{th('Season')}{th('Captain')}{ctx.hasLineage && th('Played as')}</>}
      >
        {sortedBy(rows, (c) => c.season, 'number', 'desc').map((c) => (
          <tr key={c.id}>
            <td>{c.season}</td>
            <td>
              {c.playerId && isLinked(c.linkStatus) ? playerLink(c.playerSlug!, c.playerId, c.playerName) : c.playerName}
              {!isLinked(c.linkStatus) && <UnmatchedPlayer targetTable="captaincies" targetId={c.id} />}
            </td>
            {ctx.hasLineage && <td className="ds-muted">{c.identityName}</td>}
          </tr>
        ))}
      </SdPlainTable>
    </SdSection>
  );
}

const COACH_COLUMNS: SdColumn<ClubCoachRecordRow>[] = [
  sdText('coach', 'Coach', (r: ClubCoachRecordRow) => (
    <Link href={coachProfilePath({ slug: coachSlug(r.displayName), coachId: r.coachId })}>{r.displayName}</Link>
  ), { rowHeader: true }),
  sdText('span', 'Span', (r: ClubCoachRecordRow) => formatSpan(r.firstSeason, r.lastSeason)),
  sdStat('games', 'Games', undefined, (r: ClubCoachRecordRow) => r.games),
  sdStat('wins', 'Wins', 'W', (r: ClubCoachRecordRow) => r.wins),
  sdStat('draws', 'Draws', 'D', (r: ClubCoachRecordRow) => r.draws),
  sdStat('losses', 'Losses', 'L', (r: ClubCoachRecordRow) => r.losses),
  sdFormatted('winPct', 'Win percentage: a draw counts as half a win', 'Win %', (r: ClubCoachRecordRow) => r.winPct),
];

export function ClubCoaches({ rows, ctx }: { rows: ClubCoachRecordRow[]; ctx: ClubContext }) {
  return (
    <SdSection
      title="Coaches"
      intro={`Each coach’s record for ${ctx.clubRecordName}${across(ctx)}, counted from the canonical per-match coaching record. A coach who was in charge for more than one separate period is shown once, with the periods combined. Win percentage counts a draw as half a win.`}
    >
      <SdTable
        tableName="coach-records"
        columns={COACH_COLUMNS}
        rows={sortedBy(rows, (r) => r.lastSeason, 'number', 'desc')}
        rowKey={(r) => r.coachId}
        ariaLabel={`${ctx.clubRecordName} coaches`}
        caption={`Every coach of ${ctx.clubRecordName}, with their record for the club`}
      />
    </SdSection>
  );
}
