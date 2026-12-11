// components | Stats Desk P4 shared parts: card groups, notices, text cells
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactNode } from 'react';

import { NotRecordedKey } from '@/components/site-design/primitives/NotRecordedKey';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { playerPath } from '@/lib/format';

/** Classic's muted dash for a non-statistic absence (a winner club with no slug, a hall of fame year). */
export function SdDash() {
  return <span className="ds-muted">—</span>;
}

/** A player name, linked when the row names a player id and slug. */
export function SdPlayerLink({ slug, id, name }: { slug: string | null; id: number | null; name: string }) {
  return slug !== null && id !== null ? <Link href={playerPath(slug, id)}>{name}</Link> : <>{name}</>;
}

/** A hooked text cell inside a table cell that holds more than one hooked figure (name beside a role tag). */
export function HText({ col, children }: { col: string; children: ReactNode }) {
  return (
    <span data-ds-col={col} data-ds-kind="text">
      {children}
    </span>
  );
}

/** A hooked statistic inside a composite cell: `StatValue`, so null is not recorded and 0 prints 0. */
export function HStat({ col, value }: { col: string; value: number | null | undefined }) {
  return (
    <span data-ds-col={col} data-ds-kind="stat">
      <StatValue value={value} glyph="nr" />
    </span>
  );
}

/** The page head: the one `h1` and, where Classic has one, its subtitle line. */
export function SdHead({
  title,
  subline,
  preline = false,
  children,
}: {
  title: string;
  subline?: ReactNode;
  preline?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className="ds-page-head">
      <div className="ds-page-title">
        <h1>{title}</h1>
        {subline ? <p className={preline ? 'ds-subline ds-preline' : 'ds-subline'}>{subline}</p> : null}
        {children}
      </div>
    </header>
  );
}

/** Classic's `.notice` text, kept whole. */
export function SdNotice({ children }: { children: ReactNode }) {
  return <p className="ds-notice">{children}</p>;
}

/** Classic's empty block: its heading and sentence. */
export function SdEmpty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="ds-empty">
      <h2>{title}</h2>
      {children ? <p>{children}</p> : null}
    </div>
  );
}

/** The closing "About this record" section several record boards carry. */
export function SdAbout({ children }: { children: ReactNode }) {
  return (
    <section className="ds-section ds-p4-about">
      <h2>About this record</h2>
      {children}
    </section>
  );
}

export type SdCardItem = { row: string; href: string; title: string; meta?: ReactNode };

/**
 * A group of link cards: each card is one hooked row (`data-ds-row` is the link's tail, as the parity table keys it)
 * holding its title and its meta line, so the whole card is the link.
 */
export function SdCards({ table, cards }: { table: string; cards: readonly SdCardItem[] }) {
  return (
    <div className="ds-p4-cards" data-ds-table={table}>
      {cards.map((card) => (
        <Link key={card.row} href={card.href} className="ds-p4-card" data-ds-row={card.row}>
          <h3>{card.title}</h3>
          {card.meta ? <span className="ds-p4-meta">{card.meta}</span> : null}
        </Link>
      ))}
    </div>
  );
}

/** A titled card group: the `h2`, Classic's section note when it has one, then the cards. */
export function SdCardSection({
  title,
  note,
  table,
  cards,
}: {
  title: string;
  note?: string;
  table: string;
  cards: readonly SdCardItem[];
}) {
  return (
    <section className="ds-section">
      <h2>{title}</h2>
      {note ? <p className="ds-section-note">{note}</p> : null}
      <SdCards table={table} cards={cards} />
    </section>
  );
}

/** One figure of a strip: its label, a statistic (or text) figure, and an optional note under it. */
export function SdFigureItem({
  label,
  col,
  kind = 'stat',
  children,
  note,
}: {
  label: string;
  /** The `data-ds-col` key. */
  col: string;
  kind?: 'stat' | 'text';
  children: ReactNode;
  note?: ReactNode;
}) {
  return (
    <dl className="ds-stat">
      <dt>{label}</dt>
      <dd data-ds-col={col} data-ds-kind={kind}>{children}</dd>
      {note ? <dd className="ds-stat-note">{note}</dd> : null}
    </dl>
  );
}

/**
 * One strip of figures with the parity hooks `[data-ds-table=<table>] > [data-ds-row=<row>] > dl > dd[data-ds-col]`,
 * followed by the not-recorded key. The row grid fills its width whatever the number of figures (no empty ruled
 * cells). A second hooked table may be nested among the figures (the first-kick-goal highlight tiles).
 */
export function SdFigureStrip({ table, row, children }: { table: string; row: string; children: ReactNode }) {
  return (
    <div className="ds-strip-block">
      <div className="ds-strip ds-p4-strip" data-ds-table={table}>
        <div className="ds-p4-strip-row" data-ds-row={row}>
          {children}
        </div>
      </div>
      <NotRecordedKey glyph="nr" />
    </div>
  );
}
