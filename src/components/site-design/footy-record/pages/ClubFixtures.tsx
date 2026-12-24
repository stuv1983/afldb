// components | footy-record "Upcoming fixtures" panel of the club page (AFLDB-ISSUE-411)
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ClubUpcomingFixturesProps } from '@/components/site-design/pages/types-fixtures';
import { ClubFixtureSeasonLinks, clubFixtureColumns } from '@/components/site-design/primitives/fixture-columns';
import { clubPanelCountText } from '@/lib/fixtures/public';

import { FrP5Section, FrP5Table } from './fr-p5-parts';

const COLUMNS = clubFixtureColumns('ds-fr-muted');

/** The club's unplayed scheduled fixtures, soonest first, as a ruled table under the club's figures. */
export function FootyRecordClubFixtures({ panel, clubName }: ClubUpcomingFixturesProps) {
  return (
    <FrP5Section id="fr-upcoming-fixtures" title="Upcoming fixtures" count={clubPanelCountText(panel)}>
      {/* `ds-fx-panel`: the hook for the panel's own CSS (a labelled date may break before its label; footy-record.css, ISSUE-438) */}
      <div className="ds-fx-panel">
        <FrP5Table
          id="club-upcoming-fixtures"
          ariaLabel={`${clubName} upcoming fixtures`}
          columns={COLUMNS}
          rows={panel.fixtures}
          rowKey={(f) => f.key}
        />
      </div>
      <p className="ds-fx-back"><ClubFixtureSeasonLinks seasons={panel.seasons} clubName={clubName} /></p>
    </FrP5Section>
  );
}
