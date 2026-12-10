// components | Club Archive season table and card variants, both rendered
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactNode } from 'react';

import { dsCellContent, DsStatTable, type DsStatTableProps } from './DsStatTable';
import { NotRecordedKey } from './NotRecordedKey';

export type SeasonCardsProps<Row> = Omit<
  DsStatTableProps<Row>,
  'pinFirstColumn' | 'groupedHeader' | 'groupOfAttributes' | 'caption'
> & {
  /** Unique per instance on the page: ids across the table and the cards derive from it. */
  id: string;
  /** The card's title; default is the first column's cell. */
  cardTitle?: (row: Row) => ReactNode;
};

/**
 * The Club Archive season table (AFLDB-ISSUE-388 3.9, plan 12.3), BOTH variants in
 * the markup so no width hides both:
 *
 * - `[data-ds-variant="table"]`: the `DsStatTable` (scroll region, table, key).
 * - `[data-ds-variant="cards"]`: one `<article class="ds-season-card" data-ds-row>` per
 *   row, titled by `cardTitle` (default: the first column) and holding a `dl` of
 *   labelled pairs (`dt` = the column label, `dd` = the same cell as the table, with
 *   the same `data-ds-col` / `data-ds-kind`), then the not-recorded key.
 *
 * Design CSS makes the variant switch with ONE media query and a default: the cards
 * are the default (`[data-ds-variant="table"] { display: none }`) and
 * `@media (min-width: <breakpoint>)` swaps (`table` shown, `cards` `display: none`).
 * The hidden variant is `display: none`, so assistive technology reads one.
 *
 * Ids are unique across both variants (`<id>-table`, `<id>-card-<n>`,
 * `<id>-card-<n>-title`). Classes: `ds-season-cards`, `ds-season-variant`,
 * `ds-season-card`, `ds-season-card-title`, `ds-card-pairs`, `ds-card-pair`,
 * `ds-card-label`, `ds-card-value`. Stat cells go through `StatValue`; a Brownlow cell
 * prints its Classic text.
 */
export function SeasonCards<Row>({ id, cardTitle, ...table }: SeasonCardsProps<Row>) {
  const { columns, rows, rowKey, glyph, ariaLabel } = table;
  const titleColumn = columns[0];
  const detailColumns = columns.slice(1);

  return (
    <div className="ds-season-cards" data-ds-season-cards="">
      <div className="ds-season-variant" data-ds-variant="table" id={`${id}-table`}>
        <DsStatTable {...table} />
      </div>
      <div
        className="ds-season-variant"
        data-ds-variant="cards"
        role="group"
        aria-label={ariaLabel}
      >
        {rows.map((row, index) => {
          const titleId = `${id}-card-${index}-title`;
          return (
            <article
              key={rowKey(row, index)}
              id={`${id}-card-${index}`}
              className="ds-season-card"
              aria-labelledby={titleId}
              data-ds-row={rowKey(row, index)}
            >
              <p className="ds-season-card-title" id={titleId}>
                {cardTitle !== undefined
                  ? cardTitle(row)
                  : titleColumn === undefined
                    ? null
                    : dsCellContent(titleColumn, row, glyph)}
              </p>
              <dl className="ds-card-pairs">
                {detailColumns.map((column) => (
                  <div key={column.key} className="ds-card-pair">
                    <dt className="ds-card-label">{column.label}</dt>
                    <dd
                      className="ds-card-value"
                      data-ds-col={column.key}
                      data-ds-kind={column.kind}
                    >
                      {dsCellContent(column, row, glyph)}
                    </dd>
                  </div>
                ))}
              </dl>
            </article>
          );
        })}
        <NotRecordedKey glyph={glyph} />
      </div>
    </div>
  );
}
