// components | Plain design statistic table in a focusable named scroll region
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactNode } from 'react';

import { NotRecordedKey } from './NotRecordedKey';
import { FormattedStatValue, StatValue, type StatGlyph } from './StatValue';
import {
  DS_TABLE_CLASSES,
  dsAlign,
  dsGroupRuns,
  dsTableMarks,
  type DsColumn,
  type DsRowKey,
} from './table-model';

/** A header cell. `groupOf` adds `data-ds-group-of` (Stats Desk); `pin` adds `data-ds-pin` (Footy Record). */
export function DsHeadCell<Row>({
  column,
  pin = false,
  rowSpan,
  groupOf,
}: {
  column: DsColumn<Row>;
  pin?: boolean;
  rowSpan?: number;
  groupOf?: string;
}) {
  return (
    <th
      scope="col"
      rowSpan={rowSpan}
      data-ds-head={column.key}
      data-ds-kind={column.kind}
      data-ds-align={dsAlign(column)}
      data-ds-pin={pin ? '' : undefined}
      data-ds-group-of={groupOf}
    >
      {column.abbr ? <abbr title={column.label}>{column.abbr}</abbr> : column.label}
    </th>
  );
}

/**
 * A cell's content. A `stat` column ALWAYS renders `StatValue` (null/undefined is not
 * recorded, 0 prints 0), or `FormattedStatValue` when it names a `source` and `format` (the
 * null test is on the source, before any conversion); `text` and `brownlow` columns print
 * `render(row)` verbatim.
 * Shared by the table cell and the `SeasonCards` card pair, so both say the same thing.
 */
export function dsCellContent<Row>(column: DsColumn<Row>, row: Row, glyph: StatGlyph): ReactNode {
  if (column.kind !== 'stat') return column.render(row);
  if (column.format !== undefined) {
    return <FormattedStatValue source={column.source(row)} format={column.format} glyph={glyph} />;
  }
  return <StatValue value={column.value(row)} glyph={glyph} />;
}

/** A body cell (`td`, or `th scope="row"` for a row header), content per {@link dsCellContent}. */
export function DsBodyCell<Row>({
  column,
  row,
  glyph,
  rowHeader = false,
  pin = false,
  groupOf,
}: {
  column: DsColumn<Row>;
  row: Row;
  glyph: StatGlyph;
  rowHeader?: boolean;
  pin?: boolean;
  groupOf?: string;
}) {
  const content = dsCellContent(column, row, glyph);
  const common = {
    'data-ds-col': column.key,
    'data-ds-kind': column.kind,
    'data-ds-align': dsAlign(column),
    'data-ds-pin': pin ? '' : undefined,
    'data-ds-group-of': groupOf,
  };
  return rowHeader ? (
    <th scope="row" {...common}>{content}</th>
  ) : (
    <td {...common}>{content}</td>
  );
}

/**
 * A table's visible note, kept OUTSIDE its scroll region (P2-F001). A `<caption>` takes the
 * table's width, so on a table wider than its `overflow-x: auto` region the caption was
 * clipped with the table. The note is a `<figcaption>` of a `<figure>` that wraps the region
 * instead: it names the figure for assistive technology (as the caption named the table) and
 * is announced once. No id is needed, so the primitives stay plain functions (no hooks).
 * With no note it renders its children unchanged.
 */
export function DsCaptioned({ caption, children }: { caption?: ReactNode; children: ReactNode }) {
  if (caption === undefined) return <>{children}</>;
  return (
    <figure className={DS_TABLE_CLASSES.figure}>
      <figcaption className={DS_TABLE_CLASSES.note}>{caption}</figcaption>
      {children}
    </figure>
  );
}

export type DsStatTableProps<Row> = {
  columns: readonly DsColumn<Row>[];
  rows: readonly Row[];
  rowKey: DsRowKey<Row>;
  /** Names the scroll region (and so the table) for assistive technology. */
  ariaLabel: string;
  /** The design's not-recorded glyph; the key under the table names it. */
  glyph: StatGlyph;
  caption?: ReactNode;
  className?: string;
  /** Full display text for a column group, by group key (default: the group key). */
  groupLabels?: Readonly<Record<string, string>>;
  /**
   * Layout options for the wrappers `PinnedColumnTable` and `StatGroupSwitcher`; page
   * code uses those wrappers instead of setting these directly.
   */
  pinFirstColumn?: boolean;
  groupedHeader?: boolean;
  groupOfAttributes?: boolean;
};

