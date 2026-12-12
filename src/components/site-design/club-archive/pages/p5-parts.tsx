// components | Club Archive P5 shared helpers hooked lists notices results
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactNode } from 'react';

import type { DsAlign, DsColumn } from '@/components/site-design/primitives/table-model';

/**
 * Column builders for the P5 tables (AFLDB-ISSUE-388 P5). `text` cells print `render(row)` verbatim; `stat` cells are
 * `StatValue` (null is "not rec.", zero is 0); `brownlow` cells print Classic's own text and are never `StatValue`.
 */
type Extra = { abbr?: string; align?: DsAlign; rowHeader?: boolean };

export function textCol<Row>(key: string, label: string, render: (row: Row) => ReactNode, extra: Extra = {}): DsColumn<Row> {
  return { key, label, kind: 'text', render, ...extra };
}

export function brownlowCol<Row>(key: string, label: string, render: (row: Row) => ReactNode, extra: Extra = {}): DsColumn<Row> {
  return { key, label, kind: 'brownlow', render, align: 'end', ...extra };
}

export function statCol<Row>(key: string, label: string, value: (row: Row) => number | null | undefined, extra: Extra = {}): DsColumn<Row> {
  return { key, label, kind: 'stat', value, ...extra };
}

/** A statistic printed through a formatter; the null test is on `source` (Classic's own text, never a converted value). */
export function formattedStatCol<Row>(
  key: string,
  label: string,
  source: (row: Row) => number | string | null | undefined,
  format: (value: number | string) => string,
  extra: Extra = {},
): DsColumn<Row> {
  return { key, label, kind: 'stat', source, format, ...extra };
}

export type EntryRow = { key: string; title: ReactNode; detail?: string | null };

/**
 * A ruled list of catalogue entries. Each entry is one `data-ds-row` keyed as Classic keys it (its first link, without
 * a fragment) with a `title` cell (the link text) and a `detail` cell (Classic's muted text, without its leading dash);
 * the detail cell is always present, empty when Classic prints none.
 */
export function EntryList({ id, rows }: { id: string; rows: readonly EntryRow[] }) {
  return (
    <ul className="ds-ca-list ds-ca-entries" data-ds-table={id}>
      {rows.map((row, index) => (
        <li key={`${index}-${row.key}`} data-ds-row={row.key}>
          <span className="ds-ca-entry-title" data-ds-col="title" data-ds-kind="text">{row.title}</span>
          <span className="ds-ca-entry-detail" data-ds-col="detail" data-ds-kind="text">{row.detail ?? ''}</span>
        </li>
      ))}
    </ul>
  );
}

/** One line of running text in the design's small reading measure (Classic's `p.muted` notes). */
export function Line({ children }: { children: ReactNode }) {
  return <p className="ds-ca-lede-small ds-ca-line">{children}</p>;
}

/** The `href` of a link without its fragment, the row key Classic's list rows are read by. */
export const withoutFragment = (href: string): string => href.replace(/#.*$/, '');

/** What follows `prefix` in `href`, or `href` itself. */
export const tailAfter = (href: string, prefix: string): string => (href.startsWith(prefix) ? href.slice(prefix.length) : href);
