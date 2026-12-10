// tests | P3 parity case runner and helper self-tests
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { FormattedStatValue } from '@/components/site-design/primitives/StatValue';
import { LineageStrip } from '@/components/site-design/primitives/LineageStrip';
import { NotRecordedKey } from '@/components/site-design/primitives/NotRecordedKey';
import { buildClubLineage } from '@/lib/club-lineage';
import { formatPercentage } from '@/lib/format';

import { ALL_CLUBS, CLUB_FIXTURES } from './fixtures-clubs';
import { extractDesign, refs } from './harness';
import type { Extraction, Fixture, P3RouteId, RouteCases } from './model';
import {
  expectAnchors, expectBrownlow, expectEraGrouping, expectLineage, expectNoDashWording, expectNotices, expectRowOrder,
  expectShellTrail, expectTextLists,
} from './p3-assert';

/** What an S2 worker turns on per P3 route (each is one `it.todo` while the route is a stub). */
export function p3TodoTitles(route: P3RouteId): string[] {
  const common = [
    'not-recorded and zero cells equal Classic (null tested on the source value)',
    'row order equals Classic per table (copy then sort, P2PR-02)',
    'Brownlow texts equal Classic, never marked not recorded (R7-388-04)',
    'anchor ids include Classic\'s (R7-388-10)',
    'notices, empty blocks and headings equal Classic (R7-388-08)',
    'text lists keep Classic\'s name order',
    'no dash wording in any key or caption (P2PR-01)',
  ];
  if (route === 'club-hub') {
    return [...common, 'LineageStrip steps agree with the page\'s lineage and relations rows (R7-388-08)',
      'Club Archive eras group season rows by identitySlug; lineage-wide figures stay outside (R7-388-09)'];
  }
  if (route === 'club-compare' || route === 'coach-compare') return ['one h1, data-ds-page wrapper, robots tag and no dash wording (review 3.5)'];
  return common;
}

/** The P3 assertions run for a route once its presentation replaces the stub (after the generic null/zero/Brownlow/heading checks). */
export function p3Extras(
  design: string, fixture: Fixture, classic: Extraction, rendered: Extraction, html: string, declared: Exclude<RouteCases, 'todo'>,
): void {
  const route = fixture.route as P3RouteId;
  expect(rendered.robots, 'meta robots').toEqual(classic.robots);
  expectShellTrail(rendered, route, design);
  expectNoDashWording(html);
  if (route === 'club-compare' || route === 'coach-compare') return;
  expectRowOrder(classic, rendered, declared.unhookedTables);
  expectAnchors(classic, rendered);
  expectBrownlow(classic, rendered);
  expectNotices(classic, html);
  expectTextLists(classic, html);
  if (route === 'club-hub' && fixture.club) {
    expectLineage(html, fixture.club);
    if (design === 'club-archive') expectEraGrouping(html, fixture.club);
  }
}

const rowHtml = (table: string, keys: string[], variant = ''): string => `<div ${variant ? `data-ds-variant="${variant}" ` : ''}data-ds-table="${table}">`
  + keys.map((k) => `<div data-ds-row="${k}"><span data-ds-col="x">1</span></div>`).join('') + '</div>';
const extraction = (over: Partial<Extraction>): Extraction => ({
  h1: [], jsonLd: [], headings: [], cells: [], brownlow: {}, brownlowMarked: [], pageIds: [], shellTrail: [], order: {}, anchors: [],
  notices: [], textLists: {}, robots: [], ...over,
});