/**
 * The plain design statistic table (AFLDB-ISSUE-388 3.9): one `<table>` inside a
 * focusable, named scroll region, so a wide table (match log, draft) scrolls inside
 * itself and the page never scrolls sideways. Followed by the not-recorded key.
 *
 * Hooks: `[data-ds-scroll]` on the region (`role="region"`, `tabindex="0"`,
 * `aria-label`); `tr[data-ds-row]`; cells per `table-model.ts`. Classes:
 * `ds-table-block` (the wrapper that also holds the key), `ds-table-scroll`, `ds-table`,
 * `ds-table-figure` / `ds-table-note` (only when a caption is given; see `DsCaptioned`).
 */
export function DsStatTable<Row>({
  columns,
  rows,
  rowKey,
  ariaLabel,
  glyph,
  caption,
  className,
  groupLabels,
  pinFirstColumn = false,
  groupedHeader = false,
  groupOfAttributes = false,
}: DsStatTableProps<Row>) {
  const groupOf = (column: DsColumn<Row>) => (groupOfAttributes ? column.group : undefined);
  const runs = groupedHeader ? dsGroupRuns(columns) : [];
  const twoRows = groupedHeader && runs.some((run) => run.group !== null);
  const firstColumn = columns[0];

  return (
    <div className={className === undefined ? 'ds-table-block' : `ds-table-block ${className}`}>
      <DsCaptioned caption={caption}>
      <div
        className={
          pinFirstColumn
            ? `${DS_TABLE_CLASSES.scroll} ${DS_TABLE_CLASSES.pinnedScroll}`
            : DS_TABLE_CLASSES.scroll
        }
        role="region"
        tabIndex={0}
        aria-label={ariaLabel}
        data-ds-scroll=""
      >
        <table
          className={
            pinFirstColumn
              ? `${DS_TABLE_CLASSES.table} ${DS_TABLE_CLASSES.pinnedTable}`
              : DS_TABLE_CLASSES.table
          }
          {...dsTableMarks(columns, (index) => (pinFirstColumn && index === 0) || columns[index].rowHeader === true)}
        >
          <thead>
            {twoRows ? (
              <>
                <tr>
                  {runs.flatMap((run) =>
                    run.group === null
                      ? run.columns.map((column) => (
                          <DsHeadCell
                            key={column.key}
                            column={column}
                            rowSpan={2}
                            pin={pinFirstColumn && column === firstColumn}
                            groupOf={groupOf(column)}
                          />
                        ))
                      : [
                          <th
                            key={`group:${run.group}`}
                            scope="colgroup"
                            colSpan={run.columns.length}
                            data-ds-group-head={run.group}
                          >
                            {groupLabels?.[run.group] ?? run.group}
                          </th>,
                        ],
                  )}
                </tr>
                <tr>
                  {runs
                    .filter((run) => run.group !== null)
                    .flatMap((run) => run.columns)
                    .map((column) => (
                      <DsHeadCell
                        key={column.key}
                        column={column}
                        pin={pinFirstColumn && column === firstColumn}
                        groupOf={groupOf(column)}
                      />
                    ))}
                </tr>
              </>
            ) : (
              <tr>
                {columns.map((column) => (
                  <DsHeadCell
                    key={column.key}
                    column={column}
                    pin={pinFirstColumn && column === firstColumn}
                    groupOf={groupOf(column)}
                  />
                ))}
              </tr>
            )}
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={rowKey(row, index)} data-ds-row={rowKey(row, index)}>
                {columns.map((column) => {
                  const pinned = pinFirstColumn && column === firstColumn;
                  return (
                    <DsBodyCell
                      key={column.key}
                      column={column}
                      row={row}
                      glyph={glyph}
                      rowHeader={pinned || column.rowHeader === true}
                      pin={pinned}
                      groupOf={groupOf(column)}
                    />
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </DsCaptioned>
      <NotRecordedKey glyph={glyph} />
    </div>
  );
}
