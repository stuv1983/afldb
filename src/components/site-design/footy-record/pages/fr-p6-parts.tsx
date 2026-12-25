// components | Footy Record P6 shared parts for hooked AFLW tables and strips
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactNode } from 'react';

import { DsCaptioned } from '@/components/site-design/primitives/DsStatTable';
import { NotRecordedKey } from '@/components/site-design/primitives/NotRecordedKey';
import { dsTableMarks } from '@/components/site-design/primitives/table-model';

/**
 * The P6 parts for the AFLW presentations (AFLDB-ISSUE-388 P6). They stay import-light and AFLW-pure on purpose: no query
 * module, no club identity resolver, no AFL path helper (P6-I-4); every link a page draws comes from the AFLW path helpers
 * it imports itself.
 *
 * Kinds (parity table section 2): a `stat` cell is a typed count (`0` prints `0`); a `text` cell prints Classic's exact text
 * (an absent dash, a signed figure with its minus, a fallback word) and is never marked not recorded; a `plain` cell is a
 * label Classic's parity spec does not read, so it carries no hook at all.
 */
export type FrP6Column<Row> = {
  key: string;
  label: string;
  /** A short head; the full label becomes its `abbr` title. */
  abbr?: string;
  kind: 'stat' | 'text' | 'plain';
  align?: 'start' | 'end';
  render: (row: Row, index: number) => ReactNode;
};

/**
 * The Footy Record P6 table: one `<table>` in a focusable named scroll region at every width (ruling I-6), inside the
 * `ds-fr-fit` wrapper the 1000 px desktop fit rule selects. `pin` is how many leading columns stay put: 1 pins the first
 * column and makes it the row header, 2 pins a narrow lead column and the identity beside it (a ladder rank and club, a
 * jumper and player). The `n/r` key follows the table only when `showKey` says it holds a not-recorded cell.
 *
 * Hooks per `primitives/table-model.ts`: `data-ds-table` (wrapper), `tr[data-ds-row]`, and `data-ds-col` with
 * `data-ds-kind` on every hooked body cell.
 */
