// components | Footy Record P4 shared parts: hooked ledger table, hooks, empty block
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactNode } from 'react';

import { DsCaptioned, dsCellContent } from '@/components/site-design/primitives/DsStatTable';
import { NotRecordedKey } from '@/components/site-design/primitives/NotRecordedKey';
import { dsAlign, dsTableMarks, type DsAlign, type DsColumn } from '@/components/site-design/primitives/table-model';
import { playerPath } from '@/lib/format';

/**
 * The P4 parts stay import-light on purpose: `/records`, `/records/family` and `/records/father-son` are imported by
 * tests that make `@/db/client` a bare function (R9-388-14), so nothing here reaches `ClubIdentity` or a query module.
 * The `n/r` glyph is declared here for the same reason as in `./fr-p3-parts`.
 */
const GLYPH = 'nr' as const;

/** A cell whose content the page composes itself (a name plus a role, a figure plus its meter). Hooks sit INSIDE it. */
export type FrComposite<Row> = {
  kind: 'composite';
  key: string;
  label: string;
  abbr?: string;
  align?: DsAlign;
  rowHeader?: boolean;
  /** True when the cell holds a hooked statistic, so the table carries the `n/r` key. */
  stat?: boolean;
  render: (row: Row) => ReactNode;
};

export type FrLedgerColumn<Row> = DsColumn<Row> | FrComposite<Row>;

/** A hooked `[data-ds-col]` inside a composite cell (`stat`, `text` or `brownlow`; the kind is mandatory). */
export function FrHook({
  col,
  kind,
  className,
  children,
}: {
  col: string;
  kind: 'stat' | 'text' | 'brownlow';
  className?: string;
  children: ReactNode;
}) {
  return (
    <span className={className} data-ds-col={col} data-ds-kind={kind}>
      {children}
    </span>
  );
}

const alignOf = <Row,>(column: FrLedgerColumn<Row>): DsAlign =>
  column.kind === 'composite' ? (column.align ?? 'start') : dsAlign(column);

/**
 * The Footy Record P4 record ledger: one `<table>` in its focusable named scroll region at every width (ruling I-6),
 * inside the `ds-fr-fit` wrapper the 1000 px desktop fit rule selects (P2-F11). `pin` is how many leading columns stay
 * put while the rest scroll: 1 pins the first column (the name), 2 pins a rank column and the name beside it. The
 * `n/r` key appears only under a table that holds a statistic cell; a table of Brownlow or text cells carries none.
 *
 * Hooks: `data-ds-table` (wrapper), `tr[data-ds-row]`, `[data-ds-col]` with `data-ds-kind` on every body cell, per
 * `primitives/table-model.ts`. A composite column carries no hook of its own; its inner `FrHook`s do.
 */
export function FrLedger<Row>({
  id,
  columns,
  rows,
  rowKey,
  ariaLabel,
  caption,
  pin = 0,
}: {
  id: string;
  columns: readonly FrLedgerColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row, index: number) => string | number;
  ariaLabel: string;
  caption?: ReactNode;
  pin?: 0 | 1 | 2;
}) {
  const hasStat = columns.some((c) => (c.kind === 'composite' ? c.stat === true : c.kind === 'stat'));
  const rowHeaderIndex = pin === 0 ? -1 : pin === 2 ? 1 : 0;
  const pinClass = (index: number): string | undefined => {
    if (pin !== 2) return undefined;
    return index === 0 ? 'ds-fr-pin-lead' : index === 1 ? 'ds-fr-pin-next' : undefined;
  };

  return (
    <div className="ds-table-block ds-fr-fit ds-fr-rb-table" data-ds-table={id}>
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
            {...dsTableMarks(columns, (index) => index === rowHeaderIndex || columns[index].rowHeader === true)}
          >
            <thead>
              <tr>
                {columns.map((column, index) => (
                  <th
                    key={column.key}
                    scope="col"
                    className={pinClass(index)}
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
                      const header = index === rowHeaderIndex || column.rowHeader === true;
                      const Cell = header ? 'th' : 'td';
                      const shared = {
                        className: pinClass(index),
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
                        <Cell
                          key={column.key}
                          {...shared}
                          data-ds-col={column.key}
                          data-ds-kind={column.kind}
                        >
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

/** The empty block Classic prints (`h2` plus a hint): the heading stays an `h2` so the outline is Classic's. */
export function FrEmpty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="ds-fr-empty">
      <h2>{title}</h2>
      {children ? <p>{children}</p> : null}
    </div>
  );
}

/** A player's name: a link when AFLDB holds the player, else the source's spelling with Classic's explanatory title. */
export function FrName({
  name,
  slug,
  playerId,
  unlinkedTitle = 'Not linked to an AFLDB player',
}: {
  name: string;
  slug: string | null;
  playerId: number | null;
  unlinkedTitle?: string;
}) {
  if (slug !== null && playerId !== null) return <Link href={playerPath(slug, playerId)}>{name}</Link>;
  return <span title={unlinkedTitle}>{name}</span>;
}

/** The masthead every P4 page opens with: kicker, display heading, optional standfirst children. */
export function FrP4Masthead({ kicker, title, children }: { kicker: string; title: string; children?: ReactNode }) {
  return (
    <header className="ds-fr-masthead ds-fr-masthead-compact">
      <p className="ds-fr-kicker">{kicker}</p>
      <h1>{title}</h1>
      {children}
    </header>
  );
}

export type FrEntry = { key: string; href: string; title: string; meta: string };

/**
 * A contents list of linked entries (the record boards, the award groups): one row per entry, `data-ds-row` its key,
 * the title an `h3` and the meta line beneath it, both inside the one link, as Classic's cards are.
 */
export function FrContents({ table, ariaLabel, entries }: { table: string; ariaLabel: string; entries: readonly FrEntry[] }) {
  return (
    <ul className="ds-fr-rb-contents" data-ds-table={table} aria-label={ariaLabel}>
      {entries.map((entry) => (
        <li key={entry.key} data-ds-row={entry.key}>
          <Link href={entry.href} className="ds-fr-rb-entry">
            <h3>{entry.title}</h3>
            <span className="ds-fr-rb-meta">{entry.meta}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
