// components | shared site-design menu dismissal on focus-away and outside press
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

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
 * Whether the element that took focus as a menu closed must be scrolled back into view: only while it still has focus
 * and is still in the document (a later Tab, or a navigation, makes the reveal moot). Pure, so testable without a browser.
 */
export function shouldRevealAfterClose(
  element: { isConnected: boolean } | null,
  active: unknown,
): boolean {
  return element !== null && element.isConnected && element === active;
}

/**
 * While `open`, closes the menu when keyboard focus moves to anything outside its toggle and panel. Without it, Tab past
 * the last link left a design menu open: Stats Desk's More panel is fixed to the viewport, so focus could then sit on
 * page content behind it (WCAG 2.2 SC 2.4.11). Focus is not moved: it is already where the reader sent it.
 *
 * Closing can move it, though: Club Archive's phone Tools drawer is in the page flow, so the browser scrolls the next
 * control into view below the open drawer, and the drawer's collapse then lifts that control above the viewport (measured
 * 152-200px above it at 390px). So the element focus went to is revealed once the closed menu has been laid out
 * (`useLayoutEffect`, before paint; `block: 'nearest'` does nothing when it is already in view, and the root
 * `scroll-padding` still applies).
 */
export function useCloseOnFocusAway(
  open: boolean,
  inside: ReadonlyArray<RefObject<HTMLElement | null>>,
  close: () => void,
): void {
  const revealRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!open) return undefined;
    // Focus that a pointer press moves (a press on a link below the menu focuses it before the release) is left to the
    // outside-click close: closing here would collapse an in-flow menu mid-click and lose the click (CAND-M review RF
    // C-1). The press is over once its click has been dispatched; a key press also ends it, so the keyboard path that
    // this hook exists for is never skipped.
    let pressing = false;
    const onPress = () => { pressing = true; };
    const onPressEnd = () => { window.setTimeout(() => { pressing = false; }, 0); };
    const onKey = () => { pressing = false; };
    const onFocusIn = (event: FocusEvent) => {
      if (pressing || !focusMovedAway(inside.map((ref) => ref.current), event.target)) return;
      revealRef.current = event.target instanceof HTMLElement ? event.target : null;
      close();
    };
    document.addEventListener('pointerdown', onPress, true);
    document.addEventListener('click', onPressEnd, true);
    document.addEventListener('pointercancel', onPressEnd, true);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      document.removeEventListener('pointerdown', onPress, true);
      document.removeEventListener('click', onPressEnd, true);
      document.removeEventListener('pointercancel', onPressEnd, true);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('focusin', onFocusIn);
    };
  }, [open, inside, close]);
  useLayoutEffect(() => {
    if (open) return;
    const element = revealRef.current;
    revealRef.current = null;
    if (element && shouldRevealAfterClose(element, document.activeElement)) {
      element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [open]);
}

/**
 * While `open`, a click outside the toggle and the panel closes the menu (focus is not moved).
 *
 * On `click`, not `pointerdown` (CAND-M review RF C-1): the Club Archive drawer and the Footy Record phone menu sit in the
 * page flow, so closing on the press collapsed them before the release and moved what was under the pointer -- a press
 * on a link below the open menu then released on another element and the click (or, on touch, the tap) was lost or went
 * elsewhere. A `click` is dispatched after the activation it belongs to has hit its target, so the link still activates
 * and the menu closes after it.
 */
export function useCloseOnOutsidePress(
  open: boolean,
  inside: ReadonlyArray<RefObject<HTMLElement | null>>,
  close: () => void,
): void {
  useEffect(() => {
    if (!open) return undefined;
    const onClick = (event: MouseEvent) => {
      if (focusMovedAway(inside.map((ref) => ref.current), event.target)) close();
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [open, inside, close]);
}
