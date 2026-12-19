// components | footy-record HallOfFame presentation: the Legends and every inductee
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FilterErrors } from '@/components/FilterErrors';
import type { HallOfFameDesignProps } from '@/components/site-design/pages/types-p4';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { TableFilters } from '@/components/TableFilters';
import { UnmatchedPlayer } from '@/components/UnmatchedPlayer';
import {
  aflwPlayerPath,
  formatHallOfFameClub,
  formatNumber,
  isLinked,
  isNonPlayerHallOfFameCategory,
  NOT_RECORDED,
  playerPath,
  shouldShowUnmatched,
} from '@/lib/format';
import { hallOfFameEmptyCopy } from '@/lib/hall-of-fame-empty';

import { FrBlank, FrFigures, FrFold, sortedBy } from './fr-p3-parts';
import { FrHook, FrLedger, FrP4Masthead, type FrLedgerColumn } from './fr-p4-parts';

type Inductee = HallOfFameDesignProps['inductees'][number];

/** An inductee's name: the VFL/AFL player page, the AFLW player page, or the plain name. */
function nameNode(i: Inductee, plainTitle?: string) {
  if (i.playerId && isLinked(i.linkStatus)) return <Link href={playerPath(i.playerSlug!, i.playerId)}>{i.name}</Link>;
  if (i.aflwPlayerSlug) return <Link href={aflwPlayerPath(i.aflwPlayerSlug)}>{i.name}</Link>;
  return plainTitle === undefined ? i.name : <span title={plainTitle}>{i.name}</span>;
}

const club = (i: Inductee) => formatHallOfFameClub(i.clubNameRaw, i.category, i.aflwPlayerSlug) ?? <FrBlank />;
const career = (i: Inductee) => i.playingCareer ?? <FrBlank />;

const LEGEND_COLUMNS: FrLedgerColumn<Inductee>[] = [
  { key: 'name', label: 'Name', kind: 'text', render: (i) => nameNode(i) },
  { key: 'elevated', label: 'Elevated', kind: 'text', align: 'end', render: (i) => i.legendYear ?? i.inductedYear ?? NOT_RECORDED },
  { key: 'club', label: 'Club', kind: 'text', render: club },
  { key: 'career', label: 'Career', kind: 'text', render: career },
];

/**
 * Years are text, not statistics: the Hall's own record of when someone was inducted, and a person with no induction
 * year prints Classic's plain mark. The name leads (and is pinned) so a reader keeps it while the year, category and
 * career scroll.
 */
function inducteeColumns(categoryLabels: HallOfFameDesignProps['categoryLabels']): FrLedgerColumn<Inductee>[] {
  return [
    {
      kind: 'composite',
      key: 'name',
      label: 'Name',
      render: (i) => (
        <>
          <FrHook col="name" kind="text">
            {nameNode(i, isNonPlayerHallOfFameCategory(i.category) ? undefined : 'No VFL/AFL playing record in AFLDB')}
          </FrHook>
          {shouldShowUnmatched({
            linkStatus: i.linkStatus,
            clubName: i.clubNameRaw,
            category: i.category,
            aflwPlayerSlug: i.aflwPlayerSlug,
          }) && <UnmatchedPlayer targetTable="hall_of_fame" targetId={i.id} />}{' '}
          <FrHook col="status" kind="text">
            {i.isLegend && <span className="ds-fr-flag">Legend</span>}
            {i.removedYear && (
              <span className="ds-fr-flag ds-fr-flag-warn" title={`Removed in ${i.removedYear}`}>
                Removed
              </span>
            )}
          </FrHook>
        </>
      ),
    },
    { key: 'inducted', label: 'Inducted', kind: 'text', align: 'end', render: (i) => i.inductedYear ?? NOT_RECORDED },
    { key: 'category', label: 'Category', kind: 'text', render: (i) => categoryLabels[i.category ?? ''] ?? i.category ?? NOT_RECORDED },
    { key: 'club', label: 'Club', kind: 'text', render: club },
    { key: 'career', label: 'Career', kind: 'text', render: career },
  ];
}

