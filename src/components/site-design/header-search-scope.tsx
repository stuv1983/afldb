// components | Competition scope of the design header search on the search page
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

'use client';

import { useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';

/** Draws a header's search form; `aflw` adds the `scope=aflw` field and the AFLW wording together, never one alone. */
export type HeaderSearchForm = (aflw: boolean) => ReactNode;

/**
 * The design header search on `/search` itself (AFLDB-ISSUE-398).
 *
 * Everywhere else the pathname decides the competition (`inAflw`) and the headers draw their form directly. On
 * `/search` the competition is in the query string: without this, a second search from an AFLW result page would
 * silently return AFL results. The rule is the page's own (`scope === 'aflw'`, anything else is the AFL search).
 *
 * The headers render this ONLY when the pathname is `/search`, which is `force-dynamic`, so no prerendered route reads
 * the query string and no `<Suspense>` is needed. There must be none: React streams a finished boundary out of line on
 * a page over 12,800 bytes, with the fallback in its place until a script runs, so a reader without JavaScript would
 * get the AFL form on an AFLW result page.
 */
export function SearchPageHeaderSearch({ form }: { form: HeaderSearchForm }) {
  return form(useSearchParams().get('scope') === 'aflw');
}