/** Each helper is proved against a tiny design or against the real primitive, before any S2 case relies on it. */
export function registerP3HelperSelfTests(): void {
  describe('P3 helper self-tests (proved before S2 relies on them)', () => {
    it('row order: equal passes; a reordered or missing table fails, per variant', () => {
      const classic = extraction({ order: { '|ladder': ['carlton', 'footscray', 'fitzroy'] } });
      const same = extractDesign(rowHtml('ladder', ['carlton', 'footscray', 'fitzroy']));
      expect(() => expectRowOrder(classic, same)).not.toThrow();
      expect(() => expectRowOrder(classic, extractDesign(rowHtml('ladder', ['footscray', 'carlton', 'fitzroy'])))).toThrow();
      expect(() => expectRowOrder(classic, extractDesign(rowHtml('other', ['carlton'])))).toThrow();
      expect(() => expectRowOrder(classic, extractDesign(rowHtml('other', ['carlton'])), ['ladder'])).not.toThrow();
      const cards = extractDesign(rowHtml('ladder', ['carlton', 'footscray', 'fitzroy'], 'table') + rowHtml('ladder', ['fitzroy', 'carlton'], 'cards'));
      expect(() => expectRowOrder(classic, cards)).toThrow();
    });

    it('anchors: Classic ids must be present, extra design ids are allowed', () => {
      const classic = extraction({ anchors: ['round-5', 'grand-final'] });
      expect(() => expectAnchors(classic, extraction({ anchors: ['grand-final', 'round-5', 'extra'] }))).not.toThrow();
      expect(() => expectAnchors(classic, extraction({ anchors: ['round-5'] }))).toThrow();
    });

    it('Brownlow: exact text, and never marked not recorded', () => {
      const classic = extraction({ brownlow: { 'brownlow|910': '26' } });
      expect(() => expectBrownlow(classic, extraction({ brownlow: { 'brownlow|910': '26' } }))).not.toThrow();
      expect(() => expectBrownlow(classic, extraction({ brownlow: { 'brownlow|910': '26.0' } }))).toThrow();
      expect(() => expectBrownlow(classic, extraction({ brownlow: { 'brownlow|910': '26' }, brownlowMarked: ['brownlow|910'] }))).toThrow();
    });

    it('notices and text lists: whitespace-insensitive, ordered, after the heading', () => {
      const classic = extraction({
        notices: ['No votes recorded for 1911', 'The medal was first awarded in 1924.'],
        textLists: { 'all-australian': { panel: 'All-Australian team', names: ['Linked Back', 'Unlinked Half'] } },
      });
      const good = '<div><h2>All-Australian team</h2><ul><li>Linked Back</li><li>Unlinked Half</li></ul>'
        + '<h3>No votes recorded for 1911</h3><p>The medal was first awarded in 1924.</p></div>';
      expect(() => { expectNotices(classic, good); expectTextLists(classic, good); }).not.toThrow();
      expect(() => expectNotices(classic, '<p>No votes recorded for 1911</p>')).toThrow();
      expect(() => expectTextLists(classic, good.replace('Linked Back', 'Other').replace('Unlinked Half', 'Linked Back'))).toThrow();
    });

    it('dash wording: n/r key passes; the Classic footer sentence and a dash key fail', () => {
      expect(() => expectNoDashWording(renderToStaticMarkup(createElement(NotRecordedKey, { glyph: 'nr' })))).not.toThrow();
      expect(() => expectNoDashWording(renderToStaticMarkup(createElement(NotRecordedKey, { glyph: 'dash' })))).toThrow();
      expect(() => expectNoDashWording('<p>A statistic not recorded is shown as “—”.</p>')).toThrow();
      expect(() => expectNoDashWording('<p>A dash marks a gap.</p>')).toThrow();
      expect(() => expectNoDashWording('<figure><figcaption>— not recorded here</figcaption></figure>')).toThrow();
    });

    it('LineageStrip: the real primitive agrees with the page rows, and a missing step or strip fails', () => {
      const strip = (id: number, drop = 0) => renderToStaticMarkup(createElement(LineageStrip, { steps: buildClubLineage(ALL_CLUBS, id).slice(drop) }));
      for (const key of ['fitzroy-merged', 'brisbane-lions-merged-from', 'western-bulldogs-current', 'footscray-era', 'university-folded', 'no-record']) {
        const fixture = CLUB_FIXTURES.find((f) => f.route === 'club-hub' && f.key === key)!;
        expect(() => expectLineage(strip(fixture.club!.clubId), fixture.club!), key).not.toThrow();
      }
      const fitzroy = CLUB_FIXTURES.find((f) => f.key === 'fitzroy-merged')!.club!;
      expect(() => expectLineage(strip(fitzroy.clubId, 1), fitzroy)).toThrow();
      expect(() => expectLineage('<div></div>', fitzroy)).toThrow();
      expect(buildClubLineage(ALL_CLUBS, 21)).toHaveLength(1);
      expect(buildClubLineage(ALL_CLUBS, 14).map((s) => s.clubSlug)).toEqual(['kangaroos', 'north-melbourne']);
    });

    it('era grouping: by identitySlug, never year range; lineage-wide tables stay outside', () => {
      const facts = {
        clubId: 9, clubs: ALL_CLUBS, lineage: [], relations: [], premierships: [{ year: 1954 }], clubRecordName: 'Western Bulldogs',
        seasons: [{ season: 2016, identitySlug: 'western-bulldogs' }, { season: 1954, identitySlug: 'footscray' }],
      };
      const era = (slug: string, body: string) => `<section data-ds-era="${slug}">${body}</section>`;
      const good = era('western-bulldogs', rowHtml('season-history', ['2016'])) + era('footscray', rowHtml('season-history', ['1954']) + rowHtml('premierships', ['1954']))
        + rowHtml('players', ['901']);
      expect(() => expectEraGrouping(`<div>${good}</div>`, facts)).not.toThrow();
      const byRange = era('western-bulldogs', rowHtml('season-history', ['2016', '1954'])) + era('footscray', '');
      expect(() => expectEraGrouping(`<div>${byRange}</div>`, facts)).toThrow();
      const wide = era('western-bulldogs', rowHtml('season-history', ['2016']) + rowHtml('games-leaders', ['901'])) + era('footscray', rowHtml('season-history', ['1954']));
      expect(() => expectEraGrouping(`<div>${wide}</div>`, facts)).toThrow();
      expect(() => expectEraGrouping('<div></div>', facts)).toThrow();
    });

    it('shell trail: the six no-breadcrumb roots carry it in Club Archive only', () => {
      expect(() => expectShellTrail(extraction({ shellTrail: ['seasons-index'] }), 'seasons-index', 'club-archive')).not.toThrow();
      expect(() => expectShellTrail(extraction({ shellTrail: [] }), 'seasons-index', 'club-archive')).toThrow();
      expect(() => expectShellTrail(extraction({ shellTrail: ['venue'] }), 'venue', 'club-archive')).toThrow();
      expect(() => expectShellTrail(extraction({ shellTrail: [] }), 'seasons-index', 'footy-record')).not.toThrow();
    });

    it('a percentage held as string or null: the real primitive tests the source before converting', () => {
      const cell = (source: string | null) => `<table data-ds-table="ladder"><tr data-ds-row="x"><td data-ds-col="percentage">`
        + `${renderToStaticMarkup(createElement(FormattedStatValue, { source, format: formatPercentage }))}</td></tr></table>`;
      expect(refs(extractDesign(cell(null)).cells, 'null')).toEqual(['ladder|x|percentage']);
      expect(refs(extractDesign(cell('0.0')).cells, 'null')).toEqual([]);
      expect(refs(extractDesign(cell('0.0')).cells, 'zero')).toEqual([]);
      // The trap the harness exists to catch: Number(null) is 0, so a converting design would print a recorded-looking 0.0.
      expect(Number(null).toFixed(1)).toBe('0.0');
      expect(refs(extractDesign(cell(Number(null).toFixed(1))).cells, 'null')).toEqual([]);
    });
  });
}
