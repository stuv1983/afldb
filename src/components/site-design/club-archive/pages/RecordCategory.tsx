// components | club-archive RecordCategory presentation: a leaderboard catalogue plate
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FilterErrors } from '@/components/FilterErrors';
import { JsonLd } from '@/components/JsonLd';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, EmptyState, Notice } from '@/components/site-design/club-archive/pages/p3-parts';
import { CareerBoard, MatchBoard, SeasonBoard } from '@/components/site-design/club-archive/pages/record-tables';
import type { RecordCategoryDesignProps } from '@/components/site-design/pages/types-p4';
import { TableFilters } from '@/components/TableFilters';

/**
 * `/records/[category]` in Club Archive (AFLDB-ISSUE-388 P4): a catalogue plate. The kicker files the board, the `h1`
 * is Classic's, and the lede is Classic's subtitle (the definition, then each described filter after ` · `). The
 * board is one section carrying Classic's anchor `records`, which the page's own `TableFilters` submits to; filtering
 * never renumbers it (the `#` column is the position in the full record). Only the board the category ranks on is
 * present, so the anchor is unique.
 *
 * The `ItemList` is emitted only for an unfiltered career board, exactly as Classic does (R9-388-06).
 *
 * Declared differences: the collapsible section header is a catalogue section head, and each ranked value gets a
 * `Scale` rule drawn against the largest value on screen (Classic's inline meter), hidden on a phone.
 */
export function ClubArchiveRecordCategory({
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
  const filters = (
    <div className="ds-ca-filters">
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
    <div className="ds-page" data-ds-page="record-category">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      {described.length === 0 && careerRows.length > 0 && <JsonLd data={itemList} />}

      <CaPageHead
        kicker="Records · Leaderboard"
        title={category.title}
        lede={`${category.definition}${described.length > 0 ? ` · ${described.join(' · ')}` : ''}`}
      />

      {category.coverage && <Notice>{category.coverage}</Notice>}

      <FilterErrors errors={errors} />

      {!hasRows && (
        <>
          {filters}
          <EmptyState title="No record holders match those filters">Try clearing the club or widening a range.</EmptyState>
        </>
      )}

      {careerRows.length > 0 && (
        <CaSection id="records" title="Career leaders" note={`${careerRows.length} shown`}>
          {filters}
          <CareerBoard category={category} rows={careerRows} scaleTo={scaleTo} />
        </CaSection>
      )}

      {matchRows.length > 0 && (
        <CaSection id="records" title="Match performances" note={`${matchRows.length} shown`}>
          {filters}
          <MatchBoard category={category} rows={matchRows} scaleTo={scaleTo} />
        </CaSection>
      )}

      {seasonRows.length > 0 && (
        <CaSection id="records" title="Season leaders" note={`${seasonRows.length} shown`}>
          {filters}
          <SeasonBoard category={category} rows={seasonRows} scaleTo={scaleTo} />
        </CaSection>
      )}
    </div>
  );
}
