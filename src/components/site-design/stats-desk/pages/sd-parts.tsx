// components | Stats Desk shared page parts: data table region, club link, crumbs wrapper
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';

import { Breadcrumbs, type Crumb } from '@/components/Breadcrumbs';
import { ClubIdentity } from '@/components/site-design/primitives/ClubIdentity';
import { DsBodyCell, DsCaptioned } from '@/components/site-design/primitives/DsStatTable';
import { NotRecordedKey } from '@/components/site-design/primitives/NotRecordedKey';
import { dsTableMarks, type DsColumn } from '@/components/site-design/primitives/table-model';
import { clubPath } from '@/lib/format';

/** The one trail (Classic's `Breadcrumbs`, same items, so the visible trail and its JSON-LD equal Classic's). */
export function SdCrumbs({ items }: { items: Crumb[] }) {
  return (
    <div className="ds-crumbs">
      <Breadcrumbs items={items} />
    </div>
  );
}

/**
 * A club linked by its slug, named through `ClubIdentity` (by slug, with the row's own Classic text as the
 * fallback: the club as the row names it, never a guessed name). The link wraps the identity, so an unknown slug
 * still links to the club page with the row's own name.
 */
export function SdClubLink({ slug, name }: { slug: string; name: string | null }) {
  return (
    <Link href={clubPath(slug)}>
      <ClubIdentity clubSlug={slug} fallback={name} />
    </Link>
  );
}

/**
 * A statistic table whose header the page supplies (sortable `RouteSortHeader` cells), inside the design's focusable
 * named scroll region, with the not-recorded key under it. Body cells come from the shared `DsColumn` model through
 * `DsBodyCell`, so every statistic is a `StatValue` (null/undefined is not recorded, 0 prints 0) and carries the
 * `data-ds-col` hook. `tableName` is the `data-ds-table` value; `before` renders extra rows above a data row (a group
 * heading row), which carry no `data-ds-row`.
 */
export function SdDataTable<Row>({
  columns,
  rows,
  rowKey,
  ariaLabel,
  tableName,
  head,
  caption,
  before,
}: {
  columns: readonly DsColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row, index: number) => string | number;
  ariaLabel: string;
  tableName: string;
  head: ReactNode;
  caption?: ReactNode;
  before?: (row: Row, index: number) => ReactNode;
}) {
  return (
    <div className="ds-table-block" data-ds-table={tableName}>
      <DsCaptioned caption={caption}>
        <div className="ds-table-scroll" role="region" tabIndex={0} aria-label={ariaLabel} data-ds-scroll="">
          <table className="ds-table" {...dsTableMarks(columns)}>
            <thead>
              <tr>{head}</tr>
            </thead>
            <tbody>
              {rows.map((row, index) => {
                const key = rowKey(row, index);
                return (
                  <Fragment key={key}>
                    {before?.(row, index)}
                    <tr data-ds-row={key}>
                      {columns.map((column) => (
                        <DsBodyCell
                          key={column.key}
                          column={column}
                          row={row}
                          glyph="nr"
                          rowHeader={column.rowHeader === true}
                        />
                      ))}
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </DsCaptioned>
      <NotRecordedKey glyph="nr" />
    </div>
  );
}

/**
 * A plain (non-statistic) table in the same focusable named scroll region: the club, draft-history and Brownlow
 * tables of the profile. Its cells carry no `data-ds-col`, so they are outside the statistic parity set.
 */
export function SdPlainTable({
  ariaLabel,
  head,
  children,
  footer,
}: {
  ariaLabel: string;
  head: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="ds-table-block">
      <div className="ds-table-scroll" role="region" tabIndex={0} aria-label={ariaLabel} data-ds-scroll="">
        <table className="ds-table">
          <thead>
            <tr>{head}</tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
      {footer}
    </div>
  );
}
