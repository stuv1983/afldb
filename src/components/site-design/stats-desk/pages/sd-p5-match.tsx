// components | Stats Desk P5 match parts: scoreboard strip, quarter by quarter table and the squad tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import type { MatchDesignProps, MatchSide } from '@/components/site-design/pages/types-p5';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { sdStat, sdText, SdTable, type SdColumn } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import {
  P5Fig, P5Section, P5Table, P5TextStatTd, P5TextTd, P5Th,
} from '@/components/site-design/stats-desk/pages/sd-p5-parts';
import type { MatchPlayerRow } from '@/db/queries/matches';
import { clubPath, formatScore, formatStat, playerPath } from '@/lib/format';

/**
 * The scoreboard: both scores, the margin and the crowd, in Classic's order (value, then label). The crowd is a
 * statistic: a match with no recorded attendance shows Classic's own mark with a visually hidden "not recorded", and
 * a recorded zero prints 0. The crowd mark keeps Classic's glyph (it sits inside the strip whose text is compared whole).
 */
export function Scoreboard({ match }: Pick<MatchDesignProps, 'match'>) {
  const draw = match.result === 'draw';
  return (
    <div data-ds-table="scoreboard">
      <div className="ds-p5-strip ds-p5-strip-4" data-ds-row="strip">
        <P5Fig
          label={match.homeName}
          value={formatScore(match.homeGoals, match.homeBehinds, match.homeScore)}
        />
        <P5Fig
          label={match.awayName}
          value={formatScore(match.awayGoals, match.awayBehinds, match.awayScore)}
        />
        <P5Fig label={draw ? 'Result' : `${match.winnerName} by`} value={draw ? 'Draw' : `${match.margin}`} />
        <div data-ds-table="crowd" className="ds-p5-crowd">
          <div data-ds-row="summary">
            <P5Fig
              label="Crowd"
              value={(
                <span data-ds-col="attendance" data-ds-kind="stat">
                  <StatValue value={match.attendance} />
                </span>
              )}
              note={match.attendance === null ? 'Not recorded for this match.' : undefined}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Quarter by quarter: the cumulative score at each break as one hooked table, a break with no score marked not recorded. */
export function PeriodsSection({
  periods, sides, lastPeriod, periodNumbers, periodLabels,
}: Pick<MatchDesignProps, 'periods' | 'sides' | 'lastPeriod' | 'periodNumbers' | 'periodLabels'>) {
  return (
    <P5Section anchor="quarter-by-quarter" title="Quarter by quarter">
      <P5Table
        tableName="periods"
        ariaLabel="Cumulative score at each break"
        caption={<>Cumulative score at each break, as published.{lastPeriod > 4 && ' ET periods are extra time.'}</>}
        head={<><P5Th>Club</P5Th>{periodNumbers.map((period, i) => <P5Th key={period} end>{periodLabels[i]}</P5Th>)}</>}
      >
        {sides.map((side) => {
          const own = periods.filter((p) => p.clubId === side.clubId);
          return (
            <tr key={side.clubId} data-ds-row={side.slug}>
              <P5TextTd col="club" rowHeader><Link href={clubPath(side.slug)}>{side.name}</Link></P5TextTd>
              {periodNumbers.map((q) => {
                const period = own.find((p) => p.period === q);
                return (
                  <P5TextStatTd
                    key={q}
                    col={`period${q}`}
                    text={period && period.points !== null ? formatScore(period.goals, period.behinds, period.points) : null}
                  />
                );
              })}
            </tr>
          );
        })}
      </P5Table>
    </P5Section>
  );
}

const squadColumns = (hasBrownlow: boolean): SdColumn<MatchPlayerRow>[] => [
  sdText('player', 'Player', (p: MatchPlayerRow) => <Link href={playerPath(p.slug, p.playerId)}>{p.displayName}</Link>, { rowHeader: true }),
  sdStat('goals', 'Goals', 'G', (p: MatchPlayerRow) => p.goals),
  sdStat('behinds', 'Behinds', 'B', (p: MatchPlayerRow) => p.behinds),
  sdStat('kicks', 'Kicks', 'K', (p: MatchPlayerRow) => p.kicks),
  sdStat('handballs', 'Handballs', 'HB', (p: MatchPlayerRow) => p.handballs),
  sdStat('disposals', 'Disposals', 'D', (p: MatchPlayerRow) => p.disposals),
  sdStat('marks', 'Marks', 'M', (p: MatchPlayerRow) => p.marks),
  sdStat('tackles', 'Tackles', 'T', (p: MatchPlayerRow) => p.tackles),
  sdStat('hitouts', 'Hitouts', 'HO', (p: MatchPlayerRow) => p.hitouts),
  ...(hasBrownlow
    ? [{
      key: 'bv', label: 'Brownlow votes', abbr: 'BV', kind: 'brownlow' as const, align: 'end' as const,
      render: (p: MatchPlayerRow) => formatStat(p.brownlowVotes),
    }]
    : []),
];

/**
 * One squad: Classic's default order (disposals, highest first, a missing figure counting below every recorded one,
 * ties in the query's order), taken on a copy. The Brownlow column prints only when the match has votes and is Classic's
 * own `formatStat` text, never a statistic.
 */
export function SquadSection({
  side, players, hasBrownlow,
}: { side: MatchSide; players: readonly MatchPlayerRow[]; hasBrownlow: boolean }) {
  const squad = players.filter((p) => p.clubId === side.clubId);
  if (squad.length === 0) return null;
  const ordered = [...squad].sort((a, b) => (b.disposals ?? -1) - (a.disposals ?? -1));
  return (
    <P5Section
      anchor={`squad-${side.slug}`}
      title={side.name}
      intro={<Link href={clubPath(side.slug)}>{side.name}</Link>}
    >
      <SdTable
        columns={squadColumns(hasBrownlow)}
        rows={ordered}
        rowKey={(p) => String(p.playerId)}
        ariaLabel={`${side.name} players`}
        tableName={`squad-${side.slug}`}
        caption={`${squad.length} players`}
      />
    </P5Section>
  );
}
