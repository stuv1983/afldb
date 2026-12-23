// components | Client hooks keeping keyboard focus in scrolling tables and clear of pinned cells and page chrome (design root, Classic pages, /players pin, admin shell)
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use client';

import { useEffect } from 'react';

/** A design page's horizontally scrolling table regions (the same selectors as the design CSS scroll cue). */
export const PINNED_FOCUS_REGION = '.ds-page[data-ds-page] .ds-table-scroll, .ds-page[data-ds-page] .table-wrap';

/** Clearance kept between a focused control and a pinned cell or the region's edge, in CSS pixels. */
export const PINNED_FOCUS_GAP = 4;

/**
 * How far to scroll a region (positive: towards its end) so a focused box sits clear of the pinned cells on its left
 * (`left` is their right edge, or the region's inner start when nothing is pinned) and inside the region's inner right
 * edge. A box wider than the room between them keeps its start in view. 0 when it is already clear.
 */
export function pinnedFocusDelta(box: { left: number; right: number }, left: number, right: number): number {
  if (box.left < left + PINNED_FOCUS_GAP) return box.left - left - PINNED_FOCUS_GAP;
  if (box.right > right - PINNED_FOCUS_GAP) {
    return Math.max(0, Math.min(box.right - right + PINNED_FOCUS_GAP, box.left - left - PINNED_FOCUS_GAP));
  }
  return 0;
}

/**
 * The right edge of a row's pinned band: the contiguous run of its sticky cells that grows from the region's inner start.
 * Two adjacent pinned cells form one band, and a control partly scrolled off the left edge is still under it.
 */
export function pinnedBandEnd(start: number, pins: readonly { left: number; right: number }[]): number {
  let end = start;
  for (const r of [...pins].sort((p, q) => p.left - q.left)) {
    if (r.left <= end + 1 && r.right > end) end = r.right;
  }
  return end;
}

/**
 * How far to scroll the page (positive: down) so a focused box clears a fixed bar that covers it: a bar in the lower half
 * of the viewport (Stats Desk's bottom tab bar) or the upper half. 0 when it is already clear.
 */
export function fixedBarDelta(
  box: { top: number; bottom: number },
  bar: { top: number; bottom: number },
  viewportHeight: number,
): number {
  // A panel taller than half the viewport (an open menu or tray) is not a bar; scrolling past it would only jump.
  if (bar.bottom - bar.top > viewportHeight / 2) return 0;
  if (bar.top >= viewportHeight / 2) return box.bottom > bar.top - PINNED_FOCUS_GAP ? box.bottom - bar.top + PINNED_FOCUS_GAP : 0;
  return box.top < bar.bottom + PINNED_FOCUS_GAP ? box.top - bar.bottom - PINNED_FOCUS_GAP : 0;
}

const isSticky = (el: Element) => getComputedStyle(el).position === 'sticky';

/** A pointer press this recent (ms) means the focus came from the pointer, even where `:focus-visible` matches (text fields). */
export const POINTER_FOCUS_WINDOW_MS = 1000;

/**
 * Keyboard focus only: never after a recent pointer press (a text field matches `:focus-visible` on a tap), and where
 * the engine has no `:focus-visible` the pointer test alone decides.
 */
export function isKeyboardFocus(target: Element, msSincePointer: number): boolean {
  if (msSincePointer < POINTER_FOCUS_WINDOW_MS) return false;
  try {
    return target.matches(':focus-visible');
  } catch {
    return true;
  }
}

/**
 * Scrolls the focused element's table region so the element is not under a pinned cell of its row, nor past the edge.
 * `regionSelector` names the scrolling region: the design regions by default, Classic's `.players-pin` for that island.
 */
