// components | Club Archive match scoreboard period table and squad tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { HookedTable, openingOrder } from '@/components/site-design/club-archive/pages/p3-parts';
import {
  brownlowCol,
  formattedStatCol,
  statCol,
  textCol,
} from '@/components/site-design/club-archive/pages/p5-parts';
import type { MatchDesignProps, MatchSide } from '@/components/site-design/pages/types-p5';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { MatchPlayerRow } from '@/db/queries/matches';
import { clubPath, formatScore, formatStat, playerPath } from '@/lib/format';

/**
 * The scoreboard plate: each side's score (Classic's `formatScore` text) over its club, the result tile (`Draw`, or the
 * margin over "<winner> by"), and the crowd. The crowd is a statistic (`StatValue`: a null crowd is "not rec.", a
 * recorded 0 is 0), hooked as its own one-row table inside the plate. Each tile is value first, label second, as Classic
 * orders it.
 */
export function Scoreboard({ match }: { match: MatchDesignProps['match'] }) {
  const draw = match.result === 'draw';
  return (
    <div data-ds-table="scoreboard">
      <div className="ds-ca-plate" data-ds-row="strip">
        <div className="ds-ca-plate-side">
          <span className="ds-ca-plate-value">{formatScore(match.homeGoals, match.homeBehinds, match.homeScore)}</span>
          <span className="ds-ca-plate-label">{match.homeName}</span>
        </div>
        <div className="ds-ca-plate-side">
          <span className="ds-ca-plate-value">{formatScore(match.awayGoals, match.awayBehinds, match.awayScore)}</span>
          <span className="ds-ca-plate-label">{match.awayName}</span>
        </div>
        <div className="ds-ca-plate-side">
          <span className="ds-ca-plate-value">{draw ? 'Draw' : `${match.margin}`}</span>
          <span className="ds-ca-plate-label">{draw ? 'Result' : `${match.winnerName} by`}</span>
        </div>
        <div className="ds-ca-plate-side" data-ds-table="crowd">
          <div className="ds-ca-plate-crowd" data-ds-row="summary">
            {/* No glyph: the crowd keeps Classic's own mark for a match with no recorded attendance, so the strip
                text reads as Classic's does; "not recorded" is hidden text and a short note after the label. */}
            <span className="ds-ca-plate-value" data-ds-col="attendance" data-ds-kind="stat">
              <StatValue value={match.attendance} />
            </span>
            <span className="ds-ca-plate-label">Crowd</span>
            {match.attendance === null && <span className="ds-ca-plate-note">not recorded</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Quarter by quarter: one row per side, the cumulative score at each break as `formatScore` text or "not rec.". */
export function PeriodsSection({ sides, periods, periodNumbers, periodLabels, lastPeriod }: Pick<
  MatchDesignProps, 'sides' | 'periods' | 'periodNumbers' | 'periodLabels' | 'lastPeriod'
>) {
  const columns: DsColumn<MatchSide>[] = [
    textCol('club', 'Club', (side) => <Link href={clubPath(side.slug)}>{side.name}</Link>, { rowHeader: true }),
    ...periodNumbers.map((q, i) => formattedStatCol<MatchSide>(
      `period${q}`,
      periodLabels[i],
      (side) => {
        const period = periods.find((p) => p.clubId === side.clubId && p.period === q);
        return period !== undefined && period.points !== null ? formatScore(period.goals, period.behinds, period.points) : null;
      },
      String,
    )),
  ];
  return (
    <CaSection id="quarter-by-quarter" title="Quarter by quarter">
      <HookedTable
        id="periods"
        ariaLabel="Quarter by quarter"
        columns={columns}
        rows={sides}
        rowKey={(side) => side.slug}
        caption={(
          <>
            Cumulative score at each break, as published.
            {lastPeriod > 4 && ' ET periods are extra time.'}
          </>
        )}
      />
    </CaSection>
  );
}

/**
 * One club's squad: Classic's default order (`D` descending, a missing figure last, ties in the query's order), taken over
 * a COPY. Every figure is `StatValue`; the `BV` column prints only when the match has Brownlow votes and is Classic's
 * `formatStat` text, a Brownlow cell.
 */
export function SquadSection({ side, players, hasBrownlow }: { side: MatchSide; players: readonly MatchPlayerRow[]; hasBrownlow: boolean }) {
  const squad = players.filter((p) => p.clubId === side.clubId);
  if (squad.length === 0) return null;
  const ordered = openingOrder(squad, (p) => p.disposals ?? -1, 'number', 'desc');
  const columns: DsColumn<MatchPlayerRow>[] = [
    textCol('player', 'Player', (p) => <Link href={playerPath(p.slug, p.playerId)}>{p.displayName}</Link>, { rowHeader: true }),
    statCol('goals', 'Goals', (p) => p.goals, { abbr: 'G' }),
    statCol('behinds', 'Behinds', (p) => p.behinds, { abbr: 'B' }),
    statCol('kicks', 'Kicks', (p) => p.kicks, { abbr: 'K' }),
    statCol('handballs', 'Handballs', (p) => p.handballs, { abbr: 'HB' }),
    statCol('disposals', 'Disposals', (p) => p.disposals, { abbr: 'D' }),
    statCol('marks', 'Marks', (p) => p.marks, { abbr: 'M' }),
    statCol('tackles', 'Tackles', (p) => p.tackles, { abbr: 'T' }),
    statCol('hitouts', 'Hitouts', (p) => p.hitouts, { abbr: 'HO' }),
    ...(hasBrownlow
      ? [brownlowCol<MatchPlayerRow>('bv', 'Brownlow votes', (p) => formatStat(p.brownlowVotes), { abbr: 'BV' })]
      : []),
  ];
  return (
    <CaSection id={`squad-${side.slug}`} title={side.name} note={<Link href={clubPath(side.slug)}>{side.name} club page</Link>}>
      <HookedTable
        id={`squad-${side.slug}`}
        ariaLabel={`${side.name} players`}
        columns={columns}
        rows={ordered}
        rowKey={(p) => p.playerId}
        caption={`${squad.length} players`}
      />
    </CaSection>
  );
}
