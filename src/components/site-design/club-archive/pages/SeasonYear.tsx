// components | Club Archive season year presentation: a season's record filed round by round
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { SeasonFixtureLink } from '@/components/site-design/primitives/fixture-columns';
import { CaPageHead, Disclosure, Notice } from '@/components/site-design/club-archive/pages/p3-parts';
import {
  AllAustralianList,
  HallOfFameList,
  RisingStarWinner,
  RoundLadder,
  RoundMatches,
  RoundVotes,
  SeasonBestAndFairest,
  SeasonBrownlow,
  SeasonGoalkickers,
  SeasonLadder,
  TopBoard,
} from '@/components/site-design/club-archive/pages/season-tables';
import type { SeasonYearDesignProps } from '@/components/site-design/pages/types';
import { clubPath, formatDate, formatNumber, seasonPath } from '@/lib/format';

const TOP_BOARDS = [
  ['marks', 'Marks', 'topMarks'],
  ['kicks', 'Kicks', 'topKicks'],
  ['handballs', 'Handballs', 'topHandballs'],
  ['disposals', 'Disposals', 'topDisposals'],
  ['tackles', 'Tackles', 'topTackles'],
] as const;

/**
 * `/seasons/[year]` in the Club Archive design (AFLDB-ISSUE-388 P3): the Classic trail and `h1`, the count line
 * with the premier, the in-progress notice in Classic's words, the adjacent-season links, then the sections in
 * Classic's default order (R7-388-18): Matches first, then the Ladder, the leading goalkickers, the Brownlow
 * Medal and the Top 5 boards, then the awards. Every Classic `h2` appears under its Classic text.
 *
 * Rounds (V-3, E9): each round is a block carrying Classic's anchor id (`round-5`, `qualifying-final`,
 * `grand-final`; a `#round-5` link scrolls to it and `:target` outlines it). Inside it, "Ladder after Round N",
 * "Round N" and "Brownlow votes" are `details` disclosures, closed by default as in Classic, whose `h2` is
 * set BELOW the section heading scale; the block itself is never hidden, so a linked round is always visible.
 *
 * Statistics are `StatValue` / `FormattedStatValue` cells (`not rec.` key under each table); Brownlow figures
 * print Classic's text. Dropped (declared): the reader's section order and the client sort headers.
 */
