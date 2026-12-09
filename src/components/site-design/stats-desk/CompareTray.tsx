// components | Stats Desk compare tray reading localStorage after mount
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use client';

import Link from 'next/link';
import { useMemo, useRef, useSyncExternalStore } from 'react';

import { COMPARE_TRAY_STORAGE_KEY, compareTrayHref, parseCompareTray } from '@/lib/site-nav-model';

// ---- the browser store behind the tray ----
// `useSyncExternalStore` renders `serverSnapshot` (nothing stored) on the server
// AND during hydration, then reads `localStorage` once hydration is done, so the
// server HTML and the first client render always agree (R5-388-09 / D-388-4).

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

function clientSnapshot(): string | null {
  try {
    return window.localStorage.getItem(COMPARE_TRAY_STORAGE_KEY);
  } catch {
    return null;
  }
}

function serverSnapshot(): string | null {
  return null;
}

function clearStoredTray(): void {
  try {
    window.localStorage.removeItem(COMPARE_TRAY_STORAGE_KEY);
  } catch {
    // Storage unavailable: nothing was stored, nothing to clear.
  }
  listeners.forEach((listener) => listener());
}

/**
 * The Stats Desk compare tray (AFLDB-ISSUE-388 D-388-4; plan P1b I-7).
 *
 * Players only, at most two numeric ids (the compare page takes `a` and `b`),
 * kept in `localStorage['afldb-compare']` and parsed by the model's
 * `parseCompareTray`. Server render and first paint are the empty state. P1b has
 * no "add" control (profiles come in P2), so the tray shows ids only: a name
 * would need a data lookup this shell does not make, hence "Player #<id>".
 *
 * Right-hand column on desktop; a compact strip below the page on tablet and phone.
 */
export function CompareTray() {
  const raw = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const ids = useMemo(() => parseCompareTray(raw), [raw]);
  const href = compareTrayHref(ids);
  const titleRef = useRef<HTMLHeadingElement>(null);

  function clear() {
    clearStoredTray();
    // The button is about to unmount; keep keyboard focus inside the tray.
    titleRef.current?.focus();
  }

  return (
    <aside
      className="ds-sd-tray"
      aria-label="Compare tray"
      data-ds-compare-tray
      data-ds-compare-count={ids.length}
    >
      <h2 className="ds-sd-tray-title" ref={titleRef} tabIndex={-1}>Compare tray</h2>
      <p className="ds-sd-tray-text">Add up to two players to compare</p>
      {ids.length === 0 ? (
        <p className="ds-sd-tray-empty">Nothing added yet</p>
      ) : (
        <>
          <ul className="ds-sd-tray-list" aria-label="Players in the tray">
            {ids.map((id) => (
              <li key={id}>Player #{id}</li>
            ))}
          </ul>
          <div className="ds-sd-tray-actions">
            {href && (
              <Link href={href} prefetch={false} className="ds-sd-tray-link" data-ds-compare-link>
                {ids.length === 2 ? 'Compare these players' : 'Open Compare with this player'}
              </Link>
            )}
            <button type="button" className="ds-sd-tray-clear" onClick={clear}>Clear</button>
          </div>
        </>
      )}
    </aside>
  );
}
