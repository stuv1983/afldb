// tests | Shared P5 parity assertion helpers for S2 cases
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { expect } from 'vitest';

import { parseHtml } from './html';
import type { Extraction, Fixture, P5RouteId } from './model';
import { squash } from './p4-classic';
import { visibleText } from './p3-assert';
import { clientRefCount, currentHrefs, formControls, nlSection, normaliseNl } from './p5-classic';

/** The six P5 roots Classic renders without `Breadcrumbs`: Club Archive keeps its shell trail there (R7-388-11). */
export const P5_NO_BREADCRUMB_ROUTES: readonly P5RouteId[] = [
  'search', 'search-qualifying-matches', 'match-search', 'players-index', 'players-compare', 'grid-solver',
];

export function expectP5ShellTrail(rendered: Extraction, route: P5RouteId, design: string): void {
  if (design !== 'club-archive') return;
  expect(rendered.shellTrail, 'data-ds-shell-trail').toEqual(P5_NO_BREADCRUMB_ROUTES.includes(route) ? [route] : []);
}

/**
 * E4 / P5-I-1: the NL answer `<section class="section">` of a design equals Classic's byte for byte once the
 * `clientRef` and React-id rules have run. A page with no NL answer prints no `clientRef` input on either side.
 */
export function expectNlSubtree(classicHtml: string, designHtml: string, headline: string | undefined): void {
  if (headline === undefined) {
    expect(clientRefCount(designHtml), 'a clientRef input on a page with no NL answer').toBe(0);
    return;
  }
  expect(clientRefCount(designHtml), 'exactly one clientRef input').toBe(1);
  const want = nlSection(classicHtml);
  const got = nlSection(designHtml);
  expect(want, 'Classic NL section').not.toBeNull();
  expect(got, 'design NL section').not.toBeNull();
  expect(normaliseNl(got!), `NL answer subtree "${headline}"`).toBe(normaliseNl(want!));
}

/** Visible texts a page must print and texts it must not (the rate-limited panel only in its own fixture). */
export function expectShows(html: string, fixture: Fixture): void {
  const text = visibleText(parseHtml(html));
  for (const shown of fixture.p5?.shows ?? []) expect(text, `shows: ${shown}`).toContain(squash(shown));
  for (const gone of fixture.p5?.absent ?? []) expect(text, `absent: ${gone}`).not.toContain(squash(gone));
}

/** Basis and relationship strips: the link Classic marks `aria-current` is the one the design marks. */
export function expectCurrentLinks(html: string, hrefs: readonly string[]): void {
  expect([...currentHrefs(parseHtml(html))].sort(), 'aria-current links').toEqual([...hrefs].sort());
}

/** Page form controls (names, types, hidden values, text defaults, selected options): every Classic control is kept. */
export function expectFormControls(classicHtml: string, designHtml: string): void {
  const have = new Set(formControls(parseHtml(designHtml)));
  for (const control of formControls(parseHtml(classicHtml))) expect(have.has(control), `form control ${control}`).toBe(true);
}

/** Anchors a design adds that Classic's DOM does not carry (its section ids are storage keys; P5-I-8). */
export function expectDesignAnchors(fixture: Fixture, rendered: Extraction): void {
  for (const id of fixture.p5?.designAnchors ?? []) expect(rendered.anchors, `design anchor #${id}`).toContain(id);
}
