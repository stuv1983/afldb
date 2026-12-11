// tests | Shared P3 parity assertion helpers for S2 cases
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { expect } from 'vitest';

import { buildClubLineage } from '@/lib/club-lineage';

import { clean, closest, findAll, parseHtml, textOf, type HNode } from './html';
import type { ClubFacts, Extraction, P3RouteId } from './model';

/** The six P3 roots Classic renders without `Breadcrumbs`: Club Archive keeps its shell trail there (R7-388-11). */
export const NO_BREADCRUMB_ROUTES: readonly P3RouteId[] = [
  'seasons-index', 'clubs-index', 'venues-index', 'coaches-index', 'club-compare', 'coach-compare',
];

/** Club hub tables that are lineage-wide figures: never inside one era block (R7-388-09, review 3.6 item 6). */
export const LINEAGE_WIDE_TABLES: readonly string[] = [
  'club-totals', 'games-leaders', 'goalkicking-leaders', 'players', 'premiership-players', 'brownlow-medallists',
  'coach-records', 'club-records',
];

const squash = (text: string): string => text.replace(/\s+/g, '');
/** What a reader sees of a design page: visually hidden text out, whitespace removed (JSX spacing never fails a comparison). */
export const visibleText = (root: HNode): string => squash(textOf(root, { skipHidden: true }));

/** Row order (copy-then-sort rule, P2PR-02): each Classic table's row keys equal the design's `data-ds-row` sequence, per variant. */
export function expectRowOrder(classic: Extraction, rendered: Extraction, unhooked: readonly string[] = []): void {
  for (const [key, rows] of Object.entries(classic.order)) {
    const table = key.slice(1);
    if (unhooked.includes(table)) continue;
    const groups = Object.entries(rendered.order).filter(([k]) => k.endsWith(`|${table}`));
    expect(groups.length, `the design renders no hooked rows for Classic table "${table}"`).toBeGreaterThan(0);
    for (const [variantKey, designRows] of groups) expect(designRows, `row order of "${table}" (${variantKey})`).toEqual(rows);
  }
}

/** Anchors (R7-388-10): every in-page id Classic emits is present in the design. */
export function expectAnchors(classic: Extraction, rendered: Extraction): void {
  for (const id of classic.anchors) expect(rendered.anchors, `anchor #${id}`).toContain(id);
}

/** Brownlow (R7-388-04): Classic's exact text per figure, never marked not recorded. */
export function expectBrownlow(classic: Extraction, rendered: Extraction): void {
  for (const [key, text] of Object.entries(classic.brownlow)) expect(rendered.brownlow[key], `Brownlow text ${key}`).toBe(text);
  expect(rendered.brownlowMarked, 'a Brownlow cell carries data-not-recorded').toEqual([]);
}

/** Notices and empty blocks (R7-388-08): every Classic text appears in the design's visible text. */
export function expectNotices(classic: Extraction, html: string): void {
  const text = visibleText(parseHtml(html));
  for (const notice of classic.notices) expect(text, `notice: ${notice}`).toContain(squash(notice));
}

/** Text lists (no hooks): Classic's names appear in Classic's order after the section heading. */
export function expectTextLists(classic: Extraction, html: string): void {
  const text = visibleText(parseHtml(html));
  for (const [id, list] of Object.entries(classic.textLists)) {
    let at = Math.max(0, text.indexOf(squash(list.panel)));
    for (const name of list.names) {
      const found = text.indexOf(squash(name), at);
      expect(found, `list "${id}": "${name}" after position ${at}`).toBeGreaterThanOrEqual(0);
      at = found + squash(name).length;
    }
  }
}

