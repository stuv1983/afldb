// tests | Design render reader for P4 hooks kinds and links
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { clean, closest, findAll, parseHtml, textOf, type HNode } from './html';
import { extractDesign } from './harness';
import type { Cell, Extraction } from './model';
import { hrefsIn, squash } from './p4-classic';
import { NORMALISE } from './p4-spec';

const variantOf = (n: HNode): string => closest(n, (p) => 'data-ds-variant' in p.attrs)?.attrs['data-ds-variant'] ?? '';

/**
 * A P4 design render, reduced through the hook contract of `primitives/table-model.ts`: every `[data-ds-col]` cell
 * declares `data-ds-kind` (`stat`, `text` or `brownlow`). Only `stat` cells join the statistic sets; `brownlow` and `text`
 * cells are read as text, per `table|row|col`, and must never carry `data-not-recorded`. Each `[data-ds-row]` also
 * yields its links and its whitespace-free visible text (the card segments).
 */
export function extractDesignP4(html: string): Extraction {
  const out = extractDesign(html);
  const root = parseHtml(html);
  out.cells = [];
  out.brownlow = {};
  out.brownlowMarked = [];
  const read = { texts: {} as Record<string, string>, contains: [] as string[], textMarked: [] as string[], links: {} as Record<string, string[]>, segments: {} as Record<string, string[]> };
  out.p4 = read;

  for (const cell of findAll(root, (n) => 'data-ds-col' in n.attrs)) {
    const rowNode = closest(cell, (p) => 'data-ds-row' in p.attrs) ?? cell;
    const tableNode = closest(cell, (p) => 'data-ds-table' in p.attrs);
    const col = cell.attrs['data-ds-col'];
    const table = tableNode?.attrs['data-ds-table'];
    const row = rowNode.attrs['data-ds-row'];
    if (table === undefined || row === undefined) throw new Error(`a [data-ds-col] cell sits outside a [data-ds-row] / [data-ds-table]: ${col}`);
    const kind = cell.attrs['data-ds-kind'];
    if (kind !== 'stat' && kind !== 'text' && kind !== 'brownlow') throw new Error(`P4 cell ${table}|${row}|${col} has no data-ds-kind (stat, text or brownlow)`);
    const marked = 'data-not-recorded' in cell.attrs || findAll(cell, (n) => 'data-not-recorded' in n.attrs).length > 0;
    const text = clean(textOf(cell, { skipHidden: true }));
    const key = `${table}|${row}|${col}`;
    if (kind === 'stat') {
      const stat: Cell['kind'] = marked ? 'null' : text === '0' ? 'zero' : 'value';
      out.cells.push({ table, row, col, kind: stat, variant: variantOf(cell) });
    } else {
      if (kind === 'brownlow') out.brownlow[key] = text;
      else read.texts[key] = NORMALISE[`${table}.${col}`]?.(text) ?? text;
      if (marked) (kind === 'brownlow' ? out.brownlowMarked : read.textMarked).push(key);
    }
  }

  for (const rowNode of findAll(root, (n) => 'data-ds-row' in n.attrs)) {
    const tableNode = closest(rowNode, (p) => 'data-ds-table' in p.attrs);
    if (!tableNode) continue;
    const key = `${tableNode.attrs['data-ds-table']}|${rowNode.attrs['data-ds-row']}`;
    read.links[key] = [...new Set([...(read.links[key] ?? []), ...hrefsIn(rowNode)])].sort();
    read.segments[key] = [...(read.segments[key] ?? []), squash(textOf(rowNode, { skipHidden: true }))];
  }
  return out;
}
