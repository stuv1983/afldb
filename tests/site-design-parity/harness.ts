// tests | Render and extraction harness for the site design parity suite
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { prerender } from 'react-dom/static';

import type { PageDesign } from '@/components/site-design/pages/types';
import { NOT_RECORDED } from '@/lib/format';

import { AWARD_FIXTURES } from './fixtures-awards';
import { BROWNLOW_FIXTURES } from './fixtures-brownlow';
import { AFLW_FIXTURES } from './fixtures-aflw';
import { COACH_FIXTURES } from './fixtures-coaches';
import { CLUB_FIXTURES } from './fixtures-clubs';
import { COMPARE_FIXTURES } from './fixtures-compare';
import { DRAFT_INDEX_FULL, DRAFT_YEAR_EMPTY, DRAFT_YEAR_FULL, HOME_FULL, HOME_HIDDEN } from './fixtures-draft';
import {
  PLAYER_MATCHES_EMPTY, PLAYER_MATCHES_FULL, PLAYER_PROFILE_FULL, PLAYER_PROFILE_ZERO, cellRef,
} from './fixtures-player';
import { MATCH_FIXTURES, VENUE_FIXTURES as VENUE_MATCH_FIXTURES, GRID_FIXTURES } from './fixtures-matches';
import { PLAYER_ROUTE_FIXTURES } from './fixtures-players';
import { RECORD_FIXTURES } from './fixtures-records';
import { QUALIFYING_FIXTURES, SEARCH_FIXTURES } from './fixtures-search';
import { SEASON_FIXTURES } from './fixtures-seasons';
import { STATIC_FIXTURES } from './fixtures-static';
import { VENUE_FIXTURES } from './fixtures-venues';
import { clean, closest, findAll, findFirst, hasClass, parseHtml, textOf, type HNode } from './html';
import { isP3Route, isP4Route, isP5Route, isP6Route, type Cell, type Extraction, type Fixture, type RouteCases, type RouteId } from './model';
import { anchorsOf, extractClassicP3, robotsOf } from './p3-classic';
import { extractClassicP4 } from './p4-classic';
import { extractClassicP6 } from './p6-classic';
import { P5_SPEC } from './p5-spec';
import { nav, resetP3, state } from './state';

export const FIXTURES: Fixture[] = [
  HOME_FULL, HOME_HIDDEN, PLAYER_PROFILE_FULL, PLAYER_PROFILE_ZERO, PLAYER_MATCHES_FULL, PLAYER_MATCHES_EMPTY,
  DRAFT_INDEX_FULL, DRAFT_YEAR_FULL, DRAFT_YEAR_EMPTY,
  ...SEASON_FIXTURES, ...CLUB_FIXTURES, ...COMPARE_FIXTURES, ...VENUE_FIXTURES, ...COACH_FIXTURES,
  ...RECORD_FIXTURES, ...AWARD_FIXTURES, ...BROWNLOW_FIXTURES,
  ...SEARCH_FIXTURES, ...QUALIFYING_FIXTURES, ...PLAYER_ROUTE_FIXTURES, ...MATCH_FIXTURES, ...VENUE_MATCH_FIXTURES, ...GRID_FIXTURES,
  ...AFLW_FIXTURES, ...STATIC_FIXTURES,
];

