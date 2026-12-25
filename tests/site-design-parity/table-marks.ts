// tests | Design table marks agree with the rows they describe
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { expect } from 'vitest';

import { closest, findAll, hasClass, parseHtml, type HNode } from './html';

const elements = (node: HNode): HNode[] => node.children.filter((c): c is HNode => typeof c !== 'string');

/** What the design CSS used to read from a table's rows with `:has(tbody ...)` (AFLDB-ISSUE-435). */
function marksFromRows(table: HNode): { rowHeader?: string; dateHome?: string; pinned: boolean } {
  const rows = findAll(table, (n) => n.tag === 'tr' && closest(n, (up) => up.tag === 'tbody') !== null).map(elements);
  const headers = new Set<number>();
  const home = new Set<number>();
  for (const cells of rows) {
    cells.forEach((cell, index) => {
      if (cell.tag === 'th' && cell.attrs.scope === 'row') headers.add(index + 1);
      if (index > 0 && cell.attrs['data-ds-col'] === 'home' && cells[0].attrs['data-ds-col'] === 'date') home.add(index + 1);
    });
  }
  const list = (set: Set<number>) => (set.size > 0 ? [...set].sort((a, b) => a - b).join(' ') : undefined);
  return { rowHeader: list(headers), dateHome: list(home), pinned: findAll(table, (n) => 'data-ds-pin' in n.attrs).length > 0 };
}

/**
 * Every design table with rows says on its `<table>` exactly what its rows hold: the design CSS pins and narrows cells by
 * these marks, so a table written without them would lose its pinned name. Returns the number of tables checked.
 */
export function expectTableMarks(page: string | HNode): number {
  const tables = findAll(typeof page === 'string' ? parseHtml(page) : page, (n) => n.tag === 'table' && hasClass(n, 'ds-table'))
    .filter((t) => findAll(t, (n) => n.tag === 'td').length > 0);
  for (const table of tables) {
    const region = closest(table, (n) => 'aria-label' in n.attrs)?.attrs['aria-label'] ?? 'table';
    expect({
      rowHeader: table.attrs['data-ds-row-header'],
      dateHome: table.attrs['data-ds-date-home'],
      pinned: hasClass(table, 'ds-pinned-table'),
    }, `marks of "${region}"`).toEqual(marksFromRows(table));
  }
  return tables.length;
}
