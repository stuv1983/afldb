// components | Client island keeping keyboard focus on admin pages clear of the fixed tab bar and table edges
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use client';

import {
  ADMIN_FOCUS_SCOPE,
  usePinnedFocusReveal,
} from '@/components/site-design/primitives/PinnedFocusReveal';

/**
 * Keyboard focus on the signed-in admin pages stays visible (AFLDB-ISSUE-406 candidates G-1 and G-2, WCAG 2.2 2.4.11).
 * G-2: Chromium leaves a partly visible control where it is, so Tab from a table's right-hand sort header onto the
 * first row's link (`/admin/nl-search` at 390 px) left the link scrolled out to the left of its `.table-wrap`, its focus
 * ring a sliver at the edge. G-1: Firefox does not scroll for a control already inside the raw viewport, so a button
 * near the bottom of a 390 px admin page could take focus under the fixed public tab bar despite the root
 * `scroll-padding-bottom`. This reuses the designs' reveal (`usePinnedFocusReveal`) scoped to `.admin-shell`: its
 * tables' `.table-wrap` regions and the fixed bars. Keyboard focus only, nothing within a second of a pointer press.
 * Rendered by `src/app/admin/layout.tsx` inside the signed-in admin shell only, so no public page and no design runs
 * it. Renders nothing.
 */
export function AdminFocusReveal() {
  usePinnedFocusReveal(ADMIN_FOCUS_SCOPE);
  return null;
}
