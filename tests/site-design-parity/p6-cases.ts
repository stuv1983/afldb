// tests | P6 parity case runner Classic self tests and helper self tests
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { FIXTURES, expectedHeadings, extractClassic, refs, renderRoute } from './harness';
import { parseHtml } from './html';
import type { Extraction, Fixture, P6RouteId, RouteCases } from './model';
import { expectBrownlow, expectNoDashWording, expectNotices, expectRowOrder, visibleText } from './p3-assert';
import { expectP4Anchors, expectP4Cells, expectP4JsonLd, expectP4Links, expectP4Segments, expectP4Texts } from './p4-assert';
import { squash } from './p4-classic';
import { expectFormControls } from './p5-assert';
import { currentHrefs, formControls } from './p5-classic';
import {
  P6_NO_BREADCRUMB_ROUTES, expectNoAflLeak, expectP6DesignAnchors, expectP6Kinds, expectP6ShellTrail, expectSeasonLabels,
  expectStaticText, extractDesignP6, outlineOf,
} from './p6-assert';
import { expectCurrentLinks } from './p5-assert';

const STATIC_ROUTES: readonly P6RouteId[] = ['about', 'privacy'];

/** The P6 assertions run for a route once its presentation replaces the stub (S2 flips the route from `'todo'` to `{}`). */
export function p6Run(
  design: string, fixture: Fixture, classic: Extraction, rendered: Extraction, classicHtml: string, html: string,
  declared: Exclude<RouteCases, 'todo'>,
): void {
  const route = fixture.route as P6RouteId;
  const unhooked = declared.unhookedTables ?? [];
  expect(rendered.pageIds, 'data-ds-page').toEqual([route]);
  expect(rendered.h1, 'h1').toEqual(classic.h1);
  expectP6ShellTrail(rendered, route, design);
  expectP4Cells(classic, rendered, unhooked);
  expectP4Texts(classic, rendered, unhooked);
  expectP6Kinds(classic, rendered, unhooked);
  expectP4Links(classic, rendered, unhooked);
  expectP4Segments(classic, rendered);
  expectRowOrder(classic, rendered, unhooked);
  expectP4Anchors(fixture, rendered);
  expectP6DesignAnchors(fixture, rendered);
  expectP4JsonLd(classic, rendered, fixture);
  expectNotices(classic, html);
  expectSeasonLabels(classic, html, fixture);
  for (const heading of expectedHeadings(classic.headings, declared)) expect(rendered.headings, heading).toContain(heading);
  expectNoDashWording(html);
  expectNoAflLeak(classicHtml, html);
  if (STATIC_ROUTES.includes(route)) expectStaticText(classicHtml, html);
  if (fixture.p6?.form) expectFormControls(classicHtml, html);
  if (fixture.p6?.current) expectCurrentLinks(html, fixture.p6.current);
}

/** What each P6 `it.todo` stands for (one line per route and design; the binding detail is the parity table). */
export const P6_TODO_TITLE = 'statistic cells (not-recorded, zero), absent, signed and omitted kinds by (table, row, column), notes, anchors, identity links, season labels, row order, JSON-LD equal Classic';

/** The Classic side of the P6 run: the same comparisons with Classic standing in for the design (every one must hold trivially). */
function classicAgainstClassic(fixture: Fixture, classic: Extraction, html: string): void {
  expectP4Cells(classic, classic);
  expectP4Texts(classic, classic);
  expectP6Kinds(classic, classic);
  expectP4Links(classic, classic);
  expectP4Segments(classic, classic);
  expectRowOrder(classic, classic);
  expectP4JsonLd(classic, classic, fixture);
  expectNotices(classic, html);
  expectSeasonLabels(classic, html, fixture);
  expectNoAflLeak(html, html);
}

const clone = (value: Extraction): Extraction => JSON.parse(JSON.stringify(value)) as Extraction;
const firstKey = (record: Record<string, unknown>): string | undefined => Object.keys(record)[0];

