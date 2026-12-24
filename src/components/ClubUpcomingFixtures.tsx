import {
  FixtureDate, FixtureSideName, FixtureTime, FixtureVenue,
} from '@/components/fixtures/FixtureParts';
import { ClubFixtureSeasonLinks } from '@/components/site-design/primitives/fixture-columns';
import type { ClubUpcomingFixturesProps } from '@/components/site-design/pages/types-fixtures';
import { clubPanelCountText } from '@/lib/fixtures/public';

/**
 * AFLDB-ISSUE-411: the Classic "Upcoming fixtures" panel of `/clubs/[slug]`. The club's scheduled fixtures that have
 * not been played, soonest first, then any whose stored date has passed ("Check date", AFLDB-ISSUE-438), from the stored fixture (never a result, never a statistic). Rendered only for the
 * continuing, current identity and only when there is at least one; the page decides both.
 */
export function ClubUpcomingFixtures({ panel, clubName }: ClubUpcomingFixturesProps) {
  return (
    <section className="section" id="upcoming-fixtures" aria-labelledby="upcoming-fixtures-title">
      <h2 id="upcoming-fixtures-title">Upcoming fixtures</h2>
      <p className="section-note">
        {clubPanelCountText(panel)} · <ClubFixtureSeasonLinks seasons={panel.seasons} clubName={clubName} />
      </p>
      <div className="table-wrap">
        <table data-fixture-table="club-upcoming">
          <caption className="visually-hidden">{clubName} upcoming fixtures</caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Round</th>
              <th scope="col">Opponent</th>
              <th scope="col"><abbr title="Home/Away">H/A</abbr></th>
              <th scope="col">Time</th>
              <th scope="col">Venue</th>
            </tr>
          </thead>
          <tbody>
            {panel.fixtures.map((f) => (
              <tr key={f.key} data-fixture={f.key}>
                <td data-fx-col="date"><FixtureDate view={f} muted="muted" long withTag /></td>
                <td data-fx-col="round">{f.roundLabel}</td>
                <td data-fx-col="opponent"><FixtureSideName side={f.opponent} muted="muted" /></td>
                <td data-fx-col="homeOrAway">{f.homeOrAway}</td>
                <td data-fx-col="time"><FixtureTime view={f} muted="muted" /></td>
                <td data-fx-col="venue"><FixtureVenue view={f} muted="muted" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
