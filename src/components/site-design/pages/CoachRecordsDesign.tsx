// components | CoachRecords design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveCoachRecords } from '@/components/site-design/club-archive/pages/CoachRecords';
import { FootyRecordCoachRecords } from '@/components/site-design/footy-record/pages/CoachRecords';
import type { CoachRecordsDesignProps } from '@/components/site-design/pages/types-p4';
import { StatsDeskCoachRecords } from '@/components/site-design/stats-desk/pages/CoachRecords';

/** `/records/coaches` for a non-Classic design (AFLDB-ISSUE-388 P4). Classic is the page's own JSX. */
export function CoachRecordsDesign(props: CoachRecordsDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordCoachRecords {...props} />;
    case 'stats-desk': return <StatsDeskCoachRecords {...props} />;
    case 'club-archive': return <ClubArchiveCoachRecords {...props} />;
  }
}
