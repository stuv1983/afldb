// components | Club Archive page parts: kicker, catalogue section, plain tables, sortable stat table
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactNode } from 'react';

import { DsBodyCell, DsCaptioned, DsHeadCell } from '@/components/site-design/primitives/DsStatTable';
import { NotRecordedKey } from '@/components/site-design/primitives/NotRecordedKey';
import {
  DS_TABLE_CLASSES,
  dsTableMarks,
  type DsColumn,
  type DsRowKey,
  type DsTableMarks,
} from '@/components/site-design/primitives/table-model';

/** A catalogue line: Courier Prime, upper case, brown. Says what kind of record the page is. */
export function Kicker({ children }: { children: ReactNode }) {
  return <p className="ds-ca-kicker">{children}</p>;
}

/** A non-statistic absence keeps Classic's own words (plan 12.1); it is never a statistic cell. */
export function Absent({ children = 'Not recorded' }: { children?: ReactNode }) {
  return <span className="ds-ca-absent">{children}</span>;
}

/**
 * One catalogue section: an ink rule, an `h2` with the Classic section title and an optional
 * note. `id` anchors the section (a table filter's submit returns to it).
 */
export function CaSection({
  id,
  title,
  note,
  children,
}: {
  id: string;
  title: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="ds-ca-section" id={id} aria-labelledby={`${id}-title`}>
      <div className="ds-ca-section-head">
        <h2 id={`${id}-title`}>{title}</h2>
        {note === undefined ? null : <span className="ds-ca-section-note">{note}</span>}
      </div>
      {children}
    </section>
  );
}

/**
 * A plain table (no statistic cells) in the same focusable, named scroll region the statistic
 * tables use, so a wide table scrolls inside itself and the page never scrolls sideways. It
 * carries no `data-ds-*` cell hooks: only statistic cells are part of the parity contract.
 */
export function PlainTable({
  ariaLabel,
  caption,
  marks,
  head,
  children,
}: {
  ariaLabel: string;
  caption?: ReactNode;
  /** Needed when the rows hold a row header (`DS_LEADING_ROW_HEADER`). */
  marks?: DsTableMarks;
  head: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="ds-table-block">
      <DsCaptioned caption={caption}>
        <div className={DS_TABLE_CLASSES.scroll} role="region" tabIndex={0} aria-label={ariaLabel} data-ds-scroll="">
          <table className={DS_TABLE_CLASSES.table} {...marks}>
            <thead>{head}</thead>
            <tbody>{children}</tbody>
          </table>
        </div>
      </DsCaptioned>
    </div>
  );
}

/**
 * The statistic table for the two pages whose headers and rows `DsStatTable` cannot express:
 * sortable headers (`RouteSortHeader` cells) and category group rows. It reuses the primitive's
 * own `DsBodyCell` (so every statistic cell is a `StatValue` with the same `data-ds-*` hooks),
 * the same classes and the same key, in the same scroll region.
 *
 * `head` is the whole `<tr>` of header cells. `groupRow` may return a full-width row to place
 * before a body row (a draft category heading); it carries no row hook.
 */
export function CaStatTable<Row>({
  columns,
  rows,
  rowKey,
  ariaLabel,
  caption,
  head,
  groupRow,
}: {
  columns: readonly DsColumn<Row>[];
  rows: readonly Row[];
  rowKey: DsRowKey<Row>;
  ariaLabel: string;
  caption?: ReactNode;
  head: ReactNode;
  groupRow?: (row: Row, index: number, rows: readonly Row[]) => ReactNode;
}) {
  return (
    <div className="ds-table-block">
      <DsCaptioned caption={caption}>
        <div className={DS_TABLE_CLASSES.scroll} role="region" tabIndex={0} aria-label={ariaLabel} data-ds-scroll="">
          <table className={DS_TABLE_CLASSES.table} {...dsTableMarks(columns)}>
            <thead>{head}</thead>
            <tbody>
              {rows.flatMap((row, index) => {
                const key = rowKey(row, index);
                const group = groupRow?.(row, index, rows) ?? null;
                const body = (
                  <tr key={key} data-ds-row={key}>
                    {columns.map((column) => (
                      <DsBodyCell
                        key={column.key}
                        column={column}
                        row={row}
                        glyph="not-rec"
                        rowHeader={column.rowHeader === true}
                      />
                    ))}
                  </tr>
                );
                return group === null ? [body] : [group, body];
              })}
            </tbody>
          </table>
        </div>
      </DsCaptioned>
      <NotRecordedKey glyph="not-rec" />
    </div>
  );
}

/** Plain header cells for `CaStatTable` when no column is sortable. */
export function CaHeadRow<Row>({ columns }: { columns: readonly DsColumn<Row>[] }) {
  return (
    <tr>
      {columns.map((column) => <DsHeadCell key={column.key} column={column} />)}
    </tr>
  );
}