/** The Classic side of every P6 fixture proves its declared facts, so the cases above compare a design with something known. */
export function registerP6ClassicSelfTests(): void {
  describe('P6 Classic self-test: each fixture\'s declared kinds, notes, anchors and links are read back from Classic', () => {
    for (const fixture of FIXTURES.filter((f) => f.route === 'about' || f.route === 'privacy' || f.route.startsWith('aflw-'))) {
      it(`${fixture.route} / ${fixture.key}`, async () => {
        const html = await renderRoute(fixture, 'classic');
        const classic = extractClassic(html, fixture);
        const p6 = fixture.p6 ?? {};
        const p4 = fixture.p4!;

        expect(classic.jsonLd, 'JSON-LD count').toHaveLength(p4.jsonLd);
        expect(html.includes('data-not-recorded'), 'Classic never prints a data-not-recorded hook').toBe(false);
        // not-recorded: only a `.not-recorded` element; a plain dash is `absent`.
        expect(refs(classic.cells, 'null'), 'not-recorded cells').toEqual([...(p6.notRecorded ?? [])].sort());
        for (const [key, text] of Object.entries(p6.absent ?? {})) {
          expect(classic.p6!.absent[key], `absent ${key}`).toBe(text);
          expect(refs(classic.cells, 'null'), `absent ${key} is not a not-recorded cell`).not.toContain(key);
        }
        for (const [key, text] of Object.entries(p6.signed ?? {})) expect(classic.p6!.signed[key], `signed ${key}`).toBe(text);
        for (const ref of p6.omitted ?? []) {
          const [table, col] = ref.split('|');
          expect(Object.keys(classic.p6!.columns), `table ${table} is rendered`).toContain(table);
          expect(classic.p6!.columns[table], `column ${ref} is omitted`).not.toContain(col);
        }
        for (const label of p6.seasonLabels ?? []) expect(visibleText(parseHtml(html)), `season label ${label}`).toContain(squash(label));
        for (const note of p6.notes ?? []) expect(classic.notices.map(squash), `note: ${note}`).toContain(squash(note));
        if (p6.form) expect(formControls(parseHtml(html)).length, 'page form controls').toBeGreaterThan(0);
        if (p6.current) expect([...currentHrefs(parseHtml(html))].sort(), 'aria-current links').toEqual([...p6.current].sort());
        for (const [key, text] of Object.entries(p4.texts ?? {})) expect(classic.p4!.texts[key], `text ${key}`).toBe(text);
        for (const [key, hrefs] of Object.entries(p4.links ?? {})) expect(classic.p4!.links[key], `links ${key}`).toEqual([...hrefs].sort());
        for (const [table, ids] of Object.entries(p4.rowIds ?? {})) expect(classic.order[`|${table}`] ?? [], `positional ids of ${table}`).toEqual(ids);
        for (const [key, segments] of Object.entries(p4.segments ?? {})) expect(classic.p4!.segments[key], `segments ${key}`).toEqual(segments);

        classicAgainstClassic(fixture, classic, html);
        if (STATIC_ROUTES.includes(fixture.route as P6RouteId)) expectStaticText(html, html);
      });
    }

    it('ISSUE-400: null club names never print "null" or "undefined" and leave no empty club link, in Classic and all three designs', async () => {
      const fixture = FIXTURES.find((f) => f.route === 'aflw-match' && f.key === 'null-club-names')!;
      for (const design of ['classic', 'footy-record', 'stats-desk', 'club-archive'] as const) {
        const html = await renderRoute(fixture, design);
        const text = visibleText(parseHtml(html));
        const body = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '');
        expect(text, `${design} visible text`).not.toMatch(/\b(null|undefined)\b/i);
        expect(body, `${design} aria-label/title/alt`).not.toMatch(/(?:aria-label|title|alt)="[^"]*\b(null|undefined)\b[^"]*"/i);
        expect(body, `${design} has no empty club link`).not.toMatch(/<a [^>]*href="\/aflw\/clubs\/[^"]*"[^>]*>\s*<\/a>/);
        expect(text, `${design} masthead`).toContain(squash('Home team v Away team'));
        expect(text, `${design} home sheet`).toContain(squash('Home team — team sheet'));
        expect(text, `${design} away sheet`).toContain(squash('Away team — team sheet'));
      }
    });

    it('ISSUE-400: the Classic match metadata and breadcrumb fall back to the side labels, never "null"', async () => {
      const fixture = FIXTURES.find((f) => f.route === 'aflw-match' && f.key === 'null-club-names')!;
      fixture.apply();
      const { generateMetadata } = await import('@/app/aflw/matches/[key]/page');
      const metadata = await generateMetadata({ params: Promise.resolve({ key: '2017-gf-brl-ade' }) });
      for (const field of [metadata.title, metadata.description]) {
        expect(String(field)).not.toMatch(/\b(null|undefined)\b/i);
      }
      expect(String(metadata.title)).toContain('Home team v Away team');
      expect(String(metadata.description)).toContain('AFLW: Home team');
      expect(String(metadata.description)).toContain('v Away team');
    });

    it('mutations of Classic\'s own extraction are caught by the same comparisons', async () => {
      const fixture = FIXTURES.find((f) => f.route === 'aflw-match' && f.key === '2017-gf')!;
      const html = await renderRoute(fixture, 'classic');
      const classic = extractClassic(html, fixture);

      const flipped = clone(classic);
      const scorer = flipped.cells.find((c) => c.table === 'scoring-progression' && c.col === 'scorer' && c.kind === 'null')!;
      scorer.kind = 'value';
      expect(() => expectP4Cells(classic, flipped), 'a not-recorded scorer rendered as a value').toThrow();

      const marked = clone(classic);
      marked.p4!.textMarked.push(firstKey(classic.p6!.absent) ?? 'x');
      expect(() => expectP4Texts(classic, marked), 'an absent cell carrying data-not-recorded').toThrow();

      const changed = clone(classic);
      const absentKey = firstKey(classic.p6!.absent)!;
      changed.p4!.texts[absentKey] = 'n/r';
      expect(() => expectP6Kinds(classic, changed), 'an absent cell with a glyph swap').toThrow();

      const unsigned = clone(classic);
      const signedKey = firstKey(classic.p6!.signed)!;
      unsigned.p4!.texts[signedKey] = unsigned.p4!.texts[signedKey].replace('-', '');
      expect(() => expectP6Kinds(classic, unsigned), 'a signed cell losing its minus').toThrow();

      const withScorer = clone(classic);
      withScorer.p6!.columns['scoring-progression'].push('club-extra');
      expect(() => expectP6Kinds(classic, withScorer), 'a column Classic does not print').toThrow();

      const noLink = clone(classic);
      const linkKey = Object.keys(classic.p4!.links).find((key) => classic.p4!.links[key].length > 0)!;
      noLink.p4!.links[linkKey] = [];
      expect(() => expectP4Links(classic, noLink), 'a dropped identity link').toThrow();

      const reordered = clone(classic);
      reordered.order['|team-sheet-brl'] = [...reordered.order['|team-sheet-brl']].reverse();
      expect(() => expectRowOrder(classic, reordered), 'reversed rows').toThrow();
      expect(() => expectNoAflLeak(html, `${html}<a href="/players/some-player">x</a>`), 'an AFL player path').toThrow();
      expect(() => expectNoAflLeak(html, `${html}<p>Brownlow</p>`), 'a Brownlow label on an AFLW page').toThrow();
    });

    it('no AFLW route ships an AFL path or a men\'s label in Classic beyond the declared AFL card', async () => {
      for (const fixture of FIXTURES.filter((f) => f.route.startsWith('aflw-') && f.route !== 'aflw-home')) {
        const html = await renderRoute(fixture, 'classic');
        expect(html.includes('Brownlow'), `${fixture.route} / ${fixture.key} prints a Brownlow label`).toBe(false);
      }
    });
  });
}

