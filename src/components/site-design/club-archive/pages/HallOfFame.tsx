// components | club-archive HallOfFame presentation: the Hall of Fame register
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FilterErrors } from '@/components/FilterErrors';
import { InducteesTable, LegendsTable } from '@/components/site-design/club-archive/pages/hof-tables';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, EmptyState, Notice } from '@/components/site-design/club-archive/pages/p3-parts';
import { Figure, Strip } from '@/components/site-design/club-archive/pages/p4-parts';
import type { HallOfFameDesignProps } from '@/components/site-design/pages/types-p4';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { TableFilters } from '@/components/TableFilters';
import { formatNumber } from '@/lib/format';
import { hallOfFameEmptyCopy } from '@/lib/hall-of-fame-empty';

/**
 * `/hall-of-fame` in Club Archive (AFLDB-ISSUE-388 P4): the register. Classic's trail and `h1`; the count line with
 * each described filter after ` · `; the notice about inductees with no AFLDB player page, verbatim; the page-level
 * filter panel (it governs both tables, so it sits above them, with no anchor); the three-figure strip; then Legends
 * and All inductees in Classic's default order. Legends are ordered by legend year, then opened by the year of
 * elevation, on copies; inductees open by induction year with no year last. A year or club Classic prints as a dash
 * is a text cell, not a statistic. An AFLW inductee links to its AFLW page and shows `(AFLW)` after the club.
 *
 * Declared differences: reorderable sections are fixed in Classic's default order; collapsible headers are catalogue
 * section heads; the Legend and Removed marks are their own Status column.
 */
export function ClubArchiveHallOfFame({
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
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <CaPageHead
        kicker="Awards · Hall of Fame register"
        title="Australian Football Hall of Fame"
        lede={`${formatNumber(inductees.length)} inductees, of whom ${legends.length} are Legends.${
          described.length > 0 ? ` · ${described.join(' · ')}` : ''
        }`}
      />

      {empty === null && (
        <Notice>
          The Hall of Fame honours the whole game, not only the national competition.{' '}
          {formatNumber(inductees.length - linked.length)} inductees are coaches,
          umpires, administrators, media figures or state-league players with no VFL/AFL
          playing record, so they have no AFLDB player page. They are listed here in full
          rather than filtered out.
        </Notice>
      )}

      <FilterErrors errors={errors} />

      <div className="ds-ca-filters">
        <TableFilters action="/hall-of-fame" fields={fields} values={values} />
      </div>

      <Strip id="hall-summary" label="Hall of Fame totals">
        <Figure label="Inductees" col="inductees"><StatValue value={inductees.length} glyph="not-rec" /></Figure>
        <Figure label="Legends" col="legends"><StatValue value={legends.length} glyph="not-rec" /></Figure>
        <Figure label="With an AFLDB record" col="linked"><StatValue value={linked.length} glyph="not-rec" /></Figure>
      </Strip>

      {empty !== null ? (
        <EmptyState title={empty.title}>
          {empty.hint}
          {empty.clear && <> <Link href={empty.clear.href}>{empty.clear.label}</Link></>}
        </EmptyState>
      ) : (
        <>
          <CaSection id="legends" title="Legends">
            <p className="ds-ca-lede-small">Elevated to Legend status, the Hall of Fame’s highest honour.</p>
            <LegendsTable rows={legends} />
          </CaSection>

          <CaSection id="all-inductees" title="All inductees">
            <InducteesTable rows={byYear} categoryLabels={categoryLabels} />
          </CaSection>
        </>
      )}
    </div>
  );
}
