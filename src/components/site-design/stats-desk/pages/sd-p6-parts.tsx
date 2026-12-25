// components | Stats Desk P6 AFLW shared parts: hooked table, figure strip, section, filters and pager frames
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

import { CollapsibleTable } from '@/components/CollapsibleTable';
import { Pagination } from '@/components/Pagination';
import { TableFilters } from '@/components/TableFilters';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { dsTableMarks } from '@/components/site-design/primitives/table-model';
import { P5Table, P5Th } from '@/components/site-design/stats-desk/pages/sd-p5-parts';
import type {
  AflwClubDesignProps,
  AflwClubsDesignProps,
  AflwHomeDesignProps,
  AflwMatchDesignProps,
  AflwMatchSearchDesignProps,
  AflwPlayerDesignProps,
  AflwPlayersDesignProps,
  AflwSeasonDesignProps,
  AflwSeasonsDesignProps,
  AflwVenuesDesignProps,
} from '@/components/site-design/pages/types-p6';
import {
  aflwClubPath, aflwMatchPath, aflwSeasonPath, formatDate, formatRoundShort, formatScore,
} from '@/lib/format';

/**
 * Row types, named from the page prop contract: a P6 AFLW module imports nothing from `@/db/` (not even a type), so each row
 * type is read off the prop it arrives in.
 */
export type P6ClubRow = AflwClubsDesignProps['clubs'][number];
export type P6VenueRow = AflwVenuesDesignProps['venues'][number];
export type P6SeasonSummary = AflwSeasonsDesignProps['seasons'][number];
export type P6PlayerListRow = AflwPlayersDesignProps['rows'][number];
export type P6ClubSeasonRow = AflwClubDesignProps['seasons'][number];
export type P6MatchRow = AflwMatchSearchDesignProps['rows'][number];
export type P6PlayerProfile = AflwPlayerDesignProps['player'];
export type P6PlayerSeasonRow = AflwPlayerDesignProps['seasons'][number];
export type P6PlayerMatchRow = AflwPlayerDesignProps['matches']['rows'][number];
export type P6MatchPlayerRow = AflwMatchDesignProps['players'][number];
export type P6ScoringRow = AflwMatchDesignProps['scoring'][number];
export type P6LadderRow = AflwSeasonDesignProps['ladder'][number];
export type P6LeaderRow = AflwHomeDesignProps['leaders'][number];
export type P6VaultRow = AflwHomeDesignProps['vault'][number];

/**
 * One column of an AFLW table. `stat` cells are statistics typed `number` (never null on AFLW, so a recorded zero prints 0
 * and nothing is marked not recorded unless the cell itself says so); `text` cells print Classic's exact text; `group` is a
 * composite cell whose `render` carries its own hooks (a name over a muted line). `head` is the row-identity cell.
 */
export type P6Column<Row> = {
  key: string;
  label: ReactNode;
  /** The long form of an abbreviated header. */
  title?: string;
  kind: 'stat' | 'text' | 'group';
  end?: boolean;
  head?: boolean;
  render: (row: Row) => ReactNode;
};

/** A count typed `number`: `StatValue` prints it (0 stays 0). */
export const p6n = (value: number): ReactNode => <StatValue value={value} glyph="nr" />;

/** A hooked text figure inside a composite cell. */
export function P6Text({ col, className, children }: { col: string; className?: string; children: ReactNode }) {
  return (
    <span className={className} data-ds-col={col} data-ds-kind="text">
      {children}
    </span>
  );
}

const headLabel = <Row,>(column: P6Column<Row>): ReactNode => (
  column.title ? <abbr title={column.title}>{column.label}</abbr> : column.label
);

/**
 * A hooked table in the design's focusable named scroll region: `data-ds-table`, one `data-ds-row` per row (the row key is
 * Classic's), the caption outside the region, and the glyph key only when `glyphKey` says a cell may be not recorded.
 * Rows are printed in the order given (the caller never sorts a prop in place).
 */
export function P6Table<Row>({
  name, ariaLabel, caption, columns, rows, rowKey, glyphKey = false,
}: {
  name: string;
  ariaLabel: string;
  caption?: ReactNode;
  columns: readonly P6Column<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row, index: number) => string;
  glyphKey?: boolean;
}) {
  return (
    <P5Table
      tableName={name}
      ariaLabel={ariaLabel}
      caption={caption}
      stats={glyphKey}
      marks={dsTableMarks(columns.map((c) => ({ key: c.key, kind: c.kind, rowHeader: c.head })))}
      head={<>{columns.map((column) => <P5Th key={column.key} end={column.end || column.kind === 'stat'}>{headLabel(column)}</P5Th>)}</>}
    >
      {rows.map((row, index) => {
        const key = rowKey(row, index);
        return (
          <tr key={`${key}-${index}`} data-ds-row={key}>
            {columns.map((column) => {
              const align = column.kind === 'stat' || column.end ? 'end' : 'start';
              const hook = column.kind === 'group' ? {} : { 'data-ds-col': column.key, 'data-ds-kind': column.kind };
              return column.head ? (
                <th key={column.key} scope="row" data-ds-align="start" {...hook}>{column.render(row)}</th>
              ) : (
                <td key={column.key} data-ds-align={align} {...hook}>{column.render(row)}</td>
              );
            })}
          </tr>
        );
      })}
    </P5Table>
  );
}

