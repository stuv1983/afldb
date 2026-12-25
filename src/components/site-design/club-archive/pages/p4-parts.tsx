// components | Club Archive P4 helpers: hooked text tables, strips, catalogue cards
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactNode } from 'react';

import { Figure, HookedTable } from '@/components/site-design/club-archive/pages/p3-parts';
import { DsBodyCell, DsCaptioned, DsHeadCell } from '@/components/site-design/primitives/DsStatTable';
import { NotRecordedKey } from '@/components/site-design/primitives/NotRecordedKey';
import {
  DS_TABLE_CLASSES,
  dsTableMarks,
  type DsColumn,
  type DsRowKey,
} from '@/components/site-design/primitives/table-model';
import { playerPath } from '@/lib/format';

/**
 * A P4 table in the design's hooked form. A table with a statistic column is the P3 `HookedTable` (so it names the
 * `not rec.` glyph in its key); a table of text and Brownlow cells only is the same scroll region and markup with NO
 * glyph key, because nothing in it can be "not recorded" (parity table, section 1). Rows arrive in Classic's order.
 */
export function P4Table<Row>({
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
  if (columns.some((column) => column.kind === 'stat')) {
    return <HookedTable id={id} columns={columns} rows={rows} rowKey={rowKey} ariaLabel={ariaLabel} caption={caption} />;
  }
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
      </div>
    </div>
  );
}

/** A figures strip of counts: one `summary` row of statistic figures (`Figure` children), then the glyph key. */
export function Strip({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div data-ds-table={id}>
      <dl data-ds-row="summary" className="ds-ca-figures" aria-label={label}>{children}</dl>
      <NotRecordedKey glyph="not-rec" />
    </div>
  );
}

export { Figure };

/** A linked player name. */
export function PlayerLink({ slug, id, name }: { slug: string; id: number; name: string }) {
  return <Link href={playerPath(slug, id)}>{name}</Link>;
}

/** The catalogue number of a leaderboard row: Classic's rank text, set in the serif. */
export function Rank({ value }: { value: number }) {
  return <span className="ds-ca-rank">{value}</span>;
}

/** A thin ink rule drawn to scale against the largest value on screen (decorative: the figure beside it is the data). */
export function ScaleBar({ value, scaleTo }: { value: number; scaleTo: number }) {
  const width = scaleTo > 0 ? `${Math.max(0, (value / scaleTo) * 100)}%` : '0%';
  return (
    <span className="ds-ca-scale" aria-hidden="true">
      <span className="ds-ca-scale-fill" style={{ width }} />
    </span>
  );
}

/** A group of catalogue cards; each row is one `data-ds-row` keyed by the link tail (parity: card groups). */
export function CardGroup({ id, children }: { id: string; children: ReactNode }) {
  return (
    <ul className="ds-ca-cards ds-ca-cards-wide" data-ds-table={id}>
      {children}
    </ul>
  );
}

/** One catalogue card: the optional catalogue label, the title (`h3`) and the meta line, all inside one link. */
export function CatalogueCard({
  rowKey,
  href,
  label,
  title,
  meta,
}: {
  rowKey: string;
  href: string;
  label?: string;
  title: string;
  meta: ReactNode;
}) {
  return (
    <li data-ds-row={rowKey}>
      <Link className="ds-ca-card" href={href}>
        {label === undefined ? null : <span className="ds-ca-card-label">{label}</span>}
        <h3 className="ds-ca-card-title">{title}</h3>
        <span className="ds-ca-card-meta">{meta}</span>
      </Link>
    </li>
  );
}

/** A paragraph of running text in the design's reading measure. */
export function Prose({ children, muted = false }: { children: ReactNode; muted?: boolean }) {
  return <p className={muted ? 'ds-ca-prose ds-ca-muted' : 'ds-ca-prose'}>{children}</p>;
}
