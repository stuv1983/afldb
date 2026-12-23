// lib | Public route coverage manifest for non-Classic site designs
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { SiteDesign } from '@/lib/site-design-names';

/**
 * AFLDB-ISSUE-388 plan 3.3: the public routes and, for each, the non-Classic
 * designs that have their own presentation of it. A route absent from a design
 * renders its Classic presentation inside the design frame.
 *
 * Keys are the route patterns of every public `src/app/**\/page.tsx` (the admin
 * and beta trees are staff surfaces and keep today's UI, plan 3.4). A new public
 * page must be added here: `tests/site-design.test.ts` compares these keys with
 * the filesystem. Values are non-Classic designs only; Classic always covers
 * every route.
 *
 * A design may be marked ready in `SITE_DESIGN_READINESS` only when
 * `uncoveredRoutes(design)` is empty (plan 3.3 (1)). In P1b every value is
 * empty: no design presents any page body yet. P2 (AFLDB-ISSUE-388) covers `/`, the player profile and match log,
 * `/draft` and `/draft/[year]` in all three designs; P3 covers `/seasons`, `/seasons/[year]`, `/clubs`,
 * `/clubs/[slug]`, `/clubs/compare`, `/venues`, `/venues/[slug]`, `/coaches`, `/coaches/[slug]` and `/coaches/compare`
 * in all three designs (the two compare pages as the shared view in a design wrapper, P3 review 3.5); readiness was
 * unchanged at P3. P5 (AFLDB-ISSUE-388, P5-I-2, R11-388-14): `/advanced-search` is listed for all three
 * designs as a redirect-only route (it only `permanentRedirect`s to `/players`, has no body and no page branch); the
 * eight rendered P5 routes join the manifest as each design lands. P6 (AFLDB-ISSUE-388): `/aflw` and its nine children,
 * `/about` and `/privacy` in all three designs (not-found and error are CSS-only boundaries, not routes here). Since
 * ISSUE-388 P6 (`c0696402`) all three designs are ready in `SITE_DESIGN_READINESS`; Classic is the only live design,
 * and activation is tracked by AFLDB-ISSUE-405. AFLDB-ISSUE-411 adds `/seasons/[year]/fixtures` with all three designs
 * in the same change, so no ready design gains an uncovered route; its club view (`by-club`, the internal target of the
 * `?club=` rewrite, owner decision A) renders the same shared module and lands with all three designs too.
 */
export const SITE_DESIGN_COVERAGE: Readonly<Record<string, readonly SiteDesign[]>> = {
  '/': ['footy-record', 'stats-desk', 'club-archive'],
  '/about': ['footy-record', 'stats-desk', 'club-archive'],
  '/advanced-search': ['footy-record', 'stats-desk', 'club-archive'],
  '/aflw': ['footy-record', 'stats-desk', 'club-archive'],
  '/aflw/clubs': ['footy-record', 'stats-desk', 'club-archive'],
  '/aflw/clubs/[code]': ['footy-record', 'stats-desk', 'club-archive'],
  '/aflw/match-search': ['footy-record', 'stats-desk', 'club-archive'],
  '/aflw/matches/[key]': ['footy-record', 'stats-desk', 'club-archive'],
  '/aflw/players': ['footy-record', 'stats-desk', 'club-archive'],
  '/aflw/players/[slug]': ['footy-record', 'stats-desk', 'club-archive'],
  '/aflw/seasons': ['footy-record', 'stats-desk', 'club-archive'],
  '/aflw/seasons/[key]': ['footy-record', 'stats-desk', 'club-archive'],
  '/aflw/venues': ['footy-record', 'stats-desk', 'club-archive'],
  '/awards': ['footy-record', 'stats-desk', 'club-archive'],
  '/awards/[slug]': ['footy-record', 'stats-desk', 'club-archive'],
  '/awards/[slug]/[season]': ['footy-record', 'stats-desk', 'club-archive'],
  '/brownlow': ['footy-record', 'stats-desk', 'club-archive'],
  '/brownlow/[year]': ['footy-record', 'stats-desk', 'club-archive'],
  '/clubs': ['footy-record', 'stats-desk', 'club-archive'],
  '/clubs/[slug]': ['footy-record', 'stats-desk', 'club-archive'],
  '/clubs/compare': ['footy-record', 'stats-desk', 'club-archive'],
  '/coaches': ['footy-record', 'stats-desk', 'club-archive'],
  '/coaches/[slug]': ['footy-record', 'stats-desk', 'club-archive'],
  '/coaches/compare': ['footy-record', 'stats-desk', 'club-archive'],
  '/draft': ['footy-record', 'stats-desk', 'club-archive'],
  '/draft/[year]': ['footy-record', 'stats-desk', 'club-archive'],
  '/grid-solver': ['footy-record', 'stats-desk', 'club-archive'],
  '/hall-of-fame': ['footy-record', 'stats-desk', 'club-archive'],
  '/honour-teams/[slug]': ['footy-record', 'stats-desk', 'club-archive'],
  '/match-search': ['footy-record', 'stats-desk', 'club-archive'],
  '/matches/[id]': ['footy-record', 'stats-desk', 'club-archive'],
  '/players': ['footy-record', 'stats-desk', 'club-archive'],
  '/players/[slug]': ['footy-record', 'stats-desk', 'club-archive'],
  '/players/[slug]/matches': ['footy-record', 'stats-desk', 'club-archive'],
  '/players/compare': ['footy-record', 'stats-desk', 'club-archive'],
  '/privacy': ['footy-record', 'stats-desk', 'club-archive'],
  '/records': ['footy-record', 'stats-desk', 'club-archive'],
  '/records/[category]': ['footy-record', 'stats-desk', 'club-archive'],
  '/records/after-the-siren': ['footy-record', 'stats-desk', 'club-archive'],
  '/records/coaches': ['footy-record', 'stats-desk', 'club-archive'],
  '/records/family': ['footy-record', 'stats-desk', 'club-archive'],
  '/records/father-son': ['footy-record', 'stats-desk', 'club-archive'],
  '/records/first-kick-goal': ['footy-record', 'stats-desk', 'club-archive'],
  '/search': ['footy-record', 'stats-desk', 'club-archive'],
  '/search/qualifying-matches': ['footy-record', 'stats-desk', 'club-archive'],
  '/seasons': ['footy-record', 'stats-desk', 'club-archive'],
  '/seasons/[year]': ['footy-record', 'stats-desk', 'club-archive'],
  '/seasons/[year]/fixtures': ['footy-record', 'stats-desk', 'club-archive'],
  '/seasons/[year]/fixtures/by-club': ['footy-record', 'stats-desk', 'club-archive'],
  '/venues': ['footy-record', 'stats-desk', 'club-archive'],
  '/venues/[slug]': ['footy-record', 'stats-desk', 'club-archive'],
  '/venues/[slug]/matches': ['footy-record', 'stats-desk', 'club-archive'],
};

/** Routes in `manifest` that `design` has no presentation for (sorted). Classic covers every route. */
export function uncoveredRoutes(
  design: SiteDesign,
  manifest: Readonly<Record<string, readonly SiteDesign[]>> = SITE_DESIGN_COVERAGE,
): string[] {
  if (design === 'classic') return [];
  return Object.keys(manifest)
    .filter((route) => !manifest[route].includes(design))
    .sort();
}
