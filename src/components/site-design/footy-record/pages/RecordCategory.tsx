// components | footy-record RecordCategory presentation: one record board as a ruled ledger
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FilterErrors } from '@/components/FilterErrors';
import { JsonLd } from '@/components/JsonLd';
import type { RecordCategoryDesignProps } from '@/components/site-design/pages/types-p4';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { TableFilters } from '@/components/TableFilters';
import {
  clubPath,
  formatDate,
  formatNumber,
  formatRoundShort,
  formatSpan,
  matchPath,
  NOT_RECORDED,
  playerPath,
  seasonPath,
} from '@/lib/format';

import { FrBlank, FrFold, sortedBy } from './fr-p3-parts';
import { FrEmpty, FrHook, FrLedger, FrP4Masthead, type FrLedgerColumn } from './fr-p4-parts';

type Career = RecordCategoryDesignProps['careerRows'][number];
type Match = RecordCategoryDesignProps['matchRows'][number];
type Season = RecordCategoryDesignProps['seasonRows'][number];

/** The figure a board ranks on, with a thin rule beneath it drawn against the largest value ON SCREEN (Classic's bar). */
function ValueFigure({
  value,
  scaleTo,
  brownlow,
}: {
  value: number;
  scaleTo: number;
  brownlow: boolean;
}) {
  const width = scaleTo > 0 ? Math.max(0, (value / scaleTo) * 100) : 0;
  return (
    <>
      <FrHook col="value" kind={brownlow ? 'brownlow' : 'stat'} className="ds-fr-rb-figure">
        {brownlow ? formatNumber(value) : <StatValue value={value} glyph="nr" />}
      </FrHook>
      <span className="ds-fr-rb-meter" aria-hidden="true">
        <span style={{ width: `${width}%` }} />
      </span>
    </>
  );
}

function valueColumn<Row extends { value: number }>(
  unit: string,
  scaleTo: number,
  brownlow: boolean,
): FrLedgerColumn<Row> {
  return {
    kind: 'composite',
    key: 'value',
    label: unit,
    align: 'end',
    stat: !brownlow,
    render: (row) => <ValueFigure value={row.value} scaleTo={scaleTo} brownlow={brownlow} />,
  };
}

const RANK = { key: 'rank', label: '#', kind: 'text', align: 'end' } as const;

function playerColumn<Row extends { slug: string; playerId: number; displayName: string }>(): FrLedgerColumn<Row> {
  return {
    key: 'player',
    label: 'Player',
    kind: 'text',
    render: (row) => <Link href={playerPath(row.slug, row.playerId)}>{row.displayName}</Link>,
  };
}

function careerColumns(unit: string, scaleTo: number, brownlow: boolean): FrLedgerColumn<Career>[] {
  return [
    { ...RANK, render: (r) => r.rank },
    playerColumn<Career>(),
    { key: 'clubs', label: 'Clubs', kind: 'text', render: (r) => r.clubNames ?? NOT_RECORDED },
    { key: 'span', label: 'Span', kind: 'text', render: (r) => formatSpan(r.debutSeason, r.finalSeason) },
    valueColumn<Career>(unit, scaleTo, brownlow),
    { key: 'games', label: 'Games', kind: 'stat', value: (r) => r.games },
  ];
}

function matchColumns(unit: string, scaleTo: number): FrLedgerColumn<Match>[] {
  return [
    { ...RANK, render: (r) => r.rank },
    playerColumn<Match>(),
    valueColumn<Match>(unit, scaleTo, false),
    { key: 'club', label: 'Club', kind: 'text', render: (r) => r.clubName },
    { key: 'opponent', label: 'Opponent', kind: 'text', render: (r) => r.opponentName },
    {
      kind: 'composite',
      key: 'match',
      label: 'Match',
      render: (r) => (
        <>
          <FrHook col="round" kind="text">
            <Link href={matchPath(r.matchId)}>
              {r.season} {formatRoundShort(r.roundType, r.roundNumber)}
            </Link>
          </FrHook>{' '}
          <FrHook col="date" kind="text" className="ds-fr-muted">
            {formatDate(r.matchDate)}
          </FrHook>
        </>
      ),
    },
  ];
}