/**
 * A titled, collapsible section (the same native `<details>` and `h2` as Classic's `CollapsibleTable`). `panelId` is
 * Classic's own panel id (the filter form returns to it); `anchor` is a design anchor on the wrapper (Classic's other
 * section ids are storage keys, not DOM ids). `intro` is a section note above the body.
 */
export function P6Section({
  anchor, panelId, title, note, defaultOpen, filters, intro, children,
}: {
  anchor?: string;
  panelId?: string;
  title: string;
  note?: string;
  defaultOpen?: boolean;
  filters?: ReactNode;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="ds-section" id={anchor}>
      <CollapsibleTable id={panelId} title={title} note={note} defaultOpen={defaultOpen} filters={filters}>
        {intro ? <p className="ds-section-note">{intro}</p> : null}
        {children}
      </CollapsibleTable>
    </section>
  );
}

/** Classic's `TableFilters`, unchanged, in the design's reused-control frame. */
export function P6Filters(props: ComponentProps<typeof TableFilters>) {
  return (
    <div className="ds-reused ds-p5-filters">
      <TableFilters {...props} />
    </div>
  );
}

/** Classic's `Pagination`, unchanged, hooked as one text row (`pager`); nothing when there are no results. */
export function P6Pager(props: ComponentProps<typeof Pagination>) {
  if (props.total === 0) return null;
  return (
    <div className="ds-pagination" data-ds-table="pager">
      <div data-ds-row="summary">
        <div data-ds-col="text" data-ds-kind="text">
          <Pagination {...props} />
        </div>
      </div>
    </div>
  );
}

/** A strip of figures with the parity hooks `[data-ds-table] > [data-ds-row] > dl > dd[data-ds-col]`. No glyph key: AFLW strips hold no not-recorded figure. */
export function P6Strip({ table, row, children }: { table: string; row: string; children: ReactNode }) {
  return (
    <div className="ds-strip-block">
      <div className="ds-strip ds-p4-strip" data-ds-table={table}>
        <div className="ds-p4-strip-row" data-ds-row={row}>
          {children}
        </div>
      </div>
    </div>
  );
}

/** One figure: its label (hooked as text when `labelCol` is given) over a statistic or a text figure. */
export function P6Fig({
  label, labelCol, col, kind = 'stat', children,
}: {
  label: ReactNode;
  labelCol?: string;
  col: string;
  kind?: 'stat' | 'text';
  children: ReactNode;
}) {
  return (
    <dl className="ds-stat">
      <dt data-ds-col={labelCol} data-ds-kind={labelCol ? 'text' : undefined}>{label}</dt>
      <dd className={kind === 'text' ? 'ds-stat-text' : undefined} data-ds-col={col} data-ds-kind={kind}>
        {children}
      </dd>
    </dl>
  );
}

/**
 * The columns Classic's match tables print, in its order (match search with the season column, a season's results without
 * it). `date` is the row identity and links to the match; a null club name prints empty, as Classic prints it.
 */
export const p6MatchColumns = (withSeason: boolean): P6Column<P6MatchRow>[] => [
  {
    key: 'date', label: 'Date', kind: 'text', head: true,
    render: (m) => <Link href={aflwMatchPath(m.matchKey)}>{formatDate(m.matchDate)}</Link>,
  },
  ...(withSeason
    ? [{
      key: 'season', label: 'Season', kind: 'text' as const,
      render: (m: P6MatchRow) => <Link href={aflwSeasonPath(m.seasonKey)}>{m.seasonLabel}</Link>,
    }]
    : []),
  { key: 'round', label: 'Round', kind: 'text', render: (m) => formatRoundShort(m.roundType, m.roundNumber, m.roundCode) },
  { key: 'home', label: 'Home', kind: 'text', render: (m) => <Link href={aflwClubPath(m.homeTeamCode)}>{m.homeClubName}</Link> },
  {
    key: 'score', label: 'Score', kind: 'text', end: true,
    render: (m) => `${formatScore(m.homeGoals, m.homeBehinds, m.homeScore)}–${formatScore(m.awayGoals, m.awayBehinds, m.awayScore)}`,
  },
  { key: 'away', label: 'Away', kind: 'text', render: (m) => <Link href={aflwClubPath(m.awayTeamCode)}>{m.awayClubName}</Link> },
  { key: 'margin', label: 'Margin', kind: 'text', end: true, render: (m) => (m.result === 'draw' ? 'Draw' : `${m.margin} pts`) },
  { key: 'venue', label: 'Venue', kind: 'text', render: (m) => m.venueName },
];

/** An index page's subtitle: the count line, then the described filters joined by " · " (Classic's own join). */
export const p6Subline = (base: string, described: readonly string[]): string => (
  described.length > 0 ? `${base} · ${described.join(' · ')}` : base
);
