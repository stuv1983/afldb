// tests | Playwright page readers and comparisons for P4 parity against Classic
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { Page } from '@playwright/test';

import { clean, closest, findAll, findFirst, hasClass, parseHtml, textOf, type HNode } from '../site-design-parity/html';
import { NORMALISE, P4_SPEC, type ColDef, type P4Spec, type ReadOpts } from '../site-design-parity/p4-spec';

/**
 * ISSUE-388 P4 (plan P4 sections 8 E3-E6 and E9, 10, 15; parity table `PLAN-issue388-p4-parity.md`): the page readers behind the
 * capture spec's P4 comparison passes. Nothing here registers a test. The Classic side is the rendered DOM (`page.content()`)
 * read through the SAME declarative spec the vitest parity harness uses (`tests/site-design-parity/p4-spec.ts`), so the live
 * comparison and the vitest parity can never disagree about which table is which or how a row is keyed. `p4-classic.ts` cannot be
 * imported here (it reaches `@/lib/format` through `p3-classic.ts`, and the path alias does not resolve under Playwright), so its
 * small extractor is mirrored below; `p4-spec.ts` and `html.ts` import nothing aliased and are shared. A Classic table that has no
 * row key in its markup (the spec's `key` is absent) is keyed `#<position>` and mapped onto the design's visible rows of the same
 * table by position; the per-row identity links then prove each position is the same row. The design side is read in the browser
 * through the hook contract of `primitives/table-model.ts`: `data-ds-table`, `data-ds-row`, `data-ds-col`, `data-ds-kind`
 * (`stat`, `text` or `brownlow`), `data-not-recorded`, `data-ds-variant`, `data-ds-scroll`.
 */

export type P4Id = keyof typeof P4_SPEC;
const NR_DASH = '—'; // src/lib/format.ts NOT_RECORDED (the path alias does not resolve under Playwright)
const squash = (text: string): string => text.replace(/\s+/g, '');

/** The `data-ds-page` id a design presentation of this path carries (also the id a 404 must NOT carry), or null for a non-P4 path. */
export function p4PathId(path: string): P4Id | null {
  const p = path.split('#')[0].split('?')[0];
  if (p === '/records') return 'records-index';
  const record = /^\/records\/([^/]+)$/.exec(p);
  if (record) {
    const fixed: Record<string, P4Id> = {
      'after-the-siren': 'records-after-siren', coaches: 'records-coaches', family: 'records-family',
      'father-son': 'records-father-son', 'first-kick-goal': 'records-first-kick-goal',
    };
    return fixed[record[1]] ?? 'record-category';
  }
  if (p === '/awards') return 'awards-index';
  if (/^\/awards\/[^/]+$/.test(p)) return 'award';
  if (/^\/awards\/[^/]+\/\d{4}$/.test(p)) return 'award-season';
  if (p === '/brownlow') return 'brownlow-index';
  if (/^\/brownlow\/\d{4}$/.test(p)) return 'brownlow-year';
  if (p === '/hall-of-fame') return 'hall-of-fame';
  if (/^\/honour-teams\/[^/]+$/.test(p)) return 'honour-team';
  return null;
}

/** The P2 and P3 bodies the `p4-profile` group recaptures (player profile, season year, coach). */
export function profilePageId(path: string): string | null {
  const p = path.split('#')[0].split('?')[0];
  if (/^\/players\/[^/]+$/.test(p)) return 'player-profile';
  if (/^\/seasons\/\d{4}$/.test(p)) return 'season-year';
  if (/^\/coaches\/[^/]+$/.test(p)) return 'coach';
  return null;
}

// --- Classic ----------------------------------------------------------------------------------------------------

export type StatCell = { table: string; row: string; col: string; kind: 'null' | 'zero' | 'value' };
/** What a Classic render is reduced to; stored under `p4.routes[<path>]` of the Classic not-recorded file. */
export type ClassicP4 = {
  rows: number;
  cells: StatCell[];
  /** `table|row|col` to the Brownlow cell's Classic text. */
  brownlow: Record<string, string>;
  /** `table|row|col` to the text cell's Classic text (after the spec's normaliser). */
  texts: Record<string, string>;
  /** The `texts` keys compared by containment (list-like cells). */
  contains: string[];
  /** `table|row` to every `href` in the row, sorted and unique. */
  links: Record<string, string[]>;
  /** `table|row` to the title and meta segments a card, group or tile prints. */
  segments: Record<string, string[]>;
  /** Table id to the row keys in render order. */
  order: Record<string, string[]>;
  /** Table ids whose rows are keyed `#<position>` (the markup carries no row id). */
  positional: string[];
  notices: string[];
  ids: string[];
  h1: string[];
  /** Whether the page prints an "AFLDB Round" string anywhere. */
  aflDbRound: boolean;
};

