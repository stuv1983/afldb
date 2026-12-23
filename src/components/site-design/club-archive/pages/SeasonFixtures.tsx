// components | club-archive SeasonFixtures presentation: a season's recorded schedule by round
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FixtureClubFilter, isFilteredEmpty } from '@/components/fixtures/FixtureClubFilter';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, EmptyState, Notice } from '@/components/site-design/club-archive/pages/p3-parts';
// P6Table, not HookedTable: a fixture holds no statistic, so the 'not rec.' key HookedTable always prints is omitted.
import { P6Table } from '@/components/site-design/club-archive/pages/p6-parts';
import type { SeasonFixturesDesignProps } from '@/components/site-design/pages/types-fixtures';
import { FixtureRoundNav, fixtureColumns } from '@/components/site-design/primitives/fixture-columns';
import { FIXTURE_NOTE, fixtureCountText } from '@/lib/fixtures/public';

const COLUMNS = fixtureColumns('ds-ca-muted');

/**
 * `/seasons/[year]/fixtures` in Club Archive (AFLDB-ISSUE-411). Classic renders `Breadcrumbs` here, so the root carries
 * no `data-ds-shell-trail`. The catalogue head (Classic's `h1` and counts), the standing note in the archive's voice,
 * a round index, then one catalogue section per round. Every cell is the shared fixture view.
 */
export function ClubArchiveSeasonFixtures({
  season, title, rounds, total, recorded, seasonHref, clubFilter, breadcrumbs,
}: SeasonFixturesDesignProps) {
  return (
    <div className="ds-page" data-ds-page="season-fixtures">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>

      <CaPageHead
        kicker={`Season ${season.year} · Fixture`}
        title={title}
        lede={(
          <>
            {fixtureCountText(total)} · {rounds.length} {rounds.length === 1 ? 'round' : 'rounds'}
            {recorded ? <> · Fixture as recorded {recorded}</> : null}
          </>
        )}
      />

      {clubFilter && <FixtureClubFilter view={clubFilter} className="ds-fx-filter" />}
      {isFilteredEmpty(clubFilter, total) ? (
        <EmptyState title="No fixtures to show">
          {clubFilter.status}{' '}
          <Link href={clubFilter.action}>Show every club’s {season.year} fixture</Link>
        </EmptyState>
      ) : total === 0 ? (
        <EmptyState title="No fixture recorded">
          AFLDB holds no scheduled matches for {season.year}.{' '}
          {seasonHref && <Link href={seasonHref}>Back to the {season.year} season</Link>}
        </EmptyState>
      ) : (
        <>
          <Notice>{FIXTURE_NOTE}</Notice>
          <FixtureRoundNav rounds={rounds} className="ds-fx-rounds" />
          {rounds.map((round) => (
            <div key={round.anchor} id={round.anchor} className="ds-fx-anchored">
            <CaSection id={`ca-${round.anchor}`} title={round.label} note={fixtureCountText(round.fixtures.length)}>
              <P6Table
                id={`fixtures-${round.anchor}`}
                ariaLabel={`${season.year} ${round.label} fixture`}
                columns={COLUMNS}
                rows={round.fixtures}
                rowKey={(f) => f.key}
              />
            </CaSection>
            </div>
          ))}
        </>
      )}

      {seasonHref && <p className="ds-fx-back"><Link href={seasonHref}>← {season.year} season</Link></p>}
    </div>
  );
}