type Page = (props: unknown) => Promise<React.ReactNode>;
const PAGES: Record<RouteId, () => Promise<Page>> = {
  home: async () => (await import('@/app/page')).default as Page,
  'player-profile': async () => (await import('@/app/players/[slug]/page')).default as Page,
  'player-matches': async () => (await import('@/app/players/[slug]/matches/page')).default as Page,
  'draft-index': async () => (await import('@/app/draft/page')).default as Page,
  'draft-year': async () => (await import('@/app/draft/[year]/page')).default as Page,
  'seasons-index': async () => (await import('@/app/seasons/page')).default as Page,
  'season-year': async () => (await import('@/app/seasons/[year]/page')).default as Page,
  'clubs-index': async () => (await import('@/app/clubs/page')).default as Page,
  'club-hub': async () => (await import('@/app/clubs/[slug]/page')).default as Page,
  'club-compare': async () => (await import('@/app/clubs/compare/page')).default as Page,
  'venues-index': async () => (await import('@/app/venues/page')).default as Page,
  venue: async () => (await import('@/app/venues/[slug]/page')).default as Page,
  'coaches-index': async () => (await import('@/app/coaches/page')).default as Page,
  coach: async () => (await import('@/app/coaches/[slug]/page')).default as Page,
  'coach-compare': async () => (await import('@/app/coaches/compare/page')).default as Page,
  'records-index': async () => (await import('@/app/records/page')).default as Page,
  'record-category': async () => (await import('@/app/records/[category]/page')).default as Page,
  'records-after-siren': async () => (await import('@/app/records/after-the-siren/page')).default as Page,
  'records-coaches': async () => (await import('@/app/records/coaches/page')).default as Page,
  'records-family': async () => (await import('@/app/records/family/page')).default as Page,
  'records-father-son': async () => (await import('@/app/records/father-son/page')).default as Page,
  'records-first-kick-goal': async () => (await import('@/app/records/first-kick-goal/page')).default as Page,
  'awards-index': async () => (await import('@/app/awards/page')).default as Page,
  award: async () => (await import('@/app/awards/[slug]/page')).default as Page,
  'award-season': async () => (await import('@/app/awards/[slug]/[season]/page')).default as Page,
  'brownlow-index': async () => (await import('@/app/brownlow/page')).default as Page,
  'brownlow-year': async () => (await import('@/app/brownlow/[year]/page')).default as Page,
  'hall-of-fame': async () => (await import('@/app/hall-of-fame/page')).default as Page,
  'honour-team': async () => (await import('@/app/honour-teams/[slug]/page')).default as Page,
  search: async () => (await import('@/app/search/page')).default as Page,
  'search-qualifying-matches': async () => (await import('@/app/search/qualifying-matches/page')).default as Page,
  'match-search': async () => (await import('@/app/match-search/page')).default as Page,
  'players-index': async () => (await import('@/app/players/page')).default as Page,
  'players-compare': async () => (await import('@/app/players/compare/page')).default as Page,
  match: async () => (await import('@/app/matches/[id]/page')).default as Page,
  'venue-matches': async () => (await import('@/app/venues/[slug]/matches/page')).default as Page,
  'grid-solver': async () => (await import('@/app/grid-solver/page')).default as Page,
  'aflw-home': async () => (await import('@/app/aflw/page')).default as Page,
  'aflw-clubs': async () => (await import('@/app/aflw/clubs/page')).default as Page,
  'aflw-club': async () => (await import('@/app/aflw/clubs/[code]/page')).default as Page,
  'aflw-match-search': async () => (await import('@/app/aflw/match-search/page')).default as Page,
  'aflw-match': async () => (await import('@/app/aflw/matches/[key]/page')).default as Page,
  'aflw-players': async () => (await import('@/app/aflw/players/page')).default as Page,
  'aflw-player': async () => (await import('@/app/aflw/players/[slug]/page')).default as Page,
  'aflw-seasons': async () => (await import('@/app/aflw/seasons/page')).default as Page,
  'aflw-season': async () => (await import('@/app/aflw/seasons/[key]/page')).default as Page,
  'aflw-venues': async () => (await import('@/app/aflw/venues/page')).default as Page,
  about: async () => (await import('@/app/about/page')).default as Page,
  privacy: async () => (await import('@/app/privacy/page')).default as Page,
};

/** Invokes the page's default export under the mocked resolver and prerenders the tree (async components allowed). */
export async function renderRoute(fixture: Fixture, design: 'classic' | PageDesign): Promise<string> {
  nav.notFound = 0;
  nav.redirects.length = 0;
  resetP3();
  fixture.apply();
  state.design = design;
  const page = await PAGES[fixture.route]();
  const { prelude } = await prerender(await page(fixture.props()));
  return new Response(prelude).text();
}

/** The page's returned element without rendering it: what a page hands a design dispatcher (props only; no render, no query twice). */
export async function pageElement(fixture: Fixture, design: 'classic' | PageDesign): Promise<React.ReactElement<Record<string, unknown>>> {
  nav.notFound = 0;
  nav.redirects.length = 0;
  resetP3();
  fixture.apply();
  state.design = design;
  const page = await PAGES[fixture.route]();
  return (await page(fixture.props())) as React.ReactElement<Record<string, unknown>>;
}

