// components | ISSUE-388 client frame choosing staff Classic chrome or public design wrapper
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import { PinnedFocusReveal } from '@/components/site-design/primitives/PinnedFocusReveal';
import type { SiteDesign } from '@/lib/site-settings';
import { isStaffPath } from '@/lib/site-nav-model';

type Props = {
  /** The effective design; never 'classic' (the root layout renders Classic itself). */
  design: Exclude<SiteDesign, 'classic'>;
  /** Everything ahead of the page content in Classic: skip link, preview banner, header. */
  before: ReactNode;
  /** Classic's `sidebar` preset puts PrimaryNav beside `<main>` rather than in the header. */
  sidebarLayout: boolean;
  /** PrimaryNav for the sidebar preset (unused otherwise). */
  sidebarNav: ReactNode;
  /** Footer and TabBar, after `<main>`. */
  after: ReactNode;
  /** The design's `next/font` variable classes (from the root layout; shells never import the fonts). */
  fontClass: string;
  /** The design shell's server-rendered halves: skip link, banner, header / footer, bottom bars. */
  shell: { before: ReactNode; after: ReactNode };
  children: ReactNode;
};

/**
 * The public-only design frame (AFLDB-ISSUE-388 plan 3.4, D-388-6).
 *
 * Rendered by the root layout ONLY when the effective design is not Classic
 * (a non-Classic live build, or a super admin's preview). Staff paths --
 * `/admin`, `/admin/**`, `/beta`, `/beta/**` -- get today's Classic chrome,
 * element for element (`before`, `sidebarNav`, `after`); every other path gets
 * the design wrapper, whose rules are scoped to it so they can never reach a
 * staff document: `<div class="site-design ds-root ds-<design> <fonts>"
 * data-site-design="…">` holding the design shell around `<main id="main">`.
 * `children` is placed exactly once in either branch. Overlays render inside
 * the wrapper; nothing portals to `<body>`.
 *
 * `ds-root` and `ds-<design>` raise the specificity of the design CSS above
 * every theme and layout preset (plan P1b R5-388-02), so no rule depends on
 * the order Next emits stylesheets in.
 */
export function SiteFrame({
  design,
  before,
  sidebarLayout,
  sidebarNav,
  after,
  fontClass,
  shell,
  children,
}: Props) {
  const pathname = usePathname() ?? '/';

  if (isStaffPath(pathname)) {
    return (
      <>
        {before}
        {sidebarLayout ? (
          <div className="container layout-shell">
            <div className="layout-nav">{sidebarNav}</div>
            <main id="main" className="layout-main">{children}</main>
          </div>
        ) : (
          <main id="main">
            <div className="container">{children}</div>
          </main>
        )}
        {after}
      </>
    );
  }

  return (
    <div
      className={`site-design ds-root ds-${design} ${fontClass}`}
      data-site-design={design}
    >
      {shell.before}
      <main id="main" className="ds-main">{children}</main>
      {shell.after}
      <PinnedFocusReveal />
    </div>
  );
}
