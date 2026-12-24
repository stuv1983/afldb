// components | Stats Desk P3 shared page parts: hooked table, stat strip, section panel, column builders
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactNode } from 'react';

import { CollapsibleTable } from '@/components/CollapsibleTable';
import { DsCaptioned, DsHeadCell, dsCellContent } from '@/components/site-design/primitives/DsStatTable';
import { NotRecordedKey } from '@/components/site-design/primitives/NotRecordedKey';
import { StatGroupSwitcher, type StatGroupSwitcherProps } from '@/components/site-design/primitives/StatGroupSwitcher';
import { dsAlign, dsTableMarks, type DsAlign, type DsColumn } from '@/components/site-design/primitives/table-model';
import { formatPercentage } from '@/lib/format';
import { compareValues, type SortDirection, type SortType } from '@/lib/sorting';

/** A design column; `hook: false` leaves the cell out of the `data-ds-col` set (a text figure that may legitimately print 0). */
export type SdColumn<Row> = DsColumn<Row> & { hook?: false };

/** A statistic over `number | null` (`StatValue`: null is not recorded, 0 prints 0). */
export function sdStat<Row>(
  key: string,
  label: string,
  abbr: string | undefined,
  value: (row: Row) => number | null | undefined,
  group?: string,
): DsColumn<Row> {
  return { key, label, abbr, group, kind: 'stat', value };
}

/** A statistic held as `string | number | null` and printed through Classic's formatter (null tested on the source). */
export function sdFormatted<Row>(
  key: string,
  label: string,
  abbr: string | undefined,
  source: (row: Row) => number | string | null | undefined,
  group?: string,
  format: (value: number | string) => string = formatPercentage,
): DsColumn<Row> {
  return { key, label, abbr, group, kind: 'stat', source, format };
}

/** Any non-statistic cell. */
export function sdText<Row>(
  key: string,
  label: string,
  render: (row: Row) => ReactNode,
  options: { abbr?: string; align?: DsAlign; rowHeader?: boolean; group?: string; hook?: false } = {},
): SdColumn<Row> {
  return { key, label, kind: 'text', render, ...options };
}

/** A Brownlow figure: the exact text Classic prints, never `StatValue`, never `data-not-recorded`. */
export function sdBrownlow<Row>(label: string, render: (row: Row) => ReactNode): DsColumn<Row> {
  return { key: 'brownlowVotes', label, kind: 'brownlow', align: 'end', render };
}

/** A copy sorted the way Classic's `SortableTable` sorts it server-side (nulls last, stable). Never sorts the prop in place. */
export function sortedBy<T>(
  rows: readonly T[],
  value: (row: T) => unknown,
  type: SortType,
  dir: SortDirection,
): T[] {
  return [...rows].sort((a, b) => compareValues(value(a), value(b), type, dir));
}

type TableProps<Row> = {
  columns: readonly SdColumn<Row>[];
  rows: readonly Row[];
  /** The `data-ds-row` value (Classic's row key, section 10 of the plan). */
  rowKey: (row: Row, index: number) => string | number;
  ariaLabel: string;
  /** The `data-ds-table` value. */
  tableName: string;
  /** A note above the table, outside the scroll region (P2-F10). Say `n/r`, never a dash. */
  caption?: ReactNode;
  /** A row with no data to show: the first cell stays, the rest become one cell spanning them. */
  emptyRow?: (row: Row) => ReactNode | null;
};

/**
 * The hooked Stats Desk table: one table in a focusable, named scroll region, the key under it when the table
 * holds a statistic column. React keys carry the row index so a repeated row key never collides.
 */
export function SdTable<Row>({ columns, rows, rowKey, ariaLabel, tableName, caption, emptyRow }: TableProps<Row>) {
  const hasStat = columns.some((column) => column.kind === 'stat');
  return (
    <div className="ds-table-block" data-ds-table={tableName}>
      <DsCaptioned caption={caption}>
        <div className="ds-table-scroll" role="region" tabIndex={0} aria-label={ariaLabel} data-ds-scroll="">
          <table className="ds-table" {...dsTableMarks(columns)}>
            <thead>
              <tr>
                {columns.map((column) => (
                  <DsHeadCell key={column.key} column={column} />
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => {
                const key = rowKey(row, index);
                const empty = emptyRow?.(row) ?? null;
                return (
                  <tr key={`${key}-${index}`} data-ds-row={key}>
                    {columns.map((column, c) => {
                      if (empty !== null && c > 0) {
                        return c === 1 ? (
                          <td key={column.key} colSpan={columns.length - 1} className="ds-muted">
                            {empty}
                          </td>
                        ) : null;
                      }
                      const common = {
                        'data-ds-col': column.hook === false ? undefined : column.key,
                        'data-ds-kind': column.kind,
                        'data-ds-align': dsAlign(column),
                      };
                      const content = dsCellContent(column, row, 'nr');
                      return column.rowHeader === true ? (
                        <th key={column.key} scope="row" {...common}>{content}</th>
                      ) : (
                        <td key={column.key} {...common}>{content}</td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </DsCaptioned>
      {hasStat ? <NotRecordedKey glyph="nr" /> : null}
    </div>
  );
}

/** A statistic table with the phone stat-group switcher (no client JavaScript); `tableName` is the `data-ds-table` wrapper. */
export function SdGroupedTable<Row>({
  tableName,
  ...props
}: StatGroupSwitcherProps<Row> & { tableName: string }) {
  return (
    <div data-ds-table={tableName}>
      <StatGroupSwitcher {...props} />
    </div>
  );
}

export type SdStripItem = {
  label: string;
  /** The `data-ds-col` key; omit for a text figure outside the statistic set. */
  col?: string;
  content: ReactNode;
  note?: ReactNode;
};

/**
 * A stat strip with the parity hooks: `[data-ds-table=<table>] > [data-ds-row=<row>] > dl > dd[data-ds-col]`.
 * The key sits under it, because a figure in it may be not recorded.
 */
export function SdStrip({ table, row, items }: { table: string; row: string; items: SdStripItem[] }) {
  return (
    <div className="ds-strip-block">
      <div className="ds-strip" data-ds-table={table}>
        <div className={items.length === 3 ? 'ds-strip-row ds-strip-3' : 'ds-strip-row'} data-ds-row={row}>
          {items.map((item) => (
            <dl className="ds-stat" key={item.label}>
              <dt>{item.label}</dt>
              <dd
                className={item.col === undefined ? 'ds-stat-text' : undefined}
                data-ds-col={item.col}
                data-ds-kind={item.col === undefined ? undefined : 'stat'}
              >
                {item.content}
              </dd>
              {item.note ? <dd className="ds-stat-note">{item.note}</dd> : null}
            </dl>
          ))}
        </div>
      </div>
      <NotRecordedKey glyph="nr" />
    </div>
  );
}

/**
 * A titled, collapsible section (native `<details>`, the same `h2` as Classic's `CollapsibleTable`). `note` is the
 * count beside the heading; `intro` is the sentence above the table; `filters` are the page's own filter panel.
 */
export function SdSection({
  id,
  title,
  note,
  intro,
  defaultOpen = true,
  filters,
  children,
}: {
  id?: string;
  title: string;
  note?: string;
  intro?: ReactNode;
  defaultOpen?: boolean;
  filters?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="ds-section">
      <CollapsibleTable id={id} title={title} note={note} defaultOpen={defaultOpen} filters={filters}>
        {intro ? <p className="ds-section-note">{intro}</p> : null}
        {children}
      </CollapsibleTable>
    </section>
  );
}
