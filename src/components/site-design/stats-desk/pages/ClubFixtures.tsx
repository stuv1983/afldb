// components | stats-desk "Upcoming fixtures" panel of the club page (AFLDB-ISSUE-411)
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ClubUpcomingFixturesProps } from '@/components/site-design/pages/types-fixtures';
import { ClubFixtureSeasonLinks, clubFixtureColumns } from '@/components/site-design/primitives/fixture-columns';
import { SdTable } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { P5Block } from '@/components/site-design/stats-desk/pages/sd-p5-parts';
import { clubPanelCountText } from '@/lib/fixtures/public';

const COLUMNS = clubFixtureColumns('ds-muted');

/** The club's unplayed scheduled fixtures, soonest first, as one hooked table on the board. */
export function StatsDeskClubFixtures({ panel, clubName }: ClubUpcomingFixturesProps) {
  return (
    <P5Block anchor="upcoming-fixtures" title="Upcoming fixtures">
      {/* `ds-fx-panel`: the hook for the panel's own CSS (the date keeps one line on a phone; stats-desk.css, ISSUE-411 block) */}
      <div className="ds-fx-panel">
        <SdTable
          columns={COLUMNS}
          rows={panel.fixtures}
          rowKey={(f) => f.key}
          ariaLabel={`${clubName} upcoming fixtures`}
          tableName="club-upcoming-fixtures"
          caption={clubPanelCountText(panel)}
        />
      </div>
      <p className="ds-fx-back"><ClubFixtureSeasonLinks seasons={panel.seasons} clubName={clubName} /></p>
    </P5Block>
  );
}
