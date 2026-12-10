// components | Club Archive P3 page helpers: club links, hooked tables, disclosures, page head
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactNode } from 'react';

import { Kicker } from '@/components/site-design/club-archive/pages/parts';
import { DsStatTable } from '@/components/site-design/primitives/DsStatTable';
import type { DsColumn, DsRowKey } from '@/components/site-design/primitives/table-model';
import { compareValues, type SortDirection, type SortType } from '@/lib/sorting';

/**
 * Classic's server-rendered order for a table its `SortableTable` opens sorted by `defaultSort`: the SAME comparison
 * (`compareValues`, nulls last) over a COPY, so the prop is never reordered and ties keep their given order (P2PR-02).
 */
export function openingOrder<T>(rows: readonly T[], value: (row: T) => unknown, type: SortType, dir: SortDirection): T[] {
  return [...rows].sort((a, b) => compareValues(value(a), value(b), type, dir));
}

/** Classic's own word for a non-statistic absence (a missing club, premier or category): a muted `—`. */
export function Dash() {
  return <span className="ds-ca-muted">—</span>;
}

/** `H–A` as Classic prints a score (an en dash). */
export function Score({ a, b }: { a: number; b: number }) {
  return <span className="ds-ca-score">{a}–{b}</span>;
}

/** The catalogue head of a page: a kicker line, the one `h1`, an optional lede and an optional extras slot. */
export function CaPageHead({
  kicker,
  title,
  lede,
  children,
}: {
  kicker: ReactNode;
  title: string;
  lede?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="ds-ca-head">
      <Kicker>{kicker}</Kicker>
      <h1>{title}</h1>
      {lede === undefined ? null : <p className="ds-ca-lede">{lede}</p>}
      {children}
    </header>
  );
}

/**
 * A statistic table carrying the parity hooks: `data-ds-table` on a wrapper, `data-ds-row` on each body row (from
 * `rowKey`), cells per `DsStatTable`, the `not rec.` key under it. Rows are rendered in the order given: the caller
 * passes Classic's order (copy before any sort, P2PR-02).
 */
export function HookedTable<Row>({
  id,
  columns,
  rows,
  rowKey,
  ariaLabel,
  caption,
}: {
  id: string;
  columns: readonly DsColumn<Row>[];
  rows: readonly Row[];
  rowKey: DsRowKey<Row>;
  ariaLabel: string;
  caption?: ReactNode;
}) {
  return (
    <div data-ds-table={id}>
      <DsStatTable columns={columns} rows={rows} rowKey={rowKey} ariaLabel={ariaLabel} glyph="not-rec" caption={caption} />
    </div>
  );
}

/**
 * A disclosure (`details`) whose title is a Classic `h2`, sized to the design's SECTION heading scale or below
 * (V-3, E9): a round of a season is a sub-block, never a page-sized heading. Closed by default like Classic's.
 */
export function Disclosure({
  title,
  note,
  open = false,
  children,
}: {
  title: string;
  note?: ReactNode;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="ds-ca-disclosure" open={open}>
      <summary>
        <h2>{title}</h2>
        {note === undefined ? null : <span className="ds-ca-section-note">{note}</span>}
      </summary>
      <div className="ds-ca-disclosure-body">{children}</div>
    </details>
  );
}

/** A figures strip cell: `dt` label, `dd` carrying the parity hooks when `col` is given. */
export function Figure({ label, col, children, wide = false }: { label: string; col?: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'ds-ca-figure ds-ca-figure-wide' : 'ds-ca-figure'}>
      <dt>{label}</dt>
      <dd data-ds-col={col} data-ds-kind={col === undefined ? undefined : 'stat'}>{children}</dd>
    </div>
  );
}

/** A notice in the design's own voice carrying Classic's words verbatim. */
export function Notice({ children }: { children: ReactNode }) {
  return <p className="ds-ca-notice">{children}</p>;
}

/** An empty state: Classic's `h2` and sentence, in the design's frame. */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="ds-ca-empty">
      <h2>{title}</h2>
      {children === undefined ? null : <p>{children}</p>}
    </div>
  );
}

/** A ruled list of names for a section with no statistic cells (awards, best and fairest, captains). */
export function NameList({ children }: { children: ReactNode }) {
  return <ul className="ds-ca-list">{children}</ul>;
}