/** Dash wording (P2PR-01): a design key, caption or note says `n/r`, never that a dash means not recorded. */
export function expectNoDashWording(html: string): void {
  const root = parseHtml(html);
  const text = textOf(root, { skipHidden: true });
  expect(text).not.toMatch(/shown as\s*[“"']?\s*—/i);
  expect(text).not.toMatch(/\bdash(es)?\b/i);
  expect(text).not.toMatch(/—\s*(means|=|is)\s+not\s+recorded/i);
  const notes = findAll(root, (n) => 'data-ds-nr-key' in n.attrs || n.tag === 'caption' || n.tag === 'figcaption');
  for (const note of notes) {
    const t = clean(textOf(note, { skipHidden: true }));
    expect(/—/.test(t) && /not rec/i.test(t), `key or caption describes a dash as not recorded: ${t}`).toBe(false);
  }
}

export const lineageSlugs = (html: string): string[] => findAll(parseHtml(html), (n) => 'data-ds-lineage-slug' in n.attrs)
  .map((n) => n.attrs['data-ds-lineage-slug']);

/** `LineageStrip` steps agree with the page's `lineage` and `relations` rows (review 3.6 item 2). */
export function expectLineage(html: string, facts: ClubFacts): void {
  const steps = buildClubLineage(facts.clubs, facts.clubId);
  const slugs = lineageSlugs(html);
  if (steps.length < 2) {
    expect(slugs, 'a club with no predecessor or successor has no strip').toEqual([]);
    return;
  }
  expect(slugs).toEqual(steps.map((s) => s.clubSlug));
  for (const row of facts.lineage) expect(slugs, `lineage row ${row.slug}`).toContain(row.slug);
  for (const rel of facts.relations) if (rel.slug !== null) expect(slugs, `relation ${rel.slug}`).toContain(rel.slug);
}

/** Club Archive eras (review 3.6 items 5-7): grouped by `identitySlug`, lineage-wide figures outside every era. */
export function expectEraGrouping(html: string, facts: ClubFacts): void {
  const root = parseHtml(html);
  const eras = findAll(root, (n) => 'data-ds-era' in n.attrs);
  // Rows per `data-ds-variant` (a SeasonCards history renders each season in its table and its cards variant, V-CA-05):
  // every variant must hold the era's rows exactly once, so a duplicated row inside one variant still fails.
  const rowsIn = (era: HNode, table: string): Map<string, string[]> => {
    const byVariant = new Map<string, string[]>();
    for (const n of findAll(era, (m) => 'data-ds-row' in m.attrs && closest(m, (p) => p.attrs['data-ds-table'] === table) !== null)) {
      const variant = closest(n, (p) => 'data-ds-variant' in p.attrs)?.attrs['data-ds-variant'] ?? '';
      const rows = byVariant.get(variant) ?? [];
      rows.push(n.attrs['data-ds-row']);
      byVariant.set(variant, rows);
    }
    return byVariant;
  };

  if (new Set(facts.seasons.map((s) => s.identitySlug)).size > 1) {
    expect(eras.length, 'a club with several identities shows one era block per identity').toBeGreaterThan(0);
  }
  const seen: string[] = [];
  for (const era of eras) {
    const slug = era.attrs['data-ds-era'];
    const expected = facts.seasons.filter((s) => s.identitySlug === slug).map((s) => String(s.season)).sort();
    const variants = [...rowsIn(era, 'season-history').entries()];
    if (variants.length === 0) expect([], `season rows of era ${slug}`).toEqual(expected);
    for (const [variant, rows] of variants) expect([...rows].sort(), `season rows of era ${slug} (${variant || 'no variant'})`).toEqual(expected);
    seen.push(...(variants[0]?.[1] ?? []));
    for (const rows of rowsIn(era, 'premierships').values()) {
      for (const year of rows) expect(expected, `premiership ${year} outside era ${slug}`).toContain(year);
    }
  }
  if (eras.length > 0) expect(seen.sort(), 'every season sits in exactly one era').toEqual(facts.seasons.map((s) => String(s.season)).sort());
  for (const table of findAll(root, (n) => LINEAGE_WIDE_TABLES.includes(n.attrs['data-ds-table'] ?? ''))) {
    expect(closest(table, (p) => 'data-ds-era' in p.attrs), `${table.attrs['data-ds-table']} sits inside an era block`).toBeNull();
  }
}

/** Club Archive: the six roots with no Classic `Breadcrumbs` carry `data-ds-shell-trail`; the others do not (R7-388-11). */
export function expectShellTrail(rendered: Extraction, route: P3RouteId, design: string): void {
  if (design !== 'club-archive') return;
  expect(rendered.shellTrail, 'data-ds-shell-trail').toEqual(NO_BREADCRUMB_ROUTES.includes(route) ? [route] : []);
}
