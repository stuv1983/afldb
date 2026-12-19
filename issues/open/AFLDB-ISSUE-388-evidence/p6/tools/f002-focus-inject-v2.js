// ISSUE-388 P6 F-002 (19 Dec 2026) v2 (worker proposal; v1 = f002-focus-inject.js): candidate fix, injected with page.addInitScript into the kept loopback builds. Plain-JS
// twin of src/components/site-design/primitives/PinnedFocusReveal.tsx (same selectors, same arithmetic, same timing):
// after keyboard focus lands in a design table's scrolling region, scroll that region so the focused control clears the
// pinned (sticky) cells of its row on the left and the region's right edge.
(() => {
  const REGION = '.ds-page[data-ds-page] .ds-table-scroll, .ds-page[data-ds-page] .table-wrap';
  const GAP = 4;
  const isSticky = (el) => getComputedStyle(el).position === 'sticky';
  function revealDelta(box, left, right) {
    if (box.left < left + GAP) return box.left - left - GAP;
    if (box.right > right - GAP) return Math.max(0, Math.min(box.right - right + GAP, box.left - left - GAP));
    return 0;
  }
  function reveal(target) {
    const region = target.closest(REGION);
    if (!region || region.scrollWidth <= region.clientWidth + 1) return;
    const cell = target.closest('td, th');
    if (!cell || !region.contains(cell) || isSticky(cell)) return;
    const box = target.getBoundingClientRect();
    const view = region.getBoundingClientRect();
    const start = view.left + region.clientLeft;
    // v2: the covered band is the CONTIGUOUS run of sticky cells growing from the region's left edge (v1 required each sticky cell to
    // start at or before the control's left edge, so a control partly under the pinned block, or under the second of two pinned cells, was missed)
    let left = start;
    const pins = Array.from(cell.parentElement ? cell.parentElement.children : []).filter((c) => c !== cell && isSticky(c)).map((c) => c.getBoundingClientRect()).sort((p, q) => p.left - q.left);
    for (const r of pins) if (r.left <= left + 1 && r.right > left) left = r.right;
    const delta = revealDelta(box, left, start + region.clientWidth);
    if (delta !== 0) region.scrollLeft += delta;
  }
  document.addEventListener('focusin', (event) => {
    const target = event.target;
    if (!(target instanceof Element) || !target.closest('.ds-root') || !target.matches(':focus-visible')) return;
    requestAnimationFrame(() => { if (document.activeElement === target) reveal(target); });
  });
})();
