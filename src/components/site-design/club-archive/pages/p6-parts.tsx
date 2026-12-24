// components | Club Archive P6 shared hooked tables strips sort pager
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactNode } from 'react';

import { Pagination } from '@/components/Pagination';
import { DsBodyCell, DsCaptioned, DsHeadCell } from '@/components/site-design/primitives/DsStatTable';
import { NotRecordedKey } from '@/components/site-design/primitives/NotRecordedKey';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import {
  DS_LEADING_ROW_HEADER,
  DS_TABLE_CLASSES,
  dsTableMarks,
  type DsColumn,
  type DsRowKey,
} from '@/components/site-design/primitives/table-model';
import type { PageQueryParams } from '@/components/site-design/pages/types';
import type { SelectOption } from '@/search/table-filters';

/**
 * Shared parts of the Club Archive AFLW, about and privacy pages (AFLDB-ISSUE-388 P6). Every table is the P3 to P5 scroll
 * region and markup; it differs in one respect only: the key under a table names the not-recorded glyph ONLY when a cell
 * of that table can be not recorded (`glyphKey`). AFLW statistics are typed counts that are never null, so a table of them
 * carries no key (the 2017 to 2021 scorer is the one exception, and it sets `glyphKey` itself).
 */

/** The row key Classic's reader takes from a link tail: the encoded route key, as `aflw*Path` builds it. */
export const routeKey = (key: string): string => encodeURIComponent(key);

/** A hooked table: `data-ds-table` on the wrapper, `data-ds-row` per body row, cells per `table-model.ts`. */
export function P6Table<Row>({
  id,
  columns,
  rows,
  rowKey,
  ariaLabel,
  caption,
  glyphKey = false,
}: {
  id: string;
  columns: readonly DsColumn<Row>[];
  rows: readonly Row[];
  rowKey: DsRowKey<Row>;
  ariaLabel: string;
  caption?: ReactNode;
  glyphKey?: boolean;
}) {
  return (
    <div data-ds-table={id}>
      <div className="ds-table-block">
        <DsCaptioned caption={caption}>
          <div className={DS_TABLE_CLASSES.scroll} role="region" tabIndex={0} aria-label={ariaLabel} data-ds-scroll="">
            <table className={DS_TABLE_CLASSES.table} {...dsTableMarks(columns)}>
              <thead>
                <tr>
                  {columns.map((column) => <DsHeadCell key={column.key} column={column} />)}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => {
                  const key = rowKey(row, index);
                  return (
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
                })}
              </tbody>
            </table>
          </div>
        </DsCaptioned>
        {glyphKey ? <NotRecordedKey glyph="not-rec" /> : null}
      </div>
    </div>
  );
}

/**
 * A hooked table whose first column is only a label (career totals, playing record): Classic keys a row by that label and
 * hooks no column for it, so the label cell is a plain row header and only the value columns carry `data-ds-col`.
 */
export function P6LabelTable<Row>({
  id,
  heading,
  label,
  columns,
  rows,
  ariaLabel,
  caption,
}: {
  id: string;
  heading: string;
  label: (row: Row) => string;
  columns: readonly DsColumn<Row>[];
  rows: readonly Row[];
  ariaLabel: string;
  caption?: ReactNode;
}) {
  return (
    <div data-ds-table={id}>
      <div className="ds-table-block">
        <DsCaptioned caption={caption}>
          <div className={DS_TABLE_CLASSES.scroll} role="region" tabIndex={0} aria-label={ariaLabel} data-ds-scroll="">
            <table className={DS_TABLE_CLASSES.table} {...DS_LEADING_ROW_HEADER}>
              <thead>
                <tr>
                  <th scope="col">{heading}</th>
                  {columns.map((column) => <DsHeadCell key={column.key} column={column} />)}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={label(row)} data-ds-row={label(row)}>
                    <th scope="row">{label(row)}</th>
                    {columns.map((column) => <DsBodyCell key={column.key} column={column} row={row} glyph="not-rec" />)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DsCaptioned>
      </div>
    </div>
  );
}

/** A figures strip: one `summary` row of labelled figures. */
export function P6Strip({ id, label, className, children }: { id: string; label: string; className?: string; children: ReactNode }) {
  return (
    <div data-ds-table={id}>
      <dl data-ds-row="summary" className={className === undefined ? 'ds-ca-figures' : `ds-ca-figures ${className}`} aria-label={label}>
        {children}
      </dl>
    </div>
  );
}

/** A typed count in a strip: `StatValue`, so a recorded zero prints `0`. */
export function P6Stat({ label, col, value }: { label: string; col: string; value: number }) {
  return (
    <div className="ds-ca-figure">
      <dt>{label}</dt>
      <dd data-ds-col={col} data-ds-kind="stat"><StatValue value={value} glyph="not-rec" /></dd>
    </div>
  );
}

/**
 * A figure that is Classic's own text (a percentage, an average, a score): read as text, never as a statistic. A label that
 * is itself Classic's text (the scoreboard's club names) names its column in `labelCol`.
 */
export function P6Fact({
  label,
  labelCol,
  col,
  children,
}: {
  label: ReactNode;
  labelCol?: string;
  col: string;
  children: ReactNode;
}) {
  return (
    <div className="ds-ca-figure ds-ca-figure-wide">
      <dt data-ds-col={labelCol} data-ds-kind={labelCol === undefined ? undefined : 'text'}>{label}</dt>
      <dd data-ds-col={col} data-ds-kind="text">{children}</dd>
    </div>
  );
}

/** A list of example searches: one row per link, keyed by its href, with the link text as the `title` cell. */
export function P6ExampleList({ id, links }: { id: string; links: readonly { href: string; label: string }[] }) {
  return (
    <ul className="ds-ca-list" data-ds-table={id}>
      {links.map((link) => (
        <li key={link.href} data-ds-row={link.href}>
          <span data-ds-col="title" data-ds-kind="text"><Link href={link.href}>{link.label}</Link></span>
        </li>
      ))}
    </ul>
  );
}

/** The `Sort by` row of links: Classic's `nav` with the same label, the current link marked `aria-current="true"`. */
export function P6SortRow({
  label,
  options,
  hrefs,
  current,
}: {
  label: string;
  options: readonly SelectOption[];
  hrefs: Record<string, string>;
  current: string;
}) {
  return (
    <nav aria-label={label} className="ds-p6-sort" data-ds-table="sort">
      <div data-ds-row="links">
        <div className="ds-p6-sort-row" data-ds-col="text" data-ds-kind="text">
          <span className="ds-p6-sort-label">Sort by</span>
          {options.map((option) => (
            <Link
              key={option.value}
              href={hrefs[option.value]}
              className="ds-p6-sort-link"
              aria-current={option.value === current ? 'true' : undefined}
            >
              {option.label}
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
}

/** Classic's `Pagination`, unchanged, in a hooked cell (it renders nothing for an empty result, as Classic never shows it then). */
export function P6Pager({
  basePath,
  params,
  page,
  pageSize,
  total,
}: {
  basePath: string;
  params: PageQueryParams;
  page: number;
  pageSize: number;
  total: number;
}) {
  if (total === 0) return null;
  return (
    <div className="ds-ca-pager" data-ds-table="pager">
      <div data-ds-row="summary">
        <div data-ds-col="text" data-ds-kind="text">
          <Pagination basePath={basePath} params={params} page={page} pageSize={pageSize} total={total} />
        </div>
      </div>
    </div>
  );
}
