'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';

// AFLDB-ISSUE-399: "Try again" must re-fetch, not just re-render. `retry()`
// (stable since Next 16.3.0, always supplied by the boundary) is
// `startTransition(() => { router.refresh(); reset(); })`: one RSC request for
// the current URL, no server-side revalidation, no timer and no automatic
// repeat. Each failed attempt re-renders this boundary and fires one
// PAGE_CRASH beacon.
//
// Focus: when a failed retry swaps the boundary's DOM, focus falls to <body>.
// The click leaves a module-level mark (a timestamp, so a retry that
// succeeded, which never re-mounts this component, cannot leak into a later,
// unrelated error); the next effect run moves focus to the heading only when
// focus was actually lost, and never on a first render.
let retryClickedAt = 0;
const FOCUS_MARK_MAX_AGE_MS = 30_000;

/**
 * Public error boundary.
 *
 * Deliberately shows nothing about the cause: no SQL, hostnames, paths,
 * stack traces or environment values. Diagnostics stay server-side.
 */
export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
  /** Re-renders without re-fetching; deliberately unused, see `retry`. */
  reset?: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    // The digest correlates this page with the server log entry.
    console.error('[render] page failed', error.digest);

    // Best-effort: this boundary firing means something genuinely broke a
    // reader's page, which is exactly the category app_health_events
    // exists to separate from a recoverable hydration mismatch (see
    // src/db/queries/app-health.ts). A failed report must not compound
    // the render failure already in front of the reader.
    const payload = JSON.stringify({
      eventType: 'PAGE_CRASH',
      route: window.location.pathname,
      detail: error.digest ? `digest: ${error.digest}` : (error.message || 'unknown error').slice(0, 500),
    });
    try {
      if (typeof navigator.sendBeacon === 'function') {
        navigator.sendBeacon('/api/health-event', new Blob([payload], { type: 'application/json' }));
      } else {
        fetch('/api/health-event', {
          method: 'POST', body: payload, keepalive: true, headers: { 'Content-Type': 'application/json' },
        }).catch(() => {});
      }
    } catch {
      // Never let telemetry be the reason an already-broken page throws again.
    }
  }, [error]);

  useEffect(() => {
    const clickedAt = retryClickedAt;
    retryClickedAt = 0;
    if (clickedAt === 0 || Date.now() - clickedAt > FOCUS_MARK_MAX_AGE_MS) return;
    const active = document.activeElement;
    // Focus survived (the same button is still focused): leave it alone.
    if (active && active !== document.body && active !== document.documentElement) return;
    const heading = headingRef.current;
    if (!heading) return;
    heading.tabIndex = -1; // programmatic focus only; never a Tab stop
    heading.focus();
  }, [error]);

  return (
    <div className="empty">
      {/* An h1: this page's subject IS the message, the same way the 404's
          is. An empty table inside a larger page keeps its section's level. */}
      <h1 ref={headingRef}>Something went wrong</h1>
      <p>This page could not be loaded. The problem has been logged.</p>
      <p className="empty-actions">
        <button
          className="btn"
          type="button"
          onClick={() => {
            retryClickedAt = Date.now();
            retry();
          }}
        >
          Try again
        </button>{' '}
        <Link className="btn btn-secondary" href="/">Search AFLDB</Link>
      </p>
      {error.digest && (
        <p className="empty-reference mono">Reference: {error.digest}</p>
      )}
    </div>
  );
}