/**
 * `/hall-of-fame` in Footy Record (AFLDB-ISSUE-388 P4): the Legends and every inductee as ruled ledgers under one filter
 * panel that governs the page. Legends keep Classic's order (ordered by the year they were made a Legend on a copy, then
 * by the year Classic's table sorts on) and the inductee list is the induction year ascending over Classic's
 * newest-first, then by name. AFLW inductees link to their AFLW page. The totals are counts.
 */
export function FootyRecordHallOfFame({
  inductees,
  legends,
  linked,
  byYear,
  categoryLabels,
  fields,
  values,
  described,
  errors,
  breadcrumbs,
}: HallOfFameDesignProps) {
  // ISSUE-403: a filter that matches nobody says so (Classic's wording), in place of two heading-only ledgers.
  const empty = inductees.length === 0 ? hallOfFameEmptyCopy(described.length > 0) : null;
  const orderedLegends = sortedBy(
    sortedBy(legends, (i) => i.legendYear ?? 0, 'number', 'asc'),
    (i) => i.legendYear ?? i.inductedYear ?? 9999,
    'number',
    'asc',
  );
  return (
    <div className="ds-page ds-fr-record-board" data-ds-page="hall-of-fame">
      <Breadcrumbs items={breadcrumbs} />

      <FrP4Masthead kicker="The honours board" title="Australian Football Hall of Fame">
        <p className="ds-fr-lede">
          {formatNumber(inductees.length)} inductees, of whom {legends.length} are Legends.
          {described.length > 0 ? ` · ${described.join(' · ')}` : ''}
        </p>
      </FrP4Masthead>

      {empty === null && (
        <p className="ds-fr-notice">
          The Hall of Fame honours the whole game, not only the national competition. {formatNumber(inductees.length - linked.length)}{' '}
          inductees are coaches, umpires, administrators, media figures or state-league players with no VFL/AFL playing record,
          so they have no AFLDB player page. They are listed here in full rather than filtered out.
        </p>
      )}

      <FilterErrors errors={errors} />

      <div className="ds-fr-filters">
        <TableFilters action="/hall-of-fame" fields={fields} values={values} />
      </div>

      <FrFigures
        table="hall-summary"
        row="summary"
        ariaLabel="Hall of Fame totals"
        items={[
          { label: 'Inductees', col: 'inductees', node: <StatValue value={inductees.length} glyph="nr" /> },
          { label: 'Legends', col: 'legends', node: <StatValue value={legends.length} glyph="nr" /> },
          { label: 'With an AFLDB record', col: 'linked', node: <StatValue value={linked.length} glyph="nr" /> },
        ]}
      />

      {empty !== null ? (
        <div className="ds-fr-empty">
          <h2>{empty.title}</h2>
          <p>
            {empty.hint}
            {empty.clear && <> <Link href={empty.clear.href}>{empty.clear.label}</Link></>}
          </p>
        </div>
      ) : (
        <>
          <section className="ds-fr-section">
            <p className="ds-fr-section-note">Elevated to Legend status, the Hall of Fame’s highest honour.</p>
            <FrFold title="Legends">
              <FrLedger
                id="legends"
                columns={LEGEND_COLUMNS}
                rows={orderedLegends}
                rowKey={(i) => i.id}
                ariaLabel="Legends of the Hall of Fame"
                pin={1}
              />
            </FrFold>
          </section>

          <section className="ds-fr-section">
            <FrFold title="All inductees">
              <FrLedger
                id="all-inductees"
                columns={inducteeColumns(categoryLabels)}
                rows={sortedBy(byYear, (i) => i.inductedYear ?? 9999, 'number', 'asc')}
                rowKey={(i) => i.id}
                ariaLabel="Every Hall of Fame inductee"
                pin={1}
              />
            </FrFold>
          </section>
        </>
      )}
    </div>
  );
}
