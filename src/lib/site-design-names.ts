// lib | Dependency-free site design names, defaults, readiness and guard
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

/**
 * The whole-site visual design (AFLDB-ISSUE-388). Independent of `SiteTheme`
 * and `SiteLayout`, which apply to Classic and to the admin pages only.
 *
 * The stored value is the SELECTION for the next release; the live design is
 * a build input (`AFLDB_SITE_DESIGN_BUILT`). See issues/open/AFLDB-ISSUE-388.md
 * section 3.1. `src/lib/site-settings.ts` re-exports everything here, and is
 * the import site for application code.
 *
 * THIS MODULE MUST STAY FREE OF IMPORTS. `next.config.ts` loads it through
 * Next's config transpiler, whose require hook rewrites `@/` aliases to a
 * root-relative path that Node then resolves against the importing file, so
 * any aliased import here (or in a module it imports) fails every `next build`,
 * `next dev` and `next typegen`. Local vitest and tsc cannot see that failure;
 * `tests/site-design.test.ts` asserts this file has no import statement.
 */
export type SiteDesign = 'classic' | 'footy-record' | 'stats-desk' | 'club-archive';

export const SITE_DESIGNS: { value: SiteDesign; label: string; help: string }[] = [
  { value: 'classic', label: 'Classic', help: 'The current AFLDB design.' },
  { value: 'footy-record', label: 'Footy Record', help: 'A printed match-programme look: ruled tables, serif headings, club-colour accents.' },
  { value: 'stats-desk', label: 'Stats Desk', help: 'A dense, monospaced-figure analyst view built for scanning tables.' },
  { value: 'club-archive', label: 'Club Archive', help: 'An archival, club-first presentation with heritage typography.' },
];

export const DEFAULT_SITE_DESIGN: SiteDesign = 'classic';

/**
 * Whether a design may be selected for a release. A reviewed code constant:
 * the three new designs stay false until their own P6 flip (plan 3.3).
 */
export const SITE_DESIGN_READINESS: Record<SiteDesign, boolean> = {
  classic: true,
  'footy-record': false,
  'stats-desk': false,
  'club-archive': false,
};

/**
 * STRICT: true only for a known design string. Used by every write and every
 * gate (saveSiteDesign, preview start, preview-claim verification, the build
 * resolver).
 */
export function isSiteDesign(value: unknown): value is SiteDesign {
  return typeof value === 'string' && SITE_DESIGNS.some((option) => option.value === value);
}

/** LENIENT: unknown or absent falls back to Classic. For display reads only. */
export function parseSiteDesign(value: unknown): SiteDesign {
  return isSiteDesign(value) ? value : DEFAULT_SITE_DESIGN;
}