export function revealPinnedFocus(target: Element, regionSelector: string = PINNED_FOCUS_REGION): void {
  const region = target.closest<HTMLElement>(regionSelector);
  if (!region || region.scrollWidth <= region.clientWidth + 1) return;
  const cell = target.closest('td, th');
  if (!cell || !region.contains(cell) || isSticky(cell)) return;
  const box = target.getBoundingClientRect();
  const view = region.getBoundingClientRect();
  const start = view.left + region.clientLeft;
  const pins = Array.from(cell.parentElement?.children ?? [])
    .filter((other) => other !== cell && isSticky(other))
    .map((other) => other.getBoundingClientRect());
  const delta = pinnedFocusDelta(box, pinnedBandEnd(start, pins), start + region.clientWidth);
  if (delta !== 0) region.scrollLeft += delta;
}

/**
 * Scrolls a horizontal strip that is not a table (Classic's home `.try-chips` at 640 px and narrower) so the focused
 * control sits wholly inside it, `PINNED_FOCUS_GAP` clear of both inner edges: both engines left the first or last chip
 * 17-83 % clipped on Tab (AFLDB-ISSUE-406 residual, cycle 24 Dec 2026). A strip that does not scroll is left alone.
 */
export function revealInStrip(target: Element, stripSelector: string): void {
  const strip = target.closest<HTMLElement>(stripSelector);
  if (!strip || strip === target || strip.scrollWidth <= strip.clientWidth + 1) return;
  const box = target.getBoundingClientRect();
  const start = strip.getBoundingClientRect().left + strip.clientLeft;
  const delta = pinnedFocusDelta(box, start, start + strip.clientWidth);
  if (delta !== 0) strip.scrollLeft += delta;
}

/** Scrolls the page so the focused element is not hidden under a fixed bar (checked at the element's centre). */
export function revealPastFixedBars(target: Element): void {
  const box = target.getBoundingClientRect();
  const x = Math.min(Math.max((box.left + box.right) / 2, 0), window.innerWidth - 1);
  const y = Math.min(Math.max((box.top + box.bottom) / 2, 0), window.innerHeight - 1);
  const hit = document.elementFromPoint(x, y);
  if (!hit || target.contains(hit)) return;
  let bar: Element | null = hit;
  while (bar && getComputedStyle(bar).position !== 'fixed') bar = bar.parentElement;
  if (!bar || bar.contains(target)) return;
  const delta = fixedBarDelta(box, bar.getBoundingClientRect(), window.innerHeight);
  if (delta !== 0) window.scrollBy(0, delta);
}

/**
 * How far to scroll the page (positive: down) so a focused box left partly past the top or bottom of the viewport is
 * wholly inside it, `PINNED_FOCUS_GAP` clear of the edge (its focus ring). 0 when it is inside, or when the box is
 * taller than half the viewport (a scroll region: the browser's own scroll shows its top). A box taller than the room
 * keeps its top in view.
 */
export function viewportEdgeDelta(box: { top: number; bottom: number }, viewportHeight: number): number {
  if (box.bottom - box.top > viewportHeight / 2) return 0;
  if (box.top < PINNED_FOCUS_GAP) return box.top - PINNED_FOCUS_GAP;
  if (box.bottom > viewportHeight - PINNED_FOCUS_GAP) {
    return Math.max(0, Math.min(box.bottom - viewportHeight + PINNED_FOCUS_GAP, box.top - PINNED_FOCUS_GAP));
  }
  return 0;
}

/**
 * Scrolls the page so a focused control the browser left partly past the top or bottom of the viewport is wholly in it
 * (AFLDB-ISSUE-406 residual, cycle 24 Dec 2026, amendment C3): Firefox does not scroll for a control already partly
 * inside the viewport, so Shift+Tab left design links and `/draft` cards up to half above it and Tab left them half
 * below it, with only part of the focus ring visible (Chromium scrolls them itself, so there this is a no-op). Left
 * alone: a box wholly outside the viewport (the browser always scrolls that), and a box inside a fixed element or one
 * stuck on the block axis (page scroll cannot move it). Whole pixels, rounded away from zero (amendment A2).
 */
