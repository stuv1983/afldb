// components | Stats Desk P5 shared parts: hooked list, hooked table frame, cells, figure tiles, anchored sections
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactNode } from 'react';

import { CollapsibleTable } from '@/components/CollapsibleTable';
import { DsCaptioned } from '@/components/site-design/primitives/DsStatTable';
import { NotRecordedKey } from '@/components/site-design/primitives/NotRecordedKey';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { DS_LEADING_ROW_HEADER, type DsTableMarks } from '@/components/site-design/primitives/table-model';

/**
 * A titled, collapsible section (the same native `<details>` and `h2` as Classic's `CollapsibleTable`) wrapped in a
 * section that may carry a design anchor id. Classic's section ids are storage keys, not DOM ids, so the anchors the
 * parity table asks designs to add (`quarter-by-quarter`, `squad-<slug>`, `grid-filters` ...) sit on this wrapper.
 */
export function P5Section({
  anchor,
  panelId,
  title,
  note,
  intro,
  filters,
  children,
}: {
  anchor?: string;
  panelId?: string;
  title: string;
  note?: string;
  intro?: ReactNode;
  filters?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="ds-section" id={anchor}>
      <CollapsibleTable id={panelId} title={title} note={note} filters={filters}>
        {intro ? <p className="ds-section-note">{intro}</p> : null}
        {children}
      </CollapsibleTable>
    </section>
  );
}

/** A plain section: the `h2`, then the body. */
export function P5Block({ title, anchor, children }: { title: string; anchor?: string; children: ReactNode }) {
  return (
    <section className="ds-section" id={anchor}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export type P5ListItem = { href: string; title: string; detail?: string | null };

/**
 * A ruled list of links under an `h2`, hooked as Classic's lists are read: one table per list, one row per item keyed by
 * the item's first link (without any `#fragment`), a `title` cell (the link text) and a `detail` cell (the muted text,
 * empty when the row has none). The detail is set beside the link by CSS, with no dash character.
 */
export function P5HookedList({ table, items }: { table: string; items: readonly P5ListItem[] }) {
  return (
    <div className="ds-p5-list" data-ds-table={table}>
      <ul className="ds-p5-list-rows">
        {items.map((item, index) => (
          <li key={`${item.href}-${index}`} data-ds-row={item.href.replace(/#.*$/, '')}>
            <span data-ds-col="title" data-ds-kind="text">
              <Link href={item.href}>{item.title}</Link>
            </span>
            <span className="ds-p5-detail ds-muted" data-ds-col="detail" data-ds-kind="text">
              {item.detail ?? ''}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The frame of a hooked table whose rows the page writes itself (a row whose kind depends on its label, a header made of
 * Classic's `SortableHeader`). One table in the design's focusable named scroll region, a caption outside the region,
 * and the not-recorded key under it when `stats` is true.
 */
export function P5Table({
  tableName,
  ariaLabel,
  caption,
  head,
  marks = DS_LEADING_ROW_HEADER,
  stats = true,
  children,
}: {
  tableName: string;
  ariaLabel: string;
  caption?: ReactNode;
  head: ReactNode;
  /** What the rows hold, for the CSS; the default is a row header in the first column. */
  marks?: DsTableMarks;
  stats?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="ds-table-block" data-ds-table={tableName}>
      <DsCaptioned caption={caption}>
        <div className="ds-table-scroll" role="region" tabIndex={0} aria-label={ariaLabel} data-ds-scroll="">
          <table className="ds-table" {...marks}>
            <thead>
              <tr>{head}</tr>
            </thead>
            <tbody>{children}</tbody>
          </table>
        </div>
      </DsCaptioned>
      {stats ? <NotRecordedKey glyph="nr" /> : null}
    </div>
  );
}

/** A header cell for a bespoke table; `end` right-aligns a figure column. */
export function P5Th({ children, end = false }: { children?: ReactNode; end?: boolean }) {
  return (
    <th scope="col" data-ds-align={end ? 'end' : 'start'}>
      {children}
    </th>
  );
}

/** A statistic cell: `StatValue`, so only null is not recorded and 0 prints 0. */
export function P5StatTd({ col, value }: { col: string; value: number | null | undefined }) {
  return (
    <td data-ds-col={col} data-ds-kind="stat" data-ds-align="end">
      <StatValue value={value} glyph="nr" />
    </td>
  );
}

/** A statistic Classic prints through its own formatter: `source` null is not recorded, anything else prints as given. */
export function P5TextStatTd({ col, text }: { col: string; text: string | null }) {
  return (
    <td data-ds-col={col} data-ds-kind="stat" data-ds-align="end">
      {text === null ? <StatValue value={null} glyph="nr" /> : <span>{text}</span>}
    </td>
  );
}

/** A text cell (Classic's exact text, never marked not recorded). */
export function P5TextTd({
  col,
  children,
  rowHeader = false,
  end = false,
}: {
  col: string;
  children: ReactNode;
  rowHeader?: boolean;
  end?: boolean;
}) {
  const props = { 'data-ds-col': col, 'data-ds-kind': 'text', 'data-ds-align': end ? 'end' : 'start' } as const;
  return rowHeader ? <th scope="row" {...props}>{children}</th> : <td {...props}>{children}</td>;
}

/** A Brownlow cell: Classic's text from Classic's formatter, never `StatValue`, never marked not recorded. */
export function P5BrownlowTd({ col, text }: { col: string; text: string }) {
  return (
    <td data-ds-col={col} data-ds-kind="brownlow" data-ds-align="end">
      {text}
    </td>
  );
}

/**
 * One figure of a strip, in Classic's reading order (value, then label, then note) so the visible text of a strip equals
 * Classic's; the label is set above the value by CSS (`column-reverse`).
 */
export function P5Fig({
  label,
  value,
  note,
  wide = false,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={wide ? 'ds-p5-fig ds-p5-fig-wide' : 'ds-p5-fig'}>
      <div className="ds-p5-fig-value">{value}</div>
      <div className="ds-p5-fig-label">{label}</div>
      {note ? <div className="ds-p5-fig-note">{note}</div> : null}
    </div>
  );
}
