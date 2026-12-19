// components | Client island scoping pinned focus reveal to Classic players table
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use client';

import {
  PLAYERS_PIN_FOCUS_SCOPE,
  usePinnedFocusReveal,
} from '@/components/site-design/primitives/PinnedFocusReveal';

/**
 * Keyboard focus on Classic's `/players` pinned first column never lands under the pin (AFLDB-ISSUE-396 F-501,
 * WCAG 2.2 2.4.11). Chromium scrolls on focus only when the target is outside the scroller's visible rect, and a
 * control under the sticky pin counts as visible, so Shift+Tab onto a header link hidden by the pin never scrolled
 * (the CSS `scroll-margin` was never applied). This reuses the designs' reveal (`usePinnedFocusReveal`) scoped to
 * `.players-pin`: keyboard focus only, nothing within a second of a pointer press. Rendered by
 * `src/app/players/page.tsx` for the Classic branch only, so it does nothing on any other Classic route or in the
 * designs. Renders nothing.
 */
export function PlayersPinFocusReveal() {
  usePinnedFocusReveal(PLAYERS_PIN_FOCUS_SCOPE);
  return null;
}
