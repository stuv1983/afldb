// components | Stats Desk hall of fame presentation: legends and every inductee
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FilterErrors } from '@/components/FilterErrors';
import { TableFilters } from '@/components/TableFilters';
import type { HallOfFameDesignProps } from '@/components/site-design/pages/types-p4';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { SdSection } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { InducteesTable, LegendsTable } from '@/components/site-design/stats-desk/pages/sd-p4-awards';
import { SdEmpty, SdFigureItem, SdFigureStrip, SdHead, SdNotice } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { formatNumber } from '@/lib/format';
import { hallOfFameEmptyCopy } from '@/lib/hall-of-fame-empty';

/**
 * `/hall-of-fame` in Stats Desk (AFLDB-ISSUE-388 P4): the head with the count and any described filters, Classic's
 * non-players notice, errors and its own page-level filter panel (it governs both tables, so it sits above them), a
 * three-figure strip, then Legends (ordered by legend year, then by the year elevated; a copy) and every inductee
 * (earliest induction first; a copy). Years, club and career are text, Classic's own, so a year Classic leaves blank
 * prints Classic's dash. No reader reordering.
 */
export function StatsDeskHallOfFame({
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
  // ISSUE-403: a filter that matches nobody says so (Classic's wording), in place of two heading-only tables.
  const empty = inductees.length === 0 ? hallOfFameEmptyCopy(described.length > 0) : null;
  return (
    <div className="ds-page" data-ds-page="hall-of-fame">
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <SdHead
        title="Australian Football Hall of Fame"
        subline={`${formatNumber(inductees.length)} inductees, of whom ${legends.length} are Legends.${described.length > 0 ? ` · ${described.join(' · ')}` : ''}`}
      />

      {empty === null && (
        <SdNotice>
          The Hall of Fame honours the whole game, not only the national competition.{' '}
          {formatNumber(inductees.length - linked.length)} inductees are coaches, umpires, administrators, media figures
          or state-league players with no VFL/AFL playing record, so they have no AFLDB player page. They are listed here
          in full rather than filtered out.
        </SdNotice>
      )}

      <FilterErrors errors={errors} />

      <TableFilters action="/hall-of-fame" fields={fields} values={values} />

      <SdFigureStrip table="hall-summary" row="summary">
        <SdFigureItem label="Inductees" col="inductees">
          <StatValue value={inductees.length} glyph="nr" />
        </SdFigureItem>
        <SdFigureItem label="Legends" col="legends">
          <StatValue value={legends.length} glyph="nr" />
        </SdFigureItem>
        <SdFigureItem label="With an AFLDB record" col="linked">
          <StatValue value={linked.length} glyph="nr" />
        </SdFigureItem>
      </SdFigureStrip>

      {empty !== null ? (
        <SdEmpty title={empty.title}>
          {empty.hint}
          {empty.clear && <> <Link href={empty.clear.href}>{empty.clear.label}</Link></>}
        </SdEmpty>
      ) : (
        <div className="ds-board">
          <SdSection title="Legends" intro="Elevated to Legend status, the Hall of Fame’s highest honour.">
            <LegendsTable rows={legends} />
          </SdSection>

          <SdSection title="All inductees">
            <InducteesTable rows={byYear} categoryLabels={categoryLabels} />
          </SdSection>
        </div>
      )}
    </div>
  );
}
