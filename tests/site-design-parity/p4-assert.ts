// tests | Shared P4 parity assertion helpers for S2 cases
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { expect } from 'vitest';

import { refs } from './harness';
import { parseHtml, textOf } from './html';
import type { Extraction, Fixture, P4RouteId } from './model';
import { squash } from './p4-classic';
import { cellRef } from './fixtures-player';

/** The three P4 roots Classic renders without `Breadcrumbs`: Club Archive keeps its shell trail there (plan P4 section 2). */
export const P4_NO_BREADCRUMB_ROUTES: readonly P4RouteId[] = ['records-index', 'awards-index', 'brownlow-index'];

export function expectP4ShellTrail(rendered: Extraction, route: P4RouteId, design: string): void {
  if (design !== 'club-archive') return;
  expect(rendered.shellTrail, 'data-ds-shell-trail').toEqual(P4_NO_BREADCRUMB_ROUTES.includes(route) ? [route] : []);
}

/**
 * Statistic cells by (table, row, column), both directions: every Classic statistic cell is hooked in the design, and the
 * design's not-recorded set and zero set equal Classic's, per variant, restricted to the tables that variant renders
 * (P3-F2: keyed on table and column, never a route-wide column set).
 */
export function expectP4Cells(classic: Extraction, rendered: Extraction, unhooked: readonly string[] = []): void {
  const wanted = classic.cells.filter((c) => !unhooked.includes(c.table));
  const have = new Set(rendered.cells.map(cellRef));
  for (const cell of wanted) expect(have.has(cellRef(cell)), `statistic cell ${cellRef(cell)} is not hooked in the design`).toBe(true);
  for (const variant of [...new Set(rendered.cells.map((c) => c.variant))]) {
    const tables = new Set(rendered.cells.filter((c) => c.variant === variant).map((c) => c.table));
    const only = (list: string[]): string[] => list.filter((ref) => tables.has(ref.split('|')[0]) && !unhooked.includes(ref.split('|')[0]));
    expect(refs(rendered.cells, 'null', variant), `not recorded (${variant || 'plain'})`).toEqual(only(refs(classic.cells, 'null')));
    expect(refs(rendered.cells, 'zero', variant), `zero (${variant || 'plain'})`).toEqual(only(refs(classic.cells, 'zero')));
  }
}

/** Text cells per (table, row, column): whitespace-free equality, or containment for list-like cells; none marked not recorded. */
export function expectP4Texts(classic: Extraction, rendered: Extraction, unhooked: readonly string[] = []): void {
  const c = classic.p4!;
  const d = rendered.p4!;
  for (const [key, text] of Object.entries(c.texts)) {
    if (unhooked.includes(key.split('|')[0])) continue;
    const got = d.texts[key];
    expect(got, `text cell ${key} is not hooked in the design`).not.toBeUndefined();
    if (c.contains.includes(key)) expect(squash(got), `text cell ${key}`).toContain(squash(text));
    else expect(squash(got), `text cell ${key}`).toBe(squash(text));
  }
  expect(d.textMarked, 'a text cell carries data-not-recorded (Classic prints a plain dash there)').toEqual([]);
}

/** Per-row identity links (P3-F3): every link Classic puts on a row is on the same design row. */
export function expectP4Links(classic: Extraction, rendered: Extraction, unhooked: readonly string[] = []): void {
  for (const [key, hrefs] of Object.entries(classic.p4!.links)) {
    if (unhooked.includes(key.split('|')[0])) continue;
    const got = rendered.p4!.links[key] ?? [];
    for (const href of hrefs) expect(got, `row ${key} lacks the link ${href}`).toContain(href);
  }
}

/** Card and group rows: each Classic title or meta segment appears in the design row's visible text. */
export function expectP4Segments(classic: Extraction, rendered: Extraction): void {
  for (const [key, segments] of Object.entries(classic.p4!.segments)) {
    const got = (rendered.p4!.segments[key] ?? []).join('');
    expect(got, `row ${key} is not hooked in the design`).not.toBe('');
    for (const segment of segments) expect(got, `row ${key} text`).toContain(squash(segment));
  }
}

/** Anchors (artefact 3.2): every id the fixture declares is present in the design. */
export function expectP4Anchors(fixture: Fixture, rendered: Extraction): void {
  for (const id of fixture.anchors ?? []) expect(rendered.anchors, `anchor #${id}`).toContain(id);
}

/** JSON-LD (R9-388-06): present or absent exactly as Classic, and in the same order. */
export function expectP4JsonLd(classic: Extraction, rendered: Extraction, fixture: Fixture): void {
  expect(classic.jsonLd, 'fixture JSON-LD count').toHaveLength(fixture.p4!.jsonLd);
  expect(rendered.jsonLd, 'JSON-LD').toEqual(classic.jsonLd);
}

/** E4: no "AFLDB Round" string anywhere on a page that prints no aside (after-the-siren, record boards, nominations). */
export function expectNoAflDbRound(html: string): void {
  expect(squash(textOf(parseHtml(html), { skipHidden: true })), 'AFLDB Round aside').not.toContain('AFLDBRound');
}
