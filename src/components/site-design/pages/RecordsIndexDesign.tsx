// components | RecordsIndex design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveRecordsIndex } from '@/components/site-design/club-archive/pages/RecordsIndex';
import { FootyRecordRecordsIndex } from '@/components/site-design/footy-record/pages/RecordsIndex';
import type { RecordsIndexDesignProps } from '@/components/site-design/pages/types-p4';
import { StatsDeskRecordsIndex } from '@/components/site-design/stats-desk/pages/RecordsIndex';

/** `/records` for a non-Classic design (AFLDB-ISSUE-388 P4). Classic is the page's own JSX. */
export function RecordsIndexDesign(props: RecordsIndexDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordRecordsIndex {...props} />;
    case 'stats-desk': return <StatsDeskRecordsIndex {...props} />;
    case 'club-archive': return <ClubArchiveRecordsIndex {...props} />;
  }
}
