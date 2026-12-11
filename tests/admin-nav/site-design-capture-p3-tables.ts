// tests | Playwright page readers and comparisons for P3 table parity against Classic
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { Page } from '@playwright/test';

import { SPEC, type Ctx, type KeyRule, type RouteSpec, type TableSpec } from '../site-design-parity/p3-spec';

/**
 * ISSUE-388 P3 (plan P3 section 8.1, 8.5 E4 and E6; section 10): the page readers behind the capture spec's P3 comparison
 * passes. Nothing here registers a test. The Classic side is read from the browser as a raw dump (headers, panel title,
 * round anchor, cell text and links per row) and reduced in Node by the SAME declarative spec the parity harness reads
 * (`tests/site-design-parity/p3-spec.ts`), so the live comparison and the vitest parity can never disagree about which table
 * is which, how a row is keyed or which columns are statistics. The design side is read through the hook contract:
 * `data-ds-table`, `data-ds-row`, `data-ds-col`, `data-not-recorded`, `data-ds-variant`, `data-ds-era`, `data-ds-scroll`.
 */

export type P3Id = keyof typeof SPEC;
const NR_DASH = '—'; // src/lib/format.ts NOT_RECORDED (the path alias does not resolve under Playwright)
const SEP = '\u0001';

// --- Classic ----------------------------------------------------------------------------------------------------

export type RawCell = { text: string; href: string; clubLinks: Array<{ text: string; href: string }> };
export type RawTable = { headers: string[]; panel: string; anchor: string | null; rows: RawCell[][] };
export type RawClassic = {
  tables: RawTable[];
  strips: Array<Array<{ label: string; value: string | null }>>;
  cards: string[];
  notices: string[];
  ids: string[];
};
export type StatCell = { table: string; row: string; col: string; kind: 'null' | 'zero' | 'value' };
/** What a Classic render is reduced to; stored under `p3.routes[<path>]` of the Classic not-recorded file. */
export type ClassicRead = {
  rows: number;
  cells: StatCell[];
  brownlow: Record<string, string>;
  order: Record<string, string[]>;
  /** `<table>|<row>` to the row's `/clubs/` links as `text<SEP>href`. */
  clubLinks: Record<string, string[]>;
  notices: string[];
  ids: string[];
};

/** Classic's tables, stat strips, cards, notices and in-page ids, as the page shows them (no judgement yet). */
export async function readClassicRaw(page: Page, route: P3Id): Promise<RawClassic> {
  const note = SPEC[route].noteMatch?.source ?? null;
  return page.evaluate((noteSource) => {
    const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
    const noteRe = noteSource ? new RegExp(noteSource) : null;
    const main = document.querySelector('#main') ?? document.body;
    const direct = (tr: Element) => Array.from(tr.children).filter((c) => c.tagName === 'TD' || c.tagName === 'TH');
    const tables = Array.from(main.querySelectorAll('table')).map((table) => {
      const headRow = table.querySelector('thead tr');
      const headers = headRow ? direct(headRow).map((c) => clean(c.textContent).replace(/[↑↓↕]/g, '').trim()) : [];
      const details = table.closest('details.table-details');
      const heading = details?.querySelector('summary')?.querySelector('h2, h3, h4');
      const anchor = table.closest('.anchor[id]')?.getAttribute('id') ?? null;
      const rows = Array.from(table.querySelectorAll('tr'))
        .filter((tr) => tr.parentElement?.tagName === 'TBODY')
        .map((tr) => direct(tr).map((cell) => ({
          text: clean(cell.textContent),
          href: cell.querySelector('a')?.getAttribute('href') ?? '',
          clubLinks: Array.from(cell.querySelectorAll('a[href^="/clubs/"]')).map((a) => ({
            text: clean(a.textContent),
            href: a.getAttribute('href') ?? '',
          })),
        })));
      return { headers, panel: heading ? clean(heading.textContent) : '', anchor, rows };
    });
    const strips = Array.from(main.querySelectorAll('.stat-strip')).map((box) => Array.from(box.querySelectorAll('.stat')).map((stat) => {
      const value = stat.querySelector('.value');
      return { label: clean((stat.querySelector('.label') ?? stat).textContent), value: value ? clean(value.textContent) : null };
    }));
    const cards = Array.from(main.querySelectorAll('a.card')).map((a) => a.getAttribute('href') ?? '');
    const notices: string[] = [];
    for (const el of Array.from(main.querySelectorAll('.notice, .empty, td.muted, p'))) {
      const text = clean(el.textContent);
      if (el.tagName === 'TD' && el.classList.contains('muted') && text === 'Not recorded') notices.push('Not recorded');
      else if (el.classList.contains('empty')) {
        for (const part of Array.from(el.querySelectorAll('h2, h3, h4, p'))) notices.push(clean(part.textContent));
      } else if (el.classList.contains('notice') || (el.tagName === 'P' && noteRe && noteRe.test(text))) notices.push(text);
    }
    const ids = Array.from(main.querySelectorAll('[id]')).map((e) => e.id).filter((id) => /^[A-Za-z][A-Za-z0-9-]*$/.test(id));
    return { tables, strips, cards, notices, ids };
  }, note);
}

