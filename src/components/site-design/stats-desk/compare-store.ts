// components | Shared browser store for the Stats Desk compare tray ids
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { COMPARE_TRAY_STORAGE_KEY, parseCompareTray } from '@/lib/site-nav-model';

/**
 * ONE store behind `localStorage['afldb-compare']` (AFLDB-ISSUE-388 D-388-4, plan
 * 12.2) shared by the tray and the "Add to compare" control, with a same-document
 * subscribe (the `storage` event only fires in OTHER documents). Numeric player ids
 * only, at most two; adding a third drops the OLDER id. Parsing is the model's
 * `parseCompareTray`, so what is written is always what the tray reads.
 *
 * Use with `useSyncExternalStore(subscribeCompare, getCompareSnapshot,
 * getCompareServerSnapshot)`: the server snapshot is `null` (nothing stored), so the
 * server HTML and the first client render never read storage.
 */

/** A canonical player id (positive int4) as a number, or null for anything else. */
export function canonicalPlayerId(value: unknown): number | null {
  return parseCompareTray(JSON.stringify([value]))[0] ?? null;
}

/**
 * The tray after adding `id`, newest last, at most two. An id already in the tray
 * is left where it is; a third distinct id drops the older of the two. A value that
 * is not a canonical numeric id changes nothing.
 */
export function compareIdsAfterAdd(current: readonly number[], id: unknown): number[] {
  const ids = parseCompareTray(JSON.stringify(current));
  const added = canonicalPlayerId(id);
  if (added === null || ids.includes(added)) return ids;
  return [...ids, added].slice(-2);
}

const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((listener) => listener());
}

export function subscribeCompare(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

/** The raw stored string (a stable primitive, so `useSyncExternalStore` never loops), or null. */
export function getCompareSnapshot(): string | null {
  try {
    return window.localStorage.getItem(COMPARE_TRAY_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function getCompareServerSnapshot(): string | null {
  return null;
}

/** Add a player to the tray and tell every same-document subscriber. Returns the new ids. */
export function addToCompare(playerId: unknown): number[] {
  const next = compareIdsAfterAdd(parseCompareTray(getCompareSnapshot()), playerId);
  try {
    window.localStorage.setItem(COMPARE_TRAY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable: nothing is stored, so the tray stays empty.
  }
  notify();
  return next;
}

export function clearCompare(): void {
  try {
    window.localStorage.removeItem(COMPARE_TRAY_STORAGE_KEY);
  } catch {
    // Storage unavailable: nothing was stored, nothing to clear.
  }
  notify();
}
