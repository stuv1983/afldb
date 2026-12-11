// components | Stats Desk record category presentation: a ranked board with its filter panel
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FilterErrors } from '@/components/FilterErrors';
import { JsonLd } from '@/components/JsonLd';
import { TableFilters } from '@/components/TableFilters';
import type { RecordCategoryDesignProps } from '@/components/site-design/pages/types-p4';
import { SdSection } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { SdEmpty, SdHead, SdNotice } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { CareerBoard, MatchBoard, SeasonBoard } from '@/components/site-design/stats-desk/pages/sd-p4-records';

/**
 * `/records/[category]` in Stats Desk (AFLDB-ISSUE-388 P4): the `h1` with the definition and the described filters, the
 * coverage notice, Classic's own filter panel and errors, and the one board this category ranks on (career, match or
 * season) as a hooked table in Classic's rank order (a copy). Filtering never renumbers a board: `#` is the position in
 * the full record. The `ItemList` is emitted only for an unfiltered career board (R9-388-06); the breadcrumb always.
 * The `records` anchor is the section the filter form submits to. Rounds keep Classic's text, with no AFLDB Round aside.
 */
export function StatsDeskRecordCategory({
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
    <TableFilters
      action={`/records/${category.slug}`}
      anchor="records"
      fields={fields}
      values={values}
      title="Filter this record"
    />
  );
  return (
    <div className="ds-page" data-ds-page="record-category">
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      {described.length === 0 && careerRows.length > 0 && <JsonLd data={itemList} />}
      <SdHead
        title={category.title}
        subline={`${category.definition}${described.length > 0 ? ` · ${described.join(' · ')}` : ''}`}
      />

      {category.coverage ? <SdNotice>{category.coverage}</SdNotice> : null}

      <FilterErrors errors={errors} />

      <div className="ds-board">
        {!hasRows && (
          <>
            {filters}
            <SdEmpty title="No record holders match those filters">Try clearing the club or widening a range.</SdEmpty>
          </>
        )}

        {careerRows.length > 0 && (
          <SdSection id="records" title="Career leaders" note={`${careerRows.length} shown`} filters={filters}>
            <CareerBoard rows={careerRows} category={category} scaleTo={scaleTo} />
          </SdSection>
        )}

        {matchRows.length > 0 && (
          <SdSection id="records" title="Match performances" note={`${matchRows.length} shown`} filters={filters}>
            <MatchBoard rows={matchRows} category={category} scaleTo={scaleTo} />
          </SdSection>
        )}

        {seasonRows.length > 0 && (
          <SdSection id="records" title="Season leaders" note={`${seasonRows.length} shown`} filters={filters}>
            <SeasonBoard rows={seasonRows} category={category} scaleTo={scaleTo} />
          </SdSection>
        )}
      </div>
    </div>
  );
}
