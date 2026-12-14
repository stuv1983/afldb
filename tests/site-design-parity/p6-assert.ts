// tests | Shared P6 parity assertion helpers for AFLW about and privacy cases
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { expect } from 'vitest';

import { refs } from './harness';
import { closest, findAll, parseHtml, textOf, type HNode } from './html';
import type { Extraction, Fixture, P6RouteId } from './model';
import { visibleText } from './p3-assert';
import { extractDesignP4 } from './p4-design';
import { hrefsIn, squash } from './p4-classic';
import { isSignedText } from './p6-classic';

/**
 * The roots Classic renders without `Breadcrumbs`: Club Archive keeps its shell trail attribute there (P6-I-6, R7-388-11). `/privacy`
 * is one of them: its root carries the attribute although the shell draws no trail on it (declared exception, no `nav.ts` edit).
 */
export const P6_NO_BREADCRUMB_ROUTES: readonly P6RouteId[] = [
  'aflw-home', 'aflw-clubs', 'aflw-match-search', 'aflw-players', 'aflw-seasons', 'aflw-venues', 'privacy',
];

export function expectP6ShellTrail(rendered: Extraction, route: P6RouteId, design: string): void {
  if (design !== 'club-archive') return;
  expect(rendered.shellTrail, 'data-ds-shell-trail').toEqual(P6_NO_BREADCRUMB_ROUTES.includes(route) ? [route] : []);
}

/** A design render reduced through the P4 hook contract, plus the columns each table prints (so an omitted column is provable). */
export function extractDesignP6(html: string): Extraction {
  const out = extractDesignP4(html);
  const columns: Record<string, string[]> = {};
  for (const cell of findAll(parseHtml(html), (n) => 'data-ds-col' in n.attrs)) {
    const table = closest(cell, (p) => 'data-ds-table' in p.attrs)?.attrs['data-ds-table'];
    if (table === undefined) continue;
    (columns[table] ??= []).push(cell.attrs['data-ds-col']);
  }
  for (const key of Object.keys(columns)) columns[key] = [...new Set(columns[key])];
  out.p6 = { absent: {}, signed: {}, columns, seasonLabels: [] };
  return out;
}

/**
 * The `absent`, `signed` and `omitted` kinds, by (table, row, column): an absent cell keeps Classic's text and carries no
 * `data-not-recorded` (also enforced for every text cell by `expectP4Texts`); a signed cell keeps its minus; a column
 * Classic omits is omitted, and a column Classic prints is printed. Tables a route leaves unhooked are skipped.
 */
export function expectP6Kinds(classic: Extraction, rendered: Extraction, unhooked: readonly string[] = []): void {
  const skip = (key: string): boolean => unhooked.includes(key.split('|')[0]);
  for (const [key, text] of Object.entries(classic.p6!.absent)) {
    if (skip(key)) continue;
    expect(squash(rendered.p4!.texts[key] ?? '\u0000'), `absent cell ${key} keeps Classic's text`).toBe(squash(text));
    expect(rendered.p4!.textMarked, `absent cell ${key} must not carry data-not-recorded`).not.toContain(key);
  }
  for (const [key, text] of Object.entries(classic.p6!.signed)) {
    if (skip(key)) continue;
    const got = rendered.p4!.texts[key] ?? '';
    expect(isSignedText(got.replace(/\s+/g, '')), `signed cell ${key} keeps its minus (got "${got}")`).toBe(true);
    expect(squash(got), `signed cell ${key}`).toBe(squash(text));
  }
  for (const [table, columns] of Object.entries(classic.p6!.columns)) {
    if (unhooked.includes(table)) continue;
    const got = rendered.p6?.columns[table] ?? [];
    expect(got.length, `the design renders no hooked cells for Classic table "${table}"`).toBeGreaterThan(0);
    for (const col of columns) expect(got, `column ${table}|${col} is printed in Classic`).toContain(col);
    for (const col of got) expect(columns, `column ${table}|${col} is omitted in Classic`).toContain(col);
  }
}

/** Season labels (from `season_key`; two seasons in 2022): every label Classic prints is in the design's visible text. */
export function expectSeasonLabels(classic: Extraction, html: string, fixture: Fixture): void {
  const text = visibleText(parseHtml(html));
  for (const label of [...classic.p6!.seasonLabels, ...(fixture.p6?.seasonLabels ?? [])]) expect(text, `season label: ${label}`).toContain(squash(label));
}

/** Anchors a design adds that Classic's DOM does not carry (ReorderableSections ids on the four detail pages; P6-I-7). */
export function expectP6DesignAnchors(fixture: Fixture, rendered: Extraction): void {
  for (const id of fixture.p6?.designAnchors ?? []) expect(rendered.anchors, `design anchor #${id}`).toContain(id);
}

export const MENS_TOKENS = ['Brownlow', 'Coleman', 'Draft', 'VFL', 'Hall of Fame', 'Rising Star'] as const;
export const mensTokensIn = (html: string): string[] => {
  const text = textOf(parseHtml(html), { skipHidden: true });
  return MENS_TOKENS.filter((token) => text.includes(token));
};
/** Hrefs under the AFL (men's competition) path families. `/aflw/...` never matches, and `/` alone is Classic's own AFL card. */
const AFL_PATH = /^\/(players|clubs|seasons|matches|venues|coaches|records|awards|brownlow|draft)(\/|\?|$)/;
export const aflHrefsIn = (html: string): string[] => [...new Set(hrefsIn(parseHtml(html)).filter((href) => AFL_PATH.test(href)))].sort();

/** P6-I-4 rendered check: no men's-competition label and no AFL path in a design that Classic's same instance does not have. */
export function expectNoAflLeak(classicHtml: string, html: string): void {
  const classicTokens = mensTokensIn(classicHtml);
  for (const token of mensTokensIn(html)) expect(classicTokens, `men's competition token "${token}" in an AFLW page`).toContain(token);
  const classicHrefs = aflHrefsIn(classicHtml);
  for (const href of aflHrefsIn(html)) expect(classicHrefs, `AFL path ${href} in an AFLW page`).toContain(href);
}

const OUTLINE_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'a', 'th', 'li', 'p', 'caption', 'summary', 'code', 'strong', 'em']);
/** Element order kept: each outline element's tag, the link target and the normalised own text, in document order. */
export function outlineOf(html: string): string[] {
  const out: string[] = [];
  const visit = (node: HNode): void => {
    if (OUTLINE_TAGS.has(node.tag) && !(node.tag === 'a' && (node.attrs.class ?? '').split(/\s+/).includes('skip-link'))) {
      out.push(`${node.tag}${node.tag === 'a' ? `[${node.attrs.href ?? ''}${node.attrs.target ? `|${node.attrs.target}` : ''}${node.attrs.rel ? `|${node.attrs.rel}` : ''}]` : ''}:${squash(textOf(node, { skipHidden: true }))}`);
    }
    for (const child of node.children) if (typeof child !== 'string') visit(child);
  };
  visit(parseHtml(html));
  return out;
}

/** `/about` and `/privacy` (P6-I-5): the normalised text equals Classic's and the outline (tags, links, order) is unchanged. */
export function expectStaticText(classicHtml: string, html: string): void {
  expect(visibleText(parseHtml(html)), 'normalised page text').toBe(visibleText(parseHtml(classicHtml)));
  expect(outlineOf(html), 'outline: headings, paragraphs, list items, links, in Classic order').toEqual(outlineOf(classicHtml));
}

/** Rendered `set` helper kept for the cases module (the Classic not-recorded set of a fixture). */
export const notRecordedRefs = (classic: Extraction): string[] => refs(classic.cells, 'null');
