// components | Shared column model and hooks for design statistic tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactNode } from 'react';

/**
 * The column model every design table primitive shares (AFLDB-ISSUE-388 3.9, plan 12.1).
 *
 * - `stat`: a nullable number. It ALWAYS renders through `StatValue`, so only `null` or
 *   `undefined` is "not recorded" and `0` prints `0`.
 * - `text`: any other cell; `render(row)` is printed verbatim.
 * - `brownlow`: a Brownlow cell. `render(row)` returns exactly the text Classic prints
 *   (`formatBrownlow` for a season, `formatStat` / `formatNumber` for a match or career
 *   figure). It never goes through `StatValue`, never carries `data-not-recorded`.
 *
 * Hooks on every BODY cell (parity and capture select on these): `data-ds-col="<key>"`,
 * `data-ds-kind="stat|text|brownlow"`, `data-ds-align`; every body row carries
 * `data-ds-row="<rowKey>"`. Header cells carry `data-ds-head="<key>"` instead, so
 * `[data-ds-col]` never matches a header.
 */
export type DsAlign = 'start' | 'center' | 'end';

type DsColumnBase = {
  /** Unique within one table; the `data-ds-col` / `data-ds-head` value. */
  key: string;
  label: string;
  /** Short header text; the full `label` becomes its `abbr` title. */
  abbr?: string;
  /**
   * A heading above a run of columns (Footy Record) or the phone group the column
   * belongs to (Stats Desk). Columns with no group are always shown.
   */
  group?: string;
  /** Default: `end` for `stat`, `start` otherwise. */
  align?: DsAlign;
  /** Render the body cell as `th scope="row"` (the pinned first column always is). */
  rowHeader?: boolean;
};

export type DsStatColumn<Row> = DsColumnBase & {
  kind: 'stat';
  value: (row: Row) => number | null | undefined;
  render?: undefined;
};

export type DsTextColumn<Row> = DsColumnBase & {
  kind: 'text' | 'brownlow';
  render: (row: Row) => ReactNode;
  value?: undefined;
};

export type DsColumn<Row> = DsStatColumn<Row> | DsTextColumn<Row>;

/** Stable identity of a row (season, match id, pick id): the `data-ds-row` value. */
export type DsRowKey<Row> = (row: Row, index: number) => string | number;

/**
 * Class names design CSS targets (all `ds-` prefixed, so the scope grammar accepts them).
 * The attributes are the stable hooks; classes are for styling only.
 */
export const DS_TABLE_CLASSES = {
  /** The focusable named scroll region (`[data-ds-scroll]`, `role="region"`, `tabindex="0"`). */
  scroll: 'ds-table-scroll',
  table: 'ds-table',
  /** The wrapper `DsCaptioned` puts around a captioned scroll region (a `<figure>`). */
  figure: 'ds-table-figure',
  /** The visible table note: a `<figcaption>` that sits OUTSIDE the scroll region, so it is never clipped. */
  note: 'ds-table-note',
  /** Added to the scroll region of a `PinnedColumnTable` (Footy Record). */
  pinnedScroll: 'ds-pinned-scroll',
  /** Added to the table of a `PinnedColumnTable`; its pinned cells are `[data-ds-pin]`. */
  pinnedTable: 'ds-pinned-table',
} as const;

export function dsAlign<Row>(column: DsColumn<Row>): DsAlign {
  return column.align ?? (column.kind === 'stat' ? 'end' : 'start');
}

/** Distinct column groups in first-seen order; columns with no group are not in any. */
export function dsColumnGroups<Row>(columns: readonly DsColumn<Row>[]): string[] {
  const groups: string[] = [];
  for (const column of columns) {
    if (column.group !== undefined && !groups.includes(column.group)) groups.push(column.group);
  }
  return groups;
}

/** Runs of consecutive columns sharing one group; `group` is null for an ungrouped run. */
export function dsGroupRuns<Row>(
  columns: readonly DsColumn<Row>[],
): Array<{ group: string | null; columns: DsColumn<Row>[] }> {
  const runs: Array<{ group: string | null; columns: DsColumn<Row>[] }> = [];
  for (const column of columns) {
    const group = column.group ?? null;
    const last = runs[runs.length - 1];
    if (last !== undefined && last.group === group) last.columns.push(column);
    else runs.push({ group, columns: [column] });
  }
  return runs;
}
