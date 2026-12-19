// tests | P4 parity case runner and helper self tests
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { describe, expect, it } from 'vitest';

import { FIXTURES, expectedHeadings, extractClassic, renderRoute } from './harness';
import type { Extraction, Fixture, P4RouteId, RouteCases } from './model';
import { expectBrownlow, expectNoDashWording, expectNotices, expectRowOrder } from './p3-assert';
import {
  expectNoAflDbRound, expectP4Anchors, expectP4Cells, expectP4JsonLd, expectP4Links, expectP4Segments, expectP4ShellTrail,
  expectP4Texts,
} from './p4-assert';
import { extractDesignP4 } from './p4-design';

/** The P4 assertions run for a route once its presentation replaces the stub (S2 flips the route from `'todo'` to `{}`). */
export function p4Run(
  design: string, fixture: Fixture, classic: Extraction, rendered: Extraction, html: string, declared: Exclude<RouteCases, 'todo'>,
): void {
  const route = fixture.route as P4RouteId;
  const unhooked = declared.unhookedTables ?? [];
  expect(rendered.pageIds, 'data-ds-page').toEqual([route]);
  expect(rendered.h1, 'h1').toEqual(classic.h1);
  expectP4ShellTrail(rendered, route, design);
  expectP4Cells(classic, rendered, unhooked);
  expectP4Texts(classic, rendered, unhooked);
  expectBrownlow(classic, rendered);
  expectP4Links(classic, rendered, unhooked);
  expectP4Segments(classic, rendered);
  expectRowOrder(classic, rendered, unhooked);
  expectP4Anchors(fixture, rendered);
  expectP4JsonLd(classic, rendered, fixture);
  expect(rendered.robots, 'meta robots').toEqual(classic.robots);
  expectNotices(classic, html);
  for (const heading of expectedHeadings(classic.headings, declared)) expect(rendered.headings, heading).toContain(heading);
  expectNoDashWording(html);
  if (fixture.p4?.noAflDbRound) expectNoAflDbRound(html);
}

/** What each P4 `it.todo` stands for (one line per route and design; the binding detail is the parity table). */
export const P4_TODO_TITLE = 'statistic and text cells by (table, row, column), Brownlow text, row order, links, anchors, notices, JSON-LD equal Classic';

/** The Classic side of every P4 fixture proves its declared facts, so the cases above compare a design with something known. */
export function registerP4ClassicSelfTests(): void {
  describe('P4 Classic self-test: each fixture\'s declared texts, links, positional ids and JSON-LD are read back from Classic', () => {
    for (const fixture of FIXTURES.filter((f) => f.p4)) {
      it(`${fixture.route} / ${fixture.key}`, async () => {
        const html = await renderRoute(fixture, 'classic');
        const classic = extractClassic(html, fixture);
        const p4 = fixture.p4!;
        expect(classic.jsonLd).toHaveLength(p4.jsonLd);
        for (const [key, text] of Object.entries(p4.texts ?? {})) expect(classic.p4!.texts[key], `text ${key}`).toBe(text);
        for (const [key, hrefs] of Object.entries(p4.links ?? {})) expect(classic.p4!.links[key], `links ${key}`).toEqual([...hrefs].sort());
        for (const [table, ids] of Object.entries(p4.rowIds ?? {})) expect(classic.order[`|${table}`] ?? [], `positional ids of ${table}`).toEqual(ids);
        for (const [key, segments] of Object.entries(p4.segments ?? {})) expect(classic.p4!.segments[key], `segments ${key}`).toEqual(segments);
        if (p4.noAflDbRound) expectNoAflDbRound(html);
      });
    }

    it('ISSUE-403: a Hall of Fame filter that matches nobody shows one explicit message and a clear-filters link, in Classic and all three designs, with truthful counts', async () => {
      const fixture = FIXTURES.find((f) => f.route === 'hall-of-fame' && f.key === 'filtered-empty')!;
      for (const design of ['classic', 'footy-record', 'stats-desk', 'club-archive'] as const) {
        const html = await renderRoute(fixture, design);
        expect(html, `${design} message`).toContain('No inductees match these filters');
        expect(html, `${design} clear link`).toMatch(/<a [^>]*href="\/hall-of-fame"[^>]*>Clear all filters<\/a>/);
        expect(html, `${design} no heading-only Legends table`).not.toContain('Elevated to Legend status');
        expect(html, `${design} no All inductees table`).not.toMatch(/>All inductees</);
        expect(html, `${design} truthful count line`).toMatch(/0\s*(<!-- -->)?\s*inductees, of whom/);
        // The "N inductees are coaches" sentence is not printed against an empty register.
        expect(html, `${design} no stale notice`).not.toContain('are coaches, umpires');
      }
    });

    it('ISSUE-403: with no filter applied an empty register offers no clear-filters link', async () => {
      const fixture = FIXTURES.find((f) => f.route === 'hall-of-fame' && f.key === 'filtered-empty')!;
      const unfiltered: Fixture = { ...fixture, props: () => ({ searchParams: Promise.resolve({}) }) };
      const html = await renderRoute(unfiltered, 'classic');
      expect(html).toContain('No inductees are listed');
      expect(html).not.toContain('Clear all filters');
    });
  });
}

