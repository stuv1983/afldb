// components | shared site-design menu dismissal on focus-away and outside press
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { useEffect, type RefObject } from 'react';

/**
 * AFLDB-ISSUE-420 (B3-002): whether keyboard focus arriving at `target` (a `focusin` event's target) has moved away from
 * every element in `inside` (a menu's toggle and its panel). A null target moves nowhere, so it never counts: focus that
 * leaves the window (another app, the address bar) leaves the menu as it was. Pure, so it is testable without a browser.
 */
export function focusMovedAway(
  inside: ReadonlyArray<{ contains(node: Node | null): boolean } | null | undefined>,
  target: EventTarget | null,
): boolean {
  if (!target) return false;
  return !inside.some((element) => element?.contains(target as Node));
}

/**
 * While `open`, closes the menu when keyboard focus moves to anything outside its toggle and panel. Without it, Tab past
 * the last link left a design menu open: Stats Desk's More panel is fixed to the viewport, so focus could then sit on
 * page content behind it (WCAG 2.2 SC 2.4.11). Focus is not moved: it is already where the reader sent it.
 */
export function useCloseOnFocusAway(
  open: boolean,
  inside: ReadonlyArray<RefObject<HTMLElement | null>>,
  close: () => void,
): void {
  useEffect(() => {
    if (!open) return undefined;
    const onFocusIn = (event: FocusEvent) => {
      if (focusMovedAway(inside.map((ref) => ref.current), event.target)) close();
    };
    document.addEventListener('focusin', onFocusIn);
    return () => document.removeEventListener('focusin', onFocusIn);
  }, [open, inside, close]);
}

/** While `open`, a pointer press outside the toggle and the panel closes the menu (focus is not moved). */
export function useCloseOnOutsidePress(
  open: boolean,
  inside: ReadonlyArray<RefObject<HTMLElement | null>>,
  close: () => void,
): void {
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event: PointerEvent) => {
      if (focusMovedAway(inside.map((ref) => ref.current), event.target)) close();
    };
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [open, inside, close]);
}
