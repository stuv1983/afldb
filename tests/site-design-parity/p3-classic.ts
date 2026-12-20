// tests | Classic extractor reading the P3 spec tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { NOT_RECORDED } from '@/lib/format';

import { clean, closest, findAll, findFirst, hasClass, textOf, type HNode } from './html';
import type { Cell, Extraction, P3RouteId } from './model';
import { SPEC, type Ctx, type KeyRule, type TableSpec } from './p3-spec';

/** `id` attributes a reader can link to; React's generated ids (`_R_..._`, `«r0»`) never start with a letter. */
export const anchorsOf = (root: HNode): string[] => [...new Set(
  findAll(root, (n) => typeof n.attrs.id === 'string' && /^[A-Za-z][A-Za-z0-9-]*$/.test(n.attrs.id)).map((n) => n.attrs.id),
)];

export const robotsOf = (root: HNode): string[] => findAll(root, (n) => n.tag === 'meta' && n.attrs.name === 'robots')
  .map((n) => n.attrs.content ?? '');

export const norm = (text: string): string => clean(text).replace(/[↑↓↕]/g, '').trim();
export const cellsOf = (tr: HNode): HNode[] => tr.children.filter((c): c is HNode => typeof c !== 'string' && (c.tag === 'td' || c.tag === 'th'));
export const kindOf = (text: string): Cell['kind'] => {
  const t = clean(text);
  // The /coaches games cell spells the words out (AFLDB-ISSUE-404, owner decision 20 Dec 2026); both are "not recorded".
  return t === NOT_RECORDED || t === 'not recorded' ? 'null' : t === '0' ? 'zero' : 'value';
};

export const headersOf = (table: HNode): string[] => {
  const head = findFirst(table, (n) => n.tag === 'thead');
  const tr = head && findFirst(head, (n) => n.tag === 'tr');
  return tr ? cellsOf(tr).map((c) => norm(textOf(c))) : [];
};
export const bodyRows = (table: HNode): HNode[] => findAll(table, (n) => n.tag === 'tr' && closest(n, (p) => p.tag === 'tbody') !== null);

/** The title of the nearest enclosing `CollapsiblePanel` (every Classic disclosure is a `details.table-details`). */
export function panelOf(node: HNode): string {
  const details = closest(node, (p) => p.tag === 'details' && hasClass(p, 'table-details'));
  const title = details && findFirst(details, (n) => n.tag === 'summary');
  const heading = title && findFirst(title, (n) => /^h[2-4]$/.test(n.tag));
  return heading ? clean(textOf(heading)) : '';
}
const anchorOf = (node: HNode): string | null => closest(node, (p) => hasClass(p, 'anchor') && 'id' in p.attrs)?.attrs.id ?? null;

const hrefOf = (cell: HNode | undefined): string => (cell && findFirst(cell, (n) => n.tag === 'a')?.attrs.href) || '';

