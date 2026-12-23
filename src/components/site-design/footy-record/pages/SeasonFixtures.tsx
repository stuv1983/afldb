// components | footy-record SeasonFixtures presentation for the AFLDB-ISSUE-411 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FixtureClubFilter, isFilteredEmpty } from '@/components/fixtures/FixtureClubFilter';
import type { SeasonFixturesDesignProps } from '@/components/site-design/pages/types-fixtures';
import { FixtureRoundNav, fixtureColumns } from '@/components/site-design/primitives/fixture-columns';
import { FIXTURE_NOTE, fixtureCountText } from '@/lib/fixtures/public';

import { FrEmpty, FrP4Masthead } from './fr-p4-parts';
import { FrP5Section, FrP5Table } from './fr-p5-parts';

const COLUMNS = fixtureColumns('ds-fr-muted');

/**
 * `/seasons/[year]/fixtures` in Footy Record (AFLDB-ISSUE-411): the season's schedule as the printed record's fixture
 * pages set it, a masthead, the standing note, a round index, then one ruled table per round. Classic's trail, `h1`,
 * counts and empty state; every cell is the shared fixture view (`@/lib/fixtures/public`).
 */
export function FootyRecordSeasonFixtures({
  season, title, rounds, total, recorded, seasonHref, clubFilter, breadcrumbs,
}: SeasonFixturesDesignProps) {
  return (
    <div className="ds-page ds-fr-p5-page" data-ds-page="season-fixtures">
      <Breadcrumbs items={breadcrumbs} />

      <FrP4Masthead kicker="The season’s schedule" title={title}>
        <p className="ds-fr-lede">
          {fixtureCountText(total)} · {rounds.length} {rounds.length === 1 ? 'round' : 'rounds'}
          {recorded ? <> · Fixture as recorded {recorded}</> : null}
        </p>
      </FrP4Masthead>

      {clubFilter && <FixtureClubFilter view={clubFilter} className="ds-fx-filter" />}
      {isFilteredEmpty(clubFilter, total) ? (
        <FrEmpty title="No fixtures to show">
          {clubFilter.status}{' '}
          <Link href={clubFilter.action}>Show every club’s {season.year} fixture</Link>
        </FrEmpty>
      ) : total === 0 ? (
        <FrEmpty title="No fixture recorded">
          AFLDB holds no scheduled matches for {season.year}.{' '}
          {seasonHref && <Link href={seasonHref}>Back to the {season.year} season</Link>}
        </FrEmpty>
      ) : (
        <>
          <p className="ds-fr-p5-prompt">{FIXTURE_NOTE}</p>
          <FixtureRoundNav rounds={rounds} className="ds-fx-rounds" />
          {rounds.map((round) => (
            <div key={round.anchor} id={round.anchor} className="ds-fx-anchored">
            <FrP5Section title={round.label} count={fixtureCountText(round.fixtures.length)}>
              <FrP5Table
                id={`fixtures-${round.anchor}`}
                ariaLabel={`${season.year} ${round.label} fixture`}
                columns={COLUMNS}
                rows={round.fixtures}
                rowKey={(f) => f.key}
              />
            </FrP5Section>
            </div>
          ))}
        </>
      )}

      {seasonHref && <p className="ds-fx-back"><Link href={seasonHref}>← {season.year} season</Link></p>}
    </div>
  );
}