function seasonColumns(unit: string, scaleTo: number): FrLedgerColumn<Season>[] {
  return [
    { ...RANK, render: (r) => r.rank },
    playerColumn<Season>(),
    valueColumn<Season>(unit, scaleTo, false),
    {
      key: 'club',
      label: 'Club',
      kind: 'text',
      render: (r) => (r.clubSlug ? <Link href={clubPath(r.clubSlug)}>{r.clubName}</Link> : <FrBlank />),
    },
    { key: 'season', label: 'Season', kind: 'text', render: (r) => <Link href={seasonPath(r.season)}>{r.season}</Link> },
    { key: 'games', label: 'Games', kind: 'stat', value: (r) => r.games },
  ];
}

/**
 * `/records/[category]` in Footy Record (AFLDB-ISSUE-388 P4): a record board as a ruled ledger, rank and name pinned
 * while the figures scroll, the ranked figure set large with a thin scale rule beneath it. Rows keep Classic's `rank`
 * order and the real rank a filter leaves them (a club filter shows 1, 4 and 17). The filter panel sits inside the
 * board's fold, which carries the `#records` anchor the form posts back to. The `ItemList` is Classic's condition:
 * unfiltered and a career board only. On `most-brownlow-votes` the ranked figure is Classic's text, never a statistic.
 */
export function FootyRecordRecordCategory({
  category,
  careerRows,
  matchRows,
  seasonRows,
  fields,
  values,
  described,
  errors,
  hasRows,
  scaleTo,
  itemList,
  breadcrumbs,
}: RecordCategoryDesignProps) {
  const brownlow = category.slug === 'most-brownlow-votes';
  const filters = (
    <div className="ds-fr-filters">
      <TableFilters
        action={`/records/${category.slug}`}
        anchor="records"
        fields={fields}
        values={values}
        title="Filter this record"
      />
    </div>
  );

  return (
    <div className="ds-page ds-fr-record-board" data-ds-page="record-category">
      <Breadcrumbs items={breadcrumbs} />
      {described.length === 0 && careerRows.length > 0 && <JsonLd data={itemList} />}

      <FrP4Masthead kicker="Record book" title={category.title}>
        <p className="ds-fr-lede">
          {category.definition}
          {described.length > 0 ? ` · ${described.join(' · ')}` : ''}
        </p>
      </FrP4Masthead>

      {category.coverage && <p className="ds-fr-notice">{category.coverage}</p>}

      <FilterErrors errors={errors} />

      {!hasRows && (
        <div className="ds-fr-section">
          {filters}
          <FrEmpty title="No record holders match those filters">Try clearing the club or widening a range.</FrEmpty>
        </div>
      )}

      {careerRows.length > 0 && (
        <div className="ds-fr-section">
          <FrFold id="records" title="Career leaders" count={`${careerRows.length} shown`}>
            {filters}
            <FrLedger
              id="career"
              columns={careerColumns(category.unit, scaleTo, brownlow)}
              rows={sortedBy(careerRows, (r) => r.rank, 'number', 'asc')}
              rowKey={(r) => r.playerId}
              ariaLabel={`${category.title}: career leaders`}
              caption={`Top ${careerRows.length} by career total`}
              pin={2}
            />
          </FrFold>
        </div>
      )}

      {matchRows.length > 0 && (
        <div className="ds-fr-section">
          <FrFold id="records" title="Match performances" count={`${matchRows.length} shown`}>
            {filters}
            <FrLedger
              id="match"
              columns={matchColumns(category.unit, scaleTo)}
              rows={sortedBy(matchRows, (r) => r.rank, 'number', 'asc')}
              rowKey={(r) => `${r.playerId}-${r.matchId}`}
              ariaLabel={`${category.title}: match performances`}
              caption={`Top ${matchRows.length} single-match performances`}
              pin={2}
            />
          </FrFold>
        </div>
      )}

      {seasonRows.length > 0 && (
        <div className="ds-fr-section">
          <FrFold id="records" title="Season leaders" count={`${seasonRows.length} shown`}>
            {filters}
            <FrLedger
              id="season"
              columns={seasonColumns(category.unit, scaleTo)}
              rows={sortedBy(seasonRows, (r) => r.rank, 'number', 'asc')}
              rowKey={(r) => `${r.playerId}-${r.season}-${r.clubSlug ?? 'none'}`}
              ariaLabel={`${category.title}: season leaders`}
              caption={`Top ${seasonRows.length} single seasons`}
              pin={2}
            />
          </FrFold>
        </div>
      )}
    </div>
  );
}
