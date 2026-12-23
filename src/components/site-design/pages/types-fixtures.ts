// components | Shared prop types for the AFLDB-ISSUE-411 fixture presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { Crumb } from '@/components/Breadcrumbs';
import type { PageDesign } from '@/components/site-design/pages/types';
import type { FixtureClubFilterView } from '@/lib/fixtures/club-filter';
import type { ClubUpcomingPanel, FixtureRoundGroup } from '@/lib/fixtures/public';

/**
 * Prop contracts for the fixture presentations (AFLDB-ISSUE-411), on the rules of `types.ts` to `types-p6.ts`: each
 * type is the page's ALREADY-LOADED data and ALREADY-DERIVED values. A presentation runs no query and reads no cookie,
 * header, Draft Mode or request parameter. Every fixture fact (date, time, zone, sides, venue, state, link) is the
 * pure `@/lib/fixtures/public` view, so a design cannot word a fixture differently from Classic. `design` is never
 * `classic`.
 */

type WithDesign = { design: PageDesign };

/**
 * `/seasons/[year]/fixtures` (and its club view, `?club=<slug>`). `rounds` holds every listed fixture exactly once, in
 * competition order: every non-void fixture, or the selected club's.
 */
export type SeasonFixturesDesignProps = WithDesign & {
  season: { year: number; league: string };
  /** Classic's `h1`: "2027 AFL Fixture", or "2027 AFL Fixture: Richmond" for one club. */
  title: string;
  rounds: FixtureRoundGroup[];
  /** The number of fixtures across `rounds`. */
  total: number;
  /**
   * The club filter (owner decision A), already derived; null when the season has no fixture to filter. When a
   * selection lists nothing (`isFilteredEmpty`), the design shows its filtered empty state with `status` and the way
   * back (`action`), never the season's "No fixture recorded".
   */
  clubFilter: FixtureClubFilterView | null;
  /** "1 Nov 2026": the latest stored change to the listed fixtures, or null with none. */
  recorded: string | null;
  /** The season page, or null when the season has fixtures but no `seasons` row yet (no season page exists). */
  seasonHref: string | null;
  breadcrumbs: Crumb[];
};

/** The "Upcoming fixtures" panel of `/clubs/[slug]` (continuing, current identity only); null when it shows nothing. */
export type ClubUpcomingFixturesProps = {
  panel: ClubUpcomingPanel;
  clubName: string;
};