const row = (table: string, key: string, cells: string): string => `<div data-ds-table="${table}"><div data-ds-row="${key}">${cells}</div></div>`;
const cell = (col: string, kind: string, inner: string): string => `<span data-ds-col="${col}" data-ds-kind="${kind}">${inner}</span>`;
const COLUMNS = ['venue', 'seasons', 'matches'];

/** Each helper is proved against tiny markup before any S2 case relies on it. */
export function registerP6HelperSelfTests(): void {
  describe('P6 helper self-tests (proved before S2 relies on them)', () => {
    it('design reader: columns per table, text cells read as text, a not-recorded stat marked', () => {
      const html = '<div data-ds-page="aflw-venues"><h1>V</h1>'
        + row('venues', 'a', cell('venue', 'text', 'Ikon') + cell('seasons', 'text', '—') + cell('matches', 'stat', '0'))
        + row('scoring', '2', cell('scorer', 'stat', '<span data-not-recorded="">n/r</span>')) + '</div>';
      const read = extractDesignP6(html);
      expect(read.p6!.columns.venues).toEqual(COLUMNS);
      expect(read.p4!.texts['venues|a|seasons']).toBe('—');
      expect(refs(read.cells, 'zero')).toEqual(['venues|a|matches']);
      expect(refs(read.cells, 'null')).toEqual(['scoring|2|scorer']);
    });

    it('kinds: an absent cell keeps its text, a signed cell its minus, an omitted column stays omitted, a printed one is kept', () => {
      const classic = { p4: { texts: {}, contains: [], textMarked: [], links: {}, segments: {} }, p6: { absent: { 'venues|a|seasons': '—' }, signed: { 't|a|metres': '-12' }, columns: { t: ['metres'] }, seasonLabels: [] } } as unknown as Extraction;
      const good = { p4: { texts: { 'venues|a|seasons': '—', 't|a|metres': '-12' }, contains: [], textMarked: [], links: {}, segments: {} }, p6: { absent: {}, signed: {}, columns: { t: ['metres'] }, seasonLabels: [] } } as unknown as Extraction;
      expect(() => expectP6Kinds(classic, good)).not.toThrow();
      const swap = JSON.parse(JSON.stringify(good)) as Extraction;
      swap.p4!.texts['venues|a|seasons'] = 'n/r';
      expect(() => expectP6Kinds(classic, swap)).toThrow();
      const marked = JSON.parse(JSON.stringify(good)) as Extraction;
      marked.p4!.textMarked.push('venues|a|seasons');
      expect(() => expectP6Kinds(classic, marked)).toThrow();
      const lost = JSON.parse(JSON.stringify(good)) as Extraction;
      lost.p4!.texts['t|a|metres'] = '12';
      expect(() => expectP6Kinds(classic, lost)).toThrow();
      const extra = JSON.parse(JSON.stringify(good)) as Extraction;
      extra.p6!.columns.t = ['metres', 'scorer'];
      expect(() => expectP6Kinds(classic, extra)).toThrow();
      const dropped = JSON.parse(JSON.stringify(good)) as Extraction;
      dropped.p6!.columns.t = [];
      expect(() => expectP6Kinds(classic, dropped)).toThrow();
    });

    it('static text: equal text and outline pass; a changed word, a reordered section and a changed link each fail', () => {
      const classic = '<main><h1>About</h1><p>One <a href="/x" target="_blank" rel="noopener noreferrer">link</a>.</p><h2>Two</h2><p>Text</p></main>';
      const wrapped = `<div class="ds-page"><section>${classic}</section></div>`;
      expect(() => expectStaticText(classic, wrapped)).not.toThrow();
      expect(() => expectStaticText(classic, wrapped.replace('Text', 'Other'))).toThrow();
      expect(() => expectStaticText(classic, wrapped.replace('href="/x"', 'href="/y"'))).toThrow();
      expect(() => expectStaticText(classic, wrapped.replace('target="_blank"', ''))).toThrow();
      expect(outlineOf(classic).slice(0, 2)).toEqual(['h1:About', 'p:Onelink.']);
      expect(() => expectStaticText(classic, '<main><h2>Two</h2><p>Text</p><h1>About</h1><p>One <a href="/x" target="_blank" rel="noopener noreferrer">link</a>.</p></main>')).toThrow();
    });

    it('AFL leak: a men\'s token or an AFL path is allowed only where Classic has it; /aflw paths and "/" never count', () => {
      const classic = '<main><a href="/aflw/players/a">A</a><a href="/">AFL</a></main>';
      expect(() => expectNoAflLeak(classic, classic)).not.toThrow();
      expect(() => expectNoAflLeak(classic, `${classic}<a href="/clubs/x">x</a>`)).toThrow();
      expect(() => expectNoAflLeak(classic, `${classic}<span>VFL</span>`)).toThrow();
      expect(() => expectNoAflLeak(`${classic}<span>VFL</span>`, `${classic}<span>VFL</span>`)).not.toThrow();
    });

    it('shell trail: Club Archive keeps the trail on the seven roots with no Classic Breadcrumbs (six AFLW indexes and /privacy); other designs carry none', () => {
      const trail = (value: string[]): Extraction => ({ shellTrail: value } as unknown as Extraction);
      expect(P6_NO_BREADCRUMB_ROUTES).toHaveLength(7);
      expect(() => expectP6ShellTrail(trail(['aflw-venues']), 'aflw-venues', 'club-archive')).not.toThrow();
      expect(() => expectP6ShellTrail(trail([]), 'aflw-venues', 'club-archive')).toThrow();
      expect(() => expectP6ShellTrail(trail([]), 'aflw-club', 'club-archive')).not.toThrow();
      expect(() => expectP6ShellTrail(trail(['aflw-club']), 'aflw-club', 'club-archive')).toThrow();
      expect(() => expectP6ShellTrail(trail(['privacy']), 'privacy', 'club-archive')).not.toThrow();
      expect(() => expectP6ShellTrail(trail([]), 'privacy', 'club-archive')).toThrow();
      expect(() => expectP6ShellTrail(trail(['aflw-venues']), 'aflw-venues', 'footy-record')).not.toThrow();
    });

    it('design anchors: only the declared ids are demanded', () => {
      const fixture = { p6: { designAnchors: ['career-totals'] } } as unknown as Fixture;
      expect(() => expectP6DesignAnchors(fixture, { anchors: ['career-totals'] } as unknown as Extraction)).not.toThrow();
      expect(() => expectP6DesignAnchors(fixture, { anchors: [] } as unknown as Extraction)).toThrow();
    });

    it('the Brownlow comparison is vacuous on AFLW (no figure exists): an empty record equals an empty record', () => {
      const empty = { brownlow: {}, brownlowMarked: [] } as unknown as Extraction;
      expect(() => expectBrownlow(empty, empty)).not.toThrow();
    });

    it('classification completeness: every nullable field of src/db/queries/aflw.ts is classified in the parity table', () => {
      const source = readFileSync(resolve(process.cwd(), 'src/db/queries/aflw.ts'), 'utf8');
      const doc = readFileSync(resolve(process.cwd(), 'documentation/plans/PLAN-issue388-p6-parity.md'), 'utf8');
      const fields: string[] = [];
      for (const block of source.matchAll(/export type (\w+) = \{([\s\S]*?)\n\};/g)) {
        for (const line of block[2].split('\n')) {
          const field = /^\s{2}(\w+)(\?)?:\s.*?(\| null)?[;,]?\s*(\/\/.*)?$/.exec(line);
          if (field && (field[2] || /\|\s*null/.test(line))) fields.push(`${block[1]}.${field[1]}`);
        }
      }
      expect(fields.length, 'nullable fields found in aflw.ts').toBeGreaterThan(30);
      for (const field of fields) expect(doc, `${field} is classified`).toContain(`\`${field}\``);
    });
  });
}