const norm = (text: string): string => clean(text).replace(/[↑↓↕]/g, '').trim();
const cellsOf = (tr: HNode): HNode[] => tr.children.filter((c): c is HNode => typeof c !== 'string' && (c.tag === 'td' || c.tag === 'th'));
const kindOf = (text: string): StatCell['kind'] => {
  const t = clean(text);
  return t === NR_DASH ? 'null' : t === '0' ? 'zero' : 'value';
};
const headersOf = (table: HNode): string[] => {
  const head = findFirst(table, (n) => n.tag === 'thead');
  const tr = head && findFirst(head, (n) => n.tag === 'tr');
  return tr ? cellsOf(tr).map((c) => norm(textOf(c))) : [];
};
const bodyRows = (table: HNode): HNode[] => findAll(table, (n) => n.tag === 'tr' && closest(n, (p) => p.tag === 'tbody') !== null);
/** The title of the nearest enclosing `CollapsiblePanel` (every Classic disclosure is a `details.table-details`). */
function panelOf(node: HNode): string {
  const details = closest(node, (p) => p.tag === 'details' && hasClass(p, 'table-details'));
  const title = details && findFirst(details, (n) => n.tag === 'summary');
  const heading = title && findFirst(title, (n) => /^h[2-4]$/.test(n.tag));
  return heading ? clean(textOf(heading)) : '';
}
const hrefsIn = (node: HNode): string[] => [...new Set(
  [node, ...findAll(node, (n) => n.tag === 'a')].filter((n) => n.tag === 'a' && n.attrs.href !== undefined).map((n) => n.attrs.href),
)].sort();

/** Classic notice texts: `.notice`, `.empty` parts, `.section-note` (never the "dash" note, which a design rewords), subtitle segments. */
function noticesOf(root: HNode, spec: P4Spec): string[] {
  const out: string[] = [];
  for (const node of findAll(root, (n) => hasClass(n, 'notice') || hasClass(n, 'empty') || (n.tag === 'p' && hasClass(n, 'section-note')))) {
    if (hasClass(node, 'empty')) {
      for (const part of findAll(node, (n) => /^(h[2-4]|p)$/.test(n.tag))) out.push(clean(textOf(part)));
    } else if (!/\bdash\b/i.test(textOf(node))) {
      out.push(clean(textOf(node)));
    }
  }
  if (spec.subtitle) {
    for (const node of findAll(root, (n) => n.tag === 'p' && hasClass(n, 'subtitle'))) {
      out.push(...clean(textOf(node)).split(' · ').map((part) => part.trim()).filter(Boolean));
    }
  }
  return [...new Set(out)];
}

