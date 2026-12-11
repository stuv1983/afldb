// components | Footy Record shared P3 page parts: folds, figures, tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactNode } from 'react';

import { DsCaptioned } from '@/components/site-design/primitives/DsStatTable';
import { PinnedColumnTable, type PinnedColumnTableProps } from '@/components/site-design/primitives/PinnedColumnTable';
import { NOT_RECORDED } from '@/lib/format';
import { compareValues, type SortDirection, type SortType } from '@/lib/sorting';

/**
 * The same `n/r` glyph as `FR_GLYPH` in `./fr-parts`, declared here on purpose: `./fr-parts` imports `ClubIdentity`, which
 * imports the club queries, and `/coaches` is imported by `tests/coaches.test.ts` with `@/db/client` made to throw. The
 * helpers every page shares must stay import-light.
 */
const FR_GLYPH = 'nr' as const;

/**
 * A copy of `rows` ordered the way Classic's `SortableTable` orders its default sort (`compareValues`:
 * blanks last, stable on ties). A copy, never the prop itself (P2PR-02).
 */
export function sortedBy<T>(rows: readonly T[], pick: (row: T) => unknown, type: SortType, dir: SortDirection): T[] {
  return [...rows].sort((a, b) => compareValues(pick(a), pick(b), type, dir));
}

/** A non-statistic absence keeps Classic's own mark (a name, a category, a position): the dash, never `n/r`. */
export function FrBlank() {
  return <span className="ds-fr-muted">{NOT_RECORDED}</span>;
}

/**
 * A hooked Footy Record statistic table: the `data-ds-table` wrapper plus the pinned-first-column primitive
 * in its focusable named scroll region, one markup at every width (ruling I-6). `ds-fr-fit` is the class the
 * desktop fit rule (P2-F11, 1000 px and wider) selects, so every table here shares one rule.
 */
export function FrTable<Row>({ id, ...props }: Omit<PinnedColumnTableProps<Row>, 'glyph'> & { id: string }) {
  return (
    <div className="ds-fr-fit" data-ds-table={id}>
      <PinnedColumnTable {...props} glyph={FR_GLYPH} />
    </div>
  );
}

/** A plain (hook-free) table in the same scroll region: the award and honour lists, whose cells are text. */
export function FrPlain({
  ariaLabel,
  caption,
  children,
}: {
  ariaLabel: string;
  caption?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="ds-table-block ds-fr-fit">
      <DsCaptioned caption={caption}>
        <div className="ds-table-scroll" role="region" tabIndex={0} aria-label={ariaLabel} data-ds-scroll="">
          <table className="ds-table ds-fr-plain">{children}</table>
        </div>
      </DsCaptioned>
    </div>
  );
}

/**
 * A section a reader can shut: native `<details>` (no script), its `h2` the summary, so the heading outline is
 * Classic's. `count` is the short figure beside the heading.
 */
export function FrFold({
  id,
  title,
  count,
  defaultOpen = true,
  children,
}: {
  id?: string;
  title: string;
  count?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="ds-fr-fold" id={id} open={defaultOpen}>
      <summary className="ds-fr-fold-head">
        <h2>{title}</h2>
        {count ? <span className="ds-fr-section-count">{count}</span> : null}
      </summary>
      <div className="ds-fr-fold-body">{children}</div>
    </details>
  );
}

/** One big figure of a strip. `col` hooks a statistic cell (`data-ds-col`); a text figure carries no hook. */
export type FrFigure = { label: string; col?: string; node: ReactNode };

/**
 * A strip of career-style figures (Classic's `.stat-strip`). The `data-ds-table` wrapper and the single
 * `data-ds-row` carry the parity hooks; only figures that name a `col` are statistic cells.
 */
export function FrFigures({
  table,
  row,
  ariaLabel,
  items,
}: {
  table: string;
  row: string;
  ariaLabel: string;
  items: FrFigure[];
}) {
  return (
    <div className="ds-fr-career" data-ds-table={table}>
      <dl className="ds-fr-figures" data-ds-row={row} aria-label={ariaLabel}>
        {items.map((item) => (
          <div key={item.label}>
            <dt>{item.label}</dt>
            <dd
              data-ds-col={item.col}
              data-ds-kind={item.col ? 'stat' : undefined}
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