function keyPart(rule: KeyRule, cells: RawCell[]): string {
  if ('text' in rule) return cells[rule.text]?.text ?? '';
  if ('label' in rule) return (cells[rule.label]?.text ?? '').split(' — ')[0];
  const href = (cells['href' in rule ? rule.href : rule.id]?.href ?? '').replace(/[?#].*$/, '');
  if ('href' in rule) return href.startsWith(rule.prefix) ? href.slice(rule.prefix.length) : href;
  return /(\d+)$/.exec(href)?.[1] ?? href;
}
const keyOf = (rule: TableSpec['key'], cells: RawCell[]): string => (Array.isArray(rule) ? rule : [rule]).map((r) => keyPart(r, cells)).join('-');
const sameHeaders = (a: string[], b: string[]): boolean => a.length === b.length && a.every((h, i) => h === b[i]);
const kindOf = (text: string): StatCell['kind'] => (text === NR_DASH ? 'null' : text === '0' ? 'zero' : 'value');
const matchesSpec = (spec: TableSpec, headers: string[], ctx: Ctx): boolean => sameHeaders(spec.headers, headers)
  && (spec.panel === undefined || spec.panel.test(ctx.panel))
  && (spec.inRound === undefined || spec.inRound === (ctx.anchor !== null));

/** The raw Classic dump reduced by the plan P3 section 10 spec (the same reduction `p3-classic.ts` makes from HTML). */
export function reduceClassic(raw: RawClassic, route: P3Id): ClassicRead {
  const spec: RouteSpec = SPEC[route];
  const out: ClassicRead = { rows: 0, cells: [], brownlow: {}, order: {}, clubLinks: {}, notices: [...new Set(raw.notices)], ids: [...new Set(raw.ids)] };
  const addOrder = (id: string, key: string): void => { (out.order[id] ??= []).push(key); };
  for (const table of raw.tables) {
    const ctx: Ctx = { panel: table.panel, anchor: table.anchor };
    if ((spec.lists ?? []).some((l) => l.panel === ctx.panel && sameHeaders(l.headers, table.headers))) continue;
    const found = spec.tables.find((t) => matchesSpec(t, table.headers, ctx));
    if (!found) continue;
    const id = typeof found.id === 'string' ? found.id : found.id(ctx);
    for (const cells of table.rows) {
      const row = keyOf(found.key, cells);
      addOrder(id, row);
      out.rows += 1;
      const links = cells.flatMap((c) => c.clubLinks.map((l) => `${l.text}${SEP}${l.href}`));
      if (links.length > 0) out.clubLinks[`${id}|${row}`] = [...(out.clubLinks[`${id}|${row}`] ?? []), ...links];
      table.headers.forEach((header, i) => {
        const col = found.cols[header];
        if (!col || !cells[i]) return;
        if (col[1] === 'brownlow') out.brownlow[`${id}|${row}`] = cells[i].text;
        else out.cells.push({ table: id, row, col: col[0], kind: kindOf(cells[i].text) });
      });
    }
  }
  for (const strip of spec.strips ?? []) {
    for (const box of raw.strips) {
      let found = false;
      for (const stat of box) {
        const col = strip.labels[stat.label];
        if (!col || stat.value === null) continue;
        found = true;
        out.cells.push({ table: strip.id, row: strip.row, col, kind: kindOf(stat.value) });
      }
      if (found) addOrder(strip.id, strip.row);
    }
  }
  if (spec.cards) {
    for (const href of raw.cards) addOrder(spec.cards.id, href.startsWith(spec.cards.prefix) ? href.slice(spec.cards.prefix.length) : href);
  }
  return out;
}

// --- Design -----------------------------------------------------------------------------------------------------

export type DesignCell = { table: string; variant: string; row: string; col: string; visible: boolean; notRecorded: boolean; text: string };
export type DesignRow = { table: string; variant: string; row: string; visible: boolean; era: string | null };
export type DesignLink = { table: string; row: string; visible: boolean; text: string; href: string };
export type DesignRead = {
  cells: DesignCell[];
  rows: DesignRow[];
  links: DesignLink[];
  pageText: string;
  ids: string[];
  /** `[data-not-recorded]` elements with no `[data-ds-col]` ancestor (recorded, not judged). */
  orphans: number;
};

/** Opens every `<details>` so closed disclosures (Classic's collapsed round ladders) have boxes; returns how many. */
export async function openAllDetails(page: Page): Promise<number> {
  const count = await page.evaluate(() => {
    const all = Array.from(document.querySelectorAll('details'));
    all.forEach((d) => { d.open = true; });
    return all.length;
  });
  await page.waitForTimeout(150);
  return count;
}

/** The design's cells, rows and club links through the hook contract. `visible` = has a box (call after `openAllDetails`). */
export async function readDesign(page: Page): Promise<DesignRead> {
  return page.evaluate(() => {
    const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
    const vis = (el: Element) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
    const tableOf = (el: Element) => el.closest('[data-ds-table]')?.getAttribute('data-ds-table') ?? '';
    const variantOf = (el: Element) => el.closest('[data-ds-variant]')?.getAttribute('data-ds-variant') ?? '';
    const rowOf = (el: Element) => el.closest('[data-ds-row]')?.getAttribute('data-ds-row') ?? '';
    const textWithout = (el: Element) => {
      const clone = el.cloneNode(true) as Element;
      clone.querySelectorAll('.visually-hidden').forEach((n) => n.remove());
      return clean(clone.textContent);
    };
    const cells = Array.from(document.querySelectorAll('[data-ds-col]')).map((el) => ({
      table: tableOf(el),
      variant: variantOf(el),
      row: rowOf(el),
      col: el.getAttribute('data-ds-col') ?? '',
      visible: vis(el),
      notRecorded: el.hasAttribute('data-not-recorded') || el.querySelector('[data-not-recorded]') !== null,
      text: textWithout(el),
    }));
    const rowEls = Array.from(document.querySelectorAll('[data-ds-row]'));
    const rows = rowEls.map((el) => ({
      table: tableOf(el),
      variant: variantOf(el),
      row: el.getAttribute('data-ds-row') ?? '',
      visible: vis(el),
      era: el.closest('[data-ds-era]')?.getAttribute('data-ds-era') ?? null,
    }));
    const links: Array<{ table: string; row: string; visible: boolean; text: string; href: string }> = [];
    for (const el of rowEls) {
      const own = Array.from(el.querySelectorAll('a[href^="/clubs/"]'));
      // Club Archive files season rows under an era block whose heading links the identity once (P3-F3, review 3.6
      // item 5): that link is the row's club link for every row of the era.
      const eraLink = el.closest('[data-ds-era]')?.querySelector('a[data-ds-era-link][href^="/clubs/"]');
      for (const a of eraLink && !own.includes(eraLink) ? [...own, eraLink] : own) {
        links.push({ table: tableOf(el), row: el.getAttribute('data-ds-row') ?? '', visible: vis(a), text: textWithout(a), href: a.getAttribute('href') ?? '' });
      }
    }
    const pageEl = document.querySelector('[data-ds-page]') ?? document.body;
    const main = document.querySelector('#main') ?? document.body;
    return {
      cells,
      rows,
      links,
      pageText: clean(pageEl.textContent),
      ids: Array.from(main.querySelectorAll('[id]')).map((e) => e.id).filter((id) => /^[A-Za-z][A-Za-z0-9-]*$/.test(id)),
      orphans: Array.from(document.querySelectorAll('[data-not-recorded]')).filter((el) => el.closest('[data-ds-col]') === null).length,
    };
  });
}

// --- Scroll regions (E5) ----------------------------------------------------------------------------------------

export type RegionRead = { table: string; focusable: boolean; named: boolean; scrollWidth: number; clientWidth: number };
/** `[data-ds-scroll]` regions, and the `data-ds-table` elements holding a boxed `<table>` that sit in no region. */
export async function readRegions(page: Page): Promise<{ regions: RegionRead[]; unwrapped: string[] }> {
  return page.evaluate(() => {
    const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
    const regions = Array.from(document.querySelectorAll('[data-ds-scroll]')).map((el) => {
      const labelled = (el.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean)
        .map((id) => clean(document.getElementById(id)?.textContent)).join('');
      return {
        table: el.closest('[data-ds-table]')?.getAttribute('data-ds-table') ?? el.querySelector('[data-ds-table]')?.getAttribute('data-ds-table') ?? '',
        focusable: (el as HTMLElement).tabIndex >= 0,
        named: clean(el.getAttribute('aria-label')) !== '' || labelled !== '',
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
      };
    });
    const unwrapped = Array.from(document.querySelectorAll('[data-ds-table]'))
      .filter((el) => (el.tagName === 'TABLE' ? [el] : Array.from(el.querySelectorAll('table'))).some((t) => t.getClientRects().length > 0))
      .filter((el) => el.closest('[data-ds-scroll]') === null && el.querySelector('[data-ds-scroll]') === null)
      .map((el) => el.getAttribute('data-ds-table') ?? '');
    return { regions, unwrapped };
  });
}

// --- Comparison -------------------------------------------------------------------------------------------------

export const PROBLEM_KEYS = ['notRecorded', 'zero', 'cells', 'order', 'brownlow', 'clubLinks', 'notices', 'anchors'] as const;
export type ProblemKey = (typeof PROBLEM_KEYS)[number];
export type Comparison = { problems: Record<ProblemKey, string[]>; detail: Record<string, unknown> };

function uniq<T>(list: T[]): T[] {
  return [...new Set(list)];
}
const head = (list: string[], n = 8): string => `${list.slice(0, n).join(', ')}${list.length > n ? ` (+${list.length - n} more)` : ''}`;

function diffSets(label: string, classic: string[], design: string[]): string[] {
  const c = new Set(classic);
  const d = new Set(design);
  const onlyClassic = [...c].filter((x) => !d.has(x)).sort();
  const onlyDesign = [...d].filter((x) => !c.has(x)).sort();
  const out: string[] = [];
  if (onlyClassic.length > 0) out.push(`${label}: only in Classic (${onlyClassic.length}): ${head(onlyClassic)}`);
  if (onlyDesign.length > 0) out.push(`${label}: only in the design (${onlyDesign.length}): ${head(onlyDesign)}`);
  return out;
}

/**
 * Whether a design cell is a statistic cell under the plan P3 section 10 spec, keyed on table AND column (P3-F2: a
 * route-wide column-name set counted the leaders tables' `seasons` span text cells as statistics because the
 * club-totals strip has a `seasons` statistic). Tables with a fixed id match on `<id>|<col>`; tables whose id is
 * built per round (`ladder-after-<A>`, `matches-<A>`, `votes-<A>`) match their statistic columns on any table id that
 * no fixed-id table or strip of the route claims.
 */
function statPredicate(route: P3Id): (c: { table: string; col: string }) => boolean {
  const spec = SPEC[route];
  const fixed = new Set<string>();
  const fixedIds = new Set<string>();
  const dynamicCols = new Set<string>();
  for (const t of spec.tables) {
    const cols = Object.values(t.cols).filter(([, kind]) => kind === 'stat').map(([col]) => col);
    if (typeof t.id === 'string') {
      fixedIds.add(t.id);
      for (const col of cols) fixed.add(`${t.id}|${col}`);
    } else {
      for (const col of cols) dynamicCols.add(col);
    }
  }
  for (const s of spec.strips ?? []) {
    fixedIds.add(s.id);
    for (const col of Object.values(s.labels)) fixed.add(`${s.id}|${col}`);
  }
  return (c) => fixed.has(`${c.table}|${c.col}`) || (!fixedIds.has(c.table) && dynamicCols.has(c.col));
}

/**
 * Not-recorded and zero cells, cell identities, row order, Brownlow text, club links, notices and anchors: the design read
 * against the Classic read of the same instance. Only cells and rows with a box count (a hidden variant is display:none).
 * Brownlow figures are text columns (never `data-not-recorded`). Club Archive groups season rows into era blocks, so its row
 * order is judged inside each era (the era's rows in Classic's relative order) and across eras by membership.
 */
export function compareRoute(classic: ClassicRead, design: DesignRead, route: P3Id): Comparison {
  const problems = Object.fromEntries(PROBLEM_KEYS.map((k) => [k, [] as string[]])) as Record<ProblemKey, string[]>;
  const isStat = statPredicate(route);
  const dStat = design.cells.filter((c) => c.visible && c.table !== '' && isStat(c));
  const id = (c: { table: string; row: string; col: string }) => `${c.table}|${c.row}|${c.col}`;
  const nrClassic = uniq(classic.cells.filter((c) => c.kind === 'null').map(id)).sort();
  const nrDesign = uniq(dStat.filter((c) => c.notRecorded).map(id)).sort();
  const zeroClassic = uniq(classic.cells.filter((c) => c.kind === 'zero').map(id)).sort();
  const zeroDesign = uniq(dStat.filter((c) => !c.notRecorded && c.text === '0').map(id)).sort();
  problems.notRecorded.push(...diffSets('not-recorded cells', nrClassic, nrDesign));
  problems.zero.push(...diffSets('zero cells', zeroClassic, zeroDesign));
  const idsClassic = uniq(classic.cells.map(id));
  const idsDesign = uniq(dStat.map(id));
  problems.cells.push(...diffSets('statistic cells (table|row|column)', idsClassic, idsDesign));

  // Row order per table (visible variant, first occurrence), against Classic's server-rendered order.
  const orders: Record<string, { classic: string[]; design: string[]; verdict: string }> = {};
  const eraOf = new Map<string, string | null>();
  for (const r of design.rows) if (r.visible) eraOf.set(`${r.table}|${r.row}`, r.era);
  for (const [table, keys] of Object.entries(classic.order)) {
    const classicOrder = uniq(keys);
    const designOrder = uniq(design.rows.filter((r) => r.visible && r.table === table).map((r) => r.row));
    let verdict = 'equal';
    if (designOrder.length === 0) {
      verdict = 'no visible design rows';
    } else if (!sameHeaders(classicOrder, designOrder)) {
      const sameMembers = sameHeaders([...classicOrder].sort(), [...designOrder].sort());
      const eras = uniq(designOrder.map((k) => eraOf.get(`${table}|${k}`) ?? null));
      const grouped = eras.some((e) => e !== null);
      const withinEras = grouped && eras.every((e) => {
        const members = designOrder.filter((k) => (eraOf.get(`${table}|${k}`) ?? null) === e);
        return sameHeaders(classicOrder.filter((k) => members.includes(k)), members);
      });
      verdict = sameMembers && withinEras ? 'equal within eras' : sameMembers ? 'same rows, different order' : 'different rows';
    }
    orders[table] = { classic: classicOrder, design: designOrder, verdict };
    if (!verdict.startsWith('equal')) {
      problems.order.push(`${table}: ${verdict}; Classic [${head(classicOrder, 6)}] design [${head(designOrder, 6)}]`);
    }
  }

  // Brownlow text verbatim, and never flagged not-recorded.
  const dBrown = new Map<string, string>();
  for (const c of design.cells.filter((x) => x.visible && x.col === 'brownlowVotes')) {
    dBrown.set(`${c.table}|${c.row}`, c.text);
    if (c.notRecorded) problems.brownlow.push(`${c.table}|${c.row}: a Brownlow cell carries data-not-recorded (R7-388-04)`);
  }
  for (const [key, text] of Object.entries(classic.brownlow)) {
    const got = dBrown.get(key);
    if (got === undefined) problems.brownlow.push(`${key}: Classic "${text}", no visible design Brownlow cell`);
    else if (got !== text) problems.brownlow.push(`${key}: Classic "${text}", design "${got}"`);
  }

  // Club text and link of each row, by the row's own slug (E4).
  const dLinks = new Map<string, string[]>();
  for (const l of design.links.filter((x) => x.visible)) {
    const key = `${l.table}|${l.row}`;
    dLinks.set(key, [...(dLinks.get(key) ?? []), `${l.text}${SEP}${l.href}`]);
  }
  for (const [key, expected] of Object.entries(classic.clubLinks)) {
    const got = dLinks.get(key);
    if (!got) {
      problems.clubLinks.push(`${key}: no design row with a club link`);
      continue;
    }
    for (const e of expected) {
      if (!got.includes(e)) problems.clubLinks.push(`${key}: Classic club link "${e.replace(SEP, '" -> "')}" missing in the design row`);
    }
    const hrefs = new Set(expected.map((e) => e.split(SEP)[1]));
    for (const g of got) {
      if (!hrefs.has(g.split(SEP)[1])) problems.clubLinks.push(`${key}: the design row links ${g.split(SEP)[1]}, which Classic does not`);
    }
  }

  const text = design.pageText;
  for (const n of classic.notices) {
    if (!text.includes(n)) problems.notices.push(`Classic text not in the design: "${n.slice(0, 120)}"`);
  }
  const dIds = new Set(design.ids);
  for (const a of classic.ids) if (!dIds.has(a)) problems.anchors.push(`Classic id #${a} is not in the design`);

  return {
    problems,
    detail: {
      classicCells: classic.cells.length,
      designCells: dStat.length,
      notRecorded: { classic: nrClassic.length, design: nrDesign.length },
      zero: { classic: zeroClassic.length, design: zeroDesign.length },
      orders,
      brownlow: { classic: Object.keys(classic.brownlow).length, design: dBrown.size },
      clubLinkRows: Object.keys(classic.clubLinks).length,
      notices: classic.notices.length,
      anchors: classic.ids.length,
      orphanNotRecorded: design.orphans,
    },
  };
}