export function ClubArchiveSeasonYear({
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
  const tops = { topMarks, topKicks, topHandballs, topDisposals, topTackles };
  const hasSeasonAwards = allAustralianTeam.length > 0 || bestAndFairest.length > 0
    || risingStarWinner !== null || hallOfFame.length > 0;

  return (
    <div className="ds-page" data-ds-page="season-year">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>

      <CaPageHead
        kicker={`Season · ${season.league} · ${season.year}`}
        title={`${season.year} ${season.league} Season`}
      >
        <p className="ds-ca-lede-small">
          {formatNumber(season.matchCount)} matches · {season.clubCount} clubs
          {season.premierName && (
            <> · Premiers: <Link href={clubPath(season.premierSlug!)}>{season.premierName}</Link></>
          )}
        </p>
      </CaPageHead>

      {season.status === 'in_progress' && (
        <Notice>
          <strong>Season in progress.</strong>{' '}
          Every figure on this page is provisional and current only as at{' '}
          {formatDate(season.dataThroughDate)}
          {season.lastLoadedRound && <> (round {season.lastLoadedRound})</>}.
          No premier, wooden spoon or Brownlow Medal has been decided.
        </Notice>
      )}

      {fixtures && <SeasonFixtureLink year={season.year} fixtures={fixtures} />}

      <nav className="ds-ca-year-nav" aria-label="Adjacent seasons">
        {prev ? (
          <Link className="ds-ca-button ds-ca-button-quiet" href={seasonPath(prev)} rel="prev">← {prev}</Link>
        ) : (
          <span className="ds-ca-button ds-ca-button-quiet" aria-disabled="true">Earliest season</span>
        )}
        {next ? (
          <Link className="ds-ca-button ds-ca-button-quiet" href={seasonPath(next)} rel="next">{next} →</Link>
        ) : (
          <span className="ds-ca-button ds-ca-button-quiet" aria-disabled="true">Latest season</span>
        )}
      </nav>

      <CaSection id="ca-matches" title="Matches">
        {[...rounds.entries()].map(([roundName, roundMatches]) => {
          const roundNumber = roundMatches[0].roundType === 'home_and_away' ? roundMatches[0].roundNumber : null;
          const thisRoundLadder = roundNumber !== null ? roundLadderByRound.get(roundNumber) : undefined;
          const thisRoundVotes = roundNumber !== null ? roundVotesByRound.get(roundNumber) : undefined;
          // Classic's anchor id, so a `/seasons/1989#round-5` link from search lands on the block.
          const anchor = roundName.toLowerCase().replace(/\s+/g, '-');
          return (
            <div key={roundName} id={anchor} className="ds-ca-round">
              {thisRoundLadder && thisRoundLadder.length > 0 && (
                <Disclosure title={`Ladder after ${roundName}`}>
                  <RoundLadder anchor={anchor} title={`Ladder after ${roundName}`} rows={thisRoundLadder} />
                </Disclosure>
              )}
              <Disclosure title={roundName} note={`${roundMatches.length} ${roundMatches.length === 1 ? 'match' : 'matches'}`}>
                <RoundMatches anchor={anchor} title={roundName} rows={roundMatches} />
              </Disclosure>
              {thisRoundVotes && thisRoundVotes.length > 0 && (
                <Disclosure title="Brownlow votes">
                  <RoundVotes anchor={anchor} rows={thisRoundVotes} />
                </Disclosure>
              )}
            </div>
          );
        })}
      </CaSection>

      <CaSection id="ca-ladder" title="Ladder">
        <SeasonLadder rows={ladder} />
      </CaSection>

      <div className="ds-ca-panels">
        <CaSection id="ca-goalkickers" title="Leading goalkickers">
          <SeasonGoalkickers rows={goalkickers} />
        </CaSection>

        {brownlow.length === 0 ? (
          <CaSection id="ca-brownlow" title="Brownlow Medal">
            <div className="ds-ca-empty">
              <h3>No votes recorded for {season.year}</h3>
              <p>
                {season.year < 1924
                  ? 'The medal was first awarded in 1924.'
                  : 'The season count for this year is not in AFLDB.'}
              </p>
            </div>
          </CaSection>
        ) : (
          <CaSection id="ca-brownlow" title="Brownlow Medal">
            <SeasonBrownlow rows={brownlow} />
          </CaSection>
        )}

        {TOP_BOARDS.map(([stat, label, prop]) => (
          tops[prop].length > 0 ? (
            <CaSection key={stat} id={`ca-top-${stat}`} title={`Top 5 ${label}`}>
              <TopBoard stat={stat} label={label} rows={tops[prop]} />
            </CaSection>
          ) : null
        ))}
      </div>

      {hasSeasonAwards && (
        <div className="ds-ca-panels">
          {allAustralianTeam.length > 0 && (
            <CaSection id="ca-all-australian" title="All-Australian team">
              <AllAustralianList rows={allAustralianTeam} />
            </CaSection>
          )}
          {bestAndFairest.length > 0 && (
            <CaSection id="ca-best-and-fairest" title="Club best and fairest">
              <SeasonBestAndFairest rows={bestAndFairest} />
            </CaSection>
          )}
          {risingStarWinner && (
            <CaSection id="ca-rising-star" title="Rising Star">
              <RisingStarWinner winner={risingStarWinner} />
            </CaSection>
          )}
          {hallOfFame.length > 0 && (
            <CaSection id="ca-hall-of-fame" title="Hall of Fame inductees">
              <HallOfFameList rows={hallOfFame} />
            </CaSection>
          )}
        </div>
      )}
    </div>
  );
}
