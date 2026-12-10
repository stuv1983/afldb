// components | shell contract types for the public site designs
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import type { ReactNode } from 'react';

import type { GridNavAudience } from '@/lib/site-nav-model';
import type { SiteDesign } from '@/lib/site-settings';
import type { SiteFooter } from '@/lib/site-content';

/**
 * The shell contract (AFLDB-ISSUE-388 plan 3.7, P1b execution plan section 2).
 *
 * A design shell is a SERVER module that turns `ShellInput` into the two
 * halves of the public frame: `before` (everything ahead of `<main id="main">`:
 * skip link first, then `input.banner`, then the header and navigation) and
 * `after` (everything behind it: footer, bottom bars). `SiteFrame` places
 * `children` once between them, inside `<div class="site-design ds-root ...">`.
 *
 * Shells must not import `src/lib/site-design-fonts.ts` (LQ5-1): the wrapper's
 * font classes are applied by the frame, from a prop the root layout computes.
 */
export type DesignId = Exclude<SiteDesign, 'classic'>;

export type ShellInput = {
  design: DesignId;
  /** The colophon from `getSiteFooter()`; same content rules as the Classic footer. */
  footer: SiteFooter;
  /** Whether Grid Solver may be listed in `TOOL_NAV` (`toolNavFor`); never reads a session. */
  gridAudience: GridNavAudience;
  /** The Draft Mode preview banner, or null. Rendered once, right after the skip link. */
  banner: ReactNode;
};

export type ShellParts = {
  before: ReactNode;
  after: ReactNode;
};
