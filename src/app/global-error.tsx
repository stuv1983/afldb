// app | Global error boundary with its own document, theme and retry
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';

import { applyStoredTheme } from '@/lib/theme';

// AFLDB-ISSUE-399 / 401. Rendered only when the root layout (or something above
// every segment error boundary) throws, so none of the site's layout, providers,
// stylesheets or design modules are available and none may be imported here:
// they are the likely cause. Next replaces the whole document, hence the own
// <html>/<body>, the self-contained <style> (the CSP allows 'unsafe-inline',
// next.config.ts) and no next/link.
//
// Theme: the pre-paint THEME_INIT_SCRIPT does not run in this document (an inline
// script that React client-renders never executes), so the stored choice is
// re-applied in a guarded layout effect; with nothing stored the palette follows
// prefers-color-scheme. Duplicated from src/app/error.tsx on purpose, so a fault
// there cannot reach this file: the PAGE_CRASH beacon, and the focus-after-failed
// retry mark (see error.tsx for the reasoning behind both).

let retryClickedAt = 0;
const FOCUS_MARK_MAX_AGE_MS = 30_000;

const STYLES = `
:root{--bg:#e8e3d8;--text:#211f1b;--muted:#5e584f;--border:#a99f90;--accent:#765913;--accent-hover:#57400b;--on-accent:#f3efe6;color-scheme:light}
@media (prefers-color-scheme:dark){:root:not([data-theme='light']){--bg:#090a0b;--text:#e8e5de;--muted:#aaa69d;--border:#42484c;--accent:#d1ad55;--accent-hover:#e4c46e;--on-accent:#111214;color-scheme:dark}}
:root[data-theme='dark']{--bg:#090a0b;--text:#e8e5de;--muted:#aaa69d;--border:#42484c;--accent:#d1ad55;--accent-hover:#e4c46e;--on-accent:#111214;color-scheme:dark}
*,*::before,*::after{box-sizing:border-box}
body{margin:0;min-height:100vh;background:var(--bg);color:var(--text);font:16px/1.5 system-ui,-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif}
.ge-main{max-width:34rem;margin:0 auto;padding:12vh 1.25rem 3rem}
.ge-main h1{margin:0 0 .75rem;font-size:1.75rem;line-height:1.2}
.ge-main p{margin:0 0 1rem;color:var(--muted)}
.ge-actions{display:flex;flex-wrap:wrap;gap:.75rem}
.ge-btn{display:inline-block;padding:.55rem 1rem;border:1px solid var(--accent);border-radius:4px;background:var(--accent);color:var(--on-accent);font:inherit;font-weight:600;line-height:1.3;text-decoration:none;cursor:pointer}
.ge-btn:hover{background:var(--accent-hover);border-color:var(--accent-hover)}
.ge-btn-secondary{background:transparent;color:var(--text);border-color:var(--border)}
.ge-btn-secondary:hover{background:transparent;color:var(--text);border-color:var(--text)}
.ge-btn:focus-visible,.ge-main h1:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
.ge-ref{margin-top:1.5rem;font:.875rem/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important;scroll-behavior:auto!important}}
`;

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
  /** Re-renders without re-fetching; deliberately unused, see `retry`. */
  reset?: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Before paint, so a reader who chose dark does not see a flash of paper.
  useLayoutEffect(() => {
    applyStoredTheme();
  }, []);

  useEffect(() => {
    console.error('[render] root failed', error.digest);

    // Same contract as src/app/error.tsx: digest only for a server error,
    // one beacon per new error, never throw from telemetry.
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
    if (active && active !== document.body && active !== document.documentElement) return;
    const heading = headingRef.current;
    if (!heading) return;
    heading.tabIndex = -1; // programmatic focus only; never a Tab stop
    heading.focus();
  }, [error]);

  return (
    <html lang="en-AU">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Something went wrong | AFLDB</title>
        <style dangerouslySetInnerHTML={{ __html: STYLES }} />
      </head>
      <body>
        <main className="ge-main">
          <h1 ref={headingRef}>Something went wrong</h1>
          <p>This page could not be loaded. The problem has been logged.</p>
          <div className="ge-actions">
            <button
              className="ge-btn"
              type="button"
              onClick={() => {
                retryClickedAt = Date.now();
                retry();
              }}
            >
              Try again
            </button>
            {/* A plain anchor on purpose: this boundary replaces a root layout
                that failed, so the way home is a full document load, not a
                client-side navigation back into the same layout. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- full reload is the intended recovery (AFLDB-ISSUE-399) */}
            <a className="ge-btn ge-btn-secondary" href="/">Search AFLDB</a>
          </div>
          {error.digest && <p className="ge-ref">Reference: {error.digest}</p>}
        </main>
      </body>
    </html>
  );
}
