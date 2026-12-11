// components | club-archive PlayersCompare presentation: two careers side by side, three states
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, Disclosure, Notice } from '@/components/site-design/club-archive/pages/p3-parts';
import {
  CareerTable,
  CompareForm,
  GapsDisclosure,
  HonoursPanels,
  MatchByMatchTable,
  PlayersStrip,
  SharedStrip,
  StatisticsTable,
  SwitchNav,
} from '@/components/site-design/club-archive/pages/p5-compare-parts';
import { Line } from '@/components/site-design/club-archive/pages/p5-parts';
import type { PlayersCompareComparisonProps, PlayersCompareDesignProps } from '@/components/site-design/pages/types-p5';
import { formatNumber } from '@/lib/format';

function Head() {
  return (
    <CaPageHead
      kicker="Register · Two careers side by side"
      title="Compare players"
      lede={(
        <>
          Pick two players from any club or era to compare their careers and see every match
          they shared, as teammates or opponents.
        </>
      )}
    />
  );
}

function Comparison(props: PlayersCompareComparisonProps) {
  const {
    aPlayer, bPlayer, careerRows, statRows, basisLinks, relLinks, gaps, honoursA, honoursB, overlap, totalShared, headToHead,
  } = props;
  return (
    <>
      <PlayersStrip a={aPlayer} b={bPlayer} />

      <CaSection id="career" title="Career">
        <CareerTable rows={careerRows} aName={aPlayer.displayName} bName={bPlayer.displayName} />
      </CaSection>

      {statRows.length > 0 && (
        <CaSection id="statistics" title="Statistics">
          <SwitchNav id="basis-nav" label="Comparison basis" prompt="Compare by" links={basisLinks} />
          <StatisticsTable rows={statRows} aName={aPlayer.displayName} bName={bPlayer.displayName} />
        </CaSection>
      )}

      {gaps.length > 0 && <GapsDisclosure gaps={gaps} a={aPlayer} b={bPlayer} />}

      <CaSection id="honours" title="Honours">
        <HonoursPanels a={aPlayer} b={bPlayer} honoursA={honoursA} honoursB={honoursB} />
      </CaSection>

      <CaSection id="shared-matches" title="Shared matches">
        {totalShared === 0 ? (
          <Line>These two never played in the same match.</Line>
        ) : (
          <>
            <SharedStrip overlap={overlap} />
            <SwitchNav id="rel-nav" label="Relationship" prompt="Show" links={relLinks} />
            <Disclosure
              open
              title="Match by match"
              note={headToHead.length >= 500 ? 'showing the most recent 500' : `${formatNumber(headToHead.length)} matches`}
            >
              <MatchByMatchTable rows={headToHead} aName={aPlayer.displayName} bName={bPlayer.displayName} />
            </Disclosure>
          </>
        )}
      </CaSection>
    </>
  );
}

/**
 * `/players/compare` in Club Archive (AFLDB-ISSUE-388 P5): one root for the three states of the dispatcher's `state`.
 * Classic renders no `Breadcrumbs`, so the root carries `data-ds-shell-trail`. Every state keeps Classic's `h1` and
 * its two `PlayerPicker`s (fields `a`, `b`, hidden `rel`, `basis`). `pick`: the prompt line. `same`: Classic's notice.
 * `comparison`: the players strip, Career, Statistics (only when a statistic is comparable; the basis switch is Classic's
 * three links), the not-comparable disclosure, Honours and Shared matches (the never-played line, or the counts strip,
 * the relationship switch and the match-by-match table). The career "Brownlow votes" row is Classic's `formatNumber`
 * text, a Brownlow cell; every other figure is a statistic ("not rec." only for a null or an average with no games).
 * Classic's `leader` text is printed as it was chosen. Declared difference: Classic's sort-nav strips are switch links.
 */
export function ClubArchivePlayersCompare(props: PlayersCompareDesignProps) {
  return (
    <div className="ds-page" data-ds-page="players-compare" data-ds-shell-trail="">
      <Head />
      <CompareForm
        aPlayer={props.aPlayer}
        bPlayer={props.bPlayer}
        rel={props.rel}
        basis={props.basis}
      />
      {props.state === 'pick' && <Line>Pick a player on each side to compare them.</Line>}
      {props.state === 'same' && <Notice>Pick two different players.</Notice>}
      {props.state === 'comparison' && <Comparison {...props} />}
    </div>
  );
}
