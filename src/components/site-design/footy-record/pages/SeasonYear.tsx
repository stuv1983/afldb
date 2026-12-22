// components | Footy Record season year presentation: matches by round, ladder, leaders, awards
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { SeasonYearDesignProps } from '@/components/site-design/pages/types';
import { SeasonFixtureLink } from '@/components/site-design/primitives/fixture-columns';
import { clubPath, formatDate, formatNumber, seasonPath } from '@/lib/format';

import { FrFold, sortedBy } from './fr-p3-parts';
import {
  FrAllAustralian,
  FrGoalkickers,
  FrHallOfFame,
  FrLadder,
  FrRisingStar,
  FrRoundMatches,
  FrRoundVotes,
  FrSeasonBestAndFairest,
  FrSeasonBrownlow,
  FrTopFive,
} from './SeasonTables';

/**
 * `/seasons/[year]` in Footy Record (AFLDB-ISSUE-388 P3). Classic's default section order: Matches first (one
 * block per round, the round's matches open, its ladder and votes shut), then the Ladder, the leading goalkickers,
 * Brownlow leaders and top fives, then the awards. Every Classic `h2` is kept; the `round-<n>` and finals ids stay
 * on the round blocks. Row order is Classic's: the ladder by rank (blank ranks last), goalkickers by goals, the
 * Brownlow leaders by votes, everything else as the page loaded it.
 */