export function revealInViewport(target: Element): void {
  const box = target.getBoundingClientRect();
  if (box.bottom <= 0 || box.top >= window.innerHeight) return;
  for (let el: Element | null = target; el; el = el.parentElement) {
    const style = getComputedStyle(el);
    if (style.position === 'fixed' || (style.position === 'sticky' && isBlockSticky(style))) return;
  }
  const delta = viewportEdgeDelta(box, window.innerHeight);
  if (delta !== 0) window.scrollBy(0, delta > 0 ? Math.ceil(delta) : Math.floor(delta));
}

/**
 * Scrolls the page so a fixed bar does not cover the focused element's top or bottom edge, where its centre may still
 * show (AFLDB-ISSUE-406 G-1: Firefox does not scroll for a control already inside the raw viewport, so a button whose
 * lower quarter sat under the 390 px tab bar kept its focus ring partly hidden). Checked at the horizontal centre, 1 px
 * inside the outer edge of the focus ring (`PINNED_FOCUS_GAP` past each edge of the box, so a sub-pixel overlap counts),
 * within the viewport, so it also covers the centre rule's case for such a box. Left alone: a box taller than half the
 * viewport (a scroll region; the browser's own focus scroll shows its top), and a box inside a fixed element or one
 * stuck on the block axis (the admin rail at desktop width, the sticky header, a sticky table head): page scroll cannot
 * carry it past a fixed bar, so scrolling would only jump. A cell pinned only sideways (`left`, the `/players` name
 * column) moves with the page and is handled (review RA-03, cycle 23 Dec 2026 (b), amendment A4).
 * `stickyBars` names sticky page chrome that also counts as a bar while it is stuck (Classic's `.site-header`,
 * AFLDB-ISSUE-406 residual 2: Firefox leaves a control partly under it on Shift+Tab); other sticky elements (pinned
 * table cells, a sticky toolbar inside an overlay) never do.
 * Bars can be stacked (the unanswered consent banner sits on the 390 px tab bar), so clearing one can leave the box
 * under the next: the box is re-read and re-checked, at most `FIXED_BAR_EDGE_PASSES` scrolls, never twice for the same
 * bar, and never back the other way (the room between the bars is then smaller than the box; review RA-02, A4).
 */
export function revealEdgesPastFixedBars(target: Element, stickyBars?: string): void {
  const box = target.getBoundingClientRect();
  if (box.bottom - box.top > window.innerHeight / 2) return;
  for (let el: Element | null = target; el; el = el.parentElement) {
    const style = getComputedStyle(el);
    if (style.position === 'fixed' || (style.position === 'sticky' && isBlockSticky(style))) return;
  }
  const cleared: Element[] = [];
  let direction = 0;
  for (let pass = 0; pass < FIXED_BAR_EDGE_PASSES; pass += 1) {
    const found = edgeBarDelta(target, stickyBars, cleared);
    if (!found) return;
    // Whole pixels, rounded away from zero: Chromium applies a fractional scrollBy as the whole pixels below it, which
    // left the ring 0.15 px under the 390 px tab bar on every such step (cycle 23 Dec 2026 (b), amendment A2).
    const step = found.delta > 0 ? Math.ceil(found.delta) : Math.floor(found.delta);
    if (direction !== 0 && Math.sign(step) !== direction) return;
    direction = Math.sign(step);
    cleared.push(found.bar);
    window.scrollBy(0, step);
  }
}

/** At most this many page scrolls per focus for the edge rule (stacked bars; see `revealEdgesPastFixedBars`). */
export const FIXED_BAR_EDGE_PASSES = 3;

/** Sticky on the block axis: stuck to the top or bottom of its scroll container, so page scroll does not move it. */
function isBlockSticky(style: CSSStyleDeclaration): boolean {
  return style.top !== 'auto' || style.bottom !== 'auto';
}

