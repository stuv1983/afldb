/**
 * The canonical public navigation model — one list of primary
 * destinations, consumed by both presentations of the site nav
 * (`SiteNav.tsx`: the wide-screen masthead and the phone bar + "More"
 * sheet) and by the home "Browse the record" grid (`app/page.tsx`).
 *
 * A plain module, deliberately not `'use client'`: a Server Component
 * that imports from a client module gets a reference proxy rather than
 * the real exported value, so the home grid's `BROWSE_SECTIONS.map` would
 * fail at build time. Keeping the data here lets the server page and the
 * client nav share exactly the same source.
 *
 * The rule this enforces: a destination cannot be reachable from the
 * desktop nav and not the phone nav. Both map `PRIMARY_NAV`; the phone
 * "More" sheet renders the whole list, and `tests/e2e/responsive-nav`
 * asserts parity against what the masthead actually renders.
 */

import type { SiteDesign } from '@/lib/site-design-names';

export type NavItem = { href: string; label: string };

export const PRIMARY_NAV: NavItem[] = [
  { href: '/players', label: 'Players' },
  { href: '/clubs', label: 'Clubs' },
  { href: '/seasons', label: 'Seasons' },
  { href: '/venues', label: 'Venues' },
  { href: '/records', label: 'Records' },
  { href: '/coaches', label: 'Coaches' },
  { href: '/awards', label: 'Awards' },
  { href: '/draft', label: 'Draft' },
  // No separate "Player Search": Players IS the search — the index carries
  // the whole career filter set that Advanced Player Search used to.
  //
  // Brownlow and Match Search are deliberately NOT top-level items
  // (AFLDB-ISSUE-172): Brownlow is discoverable from Awards, and Match
  // Search overlaps the Players filter set. Both routes stay live and
  // both keep their home "Browse the record" tile — see
  // `BROWSE_ONLY_LABELS` below, which is what keeps that tile from
  // disappearing along with the nav entry.
  { href: '/aflw', label: 'AFLW' },
];

/**
 * Under /aflw the nav swaps wholesale: AFLW has no Records/Brownlow/
 * Awards/Draft equivalents, so showing the AFL versions would dead-end
 * the reader. "AFL" plays the role AFLW plays in the AFL nav.
 */
export const AFLW_PRIMARY_NAV: NavItem[] = [
  { href: '/aflw/players', label: 'Players' },
  { href: '/aflw/clubs', label: 'Clubs' },
  { href: '/aflw/seasons', label: 'Seasons' },
  { href: '/aflw/venues', label: 'Venues' },
  { href: '/aflw/match-search', label: 'Match Search' },
  { href: '/', label: 'AFL' },
];

/**
 * The four sections that get a one-tap slot in the phone bar; the rest of
 * `PRIMARY_NAV` is one tap further, behind "More". Home is the bar's own
 * first slot, not a `PRIMARY_NAV` entry.
 */
export const QUICK_TABS: NavItem[] = [
  { href: '/', label: 'Home' },
  { href: '/players', label: 'Players' },
  { href: '/clubs', label: 'Clubs' },
  { href: '/seasons', label: 'Seasons' },
];

export const AFLW_QUICK_TABS: NavItem[] = [
  { href: '/aflw', label: 'Home' },
  { href: '/aflw/players', label: 'Players' },
  { href: '/aflw/clubs', label: 'Clubs' },
  { href: '/aflw/seasons', label: 'Seasons' },
];

/**
 * Blurbs for the home "Browse the record" grid, and this map's own keys
 * are what decide grid membership and order (see `BROWSE_SECTIONS`) — not
 * `PRIMARY_NAV` membership. A route with no blurb here is simply left off
 * the grid; a route absent from `PRIMARY_NAV` can still appear (its label
 * comes from `BROWSE_ONLY_LABELS`). AFLW is a mode switch, not a "record"
 * section, so it has none.
 */
const BROWSE_META: Record<string, string> = {
  '/players': 'Every player since 1897, filtered by career statistics',
  '/clubs': 'Current and historical clubs',
  '/seasons': 'Ladders, results and finals',
  '/venues': 'Every ground since 1897, and the matches played there',
  '/records': 'Career, season and single-game',
  '/coaches': 'Every coach, and their match record',
  '/brownlow': 'Vote counts by season',
  '/awards': 'All-Australian, Rising Star, Hall of Fame',
  '/draft': 'Every selection, by year and club',
  '/match-search': 'Find games by scoreline and margin',
};

/**
 * Labels for a browse tile whose route is no longer a `PRIMARY_NAV` entry
 * (AFLDB-ISSUE-172). Deliberately the minimum needed — not a second copy
 * of the nav model — so `BROWSE_SECTIONS` below stays sourced from
 * `BROWSE_META` (membership and order) with `PRIMARY_NAV` only consulted
 * first, this map second, for the label.
 */
const BROWSE_ONLY_LABELS: Record<string, string> = {
  '/brownlow': 'Brownlow',
  '/match-search': 'Match Search',
};

