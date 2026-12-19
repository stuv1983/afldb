// tests | P5 parity case runner Classic self tests and helper self tests
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { FIXTURES, expectedHeadings, extractClassic, pageElement, renderRoute } from './harness';
import { parseHtml } from './html';
import type { Fixture, P5RouteId, RouteCases } from './model';
import { expectBrownlow, expectNoDashWording, expectNotices, expectRowOrder } from './p3-assert';
import { expectP4Anchors, expectP4Cells, expectP4JsonLd, expectP4Links, expectP4Segments, expectP4Texts } from './p4-assert';
import { extractDesignP4 } from './p4-design';
import { PLAYERS_ROWS, playersProps } from './fixtures-players';
import {
  expectCurrentLinks, expectDesignAnchors, expectFormControls, expectNlSubtree, expectP5ShellTrail, expectShows,
} from './p5-assert';
import { CLIENT_REF_TOKEN, clientRefCount, currentHrefs, formControls, nlSection, normaliseNl, sortHeaderHrefs } from './p5-classic';
import type { Extraction } from './model';

/** The P5 assertions run for a route once its presentation replaces the stub (S2 flips the route from `'todo'` to `{}`). */
export function p5Run(
  design: string, fixture: Fixture, classic: Extraction, rendered: Extraction, classicHtml: string, html: string,
  declared: Exclude<RouteCases, 'todo'>,
): void {
  const route = fixture.route as P5RouteId;
  const unhooked = declared.unhookedTables ?? [];
  expect(rendered.pageIds, 'data-ds-page').toEqual([route]);
  expect(rendered.h1, 'h1').toEqual(classic.h1);
  expectP5ShellTrail(rendered, route, design);
  expectP4Cells(classic, rendered, unhooked);
  expectP4Texts(classic, rendered, unhooked);
  expectBrownlow(classic, rendered);
  expectP4Links(classic, rendered, unhooked);
  expectP4Segments(classic, rendered);
  expectRowOrder(classic, rendered, unhooked);
  expectP4Anchors(fixture, rendered);
  expectDesignAnchors(fixture, rendered);
  expectP4JsonLd(classic, rendered, fixture);
  expectNotices(classic, html);
  for (const heading of expectedHeadings(classic.headings, declared)) expect(rendered.headings, heading).toContain(heading);
  expectNoDashWording(html);
  expectShows(html, fixture);
  expectNlSubtree(classicHtml, html, fixture.p5?.nlHeadline);
  if (fixture.p5?.form) expectFormControls(classicHtml, html);
  if (fixture.p5?.current) expectCurrentLinks(html, fixture.p5.current);
}

/** What each P5 `it.todo` stands for (one line per route and design; the binding detail is the parity table). */
export const P5_TODO_TITLE = 'statistic and text cells, Brownlow text, row order, links, anchors, notices, NL subtree, form controls, JSON-LD equal Classic';

