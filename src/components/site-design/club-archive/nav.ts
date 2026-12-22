// components | Club Archive nav ordering and section trail helpers
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import {
  AFLW_PRIMARY_NAV,
  PRIMARY_NAV,
  designNavLabel,
  inAflw,
  isCurrentSection,
  type NavItem,
} from '@/lib/site-nav-model';

/**
 * Club Archive navigation (AFLDB-ISSUE-388 plan 3.7, SPEC section 4).
 *
 * Hrefs come ONLY from the nav model; this module reorders them into the
 * catalogue's order (Clubs, Seasons, People, Drafts, Records, Grounds, then
 * whatever else the model lists) and relabels them through `designNavLabel`.
 * SPEC's "Eras" has no route and is omitted (P1b plan I-5).
 */

const DESIGN = 'club-archive' as const;

const AFL_ORDER = ['/clubs', '/seasons', '/players', '/draft', '/records', '/venues'];
const AFLW_ORDER = ['/aflw/clubs', '/aflw/seasons', '/aflw/players', '/aflw/venues'];

export type ArchiveNavItem = { href: string; label: string; current: boolean };

/** The archive nav for a pathname: the AFLW list under `/aflw`, otherwise `PRIMARY_NAV`; every model item appears once. */
export function archiveNav(pathname: string): ArchiveNavItem[] {
  const aflw = inAflw(pathname);
  const model = aflw ? AFLW_PRIMARY_NAV : PRIMARY_NAV;
  const order = aflw ? AFLW_ORDER : AFL_ORDER;
  const first = order.flatMap((href) => model.filter((item) => item.href === href));
  const rest = model.filter((item) => !order.includes(item.href));
  return [...first, ...rest].map((item) => ({
    href: item.href,
    label: designNavLabel(DESIGN, item),
    current: isCurrentSection(pathname, item.href),
  }));
}

export type TrailItem = { href: string; label: string; current: boolean };

/**
 * Paths no nav item claims that the archive files under a nav section for the trail (AFLDB-ISSUE-388 P4, R7-388-11):
 * `/brownlow` is reached from the Awards index and has no trail of its own, so it reads "Home > Awards".
 * P5 (R7-388-11, S4a F-S4a-02): `/match-search` is a search tool no nav item claims; it reads "Home > Search".
 */
const FILED_UNDER: Record<string, string> = { '/brownlow': '/awards', '/match-search': '/search' };

function filedPath(pathname: string): string {
  for (const [prefix, section] of Object.entries(FILED_UNDER)) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return section;
  }
  return pathname;
}

/**
 * The section-level trail: "Home > <section label>" for the current pathname,
 * from the nav model only (plan I-6). Nothing on `/` and nothing for a path no
 * nav item claims (not-found, About, ...). Under `/aflw` the trail is
 * "Home > AFLW [> section]". The page's own breadcrumbs, where it has them,
 * stay inside `<main>`.
 *
 * AFLDB-ISSUE-420 (B3-001): `tools` is the audience-filtered tool list the
 * shell already gives the header (`toolNavFor(input.gridAudience)`), never the
 * unfiltered `TOOL_NAV`. With the Grid Solver audience not public, a not-found
 * page under `/grid-solver/` used to read "Home > Grid Solver" here.
 */
export function sectionTrail(pathname: string, tools: readonly NavItem[]): TrailItem[] {
  if (pathname === '/') return [];

  const aflw = inAflw(pathname);
  const candidates: NavItem[] = [
    ...PRIMARY_NAV.map((item) => ({ href: item.href, label: designNavLabel(DESIGN, item) })),
    ...AFLW_PRIMARY_NAV.filter((item) => item.href !== '/').map((item) => ({ href: item.href, label: designNavLabel(DESIGN, item) })),
    ...tools.map(({ href, label }) => ({ href, label })),
  ];

  // The longest matching href wins (`/players/compare` over `/players`).
  const filed = filedPath(pathname);
  let section: NavItem | null = null;
  for (const item of candidates) {
    if (!isCurrentSection(filed, item.href)) continue;
    if (section === null || item.href.length > section.href.length) section = item;
  }

  const trail: NavItem[] = [{ href: '/', label: 'Home' }];
  if (aflw) {
    trail.push({ href: '/aflw', label: 'AFLW' });
    if (section !== null && section.href !== '/aflw') trail.push(section);
  } else if (section !== null) {
    trail.push(section);
  } else {
    return [];
  }

  return trail.map((item) => ({ ...item, current: item.href === pathname }));
}
