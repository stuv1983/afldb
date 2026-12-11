// components | RecordCategory design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveRecordCategory } from '@/components/site-design/club-archive/pages/RecordCategory';
import { FootyRecordRecordCategory } from '@/components/site-design/footy-record/pages/RecordCategory';
import type { RecordCategoryDesignProps } from '@/components/site-design/pages/types-p4';
import { StatsDeskRecordCategory } from '@/components/site-design/stats-desk/pages/RecordCategory';

/** `/records/[category]` for a non-Classic design (AFLDB-ISSUE-388 P4). Classic is the page's own JSX. */
export function RecordCategoryDesign(props: RecordCategoryDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordRecordCategory {...props} />;
    case 'stats-desk': return <StatsDeskRecordCategory {...props} />;
    case 'club-archive': return <ClubArchiveRecordCategory {...props} />;
  }
}
