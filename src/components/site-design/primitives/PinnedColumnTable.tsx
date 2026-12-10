// components | Footy Record table with a pinned first column and grouped heads
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { DsStatTable, type DsStatTableProps } from './DsStatTable';

export type PinnedColumnTableProps<Row> = Omit<
  DsStatTableProps<Row>,
  'pinFirstColumn' | 'groupedHeader' | 'groupOfAttributes'
>;

/**
 * The Footy Record season table (AFLDB-ISSUE-388 3.9, plan 12.3): ONE `<table>` at
 * every width, in its own focusable named scroll region. The first column is the
 * row header (`th scope="row"`, and `th scope="col"` in the head), marked
 * `data-ds-pin`; design CSS makes `[data-ds-pin]` `position: sticky; left: 0` with an
 * opaque background. A grouped head row (`th scope="colgroup"`, `colspan` = columns
 * in the group, `[data-ds-group-head]`) sits above the column heads; ungrouped
 * columns (the pinned column) span both head rows (`rowspan="2"`), so the head's
 * colspans sum to the column count.
 *
 * Classes: `ds-pinned-scroll` (on `ds-table-scroll`), `ds-pinned-table` (on `ds-table`).
 */
export function PinnedColumnTable<Row>(props: PinnedColumnTableProps<Row>) {
  return <DsStatTable {...props} pinFirstColumn groupedHeader />;
}