/**
 * The first bar, not already cleared, over the box's bottom or top edge (ring included) or its vertical centre, and the
 * scroll that clears it. The centre counts too: the unanswered consent banner can cover a box whose edge probes both miss
 * it (its lower probe in the 3 px between the banner and the 390 px tab bar, its upper one above the banner; amendment A5).
 */
function edgeBarDelta(target: Element, stickyBars: string | undefined, cleared: readonly Element[]): { bar: Element; delta: number } | null {
  const box = target.getBoundingClientRect();
  const x = Math.min(Math.max((box.left + box.right) / 2, 0), window.innerWidth - 1);
  const below = Math.min(box.bottom + PINNED_FOCUS_GAP, window.innerHeight) - 1;
  const above = Math.max(box.top - PINNED_FOCUS_GAP, 0) + 1;
  const centre = (box.top + box.bottom) / 2;
  for (const y of [below, above, centre]) {
    if (y < 0 || y >= window.innerHeight) continue;
    const hit = document.elementFromPoint(x, y);
    if (!hit || target.contains(hit)) continue;
    let bar: Element | null = hit;
    while (bar && !isBar(bar, stickyBars)) bar = bar.parentElement;
    if (!bar || bar.contains(target) || cleared.includes(bar)) continue;
    const delta = fixedBarDelta(box, bar.getBoundingClientRect(), window.innerHeight);
    if (delta !== 0) return { bar, delta };
  }
  return null;
}

/** A fixed element, or a sticky one matching `stickyBars` (page chrome that stays on screen as the page scrolls). */
function isBar(el: Element, stickyBars: string | undefined): boolean {
  const position = getComputedStyle(el).position;
  if (position === 'fixed') return true;
  return position === 'sticky' && stickyBars !== undefined && el.matches(stickyBars);
}

/**
 * Where a keyboard-focus reveal listens (`within`, minus anything inside `exclude`), which scrolling region it moves,
 * whether it also clears fixed bars (tested at the element's centre), whether it also clears them at the element's top
 * and bottom edges, and which sticky chrome the edge rule treats as a bar (`stickyBars`).
 */
export interface PinnedFocusScope {
  readonly within: string;
  readonly exclude?: string;
  readonly region: string;
  readonly pastFixedBars: boolean;
  readonly fixedBarEdges?: boolean;
  readonly stickyBars?: string;
  readonly strips?: string;
  readonly viewportEdges?: boolean;
}

/**
 * The design root: the design table regions and the fixed bars (Stats Desk's bottom tab bar), at the element's centre
 * and, since amendment A4 (review RA-04, cycle 23 Dec 2026 (b)), at its edges too: Firefox left `/draft` cards 50-75 %
 * under Stats Desk's `.ds-sd-tabs`, and both engines left focus rings partly under it. `viewportEdges` (amendment C3, cycle 24 Dec
 * 2026): Firefox's Shift+Tab and Tab steps left partly past the viewport edge, under no bar.
 */
export const DESIGN_FOCUS_SCOPE: PinnedFocusScope = {
  within: '.ds-root', region: PINNED_FOCUS_REGION, pastFixedBars: true, fixedBarEdges: true, viewportEdges: true,
};

/** Classic's `/players` pinned table only (AFLDB-ISSUE-396 F-501): its own wrapper, and no fixed-bar handling. */
export const PLAYERS_PIN_FOCUS_SCOPE: PinnedFocusScope = { within: '.players-pin', region: '.players-pin', pastFixedBars: false };

/**
 * Classic's signed-in admin shell (AFLDB-ISSUE-406 G-1/G-2): its sideways-scrolling `.table-wrap` tables (no pinned
 * cells, so the region's inner start is the limit) and the fixed public tab bar at 640 px and narrower, by the edge rule
 * only. The centre rule is off here: Firefox makes a tall admin `.table-wrap` a tab stop, and clamping its centre to the
 * viewport bottom would scroll the page past the whole table (ISSUE-406 G-1 amendment A1).
 */