const row = (table: string, key: string, cells: string, variant = ''): string => `<div ${variant ? `data-ds-variant="${variant}" ` : ''}data-ds-table="${table}">`
  + `<div data-ds-row="${key}">${cells}</div></div>`;
const cell = (col: string, kind: string, inner: string, extra = ''): string => `<span data-ds-col="${col}" data-ds-kind="${kind}"${extra}>${inner}</span>`;
const NR = '<span data-not-recorded=""><span aria-hidden="true">n/r</span><span class="visually-hidden">not recorded</span></span>';

/** Each helper is proved against a tiny design before any S2 case relies on it. */
export function registerP4HelperSelfTests(): void {
  describe('P4 helper self-tests (proved before S2 relies on them)', () => {
    it('reads kinds from data-ds-kind: only stat cells join the sets; text and Brownlow cells are read as text', () => {
      const read = extractDesignP4('<div data-ds-page="brownlow-index">'
        + row('leaders', '12', cell('votes', 'brownlow', '1,234') + cell('medals', 'brownlow', '—') + cell('games', 'stat', NR) + cell('rank', 'text', '0'))
        + '</div>');
      expect(read.cells.map((c) => `${c.table}|${c.row}|${c.col}|${c.kind}`)).toEqual(['leaders|12|games|null']);
      expect(read.brownlow).toEqual({ 'leaders|12|votes': '1,234', 'leaders|12|medals': '—' });
      expect(read.p4!.texts).toEqual({ 'leaders|12|rank': '0' });
      expect(() => extractDesignP4(row('leaders', '12', '<span data-ds-col="votes">1</span>'))).toThrow(/data-ds-kind/);
    });

    it('statistic cells: a missing hook, a wrong not-recorded cell and a zero printed as not recorded all fail', () => {
      const classic = extractDesignP4(row('t', '1', cell('a', 'stat', NR) + cell('b', 'stat', '0') + cell('c', 'stat', '7')));
      const same = extractDesignP4(row('t', '1', cell('a', 'stat', NR) + cell('b', 'stat', '0') + cell('c', 'stat', '7')));
      expect(() => expectP4Cells(classic, same)).not.toThrow();
      expect(() => expectP4Cells(classic, extractDesignP4(row('t', '1', cell('a', 'stat', '0') + cell('b', 'stat', '0') + cell('c', 'stat', '7'))))).toThrow();
      expect(() => expectP4Cells(classic, extractDesignP4(row('t', '1', cell('a', 'stat', NR) + cell('b', 'stat', NR) + cell('c', 'stat', '7'))))).toThrow();
      expect(() => expectP4Cells(classic, extractDesignP4(row('t', '1', cell('a', 'stat', NR) + cell('b', 'stat', '0'))))).toThrow(/not hooked/);
      expect(() => expectP4Cells(classic, extractDesignP4(row('other', '1', cell('a', 'stat', '5'))), ['t'])).not.toThrow();
    });

    it('text cells: equal ignoring whitespace, contained for list cells, never marked not recorded', () => {
      const p4 = (texts: Record<string, string>, contains: string[] = []) => ({ ...extractDesignP4('<div></div>'), p4: { texts, contains, textMarked: [], links: {}, segments: {} } });
      const classic = p4({ 't|1|round': 'R1 (AFLDB Round 7)', 't|1|notes': 'a vs b' }, ['t|1|notes']);
      const ok = extractDesignP4(row('t', '1', cell('round', 'text', 'R1  (AFLDB Round 7)') + cell('notes', 'text', 'x a vs b y')));
      expect(() => expectP4Texts(classic, ok)).not.toThrow();
      expect(() => expectP4Texts(classic, extractDesignP4(row('t', '1', cell('round', 'text', 'R1') + cell('notes', 'text', 'a vs b'))))).toThrow();
      const marked = extractDesignP4(row('t', '1', cell('round', 'text', 'R1 (AFLDB Round 7)') + cell('notes', 'text', 'a vs b', ' data-not-recorded=""')));
      expect(() => expectP4Texts(classic, marked)).toThrow(/not-recorded/);
    });

    it('Brownlow cells: exact text, and a not-recorded hook on one fails', () => {
      const classic = { ...extractDesignP4('<div></div>'), brownlow: { 'leaders|12|medals': '—' } };
      expect(() => expectBrownlow(classic, extractDesignP4(row('leaders', '12', cell('medals', 'brownlow', '—'))))).not.toThrow();
      expect(() => expectBrownlow(classic, extractDesignP4(row('leaders', '12', cell('medals', 'brownlow', NR))))).toThrow();
      expect(() => expectBrownlow(classic, extractDesignP4(row('leaders', '12', cell('medals', 'brownlow', '0'))))).toThrow();
    });

    it('links and card segments: a link missing from its own row fails, extra links and wrapping do not', () => {
      const withLinks = (links: string[], text: string) => extractDesignP4(row('t', '1', `${links.map((h) => `<a href="${h}">x</a>`).join('')}${text}`));
      const classic = { ...extractDesignP4('<div></div>'), p4: { texts: {}, contains: [], textMarked: [], links: { 't|1': ['/a', '/b'] }, segments: { 't|1': ['Carlton', '1990–2000'] } } };
      expect(() => expectP4Links(classic, withLinks(['/b', '/a', '/c'], 'Carlton · 1990–2000'))).not.toThrow();
      expect(() => expectP4Links(classic, withLinks(['/a'], ''))).toThrow(/\/b/);
      expect(() => expectP4Segments(classic, withLinks(['/a'], 'Carlton · 1990–2000'))).not.toThrow();
      expect(() => expectP4Segments(classic, withLinks(['/a'], 'Carlton only'))).toThrow();
    });

    it('the AFLDB Round string fails only where a page must print none', () => {
      expect(() => expectNoAflDbRound('<p>R5 (AFLDB Round 6)</p>')).toThrow();
      expect(() => expectNoAflDbRound('<p>R5</p>')).not.toThrow();
    });

    it('JSON-LD: present or absent exactly as Classic', () => {
      const ld = (n: number) => ({ ...extractDesignP4('<div></div>'), jsonLd: Array.from({ length: n }, () => ({ '@type': 'ItemList' })) });
      const fixture = { p4: { jsonLd: 0 } } as unknown as Fixture;
      expect(() => expectP4JsonLd(ld(0), ld(0), fixture)).not.toThrow();
      expect(() => expectP4JsonLd(ld(0), ld(1), fixture)).toThrow();
      expect(() => expectP4JsonLd(ld(1), ld(1), fixture)).toThrow();
    });

    it('shell trail: the three no-breadcrumb roots carry it in Club Archive only', () => {
      const trail = (ids: string[]) => ({ ...extractDesignP4('<div></div>'), shellTrail: ids });
      expect(() => expectP4ShellTrail(trail(['awards-index']), 'awards-index', 'club-archive')).not.toThrow();
      expect(() => expectP4ShellTrail(trail([]), 'brownlow-index', 'club-archive')).toThrow();
      expect(() => expectP4ShellTrail(trail(['award']), 'award', 'club-archive')).toThrow();
      expect(() => expectP4ShellTrail(trail([]), 'brownlow-index', 'stats-desk')).not.toThrow();
    });

    it('row order: reused from the P3 helper on a P4 table', () => {
      const classic = { ...extractDesignP4('<div></div>'), order: { '|leaders': ['3', '1'] } };
      expect(() => expectRowOrder(classic, extractDesignP4(row('leaders', '3', '') + row('leaders', '1', '')))).not.toThrow();
      expect(() => expectRowOrder(classic, extractDesignP4(row('leaders', '1', '') + row('leaders', '3', '')))).toThrow();
    });
  });
}