/** The Classic side of every P5 fixture proves its declared facts, so the cases above compare a design with something known. */
export function registerP5ClassicSelfTests(): void {
  describe('P5 Classic self-test: each fixture\'s declared texts, states, NL subtree and form controls are read back from Classic', () => {
    for (const fixture of FIXTURES.filter((f) => f.p5)) {
      it(`${fixture.route} / ${fixture.key}`, async () => {
        const html = await renderRoute(fixture, 'classic');
        const p5 = fixture.p5!;
        expectShows(html, fixture);
        if (p5.nlHeadline) {
          expect(clientRefCount(html), 'one clientRef input').toBe(1);
          const section = nlSection(html);
          expect(section, 'NL section').not.toBeNull();
          expect(section).toContain(p5.nlHeadline);
        } else {
          expect(clientRefCount(html), 'no NL answer, so no clientRef input').toBe(0);
        }
        if (p5.form) expect(formControls(parseHtml(html)).length, 'page form controls').toBeGreaterThan(0);
        if (p5.current) expect([...currentHrefs(parseHtml(html))].sort(), 'aria-current links').toEqual([...p5.current].sort());
      });
    }

    it('players: the branch sortHrefs equal Classic\'s sortHref for each of the seven keys and both directions (S1a F-002)', async () => {
      const keys = ['name', 'debut', 'games', 'goals', 'finals', 'premierships', 'brownlow_votes'];
      for (const filters of [{}, { name: 'ad', games_min: '10' }]) {
        for (const sort of keys) {
          for (const dir of ['asc', 'desc']) {
            const fixture: Fixture = { ...PLAYERS_ROWS, props: playersProps({ ...(filters as Record<string, string>), sort, dir }) };
            const classicLinks = sortHeaderHrefs(parseHtml(await renderRoute(fixture, 'classic')));
            const element = await pageElement(fixture, 'footy-record');
            const hrefs = element.props.sortHrefs as Record<string, string>;
            expect(Object.keys(hrefs), 'sortHrefs keys').toEqual(keys);
            expect(Object.values(hrefs), `sortHrefs for ${JSON.stringify(filters)} sort=${sort} dir=${dir}`).toEqual(classicLinks);
          }
        }
      }
    });

    it('ISSUE-396: only the Classic /players table wrapper carries the identity pin class, and its CSS is scoped to that class', async () => {
      const html = await renderRoute(PLAYERS_ROWS, 'classic');
      expect(html, 'wrapper carries both classes').toMatch(/<div class="table-wrap players-pin">\s*<table>/);
      expect(html.match(/players-pin/g) ?? [], 'exactly one wrapper').toHaveLength(1);

      const css = readFileSync(resolve(process.cwd(), 'src/styles/globals.css'), 'utf8');
      const start = css.indexOf('/* ISSUE-396: the /players table keeps');
      expect(start, 'the ISSUE-396 block exists').toBeGreaterThan(-1);
      const block = css.slice(start, css.indexOf('\n}\n', css.indexOf('@media (max-width: 1023px)', start)) + 3);
      // Every selector of the block is scoped by .players-pin, so no other Classic table changes.
      const selectors = [...block.matchAll(/^\s{2}([^\n{}]+?)\s*\{/gm)].map((m) => m[1]).join(',').replace(/\([^)]*\)/g, (group) => group.replace(/,/g, '|')).split(',').map((x) => x.trim()).filter(Boolean);
      expect(selectors.length).toBeGreaterThan(3);
      for (const selector of selectors) expect(selector, selector).toMatch(/^\.players-pin\b/);
      const pin = /\.players-pin td:first-child\s*\{([^}]*)\}/.exec(block)![1];
      expect(pin).toMatch(/position:\s*sticky/);
      expect(pin).toMatch(/left:\s*0/);
      expect(pin).toMatch(/background:\s*var\(--bg\)/);
      expect(pin, 'below the site header (z-index 20)').toMatch(/z-index:\s*[12]\b/);
      expect(pin, 'width capped so it cannot dominate a 360px screen').toMatch(/max-width:\s*(9|10)(\.\d+)?rem/);
      expect(block, 'hover colour kept opaque').toMatch(/tr:hover td:first-child\s*\{\s*background:\s*var\(--bg-hover\)/);
      expect(block, 'focus is not hidden under the pin').toMatch(/scroll-margin-inline-start:\s*9\.5rem/);
    });

    it('the rate-limited panel is in the rate-limited fixture only', async () => {
      for (const fixture of FIXTURES.filter((f) => f.route === 'search')) {
        const html = await renderRoute(fixture, 'classic');
        expect(html.includes('Too many searches'), `${fixture.key}`).toBe(fixture.key === 'rate-limited');
      }
    });
  });
}

const row = (table: string, key: string, cells: string): string => `<div data-ds-table="${table}"><div data-ds-row="${key}">${cells}</div></div>`;
const cell = (col: string, kind: string, inner: string): string => `<span data-ds-col="${col}" data-ds-kind="${kind}">${inner}</span>`;
const NL = (ref: string, id: string): string => `<section class="section"><h2>Headline</h2><details><summary aria-controls="${id}">x</summary></details>`
  + `<form><input type="hidden" name="clientRef" value="${ref}"></form><p>${ref}</p></section>`;

