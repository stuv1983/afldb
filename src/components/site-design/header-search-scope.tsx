// components | Competition scope of the design header search on the search page
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';

/** Draws a header's search form; `aflw` adds the `scope=aflw` field and the AFLW wording together, never one alone. */
export type HeaderSearchForm = (aflw: boolean) => ReactNode;

/**
 * The design header search on `/search` itself (AFLDB-ISSUE-398).
 *
 * Everywhere else the pathname decides the competition (`inAflw`) and the headers draw their form directly. On
 * `/search` the competition is in the query string: without this, a second search from an AFLW result page would
 * silently return AFL results. The rule is the page's own (`scope === 'aflw'`, anything else is the AFL search).
 *
 * The headers render this ONLY when the pathname is `/search`, which is `force-dynamic`: the scope is in the server
 * HTML, so it works without JavaScript, and no prerendered route reads the query string. The boundary is the one
 * Next requires around `useSearchParams`; its fallback is the AFL form.
 */
export function SearchPageHeaderSearch({ form }: { form: HeaderSearchForm }) {
  return (
    <Suspense fallback={form(false)}>
      <ScopedForm form={form} />
    </Suspense>
  );
}

function ScopedForm({ form }: { form: HeaderSearchForm }) {
  return form(useSearchParams().get('scope') === 'aflw');
}