/** The Classic render of a P4 route (its DOM serialised by `page.content()`), reduced by the declarative spec. */
export function reduceClassicP4(html: string, route: P4Id, path: string): ClassicP4 {
  const root = parseHtml(html);
  const spec = P4_SPEC[route];
  const opts: ReadOpts = { valueKind: /^\/records\/most-brownlow-votes(\?|#|$)/.test(path) ? 'brownlow' : 'stat' };
  const main = findFirst(root, (n) => n.attrs.id === 'main') ?? root;
  const out: ClassicP4 = {
    rows: 0, cells: [], brownlow: {}, texts: {}, contains: [], links: {}, segments: {}, order: {}, positional: [],
    notices: noticesOf(root, spec),
    ids: [...new Set(findAll(main, (n) => typeof n.attrs.id === 'string' && /^[A-Za-z][A-Za-z0-9-]*$/.test(n.attrs.id)).map((n) => n.attrs.id))],
    h1: findAll(root, (n) => n.tag === 'h1').map((n) => clean(textOf(n))),
    aflDbRound: squash(textOf(main, { skipHidden: true })).includes('AFLDBRound'),
  };
  const addRow = (table: string, row: string, node: HNode | HNode[]): void => {
    (out.order[table] ??= []).push(row);
    out.links[`${table}|${row}`] = [...new Set((Array.isArray(node) ? node : [node]).flatMap(hrefsIn))].sort();
  };
  const addCell = (table: string, row: string, def: ColDef, cell: HNode): void => {
    const key = `${table}|${row}|${def.col}`;
    const text = def.read ? def.read(cell) : clean(textOf(cell));
    if (def.kind === 'stat') out.cells.push({ table, row, col: def.col, kind: kindOf(text) });
    else if (def.kind === 'brownlow') out.brownlow[key] = text;
    else {
      out.texts[key] = NORMALISE[`${table}.${def.col}`]?.(text) ?? text;
      if (def.contains) out.contains.push(key);
    }
  };

  for (const table of findAll(root, (n) => n.tag === 'table')) {
    const headers = headersOf(table);
    const found = spec.tables.find((t) => t.match(headers, panelOf(table)));
    if (!found) continue;
    if (!found.key && !out.positional.includes(found.id)) out.positional.push(found.id);
    bodyRows(table).forEach((tr, i) => {
      const cells = cellsOf(tr);
      const row = found.key ? found.key(cells) : `#${i}`;
      addRow(found.id, row, tr);
      out.rows += 1;
      headers.forEach((header, c) => {
        const defs = found.cols(c, header, opts);
        if (!defs || !cells[c]) return;
        for (const def of Array.isArray(defs) ? defs : [defs]) addCell(found.id, row, def, cells[c]);
      });
    });
  }

  for (const strip of spec.strips ?? []) {
    for (const box of findAll(root, (n) => hasClass(n, 'stat-strip'))) {
      let any = false;
      for (const item of findAll(box, (n) => hasClass(n, 'stat'))) {
        const label = clean(textOf(findFirst(item, (n) => hasClass(n, 'label')) ?? item));
        const value = findFirst(item, (n) => hasClass(n, 'value'));
        const col = strip.labels[label];
        if (!col || !value) continue;
        any = true;
        out.cells.push({ table: strip.id, row: strip.row, col, kind: kindOf(textOf(value)) });
      }
      if (any) addRow(strip.id, strip.row, box);
    }
  }

  for (const tile of spec.tiles ?? []) {
    for (const item of findAll(root, (n) => hasClass(n, 'stat'))) {
      const label = clean(textOf(findFirst(item, (n) => hasClass(n, 'label')) ?? item));
      const row = tile.labels[label];
      if (!row) continue;
      addRow(tile.id, row, item);
      out.texts[`${tile.id}|${row}|season`] = clean(textOf(findFirst(item, (n) => hasClass(n, 'value')) ?? item));
      const note = findFirst(item, (n) => hasClass(n, 'note'));
      const noteText = note ? clean(textOf(note)) : '';
      if (noteText.includes(' · ')) out.texts[`${tile.id}|${row}|round`] = noteText.slice(noteText.indexOf(' · ') + 3);
    }
  }

  for (const card of spec.cards ?? []) {
    const scopes = card.heading === null ? [root] : findAll(root, (n) => n.tag === 'section' && hasClass(n, 'section')
      && clean(textOf(findFirst(n, (h) => h.tag === 'h2') ?? n)) === card.heading);
    for (const scope of scopes) {
      for (const link of findAll(scope, (n) => n.tag === 'a' && hasClass(n, 'card'))) {
        const href = (link.attrs.href ?? '').replace(/[?#].*$/, '');
        const row = href.startsWith(card.prefix) ? href.slice(card.prefix.length) : href.replace(/^\//, '');
        addRow(card.id, row, link);
        const title = findFirst(link, (n) => n.tag === 'h3');
        const meta = findFirst(link, (n) => hasClass(n, 'meta'));
        out.segments[`${card.id}|${row}`] = [
          ...(title ? [clean(textOf(title))] : []),
          ...(meta ? clean(textOf(meta)).split(' · ').map((s) => s.trim()).filter(Boolean) : []),
        ];
      }
    }
  }

  for (const group of spec.groups ?? []) {
    const node = group.find(root);
    if (!node) continue;
    addRow(group.id, group.row, node);
    out.segments[`${group.id}|${group.row}`] = group.whole ? [clean(textOf(node))]
      : node.children.map((c) => (typeof c === 'string' ? clean(c) : clean(textOf(c)))).filter(Boolean);
  }
  return out;
}

// --- Design -----------------------------------------------------------------------------------------------------

export type DCell = { table: string; variant: string; row: string; col: string; kind: string; visible: boolean; notRecorded: boolean; text: string };
export type DRow = { table: string; variant: string; row: string; visible: boolean; links: string[]; text: string };
export type DesignP4 = {
  cells: DCell[];
  rows: DRow[];
  /** The visible text of the page body (`[data-ds-page]`), visually hidden text removed. */
  pageText: string;
  ids: string[];
  h1: string[];
  /** Text of every `[data-ds-nr-key]`, `caption` and `figcaption`. */
  keyTexts: string[];
};

/** The design's cells, rows and links through the hook contract. `visible` = has a box (call after opening every `<details>`). */
export async function readDesignP4(page: Page): Promise<DesignP4> {
  return page.evaluate(() => {
    const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
    // `display: contents` has no box of its own: it is visible when one of its children is.
    const vis = (el: Element): boolean => {
      if (getComputedStyle(el).visibility === 'hidden') return false;
      if (el.getClientRects().length > 0) return true;
      return getComputedStyle(el).display === 'contents' && Array.from(el.children).some(vis);
    };
    const tableOf = (el: Element) => el.closest('[data-ds-table]')?.getAttribute('data-ds-table') ?? '';
    const variantOf = (el: Element) => el.closest('[data-ds-variant]')?.getAttribute('data-ds-variant') ?? '';
    const textWithout = (el: Element) => {
      const clone = el.cloneNode(true) as Element;
      clone.querySelectorAll('.visually-hidden').forEach((n) => n.remove());
      return clean(clone.textContent);
    };
    const cells = Array.from(document.querySelectorAll('[data-ds-col]')).map((el) => ({
      table: tableOf(el),
      variant: variantOf(el),
      row: el.closest('[data-ds-row]')?.getAttribute('data-ds-row') ?? '',
      col: el.getAttribute('data-ds-col') ?? '',
      kind: el.getAttribute('data-ds-kind') ?? '',
      visible: vis(el),
      notRecorded: el.hasAttribute('data-not-recorded') || el.querySelector('[data-not-recorded]') !== null,
      text: textWithout(el),
    }));
    const rows = Array.from(document.querySelectorAll('[data-ds-row]')).map((el) => ({
      table: tableOf(el),
      variant: variantOf(el),
      row: el.getAttribute('data-ds-row') ?? '',
      visible: vis(el),
      // A row may itself be the link (a link card carries `data-ds-row` on the `<a>`), so the row element counts too.
      links: [...new Set([el, ...Array.from(el.querySelectorAll('a[href]'))].filter((a) => a.matches('a[href]')).map((a) => a.getAttribute('href') ?? ''))].sort(),
      text: textWithout(el).replace(/\s+/g, ''),
    }));
    const body = document.querySelector('[data-ds-page]') ?? document.body;
    const main = document.querySelector('#main') ?? document.body;
    return {
      cells,
      rows,
      pageText: textWithout(body),
      ids: Array.from(main.querySelectorAll('[id]')).map((e) => e.id).filter((id) => /^[A-Za-z][A-Za-z0-9-]*$/.test(id)),
      h1: Array.from(document.querySelectorAll('h1')).map((h) => clean(h.textContent)),
      keyTexts: Array.from(document.querySelectorAll('[data-ds-nr-key], caption, figcaption')).map(textWithout),
    };
  });
}

// --- Comparison -------------------------------------------------------------------------------------------------

export const P4_KEYS = [
  'h1', 'notRecorded', 'zero', 'cells', 'order', 'brownlow', 'texts', 'marked', 'links', 'segments', 'notices', 'anchors', 'dash',
] as const;
export type P4Key = (typeof P4_KEYS)[number];
export type RoundPair = { table: string; row: string; link: string | null; classic: string; design: string | null };
export type P4Comparison = { problems: Record<P4Key, string[]>; detail: Record<string, unknown>; rounds: RoundPair[] };

const uniq = <T,>(list: T[]): T[] => [...new Set(list)];
const same = (a: string[], b: string[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);
const head = (list: string[], n = 8): string => `${list.slice(0, n).join(', ')}${list.length > n ? ` (+${list.length - n} more)` : ''}`;
const cut = (key: string): string[] => {
  const a = key.indexOf('|');
  const z = key.lastIndexOf('|');
  return a === z ? [key.slice(0, a), key.slice(a + 1)] : [key.slice(0, a), key.slice(a + 1, z), key.slice(z + 1)];
};

function diffSets(label: string, classic: string[], design: string[], bothWays = true): string[] {
  const c = new Set(classic);
  const d = new Set(design);
  const onlyClassic = [...c].filter((x) => !d.has(x)).sort();
  const onlyDesign = bothWays ? [...d].filter((x) => !c.has(x)).sort() : [];
  const out: string[] = [];
  if (onlyClassic.length > 0) out.push(`${label}: only in Classic (${onlyClassic.length}): ${head(onlyClassic)}`);
  if (onlyDesign.length > 0) out.push(`${label}: only in the design (${onlyDesign.length}): ${head(onlyDesign)}`);
  return out;
}

/**
 * The design read against the Classic read of the same instance, as `p4Run` of the vitest parity does it: statistic cells by
 * (table, row, column) with not-recorded and zero sets equal in both directions (P3-F2, only for the tables the design renders
 * with statistic hooks); row order per table; Brownlow and text cells per (table, row, column), none marked not recorded; every
 * Classic link on the same row; card and group segments inside the row text; notices; anchors; `h1`; and no "dash" wording.
 * Only cells and rows with a box count (a hidden variant is `display: none`).
 */
export function compareP4(classic: ClassicP4, design: DesignP4): P4Comparison {
  const problems = Object.fromEntries(P4_KEYS.map((k) => [k, [] as string[]])) as Record<P4Key, string[]>;
  const visibleRows = new Map<string, string[]>();
  for (const r of design.rows) {
    if (!r.visible || r.table === '') continue;
    const list = visibleRows.get(r.table) ?? [];
    if (!list.includes(r.row)) list.push(r.row);
    visibleRows.set(r.table, list);
  }
  const positional = new Set(classic.positional);
  /** The design's row key for a Classic row key: a positional row takes the visible design row at its position. */
  const rowOf = (table: string, row: string): string => (positional.has(table) && row.startsWith('#') ? visibleRows.get(table)?.[Number(row.slice(1))] ?? row : row);
  const id = (table: string, row: string, col: string): string => `${table}|${rowOf(table, row)}|${col}`;

  const dStat = design.cells.filter((c) => c.visible && c.table !== '' && c.kind === 'stat');
  const rendered = new Set(dStat.map((c) => c.table));
  const only = (list: string[]): string[] => list.filter((ref) => rendered.has(ref.split('|')[0]));
  const classicIds = (kind?: StatCell['kind']): string[] => uniq(classic.cells.filter((c) => !kind || c.kind === kind).map((c) => id(c.table, c.row, c.col))).sort();
  const nrDesign = uniq(dStat.filter((c) => c.notRecorded).map((c) => `${c.table}|${c.row}|${c.col}`)).sort();
  const zeroDesign = uniq(dStat.filter((c) => !c.notRecorded && c.text === '0').map((c) => `${c.table}|${c.row}|${c.col}`)).sort();
  problems.notRecorded.push(...diffSets('not-recorded cells', only(classicIds('null')), nrDesign));
  problems.zero.push(...diffSets('zero cells', only(classicIds('zero')), zeroDesign));
  problems.cells.push(...diffSets('statistic cells (table|row|column)', classicIds(), uniq(dStat.map((c) => `${c.table}|${c.row}|${c.col}`)), false));

  const orders: Record<string, { classic: string[]; design: string[]; verdict: string }> = {};
  for (const [table, keys] of Object.entries(classic.order)) {
    const want = uniq(keys.map((k) => rowOf(table, k)));
    const have = visibleRows.get(table) ?? [];
    let verdict = 'equal';
    if (have.length === 0) verdict = 'no visible design rows';
    else if (!same(want, have)) {
      verdict = same([...want].sort(), [...have].sort()) ? 'same rows, different order' : 'different rows';
    }
    orders[table] = { classic: want, design: have, verdict };
    if (verdict !== 'equal') problems.order.push(`${table}: ${verdict}; Classic [${head(want, 6)}] design [${head(have, 6)}]`);
  }

  const dCell = new Map<string, DCell>();
  for (const c of design.cells) {
    const key = `${c.table}|${c.row}|${c.col}`;
    if (c.visible && c.table !== '' && !dCell.has(key)) dCell.set(key, c);
  }
  for (const [key, text] of Object.entries(classic.brownlow)) {
    const [t, r, c] = cut(key);
    const got = dCell.get(`${t}|${rowOf(t, r)}|${c}`);
    if (!got || got.kind !== 'brownlow') problems.brownlow.push(`${key}: Classic "${text}", no visible design Brownlow cell`);
    else if (got.text !== text) problems.brownlow.push(`${key}: Classic "${text}", design "${got.text}"`);
  }
  for (const c of dCell.values()) {
    if (c.notRecorded && (c.kind === 'brownlow' || c.kind === 'text')) problems.marked.push(`${c.table}|${c.row}|${c.col}: a ${c.kind} cell carries data-not-recorded (Classic prints a plain value)`);
    if (c.kind !== 'stat' && c.kind !== 'text' && c.kind !== 'brownlow') problems.marked.push(`${c.table}|${c.row}|${c.col}: no data-ds-kind (stat, text or brownlow)`);
  }
  for (const [key, text] of Object.entries(classic.texts)) {
    const [t, r, c] = cut(key);
    const got = dCell.get(`${t}|${rowOf(t, r)}|${c}`);
    if (!got || got.kind !== 'text') {
      problems.texts.push(`${key}: Classic "${text}", no visible design text cell`);
      continue;
    }
    const gotText = NORMALISE[`${t}.${c}`]?.(got.text) ?? got.text;
    const ok = classic.contains.includes(key) ? squash(gotText).includes(squash(text)) : squash(gotText) === squash(text);
    if (!ok) problems.texts.push(`${key}: Classic "${text}", design "${got.text}"`);
  }

  const dLinks = new Map<string, Set<string>>();
  const dText = new Map<string, string>();
  for (const r of design.rows.filter((x) => x.visible && x.table !== '')) {
    const key = `${r.table}|${r.row}`;
    dLinks.set(key, new Set([...(dLinks.get(key) ?? []), ...r.links]));
    dText.set(key, `${dText.get(key) ?? ''}${r.text}`);
  }
  for (const [key, hrefs] of Object.entries(classic.links)) {
    const [t, r] = cut(key);
    const got = dLinks.get(`${t}|${rowOf(t, r)}`);
    if (!got) {
      if (hrefs.length > 0) problems.links.push(`${key}: no visible design row`);
      continue;
    }
    const missing = hrefs.filter((h) => !got.has(h));
    if (missing.length > 0) problems.links.push(`${key}: the design row lacks ${head(missing, 4)}`);
  }
  for (const [key, segments] of Object.entries(classic.segments)) {
    const [t, r] = cut(key);
    const got = dText.get(`${t}|${rowOf(t, r)}`) ?? '';
    if (got === '') problems.segments.push(`${key}: no visible design row text`);
    else for (const s of segments) if (!got.includes(squash(s))) problems.segments.push(`${key}: "${s.slice(0, 80)}" is not in the design row`);
  }

  const text = squash(design.pageText);
  for (const n of classic.notices) if (!text.includes(squash(n))) problems.notices.push(`Classic text not in the design: "${n.slice(0, 120)}"`);
  const dIds = new Set(design.ids);
  for (const a of classic.ids) if (!dIds.has(a)) problems.anchors.push(`Classic id #${a} is not in the design`);
  if (!same(classic.h1, design.h1)) problems.h1.push(`h1: Classic [${classic.h1.join(' | ')}], design [${design.h1.join(' | ')}]`);
  if (/\bdash(es)?\b/i.test(design.pageText) || /shown as\s*[“"']?\s*—/i.test(design.pageText) || /—\s*(means|=|is)\s+not\s+recorded/i.test(design.pageText)) {
    problems.dash.push('the page says "dash" or describes — as not recorded (P2PR-01: say n/r, or CA not rec.)');
  }
  for (const k of design.keyTexts) if (/—/.test(k) && /not rec/i.test(k)) problems.dash.push(`key or caption describes a dash as not recorded: ${k.slice(0, 100)}`);

  const rounds: RoundPair[] = [];
  for (const [key, classicText] of Object.entries(classic.texts)) {
    const [t, r, c] = cut(key);
    if (c !== 'round') continue;
    const row = rowOf(t, r);
    rounds.push({
      table: t, row, classic: classicText, design: dCell.get(`${t}|${row}|round`)?.text ?? null,
      link: (classic.links[`${t}|${r}`] ?? []).find((h) => h.startsWith('/players/')) ?? null,
    });
  }
  return {
    problems,
    rounds,
    detail: {
      classicCells: classic.cells.length,
      designCells: dStat.length,
      notRecorded: { classic: only(classicIds('null')).length, design: nrDesign.length },
      zero: { classic: only(classicIds('zero')).length, design: zeroDesign.length },
      orders,
      brownlow: { classic: Object.keys(classic.brownlow).length },
      texts: Object.keys(classic.texts).length,
      linkRows: Object.keys(classic.links).length,
      segmentRows: Object.keys(classic.segments).length,
      notices: classic.notices.length,
      anchors: classic.ids.length,
      positional: classic.positional,
    },
  };
}

// --- Layout (E9) --------------------------------------------------------------------------------------------------

export type Region = {
  table: string; focusable: boolean; named: boolean; position: string; scrollWidth: number; clientWidth: number; strayText: string[];
};
export type Layout = { regions: Region[]; unwrapped: string[]; figcaptions: number; figcaptionsInRegion: number };

/** `[data-ds-scroll]` regions (focusable, named, `position`, overflow, text that is not a table), figcaptions, and boxed tables outside any region. */
export async function readLayout(page: Page): Promise<Layout> {
  return page.evaluate(() => {
    const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
    const regions = Array.from(document.querySelectorAll('[data-ds-scroll]')).map((el) => {
      const labelled = (el.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean)
        .map((i) => clean(document.getElementById(i)?.textContent)).join('');
      return {
        table: el.closest('[data-ds-table]')?.getAttribute('data-ds-table') ?? el.querySelector('[data-ds-table]')?.getAttribute('data-ds-table') ?? '',
        focusable: (el as HTMLElement).tabIndex >= 0,
        named: clean(el.getAttribute('aria-label')) !== '' || labelled !== '',
        position: getComputedStyle(el).position,
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        strayText: Array.from(el.children)
          .filter((c) => c.tagName !== 'TABLE' && c.querySelector('table') === null && clean(c.textContent) !== '')
          .map((c) => `${c.tagName.toLowerCase()}: ${clean(c.textContent).slice(0, 60)}`),
      };
    });
    const unwrapped = Array.from(document.querySelectorAll('[data-ds-table]'))
      .filter((el) => (el.tagName === 'TABLE' ? [el] : Array.from(el.querySelectorAll('table'))).some((t) => t.getClientRects().length > 0))
      .filter((el) => el.closest('[data-ds-scroll]') === null && el.querySelector('[data-ds-scroll]') === null)
      .map((el) => el.getAttribute('data-ds-table') ?? '');
    const caps = Array.from(document.querySelectorAll('figcaption'));
    return { regions, unwrapped, figcaptions: caps.length, figcaptionsInRegion: caps.filter((c) => c.closest('[data-ds-scroll]') !== null).length };
  });
}

export type PlaceholderFit = { name: string; text: string; textWidth: number; contentWidth: number; fits: boolean };

/** Every placeholder-bearing input in the page body (the `TableFilters` fields), measured with the `::placeholder` font (P2-F8). */
export async function readPlaceholders(page: Page): Promise<PlaceholderFit[]> {
  return page.evaluate(() => {
    const canvas = document.createElement('canvas').getContext('2d')!;
    const root = document.querySelector('[data-ds-page]') ?? document.body;
    return Array.from(root.querySelectorAll('input[placeholder]'))
      .filter((el) => el.getClientRects().length > 0 && (el as HTMLInputElement).type !== 'hidden')
      .map((el) => {
        const input = el as HTMLInputElement;
        const ph = getComputedStyle(input, '::placeholder');
        const cs = getComputedStyle(input);
        let text = input.placeholder;
        if (ph.textTransform === 'uppercase') text = text.toUpperCase();
        else if (ph.textTransform === 'lowercase') text = text.toLowerCase();
        canvas.font = `${ph.fontStyle} ${ph.fontWeight} ${ph.fontSize} ${ph.fontFamily}`;
        const spacing = ph.letterSpacing === 'normal' ? 0 : parseFloat(ph.letterSpacing) || 0;
        const textWidth = canvas.measureText(text).width + spacing * Array.from(text).length;
        const contentWidth = input.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        return { name: input.name, text, textWidth, contentWidth, fits: textWidth <= contentWidth };
      });
  });
}

// --- Player profile (P4-I-1 (d), E4 cross-route) --------------------------------------------------------------------

/** Classic's player profile Brownlow text by `table|row` (seasons, matches, career), keyed as the design's `brownlowVotes` hooks are. */
export async function readClassicProfileBrownlow(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() => {
    const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
    const letters = (s: string) => clean(s).replace(/[^A-Za-z#]/g, '');
    const out: Record<string, string> = {};
    const hrefId = (cell: Element | undefined, prefix: string): string => {
      const href = cell?.querySelector('a')?.getAttribute('href') ?? '';
      return href.startsWith(prefix) ? href.slice(prefix.length) : href;
    };
    for (const table of Array.from(document.querySelectorAll('table'))) {
      const headRow = table.querySelector('thead tr');
      const headers = headRow ? Array.from(headRow.children).filter((c) => c.tagName === 'TD' || c.tagName === 'TH').map((c) => clean(c.textContent)) : [];
      const has = (label: string) => headers.some((h) => letters(h) === label);
      const name = has('Season') && has('GM') ? 'seasons' : (has('Opponent') && has('Score')) || has('#') ? 'matches' : null;
      if (!name) continue;
      const bv = headers.findIndex((h) => letters(h) === 'BV');
      if (bv < 0) continue;
      const idCol = headers.some((h) => letters(h) === '#') ? 1 : 0;
      for (const tr of Array.from(table.querySelectorAll('tbody tr')).filter((r) => !r.classList.contains('draft-group'))) {
        const cells = Array.from(tr.children).filter((c) => c.tagName === 'TD' || c.tagName === 'TH');
        const row = name === 'seasons' ? clean((cells[0]?.querySelector('a') ?? cells[0])?.textContent) : hrefId(cells[idCol], '/matches/');
        if (cells[bv]) out[`${name}|${row}`] = clean(cells[bv].textContent);
      }
    }
    for (const stat of Array.from(document.querySelectorAll('div.stat'))) {
      const label = clean((stat.querySelector('.label') ?? stat).textContent);
      const value = stat.querySelector('.value');
      if (label === 'Brownlow votes' && value) out['career|career'] = clean(value.textContent);
    }
    return out;
  });
}

/** A design profile's `brownlowVotes` hooks by `table|row`, and the keys carrying `data-not-recorded`. */
export async function readDesignProfileBrownlow(page: Page): Promise<{ cells: Record<string, string>; marked: string[] }> {
  return page.evaluate(() => {
    const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
    const vis = (el: Element) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
    const cells: Record<string, string> = {};
    const marked: string[] = [];
    for (const el of Array.from(document.querySelectorAll('[data-ds-col="brownlowVotes"]'))) {
      if (!vis(el)) continue;
      const key = `${el.closest('[data-ds-table]')?.getAttribute('data-ds-table') ?? ''}|${el.closest('[data-ds-row]')?.getAttribute('data-ds-row') ?? ''}`;
      const clone = el.cloneNode(true) as Element;
      clone.querySelectorAll('.visually-hidden').forEach((n) => n.remove());
      if (!(key in cells)) cells[key] = clean(clone.textContent);
      if (el.hasAttribute('data-not-recorded') || el.querySelector('[data-not-recorded]') !== null) marked.push(key);
    }
    return { cells, marked };
  });
}

export type HonourAside = { found: boolean; text: string; aside: string | null };

/** The first-kick-goal honour line on a player profile (Classic or a design): its text and the "(AFLDB Round N)" aside in it, if any. */
export async function readHonourAside(page: Page): Promise<HonourAside> {
  return page.evaluate(() => {
    const link = document.querySelector('a[href="/records/first-kick-goal"]');
    const line = link?.closest('li') ?? link?.parentElement ?? null;
    const text = (line?.textContent ?? '').replace(/\s+/g, ' ').trim();
    return { found: line !== null, text, aside: /\(AFLDB Round \d+\)/.exec(text)?.[0] ?? null };
  });
}
