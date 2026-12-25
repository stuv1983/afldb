// components | Footy Record P5 shared parts: hooked table, section, index list
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactNode } from 'react';

import { DsCaptioned, dsCellContent } from '@/components/site-design/primitives/DsStatTable';
import { NotRecordedKey } from '@/components/site-design/primitives/NotRecordedKey';
import { dsAlign, dsTableMarks, type DsAlign } from '@/components/site-design/primitives/table-model';

import type { FrLedgerColumn } from './fr-p4-parts';

/**
 * The P5 parts stay import-light like the P4 parts: no query module, no client component. The `n/r` glyph is
 * declared here (as in `./fr-p3-parts` and `./fr-p4-parts`) so a page that only needs a table does not pull the
 * club identity resolver in.
 */
const GLYPH = 'nr' as const;

const alignOf = <Row,>(column: FrLedgerColumn<Row>): DsAlign =>
  column.kind === 'composite' ? (column.align ?? 'start') : dsAlign(column);

/**
 * The Footy Record P5 table: one `<table>` in a focusable named scroll region at every width, inside the
 * `ds-fr-fit` wrapper that releases it from `max-content` at 1000 px and over (the 1440 desktop fit, P2-F11).
 * `pin` is 0 or 1: 1 pins the first column and makes it the row header. `head` replaces the plain header cells where a
 * page needs sortable headings (Classic's `SortableHeader`, reused unchanged). The `n/r` key follows the table only
 * when a column is a statistic. Hooks per `primitives/table-model.ts`: `data-ds-table` on the wrapper, `data-ds-row`
 * on each body row, `data-ds-col` with `data-ds-kind` on each hooked cell (a composite column carries none of its own;
 * the page hooks inside it with `FrHook`).
 */
export function FrP5Table<Row>({
  id,
  columns,
  rows,
  rowKey,
  ariaLabel,
  caption,
  pin = 0,
  head,
}: {
  id: string;
  columns: readonly FrLedgerColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row, index: number) => string | number;
  ariaLabel: string;
  caption?: ReactNode;
  pin?: 0 | 1;
  head?: ReactNode;
}) {
  const hasStat = columns.some((c) => (c.kind === 'composite' ? c.stat === true : c.kind === 'stat'));
  return (
    <div className="ds-table-block ds-fr-fit ds-fr-p5-table" data-ds-table={id}>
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
            {...dsTableMarks(columns, (index) => index < pin || columns[index].rowHeader === true)}
          >
            <thead>
              <tr>
                {head ?? columns.map((column, index) => (
                  <th
                    key={column.key}
                    scope="col"
                    className={index < pin ? 'ds-th-pin' : undefined}
                    data-ds-head={column.key}
                    data-ds-kind={column.kind === 'composite' ? 'text' : column.kind}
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
                      const header = index < pin || column.rowHeader === true;
                      const Cell = header ? 'th' : 'td';
                      const shared = {
                        'data-ds-align': alignOf(column),
                        'data-ds-pin': index < pin ? '' : undefined,
                        scope: header ? ('row' as const) : undefined,
                      };
                      if (column.kind === 'composite') {
                        return (
                          <Cell key={column.key} {...shared}>
                            {column.render(row)}
                          </Cell>
                        );
                      }
                      return (
                        <Cell key={column.key} {...shared} data-ds-col={column.key} data-ds-kind={column.kind}>
                          {dsCellContent(column, row, GLYPH)}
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
      {hasStat ? <NotRecordedKey glyph={GLYPH} /> : null}
    </div>
  );
}

/**
 * A section of a P5 page: the heavy ink rule, a condensed `h2` and an optional count beside it. `id` is an anchor the
 * design adds (`squad-<slug>`, `grid-board`, `players`).
 */
export function FrP5Section({
  id,
  title,
  count,
  children,
}: {
  id?: string;
  title: string;
  count?: string;
  children: ReactNode;
}) {
  return (
    <section className="ds-fr-section" id={id}>
      <div className="ds-fr-section-head">
        <h2>{title}</h2>
        {count ? <span className="ds-fr-section-count">{count}</span> : null}
      </div>
      {children}
    </section>
  );
}

export type FrP5IndexItem = {
  /** The row key: the first link's href without its `#...` (Classic's list row key). */
  key: string;
  /** The link, exactly as Classic prints it. */
  title: ReactNode;
  /** Classic's muted text without its leading "— "; empty when Classic prints none. */
  detail: string;
};

/**
 * A ruled index entry list: Classic's `ul.ruled-list` under an `h2`. Each row is an entry (title, then its detail) and
 * carries the hooks `[data-ds-table=<id>] [data-ds-row=<key>] [data-ds-col=title|detail]` (kind `text`). The detail
 * cell is always present, empty when Classic prints no detail.
 */
export function FrP5Index({ id, ariaLabel, items }: { id: string; ariaLabel: string; items: readonly FrP5IndexItem[] }) {
  return (
    <ul className="ds-fr-p5-index" data-ds-table={id} aria-label={ariaLabel}>
      {items.map((item) => (
        <li key={item.key} data-ds-row={item.key}>
          <span className="ds-fr-p5-index-title" data-ds-col="title" data-ds-kind="text">
            {item.title}
          </span>
          <span className="ds-fr-p5-index-detail" data-ds-col="detail" data-ds-kind="text">
            {item.detail}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A one-line prompt or hint (Classic's `p.muted`): the sentence stands alone under the masthead. */
export function FrP5Prompt({ children }: { children: ReactNode }) {
  return <p className="ds-fr-p5-prompt">{children}</p>;
}

/** The row key of an index entry from the href its link carries. */
export const indexKey = (href: string): string => href.replace(/#.*$/, '');
