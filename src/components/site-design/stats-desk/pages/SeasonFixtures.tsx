// components | stats-desk SeasonFixtures presentation for the AFLDB-ISSUE-411 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FixtureClubFilter, isFilteredEmpty } from '@/components/fixtures/FixtureClubFilter';
import type { SeasonFixturesDesignProps } from '@/components/site-design/pages/types-fixtures';
import { FixtureRoundNav, fixtureColumns } from '@/components/site-design/primitives/fixture-columns';
import { SdTable } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { SdEmpty, SdHead, SdNotice } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { P5Block } from '@/components/site-design/stats-desk/pages/sd-p5-parts';
import { FIXTURE_NOTE, fixtureCountText } from '@/lib/fixtures/public';

const COLUMNS = fixtureColumns('ds-muted');

/**
 * `/seasons/[year]/fixtures` in Stats Desk (AFLDB-ISSUE-411): Classic's trail, `h1` and counts in the desk head, the
 * standing note, a compact round index, then one hooked table per round on the board. The empty state keeps the `h1`
 * and Classic's block with its way back to the season. Every cell is the shared fixture view.
 */
export function StatsDeskSeasonFixtures({
  season, title, rounds, total, recorded, seasonHref, clubFilter, breadcrumbs,
}: SeasonFixturesDesignProps) {
  return (
    <div className="ds-page" data-ds-page="season-fixtures">
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <SdHead
        title={title}
        subline={(
          <>
            {fixtureCountText(total)} · {rounds.length} {rounds.length === 1 ? 'round' : 'rounds'}
            {recorded ? <> · Fixture as recorded {recorded}</> : null}
          </>
        )}
      />

      <div className="ds-board">
        {clubFilter && <FixtureClubFilter view={clubFilter} className="ds-fx-filter" />}
        {isFilteredEmpty(clubFilter, total) ? (
          <SdEmpty title="No fixtures to show">
            {clubFilter.status}{' '}
            <Link href={clubFilter.action}>Show every club’s {season.year} fixture</Link>
          </SdEmpty>
        ) : total === 0 ? (
          <SdEmpty title="No fixture recorded">
            AFLDB holds no scheduled matches for {season.year}.{' '}
            {seasonHref && <Link href={seasonHref}>Back to the {season.year} season</Link>}
          </SdEmpty>
        ) : (
          <>
            <SdNotice>{FIXTURE_NOTE}</SdNotice>
            <FixtureRoundNav rounds={rounds} className="ds-fx-rounds" />
            {rounds.map((round) => (
              <div key={round.anchor} id={round.anchor} className="ds-fx-anchored">
              <P5Block title={round.label}>
                <SdTable
                  columns={COLUMNS}
                  rows={round.fixtures}
                  rowKey={(f) => f.key}
                  ariaLabel={`${season.year} ${round.label} fixture`}
                  tableName={`fixtures-${round.anchor}`}
                  caption={fixtureCountText(round.fixtures.length)}
                />
              </P5Block>
              </div>
            ))}
          </>
        )}
        {seasonHref && <p className="ds-fx-back"><Link href={seasonHref}>← {season.year} season</Link></p>}
      </div>
    </div>
  );
}