function keyPart(rule: KeyRule, cells: HNode[]): string {
  if ('text' in rule) return clean(textOf(cells[rule.text]));
  if ('label' in rule) return clean(textOf(cells[rule.label])).split(' — ')[0];
  const href = hrefOf(cells[('href' in rule) ? rule.href : rule.id]).replace(/[?#].*$/, '');
  if ('href' in rule) return href.startsWith(rule.prefix) ? href.slice(rule.prefix.length) : href;
  return href.match(/(\d+)$/)?.[1] ?? href;
}
const keyOf = (rule: TableSpec['key'], cells: HNode[]): string => (Array.isArray(rule) ? rule : [rule]).map((r) => keyPart(r, cells)).join('-');

/** The name a list row shows: its first link text, else the cell's leading text (never a trailing "(c)" or unmatched-player note). */
function nameOf(cell: HNode | undefined): string {
  if (!cell) return '';
  const link = findFirst(cell, (n) => n.tag === 'a');
  if (link) return clean(textOf(link));
  const first = cell.children.find((c): c is string => typeof c === 'string' && clean(c) !== '');
  return clean(first ?? textOf(cell));
}

const matches = (spec: TableSpec, headers: string[], ctx: Ctx): boolean => spec.headers.length === headers.length
  && spec.headers.every((h, i) => h === headers[i])
  && (spec.panel === undefined || spec.panel.test(ctx.panel))
  && (spec.inRound === undefined || spec.inRound === (ctx.anchor !== null));

/** The Classic render of a P3 route, reduced by the declarative spec of plan P3 section 10. */
export function extractClassicP3(
  root: HNode,
  route: P3RouteId,
  base: Pick<Extraction, 'h1' | 'jsonLd' | 'headings'>,
): Extraction {
  const spec = SPEC[route];
  const out: Extraction = {
    ...base, cells: [], brownlow: {}, brownlowMarked: [], pageIds: [], shellTrail: [], order: {}, anchors: anchorsOf(root),
    notices: [], textLists: {}, robots: robotsOf(root),
  };
  const addOrder = (id: string, key: string): void => { (out.order[`|${id}`] ??= []).push(key); };

  for (const table of findAll(root, (n) => n.tag === 'table')) {
    const headers = headersOf(table);
    const ctx: Ctx = { panel: panelOf(table), anchor: anchorOf(table) };
    const list = (spec.lists ?? []).find((l) => l.panel === ctx.panel && l.headers.length === headers.length
      && l.headers.every((h, i) => h === headers[i]));
    if (list) {
      out.textLists[list.id] = { panel: list.panel, names: bodyRows(table).map((tr) => nameOf(cellsOf(tr)[list.nameCell])) };
      continue;
    }
    const table3 = spec.tables.find((t) => matches(t, headers, ctx));
    if (!table3) continue;
    const id = typeof table3.id === 'string' ? table3.id : table3.id(ctx);
    for (const tr of bodyRows(table)) {
      const cells = cellsOf(tr);
      const row = keyOf(table3.key, cells);
      addOrder(id, row);
      headers.forEach((header, i) => {
        const col = table3.cols[header];
        if (!col || !cells[i]) return;
        const text = textOf(cells[i]);
        if (col[1] === 'brownlow') out.brownlow[`${id}|${row}`] = clean(text);
        else out.cells.push({ table: id, row, col: col[0], kind: kindOf(text), variant: '' });
      });
    }
  }

  for (const strip of spec.strips ?? []) {
    for (const box of findAll(root, (n) => hasClass(n, 'stat-strip'))) {
      const stats = findAll(box, (n) => hasClass(n, 'stat'));
      let found = false;
      for (const stat of stats) {
        const label = clean(textOf(findFirst(stat, (n) => hasClass(n, 'label')) ?? stat));
        const value = findFirst(stat, (n) => hasClass(n, 'value'));
        const col = strip.labels[label];
        if (!col || !value) continue;
        found = true;
        out.cells.push({ table: strip.id, row: strip.row, col, kind: kindOf(textOf(value)), variant: '' });
      }
      if (found) addOrder(strip.id, strip.row);
    }
  }

  if (spec.cards) {
    for (const card of findAll(root, (n) => n.tag === 'a' && hasClass(n, 'card'))) {
      const href = card.attrs.href ?? '';
      addOrder(spec.cards.id, href.startsWith(spec.cards.prefix) ? href.slice(spec.cards.prefix.length) : href);
    }
  }

  const wordCell = (n: HNode): boolean => n.tag === 'td' && hasClass(n, 'muted') && clean(textOf(n)) === 'Not recorded';
  for (const node of findAll(root, (n) => hasClass(n, 'notice') || hasClass(n, 'empty') || wordCell(n) || (n.tag === 'p' && spec.noteMatch !== undefined))) {
    if (wordCell(node)) {
      out.notices.push('Not recorded');
    } else if (hasClass(node, 'empty')) {
      for (const part of findAll(node, (n) => /^(h[2-4]|p)$/.test(n.tag))) out.notices.push(clean(textOf(part)));
    } else if (hasClass(node, 'notice') || spec.noteMatch?.test(clean(textOf(node)))) {
      out.notices.push(clean(textOf(node)));
    }
  }
  return out;
}