export const BROWSE_SECTIONS: (NavItem & { meta: string })[] = Object.entries(BROWSE_META)
  .map(([href, meta]) => {
    const label = PRIMARY_NAV.find((item) => item.href === href)?.label ?? BROWSE_ONLY_LABELS[href];
    return label ? { href, label, meta } : null;
  })
  .filter((item): item is NavItem & { meta: string } => item !== null);

export function inAflw(pathname: string): boolean {
  return pathname === '/aflw' || pathname.startsWith('/aflw/');
}

/**
 * True for the staff surfaces (`/admin`, `/beta` and anything beneath them),
 * which keep today's UI whatever site design is live (AFLDB-ISSUE-388, 3.4).
 * The match is on a path-segment boundary: `/administrator` and `/betas` are
 * public paths.
 */
export function isStaffPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/')
    || pathname === '/beta' || pathname.startsWith('/beta/');
}

/** True for the section's own page and anything beneath it. */
export function isCurrentSection(pathname: string, href: string): boolean {
  // '/' and '/aflw' are each a section root as well as that section's own
  // "Home" tab; matching by prefix would keep Home lit on every page below.
  if (href === '/' || href === '/aflw') return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

// ---- AFLDB-ISSUE-388 (P1b): tools, design labels and the compare tray ----

/**
 * What a non-Classic shell may know about the Grid Solver's audience: the
 * entry is shown only for `'public'`; every other stored audience, and any
 * failure to read it, is `'omit'` (staff use `/admin/grid-solver`).
 */
export type GridNavAudience = 'public' | 'omit';

/** A tool destination shown beside the primary nav; `audienceGated` items follow the Grid Solver audience. */
export type ToolNavItem = NavItem & { audienceGated?: true };

export const TOOL_NAV: ToolNavItem[] = [
  { href: '/search', label: 'Search' },
  { href: '/players/compare', label: 'Compare' },
  { href: '/grid-solver', label: 'Grid Solver', audienceGated: true },
];

/** `TOOL_NAV` as a shell should render it: the Grid Solver only when its audience is public. */
export function toolNavFor(audience: GridNavAudience): NavItem[] {
  return TOOL_NAV
    .filter((item) => !item.audienceGated || audience === 'public')
    .map(({ href, label }) => ({ href, label }));
}

/**
 * Design-specific nav labels, keyed by href. Hrefs still come only from the
 * lists above; this map changes wording, never destinations. Classic never
 * relabels, so it is not a key.
 */
export const DESIGN_NAV_LABELS: Record<Exclude<SiteDesign, 'classic'>, Partial<Record<string, string>>> = {
  'footy-record': {},
  'stats-desk': { '/': 'VFL/AFL' },
  'club-archive': { '/players': 'People', '/venues': 'Grounds', '/draft': 'Drafts' },
};

/** The label a design shows for a nav item; falls back to the item's own label (always, for Classic). */
export function designNavLabel(design: SiteDesign, item: NavItem): string {
  if (design === 'classic') return item.label;
  return DESIGN_NAV_LABELS[design][item.href] ?? item.label;
}

/** `localStorage` key holding the compare tray's player ids (a JSON array, at most two). */
export const COMPARE_TRAY_STORAGE_KEY = 'afldb-compare';

const MAX_INT4 = 2_147_483_647;
const CANONICAL_ID = /^[1-9][0-9]{0,9}$/;

/** A canonical positive int4 player id, or null. Accepts a number or its canonical decimal string. */
function canonicalTrayId(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value >= 1 && value <= MAX_INT4 ? value : null;
  }
  if (typeof value === 'string' && CANONICAL_ID.test(value)) {
    const id = Number(value);
    return id <= MAX_INT4 ? id : null;
  }
  return null;
}

/** Valid ids in first-seen order, de-duplicated, at most two (the compare page takes `a` and `b`). */
function trayIds(values: readonly unknown[]): number[] {
  const ids: number[] = [];
  for (const value of values) {
    const id = canonicalTrayId(value);
    if (id !== null && !ids.includes(id)) ids.push(id);
    if (ids.length === 2) break;
  }
  return ids;
}

/**
 * `/players/compare?a=<id>&b=<id>` for two valid ids, `?a=<id>` for one (the
 * compare page pre-fills the first picker from a lone `a`), null for none.
 * Ids are player ids, never names (AFLDB-ISSUE-388 D-388-4).
 */
export function compareTrayHref(ids: readonly unknown[]): string | null {
  const valid = trayIds(ids);
  if (valid.length === 0) return null;
  return valid.length === 1
    ? `/players/compare?a=${valid[0]}`
    : `/players/compare?a=${valid[0]}&b=${valid[1]}`;
}

/** The stored tray value as canonical ids; anything that is not a JSON array of them is []. */
export function parseCompareTray(raw: string | null): number[] {
  if (raw === null) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? trayIds(parsed) : [];
  } catch {
    return [];
  }
}
