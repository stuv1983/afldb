// components | Shared column model and hooks for design statistic tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactNode } from 'react';

/**
 * The column model every design table primitive shares (AFLDB-ISSUE-388 3.9, plan 12.1).
 *
 * - `stat`: a nullable number. It ALWAYS renders through `StatValue`, so only `null` or
 *   `undefined` is "not recorded" and `0` prints `0`.
 * - `stat` with `source` and `format`: a nullable non-number source printed through Classic's
 *   own formatter; null/undefined (tested before any conversion) is not recorded, nothing else.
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
  source?: undefined;
  format?: undefined;
};

/**
 * A statistic whose source is nullable but is not a plain number (a percentage held as
 * `string | null`, a win percentage, an average), which Classic prints through its own
 * formatter. `source(row)` is tested for `null` / `undefined` BEFORE any conversion: only
 * those are "not recorded" (data-not-recorded plus the design glyph), so `'0.0'` and `0`
 * print their text. Any other value prints exactly `format(source)` (Classic's text).
 * Same hooks as `stat`: `data-ds-kind="stat"`.
 */
export type DsFormattedStatColumn<Row> = DsColumnBase & {
  kind: 'stat';
  source: (row: Row) => number | string | null | undefined;
  /** Classic's formatter for the cell (for example `formatPercentage`); never given a null. */
  format: (value: number | string) => string;
  value?: undefined;
  render?: undefined;
};

export type DsTextColumn<Row> = DsColumnBase & {
  kind: 'text' | 'brownlow';
  render: (row: Row) => ReactNode;
  value?: undefined;
};

export type DsColumn<Row> = DsStatColumn<Row> | DsFormattedStatColumn<Row> | DsTextColumn<Row>;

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

/**
 * What the design CSS needs to know about a table's columns, said once on the `<table>` (AFLDB-ISSUE-435):
 * - `data-ds-row-header`: the 1-based positions of the row header columns (space separated), absent when there is none;
 * - `data-ds-date-home`: the 1-based position of the `home` column of a match list that opens with its `date`.
 * The CSS used to ask the table's body with `:has(tbody ...)`, and a club page of 2,000 rows froze Firefox for over a
 * minute. Measured: those selectors are the cause. Inferred: Firefox re-tests them as it parses rows, reading the whole
 * table each time. Never key a `:has()` on something every body row or cell carries: mark the table instead
 * (tests/site-design.test.ts holds the rule). The marks come from the columns, so a table with no rows carries them too.
 */
export type DsTableMarks = { 'data-ds-row-header'?: string; 'data-ds-date-home'?: string };

/** Column kinds whose body cell carries no `data-ds-col` of its own (the pages' composite, plain and group cells). */
const UNHOOKED_KINDS: readonly string[] = ['composite', 'plain', 'group'];

export function dsTableMarks(
  columns: readonly { key: string; kind?: string; rowHeader?: boolean; hook?: boolean }[],
  isRowHeader: (index: number) => boolean = (index) => columns[index].rowHeader === true,
): DsTableMarks {
  const headers = columns.flatMap((_column, index) => (isRowHeader(index) ? [index + 1] : []));
  const at = (key: string) => columns.findIndex((column) => column.key === key && column.hook !== false && !UNHOOKED_KINDS.includes(column.kind ?? ''));
  const home = at('date') === 0 ? at('home') : -1;
  return {
    'data-ds-row-header': headers.length > 0 ? headers.join(' ') : undefined,
    'data-ds-date-home': home > 0 ? String(home + 1) : undefined,
  };
}

/** The marks of a table written by hand whose first column is its row header and which is no match list. */
export const DS_LEADING_ROW_HEADER: DsTableMarks = { 'data-ds-row-header': '1' };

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
