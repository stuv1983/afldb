// components | Stats Desk compare tray reading localStorage after mount
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMemo, useRef, useSyncExternalStore } from 'react';

import { compareTrayHref, inAflw, parseCompareTray } from '@/lib/site-nav-model';

import {
  clearCompare,
  getCompareServerSnapshot,
  getCompareSnapshot,
  subscribeCompare,
} from './compare-store';

// The browser store behind the tray is `compare-store.ts`, shared with the "Add to
// compare" control. `useSyncExternalStore` renders the server snapshot (nothing stored)
// on the server AND during hydration, then reads `localStorage` once hydration is done,
// so the server HTML and the first client render always agree (R5-388-09 / D-388-4).

/**
 * The Stats Desk compare tray (AFLDB-ISSUE-388 D-388-4; plan P1b I-7).
 *
 * Players only, at most two numeric ids (the compare page takes `a` and `b`),
 * kept in `localStorage['afldb-compare']` and parsed by the model's
 * `parseCompareTray`, written by the profile's "Add to compare" control through the
 * shared `compare-store`. Server render and first paint are the empty state. The tray
 * shows ids only: a name would need a data lookup this shell does not make, hence
 * "Player #<id>".
 *
 * Right-hand column on desktop; a compact strip below the page on tablet and phone.
 *
 * ISSUE-403: not drawn on `/aflw` and `/aflw/*`, where players cannot be added and the tray is irrelevant.
 * Hiding is presentation only: the subscription, the stored selection and `compare-store` are untouched
 * (nothing is cleared), so the same selection reappears on the next AFL page. The pathname is read with
 * `usePathname`, which the server and the first client render both resolve from the request URL, so the
 * two agree (as the headers' `inAflw` checks already rely on).
 */
export function CompareTray() {
  const pathname = usePathname() ?? '/';
  const raw = useSyncExternalStore(subscribeCompare, getCompareSnapshot, getCompareServerSnapshot);
  const ids = useMemo(() => parseCompareTray(raw), [raw]);
  const href = compareTrayHref(ids);
  const titleRef = useRef<HTMLHeadingElement>(null);

  function clear() {
    clearCompare();
    // The button is about to unmount; keep keyboard focus inside the tray.
    titleRef.current?.focus();
  }

  if (inAflw(pathname)) return null;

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