export function FootyRecordSeasonYear({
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
  const topFives = [
    { id: 'top-marks', title: 'Top 5 Marks', stat: 'Marks', rows: topMarks },
    { id: 'top-kicks', title: 'Top 5 Kicks', stat: 'Kicks', rows: topKicks },
    { id: 'top-handballs', title: 'Top 5 Handballs', stat: 'Handballs', rows: topHandballs },
    { id: 'top-disposals', title: 'Top 5 Disposals', stat: 'Disposals', rows: topDisposals },
    { id: 'top-tackles', title: 'Top 5 Tackles', stat: 'Tackles', rows: topTackles },
  ].filter((board) => board.rows.length > 0);
  const hasAwards = allAustralianTeam.length > 0 || bestAndFairest.length > 0
    || risingStarWinner !== null || hallOfFame.length > 0;
  const roundBlocks = [...rounds.entries()].map(([name, matches]) => ({
    name,
    matches,
    anchor: name.toLowerCase().replace(/\s+/g, '-'),
  }));

  return (
    <div className="ds-page ds-fr-season" data-ds-page="season-year">
      <Breadcrumbs items={breadcrumbs} />

      <header className="ds-fr-masthead ds-fr-masthead-compact ds-fr-draft-head">
        <div>
          <p className="ds-fr-kicker">Season</p>
          <h1>{season.year} {season.league} Season</h1>
          <p className="ds-fr-lede">
            {formatNumber(season.matchCount)} matches · {season.clubCount} clubs
            {season.premierName && (
              <> · Premiers: <Link href={clubPath(season.premierSlug!)}>{season.premierName}</Link></>
            )}
          </p>
        </div>
        <nav className="ds-fr-years-nav" aria-label="Adjacent seasons">
          {prev ? (
            <Link href={seasonPath(prev)} rel="prev">← {prev}</Link>
          ) : (
            <span aria-disabled="true">Earliest season</span>
          )}
          {next ? (
            <Link href={seasonPath(next)} rel="next">{next} →</Link>
          ) : (
            <span aria-disabled="true">Latest season</span>
          )}
        </nav>
      </header>

      {fixtures && <SeasonFixtureLink year={season.year} fixtures={fixtures} />}

      {season.status === 'in_progress' && (
        <p className="ds-fr-notice">
          <strong>Season in progress.</strong>{' '}
          Every figure on this page is provisional and current only as at{' '}
          {formatDate(season.dataThroughDate)}
          {season.lastLoadedRound && <> (round {season.lastLoadedRound})</>}.
          No premier, wooden spoon or Brownlow Medal has been decided.
        </p>
      )}

      <nav className="ds-fr-jump" aria-label="On this page">
        <span className="ds-fr-jump-label">On this page</span>
        <ul>
          <li><a href="#fr-matches">Matches</a></li>
          <li><a href="#fr-ladder">Ladder</a></li>
          <li><a href="#fr-leaders">Leaders</a></li>
          {hasAwards && <li><a href="#fr-awards">Awards</a></li>}
        </ul>
      </nav>

      <section className="ds-fr-section" id="fr-matches" aria-labelledby="ds-fr-matches-title">
        <div className="ds-fr-section-head">
          <h2 id="ds-fr-matches-title">Matches</h2>
          <span className="ds-fr-section-count">{formatNumber(roundBlocks.length)} rounds</span>
        </div>
        {roundBlocks.length > 1 && (
          <ul className="ds-fr-round-links" aria-label="Rounds">
            {roundBlocks.map((r) => (
              <li key={r.anchor}><a href={`#${r.anchor}`}>{r.name}</a></li>
            ))}
          </ul>
        )}
        {roundBlocks.map(({ name, matches, anchor }) => {
          const roundNumber = matches[0].roundType === 'home_and_away' ? matches[0].roundNumber : null;
          const ladderAfter = roundNumber !== null ? roundLadderByRound.get(roundNumber) : undefined;
          const votes = roundNumber !== null ? roundVotesByRound.get(roundNumber) : undefined;
          return (
            <div key={name} id={anchor} className="ds-fr-round">
              {ladderAfter && ladderAfter.length > 0 && (
                <FrFold title={`Ladder after ${name}`} defaultOpen={false}>
                  <FrLadder id={`ladder-after-${anchor}`} rows={ladderAfter} ariaLabel={`Ladder after ${name}`} />
                </FrFold>
              )}
              <FrFold title={name} count={`${formatNumber(matches.length)} ${matches.length === 1 ? 'match' : 'matches'}`}>
                <FrRoundMatches id={`matches-${anchor}`} matches={matches} ariaLabel={`${name} matches`} />
              </FrFold>
              {votes && votes.length > 0 && (
                <FrFold title="Brownlow votes" defaultOpen={false}>
                  <FrRoundVotes id={`votes-${anchor}`} votes={votes} />
                </FrFold>
              )}
            </div>
          );
        })}
      </section>

      <section className="ds-fr-section" id="fr-ladder" aria-label="Ladder">
        <FrFold title="Ladder" count={`${formatNumber(ladder.length)} clubs`}>
          <FrLadder
            id="ladder"
            rows={sortedBy(ladder, (r) => r.ladderRank, 'number', 'asc')}
            ariaLabel={`${season.year} ladder`}
          />
        </FrFold>
      </section>

      <section className="ds-fr-section" id="fr-leaders" aria-label="Leaders">
        <div className="ds-fr-panels">
          <FrFold title="Leading goalkickers">
            <FrGoalkickers rows={sortedBy(goalkickers, (p) => p.goals, 'number', 'desc')} />
          </FrFold>

          {brownlow.length === 0 ? (
            <div className="ds-fr-panel">
              <h2>Brownlow Medal</h2>
              <div className="ds-fr-empty">
                <h3>No votes recorded for {season.year}</h3>
                <p>
                  {season.year < 1924
                    ? 'The medal was first awarded in 1924.'
                    : 'The season count for this year is not in AFLDB.'}
                </p>
              </div>
            </div>
          ) : (
            <FrFold title="Brownlow Medal">
              <FrSeasonBrownlow rows={sortedBy(brownlow, (p) => p.votes, 'number', 'desc')} />
            </FrFold>
          )}

          {topFives.map((board) => (
            <FrFold key={board.id} title={board.title} defaultOpen={false}>
              <FrTopFive id={board.id} stat={board.stat} rows={board.rows} />
            </FrFold>
          ))}
        </div>
      </section>

      {hasAwards && (
        <section className="ds-fr-section" id="fr-awards" aria-label="Awards and honours">
          <div className="ds-fr-panels">
            {allAustralianTeam.length > 0 && (
              <FrFold title="All-Australian team" defaultOpen={false}>
                <FrAllAustralian rows={allAustralianTeam} />
              </FrFold>
            )}
            {bestAndFairest.length > 0 && (
              <FrFold title="Club best and fairest" defaultOpen={false}>
                <FrSeasonBestAndFairest rows={bestAndFairest} />
              </FrFold>
            )}
            {risingStarWinner && (
              <FrFold title="Rising Star" defaultOpen={false}>
                <FrRisingStar winner={risingStarWinner} />
              </FrFold>
            )}
            {hallOfFame.length > 0 && (
              <FrFold title="Hall of Fame inductees" defaultOpen={false}>
                <FrHallOfFame rows={hallOfFame} />
              </FrFold>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