export const ADMIN_FOCUS_SCOPE: PinnedFocusScope = {
  within: '.admin-shell', region: '.admin-shell .table-wrap', pastFixedBars: false, fixedBarEdges: true,
};

/**
 * Classic's public pages (AFLDB-ISSUE-406 residual 2 and the sideways-table case, owner-approved 23 Dec 2026): every
 * page wearing the Classic chrome except the signed-in admin shell (its own scope above) and a design root. Its
 * sideways-scrolling `.table-wrap` tables (Chromium leaves a partly visible cell link where it is), the fixed 390 px tab
 * bar and consent banner, and the sticky `.site-header` (Firefox does not scroll for a control already inside the raw
 * viewport), by the edge rule only, as in the admin shell (the centre rule would scroll past a tall table region that
 * Firefox makes a tab stop). `/players` keeps its own pinned-column island for the table (its `.players-pin` wrapper
 * is left out of this region, so the table is moved once); the edge rule covers it like any other page. `strips`: the
 * home `.try-chips` scroller, which is not a table, and `viewportEdges` (amendment C3), both cycle 24 Dec 2026.
 */
export const CLASSIC_FOCUS_SCOPE: PinnedFocusScope = {
  within: 'body',
  exclude: '.admin-shell, .ds-root',
  region: '.table-wrap:not(.players-pin)',
  pastFixedBars: false,
  fixedBarEdges: true,
  stickyBars: '.site-header',
  strips: '.try-chips',
  viewportEdges: true,
};

/** Whether a focus target belongs to a scope: inside `within` and not inside `exclude` (when the scope sets one). */
export function inFocusScope(target: Element, within: string, exclude?: string): boolean {
  if (!target.closest(within)) return false;
  return !(exclude && target.closest(exclude));
}

/**
 * The shared keyboard-focus listener: after the browser's own focus scroll (next animation frame) the scope's table
 * region, and for the designs the page, are scrolled just enough to clear pinned cells and fixed bars. Keyboard focus
 * only (`isKeyboardFocus`): nothing moves within a second of a pointer press, so a tap or click is never moved under the
 * pointer. Focus outside `scope.within` is ignored.
 */
export function usePinnedFocusReveal(scope: PinnedFocusScope): void {
  const { within, exclude, region, pastFixedBars, fixedBarEdges = false, stickyBars, strips, viewportEdges = false } = scope;
  useEffect(() => {
    let frame = 0;
    let lastPointer = Number.NEGATIVE_INFINITY;
    const onPointerDown = () => {
      lastPointer = performance.now();
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || !inFocusScope(target, within, exclude)) return;
      if (!isKeyboardFocus(target, performance.now() - lastPointer)) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (document.activeElement !== target) return;
        revealPinnedFocus(target, region);
        if (pastFixedBars) revealPastFixedBars(target);
        if (strips) revealInStrip(target, strips);
        if (viewportEdges) revealInViewport(target);
        if (fixedBarEdges) revealEdgesPastFixedBars(target, stickyBars);
      });
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('focusin', onFocusIn);
    };
  }, [within, exclude, region, pastFixedBars, fixedBarEdges, stickyBars, strips, viewportEdges]);
}

/**
 * Keyboard focus on a design page must not land under its pinned table cells or a fixed bar (AFLDB-ISSUE-388 P6
 * F-002, WCAG 2.2 2.4.11). Browsers scroll a focused control into the scrollport but ignore sticky cells and fixed bars,
 * and leave a partly visible control where it is, so Tab could stop on a link hidden behind the pinned name column or
 * under Stats Desk's bottom tab bar. See `usePinnedFocusReveal`. Rendered once, inside the design root only
 * (SiteFrame), so it never runs on Classic or staff pages. Its code is still part of the root layout's client script
 * (SiteFrame is imported there), as the design headers are (declared difference DECL-01). Renders nothing.
 */
export function PinnedFocusReveal() {
  usePinnedFocusReveal(DESIGN_FOCUS_SCOPE);
  return null;
}