export function FrP6Table<Row>({
  id,
  columns,
  rows,
  rowKey,
  ariaLabel,
  caption,
  pin = 1,
  showKey = false,
}: {
  id: string;
  columns: readonly FrP6Column<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row, index: number) => string | number;
  ariaLabel: string;
  caption?: ReactNode;
  pin?: 0 | 1 | 2;
  showKey?: boolean;
}) {
  const headerAt = pin === 2 ? 1 : pin === 1 ? 0 : -1;
  const pinClass = (index: number): string | undefined => {
    if (pin !== 2) return undefined;
    return index === 0 ? 'ds-fr-pin-lead' : index === 1 ? 'ds-fr-pin-next' : undefined;
  };
  const alignOf = (column: FrP6Column<Row>): 'start' | 'end' => column.align ?? (column.kind === 'stat' ? 'end' : 'start');

  return (
    <div className="ds-table-block ds-fr-fit ds-fr-rb-table ds-p6-table" data-ds-table={id}>
      <DsCaptioned caption={caption}>
        <div
          className={pin > 0 ? 'ds-table-scroll ds-pinned-scroll' : 'ds-table-scroll'}
          role="region"
          tabIndex={0}
          aria-label={ariaLabel}
          data-ds-scroll=""
        >
          <table
            className={pin > 0 ? 'ds-table ds-pinned-table' : 'ds-table'}
            {...dsTableMarks(columns, (index) => index === headerAt)}
          >
            <thead>
              <tr>
                {columns.map((column, index) => (
                  <th
                    key={column.key}
                    scope="col"
                    className={pinClass(index)}
                    data-ds-head={column.key}
                    data-ds-kind={column.kind}
                    data-ds-align={alignOf(column)}
                    data-ds-pin={index < pin ? '' : undefined}
                  >
                    {column.abbr ? <abbr title={column.label}>{column.abbr}</abbr> : column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => {
                const key = rowKey(row, rowIndex);
                return (
                  <tr key={key} data-ds-row={key}>
                    {columns.map((column, index) => {
                      const Cell = index === headerAt ? 'th' : 'td';
                      const hooked = column.kind !== 'plain';
                      return (
                        <Cell
                          key={column.key}
                          scope={index === headerAt ? 'row' : undefined}
                          className={pinClass(index)}
                          data-ds-align={alignOf(column)}
                          data-ds-pin={index < pin ? '' : undefined}
                          data-ds-col={hooked ? column.key : undefined}
                          data-ds-kind={hooked ? column.kind : undefined}
                        >
                          {column.render(row, rowIndex)}
                        </Cell>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </DsCaptioned>
      {showKey ? <NotRecordedKey glyph="nr" /> : null}
    </div>
  );
}

/**
 * One figure of a strip. `col` hooks the value (`kind` `stat` for a typed count, `text` for Classic's own text such as a
 * percentage or an average); `labelCol` hooks the label as a text cell (the scoreboard's club names).
 */
export type FrP6Figure = {
  label: ReactNode;
  node: ReactNode;
  col?: string;
  kind?: 'stat' | 'text';
  labelCol?: string;
};

/**
 * A strip of big figures (Classic's `.stat-strip`) in the shared career-figures face. `data-ds-table` wraps the strip and
 * the one `data-ds-row` carries the hooks, as `FrFigures` does for the AFL pages; this one also hooks text figures.
 */
export function FrP6Strip({
  table,
  row,
  ariaLabel,
  items,
  className,
}: {
  table: string;
  row: string;
  ariaLabel: string;
  items: readonly FrP6Figure[];
  className?: string;
}) {
  return (
    <div className="ds-fr-career" data-ds-table={table}>
      <dl className={className ? `ds-fr-figures ${className}` : 'ds-fr-figures'} data-ds-row={row} aria-label={ariaLabel}>
        {items.map((item, index) => (
          <div key={index}>
            <dt data-ds-col={item.labelCol} data-ds-kind={item.labelCol ? 'text' : undefined}>
              {item.label}
            </dt>
            <dd
              data-ds-col={item.col}
              data-ds-kind={item.col ? (item.kind ?? 'stat') : undefined}
              data-ds-align={item.col ? 'end' : undefined}
            >
              {item.node}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** The masthead of an AFLW page: a kicker, the display heading Classic's `h1` carries, and the standfirst children. */
export function FrP6Masthead({
  kicker,
  title,
  compact = true,
  children,
}: {
  kicker: ReactNode;
  title: ReactNode;
  compact?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className={compact ? 'ds-fr-masthead ds-fr-masthead-compact' : 'ds-fr-masthead'}>
      <p className="ds-fr-kicker">{kicker}</p>
      <h1>{title}</h1>
      {children}
    </header>
  );
}

/**
 * Classic's `Pagination` (reused unchanged by the page) as a hooked row, so its text and links are compared with Classic's
 * `nav.pagination`: `pager|summary|text`.
 */
export function FrP6Pager({ children }: { children: ReactNode }) {
  return (
    <div className="ds-p6-pager" data-ds-table="pager">
      <div data-ds-row="summary">
        <div data-ds-col="text" data-ds-kind="text">
          {children}
        </div>
      </div>
    </div>
  );
}

/**
 * The empty block Classic prints (an `h2` and a hint, both kept verbatim). It is the same markup as the shared P4 empty
 * block, declared here so an AFLW page imports nothing that reaches an AFL path helper.
 */
export function FrP6Empty({ title, children }: { title: string; children: string }) {
  return (
    <div className="ds-fr-empty">
      <h2>{title}</h2>
      <p>{children}</p>
    </div>
  );
}

/** `TableFilters` (Classic's own form, every field name, id and hidden input unchanged) in the P5 filter panel face. */
export function FrP6Filters({ children }: { children: ReactNode }) {
  return <div className="ds-fr-p5-filters ds-p6-filters">{children}</div>;
}

/** The ` · a · b` tail of Classic's subtitle when filters are applied (the described filters joined by a middle dot). */
export const describedTail = (described: readonly string[]): string => (described.length > 0 ? ` · ${described.join(' · ')}` : '');