/** Column keys by header label, read by position on the Classic side. */
const COL_BY_LABEL: Record<string, string> = {
  G: 'goals', B: 'behinds', K: 'kicks', HB: 'handballs', D: 'disposals', M: 'marks', T: 'tackles', HO: 'hitouts',
  '#': 'careerGameNo', Age: 'draftAge', Games: 'careerGames', BV: 'brownlowVotes',
};
const headerKey = (text: string): string | undefined => COL_BY_LABEL[text.replace(/[^A-Za-z#]/g, '')];

const kindOf = (text: string): Cell['kind'] => {
  const t = clean(text);
  return t === NOT_RECORDED ? 'null' : t === '0' ? 'zero' : 'value';
};

const jsonLdOf = (root: HNode): unknown[] => findAll(root, (n) => n.tag === 'script' && n.attrs.type === 'application/ld+json')
  .map((s) => JSON.parse(textOf(s)) as unknown);

const common = (root: HNode): Pick<Extraction, 'h1' | 'jsonLd' | 'headings'> => ({
  h1: findAll(root, (n) => n.tag === 'h1').map((n) => clean(textOf(n))),
  jsonLd: jsonLdOf(root),
  headings: findAll(root, (n) => n.tag === 'h2').map((n) => clean(textOf(n))),
});

const rowsOf = (table: HNode): HNode[] => findAll(table, (n) => n.tag === 'tr' && closest(n, (p) => p.tag === 'tbody') !== null)
  .filter((tr) => !hasClass(tr, 'draft-group'));
const cellsOf = (tr: HNode): HNode[] => tr.children.filter((c): c is HNode => typeof c !== 'string' && (c.tag === 'td' || c.tag === 'th'));
const headersOf = (table: HNode): string[] => {
  const head = findFirst(table, (n) => n.tag === 'thead');
  const tr = head && findFirst(head, (n) => n.tag === 'tr');
  return tr ? cellsOf(tr).map((c) => clean(textOf(c))) : [];
};
const hrefId = (cell: HNode, prefix: string): string => {
  const href = findFirst(cell, (n) => n.tag === 'a')?.attrs.href ?? '';
  return href.startsWith(prefix) ? href.slice(prefix.length) : href;
};

/** The Classic render, reduced the way plan 12.1 defines: statistic cells by header position, whole-text detector. */
export function extractClassic(html: string, fixture: Fixture): Extraction {
  const root = parseHtml(html);
  if (isP3Route(fixture.route)) return extractClassicP3(root, fixture.route, common(root));
  if (isP4Route(fixture.route)) return extractClassicP4(root, fixture, common(root));
  if (isP5Route(fixture.route)) return extractClassicP4(root, fixture, common(root), P5_SPEC[fixture.route]);
  if (isP6Route(fixture.route)) return extractClassicP6(root, fixture, common(root));
  const out: Extraction = { ...common(root), ...EMPTY_P3, cells: [], brownlow: {}, brownlowMarked: [], pageIds: [] };
  const tables = findAll(root, (n) => n.tag === 'table');
  const push = (table: string, row: string, col: string, text: string): void => {
    if (col === 'brownlowVotes') out.brownlow[`${table}|${row}`] = clean(text);
    else out.cells.push({ table, row, col, kind: kindOf(text), variant: '' });
  };

  for (const table of tables) {
    const headers = headersOf(table);
    const has = (label: string): boolean => headers.some((h) => clean(h).replace(/[^A-Za-z#]/g, '') === label);
    let name: 'seasons' | 'matches' | 'picks' | null = null;
    if (has('Season') && has('GM')) name = 'seasons';
    else if ((has('Opponent') && has('Score')) || has('#')) name = 'matches';
    else if (hasClass(table, 'draft-table')) name = 'picks';
    if (!name) continue;
    const keys = fixture.rowKeys?.() ?? [];
    rowsOf(table).forEach((tr, i) => {
      const cells = cellsOf(tr);
      const row = name === 'seasons' ? clean(textOf(findFirst(cells[0], (n) => n.tag === 'a') ?? cells[0]))
        : name === 'matches' ? hrefId(cells[headers.some((h) => headerKey(h) === 'careerGameNo') ? 1 : 0], '/matches/') : (keys[i] ?? String(i));
      cells.forEach((cell, c) => {
        const col = headerKey(headers[c] ?? '');
        if (col) push(name, row, col, textOf(cell));
      });
    });
  }

  // The career strip: best games live in the biography table, the career disposals and Brownlow in the stat strip.
  for (const th of findAll(root, (n) => n.tag === 'th' && n.attrs.scope === 'row' && n.parent !== null)) {
    const label = clean(textOf(th));
    const col = label === 'Best game (goals)' ? 'bestGoalsGame' : label === 'Best game (disposals)' ? 'bestDisposalsGame' : null;
    if (!col) continue;
    const siblings = cellsOf(th.parent!);
    push('career', 'career', col, textOf(siblings[siblings.indexOf(th) + 1]));
  }
  for (const stat of findAll(root, (n) => n.tag === 'div' && hasClass(n, 'stat'))) {
    const label = clean(textOf(findFirst(stat, (n) => hasClass(n, 'label')) ?? stat));
    const value = findFirst(stat, (n) => hasClass(n, 'value'));
    if (!value) continue;
    if (label === 'Disposals') push('career', 'career', 'disposals', textOf(value));
    if (label === 'Brownlow votes') push('career', 'career', 'brownlowVotes', textOf(value));
  }
  return out;
}

/** The P3-only fields of an extraction: empty for a P2 route. */
const EMPTY_P3 = { shellTrail: [], order: {}, anchors: [], notices: [], textLists: {}, robots: [] };

const variantOf = (n: HNode): string => closest(n, (p) => 'data-ds-variant' in p.attrs)?.attrs['data-ds-variant'] ?? '';

/** A design render, reduced through the hook contract: `data-ds-table`, `data-ds-row`, `data-ds-col`, `data-not-recorded`. */
export function extractDesign(html: string): Extraction {
  const root = parseHtml(html);
  const out: Extraction = {
    ...common(root), ...EMPTY_P3, cells: [], brownlow: {}, brownlowMarked: [], pageIds: [],
    order: {}, anchors: anchorsOf(root), shellTrail: [], notices: [], textLists: {}, robots: robotsOf(root),
  };
  out.pageIds = findAll(root, (n) => 'data-ds-page' in n.attrs).map((n) => n.attrs['data-ds-page']);
  out.shellTrail = findAll(root, (n) => 'data-ds-page' in n.attrs && 'data-ds-shell-trail' in n.attrs).map((n) => n.attrs['data-ds-page']);
  // Row order per `<variant>|<table>`: every `[data-ds-row]` under a `[data-ds-table]`, first occurrence only (a cell hook
  // never repeats a row key within one table; the card and table variants are separate groups).
  for (const row of findAll(root, (n) => 'data-ds-row' in n.attrs)) {
    const table = closest(row, (p) => 'data-ds-table' in p.attrs);
    if (!table) continue;
    const bucket = (out.order[`${variantOf(row)}|${table.attrs['data-ds-table']}`] ??= []);
    if (!bucket.includes(row.attrs['data-ds-row'])) bucket.push(row.attrs['data-ds-row']);
  }
  for (const cell of findAll(root, (n) => 'data-ds-col' in n.attrs)) {
    const rowNode = closest(cell, (p) => 'data-ds-row' in p.attrs) ?? (('data-ds-row' in cell.attrs) ? cell : null);
    const tableNode = closest(cell, (p) => 'data-ds-table' in p.attrs);
    if (!rowNode || !tableNode) throw new Error(`a [data-ds-col] cell sits outside a [data-ds-row] / [data-ds-table]: ${cell.attrs['data-ds-col']}`);
    const col = cell.attrs['data-ds-col'];
    const table = tableNode.attrs['data-ds-table'];
    const row = rowNode.attrs['data-ds-row'];
    const marked = 'data-not-recorded' in cell.attrs || findFirst(cell, (n) => 'data-not-recorded' in n.attrs) !== undefined;
    if (col === 'brownlowVotes') {
      out.brownlow[`${table}|${row}`] = clean(textOf(cell, { skipHidden: true }));
      if (marked) out.brownlowMarked.push(`${table}|${row}`);
      continue;
    }
    const kind: Cell['kind'] = marked ? 'null' : clean(textOf(cell, { skipHidden: true })) === '0' ? 'zero' : 'value';
    out.cells.push({ table, row, col, kind, variant: variantOf(cell) });
  }
  return out;
}

/** Cells of one kind as sorted `table|row|col`, optionally for one variant. */
export const refs = (cells: Cell[], kind: Cell['kind'], variant?: string): string[] => cells
  .filter((c) => c.kind === kind && (variant === undefined || c.variant === variant))
  .map(cellRef).sort();

/** The heading list a design must cover: Classic's, minus declared omissions, with declared renames applied. */
export function expectedHeadings(classic: string[], cases: Exclude<RouteCases, 'todo'>): string[] {
  return classic
    .filter((h) => !(cases.omittedHeadings ?? []).includes(h))
    .map((h) => cases.renamedHeadings?.[h] ?? h);
}
