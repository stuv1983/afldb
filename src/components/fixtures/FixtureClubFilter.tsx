// components | Club filter GET form and status line shared by every fixture presentation
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import type { FixtureClubFilterView } from '@/lib/fixtures/club-filter';

/**
 * AFLDB-ISSUE-411 (owner decision A, 23 Dec 2026 evening): pick one club's whole season fixture.
 *
 * A plain GET form (the repository's filter idiom, `TableFilters`): it works without JavaScript, the selection is the
 * shareable URL `/seasons/<year>/fixtures?club=<slug>`, and the browser's own history gives back and forward. The
 * Classic form classes (`filter-grid`, `filter-actions`, `btn`) are styled by every design; `className` is the
 * presentation's own hook. No query, no request read: the page passes the already-derived view.
 */
export function FixtureClubFilter({ view, className }: { view: FixtureClubFilterView; className: string }) {
  return (
    <form method="get" action={view.action} className={className} data-fx-filter="" aria-label="Filter the fixture by club">
      <div className="filter-grid">
        <div>
          <label htmlFor="fx-club-select">Club</label>
          {/* Keyed by the selection: `defaultValue` applies only when the element mounts, so without the key a client
              navigation between views (Back, Forward, "Show all clubs", a panel link) would keep showing the previous
              club in the select while the page shows another. */}
          <select key={view.selectedSlug ?? ''} id="fx-club-select" name={view.param} defaultValue={view.selectedSlug ?? ''}>
            <option value="">All clubs</option>
            {view.options.map((option) => (
              <option key={option.slug} value={option.slug}>{option.name}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="filter-actions" data-fx-filter-actions="">
        <button className="btn" type="submit">Show fixture</button>
        {view.resetHref && <Link className="btn btn-secondary" href={view.resetHref}>Show all clubs</Link>}
      </div>
      {view.status && <p className="fx-club-status" data-fx-filter-status="">{view.status}</p>}
    </form>
  );
}

/** True when a club selection is applied and lists nothing: the presentation shows its filtered empty state. */
export function isFilteredEmpty(view: FixtureClubFilterView | null, total: number): view is FixtureClubFilterView {
  return view !== null && view.resetHref !== null && total === 0;
}