/** Each helper is proved against tiny markup before any S2 case relies on it. */
export function registerP5HelperSelfTests(): void {
  describe('P5 helper self-tests (proved before S2 relies on them)', () => {
    it('NL subtree: the clientRef rule and the React-id renumbering make equal sections equal; a real difference still fails', () => {
      const classic = `<main>${NL('aaaa-1', '_R_1a_')}</main>`;
      const wrapped = `<div class="ds-page"><div class="wrap">${NL('bbbb-2', '_R_9z_')}</div></div>`;
      expect(() => expectNlSubtree(classic, wrapped, 'Headline')).not.toThrow();
      expect(() => expectNlSubtree(classic, wrapped.replace('Headline', 'Other'), 'Headline')).toThrow();
      expect(() => expectNlSubtree(classic, '<div>no answer</div>', 'Headline')).toThrow();
      expect(() => expectNlSubtree('<p>x</p>', `<div>${NL('c-3', '_R_1_')}</div>`, undefined)).toThrow();
      expect(() => expectNlSubtree('<p>x</p>', '<p>y</p>', undefined)).not.toThrow();
      expect(normaliseNl(NL('uuid-0', '_R_x_'))).not.toContain('uuid-0');
      expect(normaliseNl(NL('uuid-0', '_R_x_'))).toContain(CLIENT_REF_TOKEN);
    });

    it('NL subtree: a section the design nests inside its own section still ends at the answer\'s own closer', () => {
      const inner = NL('r-1', '_R_1_');
      expect(nlSection(`<section class="section"><div>${inner}</div></section>`)).toBe(inner);
    });

    it('shows and absent: a missing text and a stray rate-limited panel both fail', () => {
      const fixture = { p5: { shows: ['Pick two different players.'], absent: ['Too many searches'] } } as unknown as Fixture;
      expect(() => expectShows('<p class="notice">Pick two  different players.</p>', fixture)).not.toThrow();
      expect(() => expectShows('<p>nothing</p>', fixture)).toThrow();
      expect(() => expectShows('<p>Pick two different players.</p><h2>Too many searches</h2>', fixture)).toThrow();
    });

    it('current links: the marked set must equal Classic\'s, in either direction', () => {
      const html = '<nav><a href="/a?x=1" aria-current="true">A</a><a href="/b">B</a></nav>';
      expect(() => expectCurrentLinks(html, ['/a?x=1'])).not.toThrow();
      expect(() => expectCurrentLinks(html, ['/b'])).toThrow();
      expect(() => expectCurrentLinks(html, [])).toThrow();
    });

    it('form controls: a dropped field, a changed hidden value and a lost selected option each fail; extras do not', () => {
      const classic = '<form><input type="hidden" name="search" value="1"><input name="margin_min" value="3"><select name="club" multiple><option value="a" selected>A</option><option value="b">B</option></select></form>';
      const same = `${classic}<input name="extra" value="x">`;
      expect(() => expectFormControls(classic, same)).not.toThrow();
      expect(() => expectFormControls(classic, classic.replace('name="search" value="1"', 'name="search" value="0"'))).toThrow();
      expect(() => expectFormControls(classic, classic.replace('<input name="margin_min" value="3">', ''))).toThrow();
      expect(() => expectFormControls(classic, classic.replace('value="a" selected', 'value="a"'))).toThrow();
      expect(() => expectFormControls(classic, classic.replace('name="margin_min" value="3"', 'name="margin_min" value=""'))).toThrow();
    });

    it('design anchors: only the ids a design adds are required, and a missing one fails', () => {
      const fixture = { p5: { designAnchors: ['quarter-by-quarter'] } } as unknown as Fixture;
      const anchors = (ids: string[]) => ({ ...extractDesignP4('<div></div>'), anchors: ids });
      expect(() => expectDesignAnchors(fixture, anchors(['quarter-by-quarter']))).not.toThrow();
      expect(() => expectDesignAnchors(fixture, anchors([]))).toThrow();
    });

    it('shell trail: the six no-breadcrumb roots carry it in Club Archive only; the match roots never do', () => {
      const trail = (ids: string[]) => ({ ...extractDesignP4('<div></div>'), shellTrail: ids });
      expect(() => expectP5ShellTrail(trail(['grid-solver']), 'grid-solver', 'club-archive')).not.toThrow();
      expect(() => expectP5ShellTrail(trail([]), 'search', 'club-archive')).toThrow();
      expect(() => expectP5ShellTrail(trail(['match']), 'match', 'club-archive')).toThrow();
      expect(() => expectP5ShellTrail(trail([]), 'search', 'stats-desk')).not.toThrow();
    });

    it('lists and brownlow kinds reuse the P4 readers: a hooked list row keeps its link, a Brownlow cell its exact text', () => {
      const hooked = extractDesignP4(row('go-to', '/matches/90', `${cell('title', 'text', 'Carlton v Essendon')}<a href="/matches/90">x</a>`));
      expect(hooked.p4!.links['go-to|/matches/90']).toEqual(['/matches/90']);
      expect(() => expectBrownlow({ ...hooked, brownlow: { 'players|11|brownlow': '17' } }, extractDesignP4(row('players', '11', cell('brownlow', 'brownlow', '17'))))).not.toThrow();
    });
  });
}
