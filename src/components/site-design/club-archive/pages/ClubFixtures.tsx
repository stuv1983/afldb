// components | club-archive "Upcoming fixtures" panel of the club page (AFLDB-ISSUE-411)
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
// P6Table, not HookedTable: a fixture holds no statistic, so no 'not rec.' key.
import { P6Table } from '@/components/site-design/club-archive/pages/p6-parts';
import type { ClubUpcomingFixturesProps } from '@/components/site-design/pages/types-fixtures';
import { ClubFixtureSeasonLinks, clubFixtureColumns } from '@/components/site-design/primitives/fixture-columns';
import { clubPanelCountText } from '@/lib/fixtures/public';

const COLUMNS = clubFixtureColumns('ds-ca-muted');

/** The club's unplayed scheduled fixtures, soonest first, as one catalogue section. */
export function ClubArchiveClubFixtures({ panel, clubName }: ClubUpcomingFixturesProps) {
  return (
    <CaSection id="ca-upcoming-fixtures" title="Upcoming fixtures" note={clubPanelCountText(panel)}>
      {/* `ds-fx-panel`: the hook for the panel's own CSS (the date keeps one line on a phone; club-archive.css, ISSUE-411 block) */}
      <div className="ds-fx-panel">
        <P6Table
          id="club-upcoming-fixtures"
          ariaLabel={`${clubName} upcoming fixtures`}
          columns={COLUMNS}
          rows={panel.fixtures}
          rowKey={(f) => f.key}
        />
      </div>
      <p className="ds-fx-back"><ClubFixtureSeasonLinks seasons={panel.seasons} clubName={clubName} /></p>
    </CaSection>
  );
}
