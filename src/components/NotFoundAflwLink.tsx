// components | AFLW home link on not-found pages after hydration
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { inAflw } from '@/lib/site-nav-model';

/**
 * AFLDB-ISSUE-401: the not-found page under `/aflw` offers a way back into the
 * AFLW section, beside the existing "Search AFLDB" action.
 *
 * Rendered only AFTER hydration, from the browser's own address: an unmatched
 * URL is served from the one static not-found page, whose server render cannot
 * know the path, so anything path-dependent rendered on the server (or in the
 * first client render) would add a hydration mismatch. Server HTML of every
 * not-found page is therefore unchanged.
 */
export function NotFoundAflwLink() {
  const [aflw, setAflw] = useState(false);

  useEffect(() => {
    // Reading the address is a browser-only fact; the state update after mount
    // is the whole point (see above), not a render-time derivation.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAflw(inAflw(window.location.pathname));
  }, []);

  if (!aflw) return null;
  return (
    <>
      {' '}
      <Link className="btn btn-secondary" href="/aflw">AFLW home</Link>
    </>
  );
}
