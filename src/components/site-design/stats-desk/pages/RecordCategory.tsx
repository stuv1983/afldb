// components | stats-desk RecordCategory presentation stub awaiting its S2 body
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import type { RecordCategoryDesignProps } from '@/components/site-design/pages/types-p4';

/** `/records/[category]` in Stats Desk (AFLDB-ISSUE-388 P4 S1a stub): Classic's trail, `ItemList` and `h1` only. */
export function StatsDeskRecordCategory({ category, careerRows, described, itemList, breadcrumbs }: RecordCategoryDesignProps) {
  return (
    <div className="ds-page" data-ds-page="record-category">
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      {described.length === 0 && careerRows.length > 0 && <JsonLd data={itemList} />}
      <h1>{category.title}</h1>
    </div>
  );
}
