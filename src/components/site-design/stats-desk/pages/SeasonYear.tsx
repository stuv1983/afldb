// components | Stats Desk season presentation: head, round blocks, ladder, leaders, Brownlow, awards
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import type { SeasonYearDesignProps } from '@/components/site-design/pages/types';
import { SeasonFixtureLink } from '@/components/site-design/primitives/fixture-columns';
import { SdSection } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { SdCrumbs } from '@/components/site-design/stats-desk/pages/sd-parts';
import {
  RoundBlock,
  SeasonAwards,
  SeasonBrownlow,
  SeasonGoalkickers,
  SeasonLadder,
  TopBoard,
} from '@/components/site-design/stats-desk/pages/sd-season-parts';
import { clubPath, formatDate, formatNumber, seasonPath } from '@/lib/format';

/**
 * `/seasons/[year]` in Stats Desk (AFLDB-ISSUE-388 P3). Classic's default section order is kept, Matches first, then
 * Ladder, the leaders and Brownlow board, and the awards. Each round keeps Classic's anchor id and stays collapsed;
 * the ladder, the leaders, Brownlow and the awards open by default (Classic collapses them). Every statistic is a
 * `StatValue` or `FormattedStatValue`; season Brownlow votes keep `formatNumber`, round votes print raw.
 * The page runs no query: everything arrives as props.
 */
export function StatsDeskSeasonYear({
  season,
  ladder,
  goalkickers,
  brownlow,
  topMarks,
  topKicks,
  topHandballs,
  topDisposals,
  topTackles,
  allAustralianTeam,
  bestAndFairest,
  risingStarWinner,
  hallOfFame,
  rounds,
  roundLadderByRound,
  roundVotesByRound,
  prev,
  next,
  fixtures,
  breadcrumbs,
}: SeasonYearDesignProps) {
  const hasSeasonAwards = allAustralianTeam.length > 0 || bestAndFairest.length > 0
    || risingStarWinner !== null || hallOfFame.length > 0;

  return (
    <div className="ds-page" data-ds-page="season-year">
      <SdCrumbs items={breadcrumbs} />

      <header className="ds-page-head">
        <div className="ds-page-title">
          <h1>{season.year} {season.league} Season</h1>
          <p className="ds-subline">
            {formatNumber(season.matchCount)} matches · {season.clubCount} clubs
            {season.premierName && (
              <> · Premiers: <Link href={clubPath(season.premierSlug!)}>{season.premierName}</Link></>
            )}
          </p>
        </div>
      </header>

      {season.status === 'in_progress' && (
        <p className="ds-notice">
          <strong>Season in progress.</strong>{' '}
          Every figure on this page is provisional and current only as at{' '}
          {formatDate(season.dataThroughDate)}
          {season.lastLoadedRound && <> (round {season.lastLoadedRound})</>}.
          No premier, wooden spoon or Brownlow Medal has been decided.
        </p>
      )}

      {fixtures && <SeasonFixtureLink year={season.year} fixtures={fixtures} />}

      <nav className="ds-year-nav" aria-label="Adjacent seasons">
        {prev ? (
          <Link className="ds-link-button" href={seasonPath(prev)} rel="prev">← {prev}</Link>
        ) : (
          <span className="ds-link-button" aria-disabled="true">Earliest season</span>
        )}
        {next ? (
          <Link className="ds-link-button" href={seasonPath(next)} rel="next">{next} →</Link>
        ) : (
          <span className="ds-link-button" aria-disabled="true">Latest season</span>
        )}
      </nav>

      <div className="ds-board">
        <section className="ds-section">
          <h2>Matches</h2>
          <div className="ds-rounds">
            {[...rounds.entries()].map(([roundName, roundMatches]) => {
              const roundNumber = roundMatches[0].roundType === 'home_and_away' ? roundMatches[0].roundNumber : null;
              return (
                <RoundBlock
                  key={roundName}
                  roundName={roundName}
                  matches={roundMatches}
                  ladder={roundNumber !== null ? roundLadderByRound.get(roundNumber) : undefined}
                  votes={roundNumber !== null ? roundVotesByRound.get(roundNumber) : undefined}
                />
              );
            })}
          </div>
        </section>

        <SdSection title="Ladder">
          <SeasonLadder ladder={ladder} year={season.year} />
        </SdSection>

        <div className="ds-panel-grid">
          <SeasonGoalkickers rows={goalkickers} />
          <SeasonBrownlow rows={brownlow} year={season.year} />
          <TopBoard title="Top 5 Marks" tableName="top-marks" label="Marks" rows={topMarks} />
          <TopBoard title="Top 5 Kicks" tableName="top-kicks" label="Kicks" rows={topKicks} />
          <TopBoard title="Top 5 Handballs" tableName="top-handballs" label="Handballs" rows={topHandballs} />
          <TopBoard title="Top 5 Disposals" tableName="top-disposals" label="Disposals" rows={topDisposals} />
          <TopBoard title="Top 5 Tackles" tableName="top-tackles" label="Tackles" rows={topTackles} />
        </div>

        {hasSeasonAwards && (
          <SeasonAwards
            allAustralianTeam={allAustralianTeam}
            bestAndFairest={bestAndFairest}
            risingStarWinner={risingStarWinner}
            hallOfFame={hallOfFame}
          />
        )}
      </div>
    </div>
  );
}
