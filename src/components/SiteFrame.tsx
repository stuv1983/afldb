// components | ISSUE-388 client frame choosing staff Classic chrome or public design wrapper
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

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
  children: ReactNode;
};

/**
 * The public-only design frame (AFLDB-ISSUE-388 plan 3.4, D-388-6).
 *
 * Rendered by the root layout ONLY when the effective design is not Classic
 * (a non-Classic live build, or a super admin's preview). Staff paths --
 * `/admin`, `/admin/**`, `/beta`, `/beta/**` -- get today's Classic chrome,
 * element for element; every other path gets the design wrapper
 * `<div class="site-design" data-site-design="…">`, whose rules are scoped to
 * it so they can never reach a staff document. `children` is placed exactly
 * once in either branch.
 *
 * P1a has no design shells yet (plan R4-388-02, option A): the public wrapper
 * holds the Classic chrome, so the isolation mechanism is exercised now; P1b
 * adds each design's shell (server-rendered, passed in as props) in its place.
 */
export function SiteFrame({ design, before, sidebarLayout, sidebarNav, after, children }: Props) {
  const pathname = usePathname() ?? '/';

  const classic = (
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

  if (isStaffPath(pathname)) return classic;

  return (
    <div className="site-design" data-site-design={design}>
      {classic}
    </div>
  );
}
